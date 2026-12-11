// Exercise demos v2 (demos.js) and the Coach tab's next-session date (app.js).
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

/* ---------- demos.js ---------- */
let reduced = false;
const ctx = { window: {}, matchMedia: () => ({ matches: reduced }), String, Number, Object, Math };
ctx.window.matchMedia = ctx.matchMedia;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("fitness/demos.js", "utf8"), ctx, { filename: "fitness/demos.js" });
const D = ctx.window.FitnessDemos;
assert.ok(D && typeof D.svg === "function", "demo API exposed");

const ids = s => [...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const a = D.svg("Seated chest press", { tempo: true }), b = D.svg("Lat pulldown", { tempo: true });
for (const s of [a, b]) {
  for (const ref of s.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids(s).includes(ref[1]), "every url(#id) resolves inside its own SVG: " + ref[1]);
}
assert.equal(ids(a).filter(id => ids(b).includes(id)).length, 0, "gradient and filter ids are unique per SVG, so a hidden screen never breaks another demo");
assert.match(a, /<animateTransform/, "the figure animates");
assert.match(a, /opacity="\.14"/, "end-position ghost shows the range of motion");
assert.match(a, /PRESS · BREATHE OUT/, "tempo strip names the working phase with a breathing cue");
assert.match(a, /HOLD/); assert.match(a, /RETURN SLOWLY · BREATHE IN/);
assert.match(a, /viewBox="0 0 160 176"/, "tempo strip extends the viewBox");
assert.match(a, /class="demo-svg demo-press tempo"/);

const plain = D.svg("Seated chest press");
assert.doesNotMatch(plain, /BREATHE/, "no tempo strip unless asked");
assert.match(plain, /viewBox="0 0 160 160"/);

const mini = D.svg("Seated chest press", { size: 40, still: true });
assert.doesNotMatch(mini, /opacity="\.14"/, "small thumbnails skip the ghost");
assert.doesNotMatch(mini, /<animate/, "still thumbnails do not animate");

assert.doesNotMatch(D.svg("Easy conditioning", { tempo: true }), /opacity="\.14"|BREATHE/, "walking has no ghost or rep tempo");

reduced = true;
const calm = D.svg("Lateral raise", { tempo: true });
assert.doesNotMatch(calm, /<animate/, "reduced motion: nothing animates");
assert.match(calm, /RAISE · HOLD · RETURN/, "reduced motion: tempo shown as static text");
reduced = false;

for (const k of D.kinds) {
  const s = D.svg(k, { tempo: true });
  assert.ok(s.startsWith("<svg") && s.endsWith("</svg>"), "renders " + k);
  assert.equal((s.match(/<g\b/g) || []).length, (s.match(/<\/g>/g) || []).length, "balanced groups in " + k);
}
console.log("PASS demos v2: unique ids, ghost, tempo strip, reduced motion, every kind renders");

/* ---------- app.js nextStrengthDate ---------- */
const app = fs.readFileSync("fitness/app.js", "utf8");
const fnSrc = app.match(/ function nextStrengthDate\(date\)\{[\s\S]*?\n \}/);
assert.ok(fnSrc, "nextStrengthDate present");
const WEEK_PLAN = ["Upper A", "Easy conditioning", "Upper B", "Easy conditioning", "Upper C", "Recovery", "Recovery"];
const c2 = {
  templates: { "Upper A": [], "Upper B": [], "Upper C": [] },
  db: { workouts: [] },
  iso: d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"),
  Date, String
};
c2.addDays = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return c2.iso(d); };
c2.plannedType = s => WEEK_PLAN[(new Date(s + "T12:00:00").getDay() + 6) % 7];
vm.createContext(c2);
vm.runInContext(fnSrc[0] + "; this.nextStrengthDate = nextStrengthDate;", c2);
const FRI = "2026-12-11", MON = "2026-12-14", WED = "2026-12-09", THU = "2026-12-10";
assert.equal(c2.nextStrengthDate(FRI), FRI, "today's planned strength session is next until it is logged");
c2.db.workouts.push({ date: FRI, type: "Upper C" });
assert.equal(c2.nextStrengthDate(FRI), MON, "once today's session is logged, the next strength day is next");
assert.equal(c2.nextStrengthDate(THU), FRI, "a conditioning day points to the next strength day");
assert.equal(c2.nextStrengthDate(WED), WED, "Wednesday is a strength day");
console.log("PASS Coach tab: next session counts today until it is logged");
