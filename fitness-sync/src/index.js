const MAX_REQUEST_BYTES = 7_500_000;
const MAX_CIPHERTEXT_CHARS = 7_000_000;

const ALLOWED_ORIGINS = new Set([
  "https://rachitkaura.github.io",
  "capacitor://localhost",
  "http://localhost",
  "https://localhost"
]);

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Pragma": "no-cache",
      ...corsHeaders(origin)
    }
  });
}

function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(s) {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const b = atob(padded);
  return Uint8Array.from(b, c => c.charCodeAt(0));
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function issueToken(secret) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({
    sub: "fitness-owner",
    exp: Math.floor(Date.now() / 1000) + 43200
  })));
  const body = "v1." + payload;
  return body + "." + await sign(body, secret);
}

async function verifyToken(token, secret) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const [version, payload, signature] = parts;
    if (version !== "v1" || !payload || !signature) return false;
    const body = version + "." + payload;
    if (!equalSecret(await sign(body, secret), signature)) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return data.sub === "fitness-owner" &&
      Number.isInteger(data.exp) &&
      data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function equalSecret(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) return false;
  return verifyToken(header.slice(7), env.SESSION_SECRET);
}

async function readJson(request, maxBytes) {
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > maxBytes) throw new Error("Request is too large.");
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) throw new Error("Request is too large.");
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Invalid request.");
  }
}

async function clientRateLimitKey(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  // Store a keyed pseudonymous identifier instead of a raw IP address.
  return sign("fitness-os-rate-limit:" + ip, env.SESSION_SECRET);
}

async function rateLimited(request, env) {
  const ip = await clientRateLimitKey(request, env);
  const now = Date.now();
  await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at < ?")
    .bind(now - 86400000).run();
  const count = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM auth_attempts WHERE ip = ? AND attempted_at > ?"
  ).bind(ip, now - 900000).first();
  return Number(count?.n || 0) >= 8;
}


// ---- Coach channel -------------------------------------------------------
// Three small rows only: the latest daily summary, the latest next-session plan
// and the hashed coach keys. Each is overwritten in place (a few KB in total).
// Keys are created by the Worker itself when the signed-in app pairs, so no
// extra Cloudflare secrets are needed. Only SHA-256 hashes are stored.
const COACH_SUMMARY_MAX_BYTES = 48_000;
const COACH_PLAN_MAX_BYTES = 24_000;
const SUMMARY_SCHEMA = "fitness-os-coach-summary/1";
const PLAN_SCHEMA = "fitness-os-coach-plan/1";

function plainJson(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function bearer(request) {
  const header = request.headers.get("Authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7) : "";
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return b64url(bytes);
}

function isoDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));
}

async function readCoach(env, kind) {
  const row = await env.DB.prepare("SELECT body, updated_at FROM coach_records WHERE kind = ?").bind(kind).first();
  if (!row) return null;
  try { return { data: JSON.parse(row.body), updatedAt: row.updated_at }; } catch { return null; }
}

async function writeCoach(env, kind, data) {
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO coach_records (kind, body, updated_at) VALUES (?, ?, ?) " +
    "ON CONFLICT(kind) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at"
  ).bind(kind, JSON.stringify(data), now).run();
  return now;
}

// role is "app" or "agent"; each key can only use its own routes.
async function coachKeyOk(request, env, role) {
  const supplied = bearer(request);
  if (!supplied || supplied.length > 512) return false;
  const keys = await readCoach(env, "keys");
  const expected = keys?.data?.[role];
  if (typeof expected !== "string" || expected.length !== 64) return false;
  return equalSecret(await sha256Hex(supplied), expected);
}

async function recordFailedAgentAuth(request, env) {
  const ip = await clientRateLimitKey(request, env);
  await env.DB.prepare("INSERT INTO auth_attempts (ip, attempted_at) VALUES (?, ?)").bind(ip, Date.now()).run();
}

