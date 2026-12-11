// Meal photo queue: app uploads, agent estimates (image erased), app reads and acknowledges.
const fs = require("node:fs"), path = require("node:path"), os = require("node:os"), assert = require("node:assert/strict");
(async () => {
  const tmp = path.join(os.tmpdir(), "fitness-worker-photo-" + process.pid + ".mjs");
  fs.writeFileSync(tmp, fs.readFileSync("fitness-sync/src/index.js", "utf8"));
  const worker = (await import("file://" + tmp)).default;
  const coach = new Map(), photos = new Map();
  const DB = { prepare(sql) { let a = []; const st = {
    bind(...x) { a = x; return st; },
    async first() {
      if (sql.startsWith("SELECT body")) return coach.get(a[0]) || null;
      if (sql.startsWith("SELECT COUNT(*) AS n FROM auth")) return { n: 0 };
      if (sql.startsWith("SELECT COUNT(*) AS n FROM food_photos")) return { n: [...photos.values()].filter(p => p.result === null).length };
      return null;
    },
    async all() {
      if (sql.includes("WHERE result IS NULL")) return { results: [...photos.values()].filter(p => p.result === null) };
      return { results: [...photos.values()] };
    },
    async run() {
      if (sql.startsWith("INSERT INTO coach_records")) coach.set(a[0], { body: a[1], updated_at: a[2] });
      else if (sql.startsWith("INSERT OR REPLACE INTO food_photos")) photos.set(a[0], { id: a[0], date: a[1], note: a[2], image: a[3], result: null, created_at: a[4], done_at: null });
      else if (sql.startsWith("UPDATE food_photos")) { const p = photos.get(a[2]); if (!p || p.result !== null) return { meta: { changes: 0 } }; p.result = a[0]; p.image = ""; p.done_at = a[1]; }
      else if (sql.startsWith("DELETE FROM food_photos WHERE id")) photos.delete(a[0]);
      return { meta: { changes: 1 } };
    } }; return st; } };
  const env = { DB, SESSION_SECRET: "s".repeat(40), FITNESS_LOGIN_PASSWORD: "p".repeat(24) };
  const O = "https://rachitkaura.github.io";
  const call = (p, { method = "GET", token, origin, body } = {}) => worker.fetch(new Request("https://w.example" + p, { method, body: body ? JSON.stringify(body) : undefined,
    headers: { ...(token ? { Authorization: "Bearer " + token } : {}), ...(origin ? { Origin: origin } : {}), "Content-Type": "application/json" } }), env);
  const login = await (await call("/auth/login", { method: "POST", origin: O, body: { password: env.FITNESS_LOGIN_PASSWORD } })).json();
  const keys = await (await call("/coach/pair", { method: "POST", origin: O, token: login.token })).json();
  const img = "A".repeat(5000);
  let r = await call("/coach/photo", { method: "PUT", origin: O, token: keys.agentToken, body: { id: "meal-12345678", date: "2026-12-10", imageBase64: img } });
  assert.equal(r.status, 401, "agent key cannot upload photos");
  r = await call("/coach/photo", { method: "PUT", origin: O, token: keys.appToken, body: { id: "meal-12345678", date: "2026-12-10", note: "big plate", imageBase64: img } });
  assert.equal(r.status, 200, "app uploads a photo");
  r = await call("/coach/agent/photos", { token: keys.appToken });
  assert.equal(r.status, 401, "app key cannot read the agent queue");
  const q = await (await call("/coach/agent/photos", { token: keys.agentToken })).json();
  assert.equal(q.photos.length, 1); assert.equal(q.photos[0].imageBase64.length, 5000);
  r = await call("/coach/agent/estimate", { method: "PUT", token: keys.agentToken, body: { id: "meal-12345678", result: { items: [{ name: "Chicken rice bowl", kcal: 650 }], total: { kcal: 650 } } } });
  assert.equal(r.status, 200, "agent stores an estimate");
  assert.equal(photos.get("meal-12345678").image, "", "the image is erased once estimated");
  r = await call("/coach/agent/estimate", { method: "PUT", token: keys.agentToken, body: { id: "meal-12345678", result: { items: [] } } });
  assert.equal(r.status, 404, "a photo is estimated only once");
  const e = await (await call("/coach/estimates", { origin: O, token: keys.appToken })).json();
  assert.equal(e.photos[0].result.total.kcal, 650, "app reads the estimate");
  await call("/coach/estimates/ack", { method: "POST", origin: O, token: keys.appToken, body: { ids: ["meal-12345678"] } });
  assert.equal(photos.size, 0, "acknowledged rows are deleted");
  for (let i = 0; i < 10; i++) await call("/coach/photo", { method: "PUT", origin: O, token: keys.appToken, body: { id: "meal-0000000" + i, date: "2026-12-10", imageBase64: img } });
  r = await call("/coach/photo", { method: "PUT", origin: O, token: keys.appToken, body: { id: "meal-overflow1", date: "2026-12-10", imageBase64: img } });
  assert.equal(r.status, 429, "pending queue is capped");
  fs.unlinkSync(tmp);
  console.log("PASS meal photo queue: scoped keys, erase-on-estimate, ack delete, pending cap");
})().catch(e => { console.error(e); process.exit(1); });
