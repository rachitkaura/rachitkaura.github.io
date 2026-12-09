const fs = require("node:fs");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
globalThis.crypto = globalThis.crypto || webcrypto;
globalThis.btoa = globalThis.btoa || (value => Buffer.from(value, "binary").toString("base64"));
globalThis.atob = globalThis.atob || (value => Buffer.from(value, "base64").toString("binary"));

(async () => {
  const source = fs.readFileSync("fitness-sync/src/index.js", "utf8");
  const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  const worker = (await import(moduleUrl)).default;

  let state = null;
  const attempts = [];
  const db = {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              if (sql.startsWith("DELETE FROM auth_attempts WHERE attempted_at")) {
                const cutoff = args[0];
                for (let i = attempts.length - 1; i >= 0; i--) if (attempts[i].attempted_at < cutoff) attempts.splice(i, 1);
                return { meta: { changes: 0 } };
              }
              if (sql.startsWith("INSERT INTO auth_attempts")) {
                attempts.push({ ip: args[0], attempted_at: args[1] });
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("DELETE FROM auth_attempts WHERE ip")) {
                const before = attempts.length;
                for (let i = attempts.length - 1; i >= 0; i--) if (attempts[i].ip === args[0]) attempts.splice(i, 1);
                return { meta: { changes: before - attempts.length } };
              }
              if (sql.startsWith("INSERT OR IGNORE INTO fitness_state")) {
                if (state) return { meta: { changes: 0 } };
                state = { id: 1, salt: args[0], ciphertext: args[1], updated_at: args[2] };
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("UPDATE fitness_state")) {
                if (!state || state.updated_at !== args[3]) return { meta: { changes: 0 } };
                state = { id: 1, salt: args[0], ciphertext: args[1], updated_at: args[2] };
                return { meta: { changes: 1 } };
              }
              throw new Error("Unexpected D1 run query: " + sql);
            },
            async first() {
              if (sql.startsWith("SELECT COUNT(*) AS n")) {
                const since = args[1];
                return { n: attempts.filter(x => x.ip === args[0] && x.attempted_at > since).length };
              }
              if (sql.startsWith("SELECT salt, ciphertext, updated_at")) return state;
              throw new Error("Unexpected D1 first query: " + sql);
            }
          };
        }
      };
    }
  };
  const env = {
    DB: db,
    FITNESS_LOGIN_PASSWORD: "a-long-test-login-passphrase-123",
    SESSION_SECRET: "s".repeat(48)
  };
  const origin = "https://rachitkaura.github.io";
  const request = (path, method = "GET", body, options = {}) => new Request("https://fitness-os-sync.test" + path, {
    method,
    headers: {
      Origin: options.origin || origin,
      ...(options.ip ? { "CF-Connecting-IP": options.ip } : {}),
      ...(options.token ? { Authorization: "Bearer " + options.token } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {})
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  });
  const call = async req => {
    const response = await worker.fetch(req, env);
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { response, json, text };
  };

  let result = await call(request("/health"));
  assert.equal(result.response.status, 200, "health endpoint responds");
  assert.equal(result.json.ok, true, "health payload confirms service");

  result = await call(request("/api/state", "OPTIONS"));
  assert.equal(result.response.status, 204, "CORS preflight succeeds");
  assert.equal(result.response.headers.get("Access-Control-Allow-Origin"), origin, "CORS returns exact allowed origin");

  result = await call(request("/health", "GET", undefined, { origin: "https://evil.example" }));
  assert.equal(result.response.status, 403, "unapproved origins are rejected");

  result = await call(request("/auth/login", "POST", { password: "wrong" }));
  assert.equal(result.response.status, 401, "incorrect login is rejected");

  result = await call(request("/auth/login", "POST", { password: env.FITNESS_LOGIN_PASSWORD }));
  assert.equal(result.response.status, 200, "correct login succeeds");
  assert.ok(result.json.token, "login returns a signed token");
  const token = result.json.token;
  assert.equal(result.response.headers.get("Cache-Control"), "no-store", "sensitive responses are not cacheable");

  result = await call(request("/api/state", "GET", undefined, { token: "invalid.token.value" }));
  assert.equal(result.response.status, 401, "invalid bearer tokens are rejected");

  result = await call(request("/api/state", "GET", undefined, { token }));
  assert.equal(result.response.status, 200, "authenticated state read succeeds");
  assert.equal(result.json.state, null, "new database reports no existing backup");

  result = await call(request("/api/state", "PUT", { salt: "bad", ciphertext: "short", expectedUpdatedAt: null }, { token }));
  assert.equal(result.response.status, 400, "invalid encrypted envelopes are rejected");

  const envelope = { salt: "a".repeat(32), ciphertext: "c".repeat(48), expectedUpdatedAt: null };
  result = await call(request("/api/state", "PUT", envelope, { token }));
  assert.equal(result.response.status, 200, "first encrypted backup can be created");
  const firstUpdatedAt = result.json.updatedAt;

  result = await call(request("/api/state", "PUT", envelope, { token }));
  assert.equal(result.response.status, 409, "stale first-upload attempts cannot overwrite existing state");

  result = await call(request("/api/state", "PUT", { ...envelope, expectedUpdatedAt: firstUpdatedAt }, { token }));
  assert.equal(result.response.status, 200, "matching optimistic-concurrency version can be updated");

  result = await call(request("/api/state", "GET", undefined, { token }));
  assert.equal(result.json.state.ciphertext, envelope.ciphertext, "authenticated read returns stored ciphertext");

  const rateIp = "198.51.100.24";
  for (let i = 0; i < 8; i++) {
    result = await call(request("/auth/login", "POST", { password: "wrong-again" }, { ip: rateIp }));
    assert.equal(result.response.status, 401, "failed login is counted");
  }
  result = await call(request("/auth/login", "POST", { password: env.FITNESS_LOGIN_PASSWORD }, { ip: rateIp }));
  assert.equal(result.response.status, 429, "rate limit blocks further login attempts");

  result = await call(request("/auth/login", "POST", "{"));
  assert.equal(result.response.status, 400, "malformed JSON is rejected");

  console.log("PASS Worker health and CORS");
  console.log("PASS login, token authorization and cache controls");
  console.log("PASS encrypted backup validation and optimistic concurrency");
  console.log("PASS failed-login rate limiting and malformed request handling");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
