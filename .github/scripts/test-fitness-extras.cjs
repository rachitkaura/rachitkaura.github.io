// Off-plan food parsing and daily totals (extras.js).
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");
const store = {};
const ctx = { window: {}, document: { readyState: "loading", addEventListener() {} }, console, Date, Math, JSON, Number, String, Object, Array, setTimeout: () => 0,
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, today: () => "2026-12-10" };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("fitness/extras.js", "utf8"), ctx);
const X = ctx.window.FitnessOSExtras;
const per100 = X.fromOFF({ product_name: "Yogurt", serving_quantity: 175, serving_size: "175 g", nutriments: { "energy-kcal_100g": 57, proteins_100g: 11 } }, "1");
assert.equal(per100.kcal, 100); assert.equal(per100.protein, 19.3); assert.equal(per100.unit, "175 g");
const serving = X.fromOFF({ product_name: "Bar", nutriments: { "energy-kcal_serving": 200, proteins_serving: 6 } }, "2");
assert.equal(serving.kcal, 200); assert.equal(serving.protein, 6);
const plain = X.fromOFF({ product_name: "Rice", nutriments: { "energy-kcal_100g": 130 } }, "3");
assert.equal(plain.unit, "100 g", "falls back to per-100 g when no serving size");
store.fitnessOS_extra_foods_v1 = JSON.stringify({ "2026-12-10": [{ kcal: 100, protein: 20, servings: 2 }, { kcal: 50, protein: 1 }] });
const t = X.extraTotals("2026-12-10");
assert.equal(t.k, 250); assert.equal(t.p, 41); assert.equal(t.n, 2);
console.log("PASS off-plan food parsing and daily totals");
