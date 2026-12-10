// Functional test of the coach channel against an in-memory D1 stand-in.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const os = require("node:os");

(async () => {
  const src = fs.readFileSync("fitness-sync/src/index.js", "utf8");
  const tmp = path.join(os.tmpdir(), "fitness-worker-" + process.pid + ".mjs");
  fs.writeFileSync(tmp, src);
  const worker = (await import("file://" + tmp)).default;
  const coach = new Map(), attempts = [];
  const DB = { prepare(sql) { let args = []; const st = {
    bind(...a) { args = a; return st; },
    async first() {
      if (sql.startsWith("SELECT body")) { const r = coach.get(args[0]); return r || null; }
      if (sql.startsWith("SELECT COUNT")) return { n: attempts.filter(x => x.ip === args[0] && x.t > args[1]).length };
      return null;
    },
    async run() {
      if (sql.startsWith("INSERT INTO coach_records")) coach.set(args[0], { body: args[1], updated_at: args[2] });
      else if (sql.startsWith("INSERT INTO auth_attempts")) attempts.push({ ip: args[0], t: args[1] });
      return { meta: { changes: 1 } };
    } }; return st; } };
  const env = { DB, SESSION_SECRET: "s".repeat(40), FITNESS_LOGIN_PASSWORD: "p".repeat(24),
    COACH_APP_TOKEN: "a".repeat(40), COACH_AGENT_TOKEN: "g".repeat(40) };
  const call = (p, { method = "GET", token, origin, body } = {}) => worker.fetch(new Request("https://w.example" + p, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { ...(token ? { Authorization: "Bearer " + token } : {}), ...(origin ? { Origin: origin } : {}), "Content-Type": "application/json" }
  }), env);
  const O = "https://rachitkaura.github.io";

  let r = await call("/coach/summary", { method: "PUT", origin: O, token: env.COACH_AGENT_TOKEN, body: { schema: "fitness-os-coach-summary/1", date: "2026-12-10" } });
  assert.equal(r.status, 401, "agent token cannot write the app summary");
  r = await call("/coach/summary", { method: "PUT", origin: O, token: env.COACH_APP_TOKEN, body: { schema: "fitness-os-coach-summary/1", date: "2026-12-10", sufficient: true } });
  assert.equal(r.status, 200, "app uploads summary");
  r = await call("/coach/summary", { method: "PUT", origin: "https://evil.example", token: env.COACH_APP_TOKEN, body: {} });
  assert.equal(r.status, 403, "foreign origin rejected");
  r = await call("/coach/agent/summary", { token: env.COACH_APP_TOKEN });
  assert.equal(r.status, 401, "app token cannot read via agent route");
  r = await call("/coach/agent/summary", { token: env.COACH_AGENT_TOKEN });
  const got = await r.json();
  assert.equal(got.summary.date, "2026-12-10", "agent reads latest summary");
  r = await call("/coach/agent/plan", { method: "PUT", token: env.COACH_AGENT_TOKEN, body: { schema: "nope" } });
  assert.equal(r.status, 400, "invalid plan rejected");
  r = await call("/coach/agent/plan", { method: "PUT", token: env.COACH_AGENT_TOKEN, body: { schema: "fitness-os-coach-plan/1", forDate: "2026-12-11", basedOn: "2026-12-10", headline: "ok" } });
  assert.equal(r.status, 200, "agent writes plan");
  r = await call("/coach/plan", { origin: O, token: env.COACH_APP_TOKEN });
  assert.equal((await r.json()).plan.forDate, "2026-12-11", "app reads plan");
  r = await call("/coach/summary", { method: "PUT", origin: O, token: env.COACH_APP_TOKEN, body: { schema: "fitness-os-coach-summary/1", date: "2026-12-11", pad: "x".repeat(60000) } });
  assert.equal(r.status, 400, "oversized summary rejected");
  assert.equal(coach.size, 2, "storage holds exactly two records");
  for (let i = 0; i < 9; i++) await call("/coach/agent/summary", { token: "wrong".repeat(10) });
  r = await call("/coach/agent/summary", { token: env.COACH_AGENT_TOKEN });
  assert.equal(r.status, 429, "repeated bad agent tokens are rate limited");
  fs.unlinkSync(tmp);
  console.log("PASS Coach channel functional flow: scoped tokens, origin, validation, two records, rate limit");
})().catch(e => { console.error(e); process.exit(1); });