// ---- Meal photo queue ---------------------------------------------------
// Photos wait here only until the Claude task estimates them; the image is
// erased as soon as an estimate is stored, and every row expires after 3 days.
const PHOTO_MAX_BYTES = 700_000;
const PHOTO_MAX_PENDING = 10;
const PHOTO_TTL_MS = 3 * 86400000;

async function purgeOldPhotos(env) {
  await env.DB.prepare("DELETE FROM food_photos WHERE created_at < ?")
    .bind(new Date(Date.now() - PHOTO_TTL_MS).toISOString()).run();
}

function validPhotoId(id) {
  return typeof id === "string" && /^[a-z0-9-]{8,40}$/i.test(id);
}

// Server-to-server routes for the Claude scheduled task (no browser Origin).
async function handleCoachAgent(request, env, url) {
  if (!env.DB || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    return plainJson({ error: "Server configuration incomplete." }, 503);
  }
  if (await rateLimited(request, env)) return plainJson({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  if (!(await coachKeyOk(request, env, "agent"))) {
    await recordFailedAgentAuth(request, env);
    return plainJson({ error: "Authentication required." }, 401);
  }
  if (url.pathname === "/coach/agent/summary" && request.method === "GET") {
    const summary = await readCoach(env, "summary");
    const plan = await readCoach(env, "plan");
    return plainJson({
      summary: summary ? summary.data : null,
      summaryUpdatedAt: summary ? summary.updatedAt : null,
      currentPlan: plan ? { forDate: plan.data?.forDate || null, basedOn: plan.data?.basedOn || null, updatedAt: plan.updatedAt } : null
    });
  }
  if (url.pathname === "/coach/agent/photos" && request.method === "GET") {
    await purgeOldPhotos(env);
    const rows = await env.DB.prepare(
      "SELECT id, date, note, image, created_at FROM food_photos WHERE result IS NULL ORDER BY created_at LIMIT 5"
    ).all();
    return plainJson({ photos: (rows.results || []).map(r => ({ id: r.id, date: r.date, note: r.note, createdAt: r.created_at, imageBase64: r.image })) });
  }
  if (url.pathname === "/coach/agent/estimate" && request.method === "PUT") {
    let body;
    try { body = await readJson(request, 24_000); } catch (error) { return plainJson({ error: error.message }, 400); }
    const result = body?.result;
    if (!validPhotoId(body?.id) || !result || typeof result !== "object" || Array.isArray(result) || !Array.isArray(result.items)) {
      return plainJson({ error: "Expected {id, result:{items:[...], total:{...}}}." }, 400);
    }
    const res = await env.DB.prepare(
      "UPDATE food_photos SET result = ?, image = '', done_at = ? WHERE id = ? AND result IS NULL"
    ).bind(JSON.stringify(result), new Date().toISOString(), body.id).run();
    if (Number(res?.meta?.changes || 0) !== 1) return plainJson({ error: "Unknown or already estimated photo." }, 404);
    return plainJson({ ok: true });
  }
  if (url.pathname === "/coach/agent/plan" && request.method === "PUT") {
    let body;
    try { body = await readJson(request, COACH_PLAN_MAX_BYTES); } catch (error) { return plainJson({ error: error.message }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || body.schema !== PLAN_SCHEMA ||
        !isoDate(body.forDate) || !isoDate(body.basedOn)) {
      return plainJson({ error: "Invalid plan. Expected schema " + PLAN_SCHEMA + " with forDate and basedOn dates." }, 400);
    }
    const updatedAt = await writeCoach(env, "plan", body);
    return plainJson({ ok: true, updatedAt });
  }
  return plainJson({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    if (requestUrl.pathname.startsWith("/coach/agent/")) return handleCoachAgent(request, env, requestUrl);

    const origin = request.headers.get("Origin") || "";
    if (!ALLOWED_ORIGINS.has(origin)) return new Response("Origin not allowed", { status: 403 });

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);
    if (!env.DB || !env.FITNESS_LOGIN_PASSWORD || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
      return json({ error: "Server configuration incomplete." }, 503, origin);
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "fitness-os-sync" }, 200, origin);
    }

    // Pairing: the signed-in app (sync passphrase session) creates fresh coach keys.
    // Re-pairing rotates both keys, which disconnects any older device or task.
    if (url.pathname === "/coach/pair" && request.method === "POST") {
      if (!(await authorized(request, env))) return json({ error: "Authentication required." }, 401, origin);
      const appToken = randomToken();
      const agentToken = randomToken();
      await writeCoach(env, "keys", {
        app: await sha256Hex(appToken),
        agent: await sha256Hex(agentToken),
        createdAt: new Date().toISOString()
      });
      return json({ appToken, agentToken }, 200, origin);
    }

    // App-side meal photo routes.
    if (url.pathname === "/coach/photo" || url.pathname === "/coach/estimates" || url.pathname === "/coach/estimates/ack") {
      if (!(await coachKeyOk(request, env, "app"))) return json({ error: "Authentication required." }, 401, origin);
      await purgeOldPhotos(env);
      if (url.pathname === "/coach/photo" && request.method === "PUT") {
        let body;
        try { body = await readJson(request, PHOTO_MAX_BYTES); } catch (error) { return json({ error: error.message }, 400, origin); }
        const image = typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
        if (!validPhotoId(body?.id) || !isoDate(body?.date) || image.length < 1000 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 2000))) {
          return json({ error: "Invalid photo." }, 400, origin);
        }
        const pending = await env.DB.prepare("SELECT COUNT(*) AS n FROM food_photos WHERE result IS NULL").first();
        if (Number(pending?.n || 0) >= PHOTO_MAX_PENDING) return json({ error: "Too many photos waiting. Try again after the next estimate." }, 429, origin);
        const note = typeof body?.note === "string" ? body.note.slice(0, 200) : "";
        await env.DB.prepare(
          "INSERT OR REPLACE INTO food_photos (id, date, note, image, result, created_at, done_at) VALUES (?, ?, ?, ?, NULL, ?, NULL)"
        ).bind(body.id, body.date, note, image, new Date().toISOString()).run();
        return json({ ok: true }, 200, origin);
      }
      if (url.pathname === "/coach/estimates" && request.method === "GET") {
        const rows = await env.DB.prepare(
          "SELECT id, date, note, result, created_at, done_at FROM food_photos ORDER BY created_at"
        ).all();
        return json({ photos: (rows.results || []).map(r => {
          let result = null;
          try { result = r.result ? JSON.parse(r.result) : null; } catch { result = null; }
          return { id: r.id, date: r.date, note: r.note, createdAt: r.created_at, doneAt: r.done_at, result };
        }) }, 200, origin);
      }
      if (url.pathname === "/coach/estimates/ack" && request.method === "POST") {
        let body;
        try { body = await readJson(request, 4096); } catch (error) { return json({ error: error.message }, 400, origin); }
        const ids = Array.isArray(body?.ids) ? body.ids.filter(validPhotoId).slice(0, 20) : [];
        for (const id of ids) await env.DB.prepare("DELETE FROM food_photos WHERE id = ?").bind(id).run();
        return json({ ok: true, removed: ids.length }, 200, origin);
      }
      return json({ error: "Not found." }, 404, origin);
    }

    // App-side coach routes: browser origin + app coach key.
    if (url.pathname === "/coach/summary" || url.pathname === "/coach/plan") {
      if (!(await coachKeyOk(request, env, "app"))) return json({ error: "Authentication required." }, 401, origin);
      if (url.pathname === "/coach/plan" && request.method === "GET") {
        const plan = await readCoach(env, "plan");
        return json({ plan: plan ? plan.data : null, updatedAt: plan ? plan.updatedAt : null }, 200, origin);
      }
      if (url.pathname === "/coach/summary" && request.method === "PUT") {
        let body;
        try { body = await readJson(request, COACH_SUMMARY_MAX_BYTES); } catch (error) { return json({ error: error.message }, 400, origin); }
        if (!body || typeof body !== "object" || Array.isArray(body) || body.schema !== SUMMARY_SCHEMA || !isoDate(body.date)) {
          return json({ error: "Invalid summary." }, 400, origin);
        }
        const updatedAt = await writeCoach(env, "summary", body);
        return json({ ok: true, updatedAt }, 200, origin);
      }
      return json({ error: "Not found." }, 404, origin);
    }

    if (url.pathname === "/auth/login" && request.method === "POST") {
      if (await rateLimited(request, env)) {
        return json({ error: "Too many attempts. Try again in 15 minutes." }, 429, origin);
      }

      let body;
      try {
        body = await readJson(request, 4096);
      } catch (error) {
        return json({ error: error.message }, 400, origin);
      }

      const supplied = typeof body?.password === "string" ? body.password : "";
      const ip = await clientRateLimitKey(request, env);

      if (!supplied || supplied.length > 512 || !equalSecret(supplied, env.FITNESS_LOGIN_PASSWORD)) {
        await env.DB.prepare("INSERT INTO auth_attempts (ip, attempted_at) VALUES (?, ?)")
          .bind(ip, Date.now()).run();
        return json({ error: "Incorrect passphrase." }, 401, origin);
      }

      await env.DB.prepare("DELETE FROM auth_attempts WHERE ip = ?").bind(ip).run();
      return json({ token: await issueToken(env.SESSION_SECRET), expiresIn: 43200 }, 200, origin);
    }

    if (url.pathname === "/api/state" && (request.method === "GET" || request.method === "PUT")) {
      if (!(await authorized(request, env))) {
        return json({ error: "Authentication required." }, 401, origin);
      }

      if (request.method === "GET") {
        const row = await env.DB.prepare(
          "SELECT salt, ciphertext, updated_at FROM fitness_state WHERE id = 1"
        ).first();
        return json({
          state: row ? {
            salt: row.salt,
            ciphertext: row.ciphertext,
            updatedAt: row.updated_at
          } : null
        }, 200, origin);
      }

      let body;
      try {
        body = await readJson(request, MAX_REQUEST_BYTES);
      } catch (error) {
        return json({ error: error.message }, 400, origin);
      }

      const salt = typeof body?.salt === "string" ? body.salt : "";
      const ciphertext = typeof body?.ciphertext === "string" ? body.ciphertext : "";
      const expectedUpdatedAt = body?.expectedUpdatedAt;

      if (!/^[a-f0-9]{32}$/i.test(salt) ||
          ciphertext.length < 32 ||
          ciphertext.length > MAX_CIPHERTEXT_CHARS ||
          !(expectedUpdatedAt === null ||
            (typeof expectedUpdatedAt === "string" && !Number.isNaN(Date.parse(expectedUpdatedAt))))) {
        return json({ error: "Invalid encrypted backup envelope." }, 400, origin);
      }

      const now = new Date().toISOString();
      let result;

      // Optimistic concurrency: a client can only replace the exact cloud version it read.
      // An empty cloud slot is created with INSERT OR IGNORE, preventing competing first uploads.
      if (expectedUpdatedAt === null) {
        result = await env.DB.prepare(
          "INSERT OR IGNORE INTO fitness_state (id, salt, ciphertext, updated_at) VALUES (1, ?, ?, ?)"
        ).bind(salt, ciphertext, now).run();
      } else {
        result = await env.DB.prepare(
          "UPDATE fitness_state SET salt = ?, ciphertext = ?, updated_at = ? WHERE id = 1 AND updated_at = ?"
        ).bind(salt, ciphertext, now, expectedUpdatedAt).run();
      }

      const changes = Number(result?.meta?.changes || 0);
      if (changes !== 1) {
        return json({
          error: "Cloud backup changed since you last checked. Unlock again to review the latest copy before uploading."
        }, 409, origin);
      }

      return json({ ok: true, updatedAt: now }, 200, origin);
    }

    return json({ error: "Not found." }, 404, origin);
  }
};
