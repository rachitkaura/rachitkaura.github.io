const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
});

function allowedOrigin(origin) {
  return [
    "https://rachitkaura.github.io",
    "capacitor://localhost",
    "http://localhost",
    "https://localhost"
  ].includes(origin || "");
}
function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...corsHeaders(origin) }
  });
}
function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, c => c.charCodeAt(0));
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function issueToken(secret) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ sub: "fitness-owner", exp: Math.floor(Date.now()/1000) + 43200 })));
  const body = "v1." + payload;
  return body + "." + await sign(body, secret);
}
async function verifyToken(token, secret) {
  try {
    const [version, payload, signature] = token.split(".");
    if (version !== "v1" || !payload || !signature) return false;
    const body = version + "." + payload;
    if (await sign(body, secret) !== signature) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return data.sub === "fitness-owner" && data.exp > Math.floor(Date.now()/1000);
  } catch { return false; }
}
async function equalSecret(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i=0; i<n; i++) diff |= (x[i % (x.length || 1)] || 0) ^ (y[i % (y.length || 1)] || 0);
  return diff === 0;
}
async function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) return false;
  return verifyToken(header.slice(7), env.SESSION_SECRET);
}
async function rateLimited(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  await env.DB.prepare("DELETE FROM auth_attempts WHERE attempted_at < ?").bind(now - 86400000).run();
  const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE ip = ? AND attempted_at > ?").bind(ip, now - 900000).first();
  return Number(count?.n || 0) >= 8;
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!allowedOrigin(origin)) return new Response("Origin not allowed", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    const url = new URL(request.url);
    if (!env.DB || !env.FITNESS_LOGIN_PASSWORD || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
      return json({ error: "Server configuration incomplete." }, 503, origin);
    }
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "fitness-os-sync" }, 200, origin);
    if (url.pathname === "/auth/login" && request.method === "POST") {
      if (await rateLimited(request, env)) return json({ error: "Too many attempts. Try again in 15 minutes." }, 429, origin);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400, origin); }
      const supplied = String(body?.password || "");
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      if (supplied.length < 1 || !(await equalSecret(supplied, env.FITNESS_LOGIN_PASSWORD))) {
        await env.DB.prepare("INSERT INTO auth_attempts (ip, attempted_at) VALUES (?, ?)").bind(ip, Date.now()).run();
        return json({ error: "Incorrect passphrase." }, 401, origin);
      }
      await env.DB.prepare("DELETE FROM auth_attempts WHERE ip = ?").bind(ip).run();
      return json({ token: await issueToken(env.SESSION_SECRET), expiresIn: 43200 }, 200, origin);
    }
    if (url.pathname === "/api/state" && (request.method === "GET" || request.method === "PUT")) {
      if (!(await authorized(request, env))) return json({ error: "Authentication required." }, 401, origin);
      if (request.method === "GET") {
        const row = await env.DB.prepare("SELECT salt, ciphertext, updated_at FROM fitness_state WHERE id = 1").first();
        return json({ state: row ? { salt: row.salt, ciphertext: row.ciphertext, updatedAt: row.updated_at } : null }, 200, origin);
      }
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400, origin); }
      const salt = String(body?.salt || ""), ciphertext = String(body?.ciphertext || "");
      if (!/^[a-f0-9]{32}$/i.test(salt) || ciphertext.length < 32 || ciphertext.length > 7000000) {
        return json({ error: "Invalid encrypted backup envelope." }, 400, origin);
      }
      const now = new Date().toISOString();
      await env.DB.prepare("INSERT INTO fitness_state (id, salt, ciphertext, updated_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET salt=excluded.salt, ciphertext=excluded.ciphertext, updated_at=excluded.updated_at")
        .bind(salt, ciphertext, now).run();
      return json({ ok: true, updatedAt: now }, 200, origin);
    }
    return json({ error: "Not found." }, 404, origin);
  }
};
