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
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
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
  return btoa(s).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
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

export default {
  async fetch(request, env) {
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
