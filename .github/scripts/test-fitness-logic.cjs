const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const html = fs.readFileSync("fitness/index.html", "utf8");

// Exercise the exact production duplicate-normalization functions.
const dedupeStart = html.indexOf("function workoutRecordScore(");
const dedupeEnd = html.indexOf("function load()", dedupeStart);
assert.ok(dedupeStart >= 0 && dedupeEnd > dedupeStart, "workout normalization functions exist");
const dataContext = {};
vm.runInNewContext(html.slice(dedupeStart, dedupeEnd), dataContext);
const { dedupeWorkoutRecords, workoutRecordScore } = dataContext;

const fuller = {
  date: "2026-12-08", type: "Upper A",
  exercises: [{ name: "Chest press", sets: [{ weight: "95", reps: "12" }, { weight: "95", reps: "10" }] }],
  notes: "Felt good"
};
const sparse = {
  date: "2026-12-08", type: "Upper A",
  exercises: [{ name: "Chest press", sets: [{ weight: "", reps: "" }] }],
  notes: ""
};
const otherType = { date: "2026-12-08", type: "Upper B", exercises: [], notes: "Recovery" };
const nextDay = { date: "2026-12-09", type: "Upper A", exercises: [], notes: "Session" };
const input = [sparse, otherType, fuller, nextDay];
const cleaned = dedupeWorkoutRecords(input);
assert.equal(cleaned.length, 3, "same date and workout type collapses to one record");
assert.ok(cleaned.includes(fuller), "most complete duplicate is retained");
assert.ok(cleaned.includes(otherType), "different workout types are retained");
assert.ok(cleaned.includes(nextDay), "different dates are retained");
assert.equal(input.length, 4, "dedupe does not mutate the source array");
assert.ok(workoutRecordScore(fuller) > workoutRecordScore(sparse), "completeness score ranks filled sessions higher");

// Exercise the actual timer functions with a deterministic clock and fake interval.
const timerStart = html.indexOf("/* Reliable rest timer:");
const timerEndMarker = "\\npaintRest();";
const timerEnd = html.indexOf(timerEndMarker, timerStart);
assert.ok(timerStart >= 0 && timerEnd > timerStart, "timer implementation exists");
const timerSource = html.slice(timerStart, timerEnd + timerEndMarker.length);
let now = 1_000_000;
let intervalFn = null;
let vibrated = false;
const elements = new Map();
const document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, { textContent: "", disabled: false, style: {}, onclick: null });
    return elements.get(id);
  },
  addEventListener() {}
};
class FakeDate extends Date { static now() { return now; } }
const timerContext = {
  Date: FakeDate,
  document,
  navigator: { vibrate() { vibrated = true; } },
  setInterval(fn) { intervalFn = fn; return 7; },
  clearInterval() { intervalFn = null; },
  toast(message) { timerContext.lastToast = message; }
};
vm.runInNewContext(timerSource, timerContext);

timerContext.startRest(60);
assert.equal(elements.get("restClock").textContent, "01:00", "start displays the selected duration");
now += 30_000;
timerContext.tickRest();
assert.equal(elements.get("restClock").textContent, "00:30", "countdown follows elapsed wall-clock time");
timerContext.pauseRest();
assert.equal(elements.get("restMode").textContent, "PAUSED", "pause state is reflected");
now += 10_000;
timerContext.resumeRest();
now += 30_000;
timerContext.tickRest();
assert.equal(elements.get("restClock").textContent, "00:00", "timer reaches zero after remaining duration");
assert.equal(elements.get("restMode").textContent, "DONE", "completion state is reflected");
assert.match(timerContext.lastToast, /Rest complete/, "completion notification is emitted");
assert.equal(vibrated, true, "completion vibration is requested where supported");

timerContext.startRest(120);
timerContext.resetRest();
assert.equal(elements.get("restClock").textContent, "02:00", "reset restores the selected duration");
timerContext.stopRest();
assert.equal(elements.get("restClock").textContent, "01:30", "stop returns to the 90-second ready state");

console.log("PASS workout duplicate normalization");
console.log("PASS timer start, elapsed time, pause, resume, completion, reset and stop");
