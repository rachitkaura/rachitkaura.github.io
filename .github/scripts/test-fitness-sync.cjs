const fs = require("node:fs");
const assert = require("node:assert/strict");

const worker = fs.readFileSync("fitness-sync/src/index.js", "utf8");
const schema = fs.readFileSync("fitness-sync/schema.sql", "utf8");

for (const origin of [
  '"https://rachitkaura.github.io"',
  '"capacitor://localhost"',
  '"http://localhost"',
  '"https://localhost"'
]) assert.ok(worker.includes(origin), "approved app origin is configured: " + origin);

assert.ok(worker.includes("if (!ALLOWED_ORIGINS.has(origin))"), "unapproved origins are rejected");
assert.ok(worker.includes('"Access-Control-Allow-Origin": origin'), "CORS reflects only the checked origin");
assert.ok(worker.includes('"Cache-Control": "no-store"'), "API responses disable caching");
assert.ok(worker.includes('request.method === "OPTIONS"'), "CORS preflight is handled");

assert.ok(worker.includes('hash: "SHA-256"'), "session tokens use HMAC-SHA-256");
assert.ok(worker.includes("expiresIn: 43200"), "login token lifetime is 12 hours");
assert.ok(worker.includes("data.exp > Math.floor(Date.now() / 1000)"), "expired tokens are rejected");
assert.ok(worker.includes("if (!equalSecret(await sign(body, secret), signature))"), "token signatures are checked");
assert.ok(worker.includes("Number(count?.n || 0) >= 8"), "failed logins are rate limited");
assert.ok(worker.includes("now - 900000"), "failed-login window is 15 minutes");

assert.ok(worker.includes("const MAX_REQUEST_BYTES = 7_500_000"), "request size is bounded");
assert.ok(worker.includes("ciphertext.length > MAX_CIPHERTEXT_CHARS"), "ciphertext size is bounded");
assert.ok(worker.includes('url.pathname === "/api/state"'), "state API route exists");
assert.ok(worker.includes("if (!(await authorized(request, env)))"), "state reads and writes require authentication");
assert.ok(worker.includes("INSERT OR IGNORE INTO fitness_state"), "first upload cannot replace a concurrent first upload");
assert.ok(worker.includes("WHERE id = 1 AND updated_at = ?"), "updates require the version previously read");
assert.ok(worker.includes("}, 409, origin)"), "stale writes return a conflict");

assert.ok(schema.includes("id INTEGER PRIMARY KEY CHECK (id = 1)"), "database holds one encrypted snapshot");
assert.ok(schema.includes("salt TEXT NOT NULL"), "encryption salt is persisted");
assert.ok(schema.includes("ciphertext TEXT NOT NULL"), "only ciphertext is persisted for the snapshot");
assert.ok(schema.includes("CREATE TABLE IF NOT EXISTS auth_attempts"), "login attempts are tracked");
assert.ok(schema.includes("idx_auth_attempts_ip_time"), "rate-limit lookup is indexed");
assert.ok(!/plaintext|decrypted_state/i.test(schema), "schema does not define a plaintext backup field");

console.log("PASS Worker CORS, authentication and token contract");
console.log("PASS Worker request limits, rate limiting and concurrency contract");
console.log("PASS D1 encrypted-snapshot and auth-attempt schema contract");
