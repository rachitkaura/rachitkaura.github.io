// Health Connect merge, reminder skipping and BP-week averaging (device.js).
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const src = fs.readFileSync("fitness/device.js", "utf8");
const T = "2026-12-10", Y = "2026-12-09";
const store = {};
const ctx = {
  window: { addEventListener() {} }, document: { readyState: "complete", addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, createElement() { return { style: {}, set textContent(v) {} }; }, head: { appendChild() {} }, getElementById() { return null; } },
  navigator: {}, location: { protocol: "http:" }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  console, Date, Math, JSON, Number, String, Object, Array, Set, Blob: class { constructor(p) { this.p = p; } }, setTimeout: () => 0, clearTimeout() {},
  KEY: "fitnessOS_v1", today: () => T, validISODate: s => /^\d{4}-\d{2}-\d{2}$/.test(s),
  dedupeDailyRecords: r => r.slice().sort((a, b) => a.date.localeCompare(b.date)), persist() {},
  getNutritionState: () => ({}), nutritionPlan: Array.from({ length: 7 }, () => ({ meals: [[], [], [], []] })), nutritionMealKey: (d, a, b) => `m_${d}_${a}_${b}`,
  db: { profile: {}, daily: [{ date: Y, weight: 230 }], workouts: [] }
};
ctx.window.Capacitor = undefined;
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: "fitness/device.js" });
const D = ctx.window.FitnessOSDevice;
assert.ok(D, "device API exposed");

let n = D.mergeHealthDays([{ date: Y, steps: 9000, weightLb: 228, sleepHours: 7.25, restingHeartRate: 60 }, { date: "2999-01-01", steps: 1 }]);
const y = ctx.db.daily.find(x => x.date === Y);
assert.equal(y.weight, 230, "a manually entered value is never overwritten");
assert.equal(y.steps, 9000); assert.equal(y.sleep, 7.25); assert.equal(y.rhr, 60);
assert.ok(!ctx.db.daily.some(x => x.date === "2999-01-01"), "future days are ignored");
assert.equal(n, 3);
assert.equal(D.mergeHealthDays([{ date: Y, steps: 9500 }]), 1, "synced values keep updating");
assert.equal(D.mergeHealthDays([{ date: Y, steps: 9500 }]), 0, "unchanged values are not rewritten");
assert.equal(D.mergeHealthDays([{ date: Y, restingHeartRate: 400 }]), 0, "out-of-range readings are dropped");
console.log("PASS Health Connect merge never overwrites manual entries");

const row = { date: Y, steps: 15000, sources: [
  { package: "com.samsung.health", steps: 14000, sleepHours: 5, weightLb: 240 },
  { package: "com.fitbit.FitbitMobile", steps: 9100, sleepHours: 7.5, restingHeartRate: 58 }
] };
let v = D.pickValues(row, "google-first");
assert.equal(v.steps, 9100, "Google Health steps win over other apps");
assert.equal(v.sleepHours, 7.5);
assert.equal(v.weightLb, 240, "missing Google Health values fall back to other apps");
v = D.pickValues(row, "google-only");
assert.equal(v.weightLb, undefined, "Google-only ignores other apps");
v = D.pickValues(row, "any");
assert.equal(v.steps, 15000, "any-app mode uses Health Connect's de-duplicated total");
console.log("PASS Google Health is preferred as the data source");

store.fos_reminders_v1 = JSON.stringify({ enabled: true });
ctx.db.daily.push({ date: T, sleep: 7 });
const morning = new Date(T + "T06:00:00");
const kinds = D.reminderPlan(morning).filter(r => r.extra.date === T).map(r => r.extra.k);
assert.ok(!kinds.includes("checkin"), "check-in reminder is skipped once logged");
assert.ok(kinds.includes("workout"), "Thursday conditioning reminder is scheduled");
assert.ok(D.reminderPlan(morning).every(r => r.id >= 20000 && r.id < 20100), "reminder ids stay in their own range");
console.log("PASS reminders skip completed items");
{
  const bedPlan = d => ({ bed: "22:30", label: "10:30 PM", shift: d === T ? 20 : 0, avg: 6.4, wake: "06:30", target: 7.5, why: "" });
  ctx.window.FitnessOSApp = { bedPlan, sessionTypeFor: () => "Upper C" };
  store.fos_reminders_v1 = JSON.stringify({ enabled: true, winddown: { on: true, lead: 60, lightsOut: true } });
  const tonight = D.reminderPlan(morning).filter(r => r.extra.date === T);
  const wd = tonight.find(r => r.extra.k === "winddown"), lo = tonight.find(r => r.extra.k === "lightsout");
  assert.ok(wd && lo, "wind-down and lights-out are both scheduled");
  assert.equal(wd.at.getHours() * 60 + wd.at.getMinutes(), 21 * 60 + 30, "wind-down fires the chosen lead time before bed");
  assert.equal(lo.at.getHours() * 60 + lo.at.getMinutes(), 22 * 60 + 30, "lights-out fires at bedtime");
  assert.match(wd.body, /20 min earlier/, "a short-sleep streak moves bed earlier and says why");
  assert.match(wd.body, /Upper C tomorrow/, "wind-down mentions tomorrow's session");
  assert.equal(new Set(D.reminderPlan(morning).map(r => r.id)).size, D.reminderPlan(morning).length, "reminder ids are unique");
  store.fos_reminders_v1 = JSON.stringify({ enabled: true, winddown: { on: true, lightsOut: false } });
  assert.ok(!D.reminderPlan(morning).some(r => r.extra.k === "lightsout"), "lights-out can be turned off");
  delete ctx.window.FitnessOSApp;
  console.log("PASS bedtime reminders: lead time, lights-out, catch-up and tomorrow's plan");
}

const week = { start: "2026-12-01", readings: [] };
for (let i = 0; i < 7; i++) for (const slot of ["am", "pm"]) for (const k of [1, 2])
  week.readings.push({ date: "2026-12-0" + (1 + i), slot, n: k, sys: i === 0 ? 170 : 130, dia: 80 });
const s = D.bpStats(week);
assert.equal(s.all.length, 28);
assert.equal(s.overall.n, 24, "day 1 is excluded from the average");
assert.equal(s.overall.sys, 130);
assert.ok(D.bpReportText(week).includes("130/80"), "report shows the average");
console.log("PASS BP week excludes day 1 and reports averages");
