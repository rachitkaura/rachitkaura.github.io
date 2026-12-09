const fs = require("node:fs");
const assert = require("node:assert/strict");

const html = fs.readFileSync("fitness/index.html", "utf8");

// Run the production duplicate-normalization functions against representative records.
const dedupeStart = html.indexOf("function workoutRecordScore(");
const dedupeEnd = html.indexOf("function load()", dedupeStart);
assert.ok(dedupeStart >= 0 && dedupeEnd > dedupeStart, "workout normalization functions exist");
const data = new Function(html.slice(dedupeStart, dedupeEnd) + "; return { dedupeWorkoutRecords, workoutRecordScore };")();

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
const cleaned = data.dedupeWorkoutRecords(input);
assert.equal(cleaned.length, 3, "same date and workout type collapses to one record");
assert.ok(cleaned.includes(fuller), "most complete duplicate is retained");
assert.ok(cleaned.includes(otherType), "different workout types are retained");
assert.ok(cleaned.includes(nextDay), "different dates are retained");
assert.equal(input.length, 4, "dedupe does not mutate the source array");
assert.ok(data.workoutRecordScore(fuller) > data.workoutRecordScore(sparse), "completeness score ranks filled sessions higher");

// Exercise the real timer implementation with a deterministic clock and DOM stubs.
const timerStart = html.indexOf("/* Reliable rest timer:");
const timerEndMarker = "\npaintRest();";
const timerEnd = html.indexOf(timerEndMarker, timerStart);
assert.ok(timerStart >= 0 && timerEnd > timerStart, "timer implementation exists");
const timerSource = html.slice(timerStart, timerEnd + timerEndMarker.length);
let now = 1_000_000;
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
const timer = new Function(
  "document", "navigator", "setInterval", "clearInterval", "toast", "Date",
  timerSource + "; return { startRest, pauseRest, resumeRest, resetRest, stopRest, tickRest };"
)(
  document,
  { vibrate() { vibrated = true; } },
  () => 7,
  () => {},
  message => { timer.lastToast = message; },
  FakeDate
);

timer.startRest(60);
assert.equal(elements.get("restClock").textContent, "01:00", "start displays the selected duration");
now += 30_000;
timer.tickRest();
assert.equal(elements.get("restClock").textContent, "00:30", "countdown follows elapsed wall-clock time");
timer.pauseRest();
assert.equal(elements.get("restMode").textContent, "PAUSED", "pause state is reflected");
now += 10_000;
timer.resumeRest();
now += 30_000;
timer.tickRest();
assert.equal(elements.get("restClock").textContent, "00:00", "timer reaches zero after remaining duration");
assert.equal(elements.get("restMode").textContent, "DONE", "completion state is reflected");
assert.match(timer.lastToast, /Rest complete/, "completion notification is emitted");
assert.equal(vibrated, true, "completion vibration is requested where supported");

timer.startRest(120);
timer.resetRest();
assert.equal(elements.get("restClock").textContent, "02:00", "reset restores the selected duration");
timer.stopRest();
assert.equal(elements.get("restClock").textContent, "01:30", "stop returns to the 90-second ready state");

console.log("PASS workout duplicate normalization");
console.log("PASS timer start, elapsed time, pause, resume, completion, reset and stop");
