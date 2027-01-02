const fs = require("node:fs");
const assert = require("node:assert/strict");

const html = fs.readFileSync("fitness/index.html", "utf8");

// Run the production duplicate-normalization functions against representative records.
const dedupeStart = html.indexOf("function workoutRecordScore(");
const dedupeEnd = html.indexOf("function load()", dedupeStart);
assert.ok(dedupeStart >= 0 && dedupeEnd > dedupeStart, "workout normalization functions exist");
const data = new Function(html.slice(dedupeStart, dedupeEnd) + "; return { dedupeWorkoutRecords, dedupeDailyRecords, isCheckinRecord, workoutRecordScore };")();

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

const dailyMerged = data.dedupeDailyRecords([
  { date: "2026-12-07", weight: 230, sleep: 7, protein: 180 },
  { date: "2026-12-08", weight: 229, sleep: null, notes: "" },
  { date: "2026-12-07", waist: 42.5, sleep: 6.5 },
  { date: "2026-12-08", rhr: 72 }
]);
assert.equal(dailyMerged.length, 2, "daily check-ins are unique by date");
assert.deepEqual(JSON.parse(JSON.stringify(dailyMerged[0])), {
  date: "2026-12-07", weight: 230, sleep: 6.5, protein: 180, waist: 42.5
}, "duplicate daily records merge nonblank measurements without losing fields");
assert.equal(dailyMerged[1].weight, 229, "daily records remain sorted chronologically");
assert.equal(data.isCheckinRecord({ date: "2026-12-09", calories: 700, protein: 50, nutritionAuto: true }), false, "meal-generated totals do not masquerade as a daily check-in");
assert.equal(data.isCheckinRecord({ date: "2026-12-09", sleep: 7 }), true, "a logged daily metric counts as a check-in");


const weeklyMatchStart = html.indexOf("k.match(/^m_");
const weeklyMatchEnd = html.indexOf(");", weeklyMatchStart);
assert.ok(weeklyMatchStart >= 0 && weeklyMatchEnd > weeklyMatchStart, "weekly review extracts meal dates from nutrition keys");
const weeklyRegexLiteral = html.slice(html.indexOf("(", weeklyMatchStart) + 1, weeklyMatchEnd);
const weeklyMealDateRegex = new Function("return " + weeklyRegexLiteral)();
assert.equal("m_2026-12-09_0_0".match(weeklyMealDateRegex)[1], "2026-12-09", "weekly adherence recognizes saved meal ticks");

const dateStart = html.indexOf("function validISODate(");
const dateEnd = html.indexOf("function latest(", dateStart);
assert.ok(dateStart >= 0 && dateEnd > dateStart, "date validation helper exists");
const validISODate = new Function(html.slice(dateStart, dateEnd) + "; return validISODate;")();
assert.equal(validISODate("2026-12-09"), true, "valid ISO dates are accepted");
assert.equal(validISODate("2024-02-29"), true, "valid leap days are accepted");
assert.equal(validISODate("2026-02-31"), false, "impossible calendar dates are rejected");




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

// Adaptive progression must use recorded reps-in-reserve, not reps alone.
assert.ok(html.includes('data-rir="'), "workout sets expose an RIR field");
assert.ok(html.includes("rir:document.querySelector"), "saved workout sets preserve RIR values");
assert.ok(html.includes("Number(z.rir)>=3"), "progression requires at least three reps in reserve");
assert.ok(html.includes("Record RIR before increasing"), "legacy sessions without RIR cannot trigger an increase recommendation");
console.log("PASS adaptive progression requires logged RIR");

assert.ok(html.includes('id="quickSteps"'), "dashboard includes a quick steps field");
assert.ok(html.includes("quickSteps:'steps'"), "dashboard reloads saved steps");
assert.ok(html.includes("quickSteps:'dSteps'"), "dashboard saves steps into the existing daily record");
console.log("PASS dashboard movement logging preserves daily steps");


