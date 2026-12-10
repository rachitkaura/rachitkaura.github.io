const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync("fitness/enhancements.js", "utf8");
const context = {
  window: {},
  document: { readyState: "loading", addEventListener() {}, createElement() { return {}; }, head: { appendChild() {} } },
  console,
  Date,
  Math,
  Set,
  nutritionPlan: Array.from({ length: 7 }, () => ({ meals: Array.from({ length: 4 }, () => []) })),
  nutritionMealKey: (date, day, index) => `m_${date}_${day}_${index}`,
  db: { profile: { arise: { xp: 0, claimed: {}, weeklyClaims: {}, achievements: [] } } },
  KEY: "fitnessOS_db",
  localStorage: { setItem() {} }
};
vm.createContext(context);
vm.runInContext(source, context, { filename: "fitness/enhancements.js" });
const api = context.window.FitnessOSArise;
assert.ok(api, "ARISE enhancement API is exposed");
assert.equal(api.rankForXP(0)[0], "E", "new hunters start at E rank");
assert.equal(api.rankForXP(499)[0], "E", "E rank holds below 500 XP");
assert.equal(api.rankForXP(500)[0], "D", "D rank unlocks at 500 XP");
assert.equal(api.rankForXP(1500)[0], "C", "C rank unlocks at 1,500 XP");
assert.equal(api.rankForXP(3500)[0], "B", "B rank unlocks at 3,500 XP");
assert.equal(api.rankForXP(7000)[0], "A", "A rank unlocks at 7,000 XP");
assert.equal(api.rankForXP(12000)[0], "S", "S rank unlocks at 12,000 XP");

const sparseMeals = { "m_2026-12-09_0_0": true, "m_2026-12-09_0_3": true };
assert.equal(api.mealCompletionBits(sparseMeals, 0, "2026-12-09"), 9,
  "meal completion mask preserves the actual checked meal positions, including gaps");

const foodQuest = api.questDefs({
  checkin: false, workout: false, movement: false, meals: 2,
  mealBits: 9, posture: false, day: 1
});
// Legacy releases stored the completed food quest as boolean true, representing all four meals.
context.db.profile.arise.xp = 32;
context.db.profile.arise.claimed["2026-12-08"] = { food: true };
assert.equal(api.awardCompleted({ date: "2026-12-08", mealBits: 0 }, api.questDefs({
  checkin: false, workout: false, movement: false, meals: 0,
  mealBits: 0, posture: false, day: 1
})), -32, "legacy all-meals claim is reconciled as four meal blocks when unchecked");
assert.equal(context.db.profile.arise.xp, 0, "legacy 32 XP food reward is fully reversed");
assert.equal(context.db.profile.arise.claimed["2026-12-08"].food, 0, "legacy claim is migrated to an empty meal bitmask");
context.db.profile.arise.xp = 0;
delete context.db.profile.arise.claimed["2026-12-08"];

assert.equal(api.awardCompleted({ date: "2026-12-09", mealBits: 9 }, foodQuest), 16,
  "two specifically completed meal blocks award 16 XP");
assert.equal(context.db.profile.arise.claimed["2026-12-09"].food, 9,
  "the exact meal positions are persisted in the XP claim mask");
assert.equal(api.awardCompleted({ date: "2026-12-09", mealBits: 9 }, foodQuest), 0,
  "re-rendering cannot award XP for the same meal blocks twice");
assert.equal(api.awardCompleted({ date: "2026-12-09", mealBits: 0 }, foodQuest), -16,
  "unchecking both completed meal blocks reverses their previously awarded XP");
assert.equal(context.db.profile.arise.xp, 0,
  "unchecking meals restores the original XP total");
assert.equal(context.db.profile.arise.claimed["2026-12-09"].food, 0,
  "unchecked meal blocks are removed from the claimed meal mask");
assert.equal(api.awardCompleted({ date: "2026-12-09", mealBits: 9 }, foodQuest), 16,
  "rechecking meals awards XP again only for currently checked blocks");

const dailyQuestDefs = api.questDefs({
  checkin: true, workout: false, movement: false, meals: 0,
  mealBits: 0, posture: true, day: 1
});
assert.equal(api.awardCompleted({ date: "2026-12-10", mealBits: 0 }, dailyQuestDefs), 35,
  "completed check-in and posture quests award their configured XP");
assert.equal(api.awardCompleted({ date: "2026-12-10", mealBits: 0 }, api.questDefs({
  checkin: false, workout: false, movement: false, meals: 0,
  mealBits: 0, posture: false, day: 1
})), -35, "unchecking completed check-in and posture quests reverses their XP");




const claims = {
  "2026-12-09": { checkin: true },
  "2026-12-08": { food: 2 },
  "2026-12-07": { move: true },
  "2026-12-05": { checkin: true }
};
assert.equal(api.streakCount("2026-12-09", claims), 4, "a single missed day inside a streak is bridged by the weekly rest pass");
assert.equal(api.streakCount("2026-12-09", { "2026-12-09": { checkin: true }, "2026-12-08": { move: true }, "2026-12-06": { move: true }, "2026-12-04": { move: true } }), 3, "only one rest pass is used per 7 days");
assert.equal(api.streakCount("2026-12-09", { "2026-12-09": { checkin: true }, "2026-12-08": { move: true }, "2026-12-05": { move: true } }), 2, "two missed days in a row end the streak");
assert.equal(api.streakCount("2026-12-09", {
  "2026-12-08": { move: true },
  "2026-12-07": { checkin: true }
}), 2, "an unfinished current day does not prematurely break yesterday's streak");
assert.equal(api.streakCount("2026-12-09", {
  "2026-12-07": { checkin: true }
}), 0, "a missed full day breaks the streak");



const quests = api.questDefs({
  checkin: true, workout: false, movement: false, meals: 2,
  posture: false, day: 1
});
assert.equal(quests.length, 4, "four daily quest tracks are generated");
assert.equal(quests.find(q => q.id === "checkin").done, true, "check-in quest follows saved data");
assert.equal(quests.find(q => q.id === "move").done, false, "movement quest remains pending without training or steps");
const stepQuest = api.questDefs({
  checkin: false, workout: false, movement: false, meals: 0,
  mealBits: 0, posture: false, day: 1, steps: 5200
}).find(q => q.id === "move");
assert.match(stepQuest.detail, /5,200\/8,000 steps/, "movement quest shows progress toward the step target");

assert.equal(quests.find(q => q.id === "food").xp, 16, "meal XP scales with completed meals");
assert.equal(quests.find(q => q.id === "food").partial, true, "partial meal completion is represented");
assert.equal(quests.find(q => q.id === "posture").done, false, "posture quest follows completion state");

console.log("PASS ARISE rank thresholds");
console.log("PASS daily quest state and proportional meal XP");

for (const feature of [
  "function checkAchievements()",
  "function nutritionCoach()",
  "function recoveryInsight()",
  "function adaptSchedule()",
  "function prefillLastSession()",
  "function weeklyBonus()",
  "function addMealSwapGuides()"
]) assert.ok(source.includes(feature), "ARISE feature is present: " + feature);
console.log("PASS achievements, meal guidance, recovery and adaptive scheduling hooks");
assert.ok(!source.includes("s.weeklyClaims[completedWeek.from]?100:0"),
  "a previous week's reward is not counted as XP earned today");
console.log("PASS current-day streak grace and daily XP accounting");
assert.ok(source.includes("aria-valuenow"), "rank progress exposes accessible progress values");
// Styles now live in one consolidated stylesheet in fitness/index.html (no runtime-injected CSS).
const pageHtml = fs.readFileSync("fitness/index.html", "utf8");
assert.ok(pageHtml.includes("prefers-reduced-motion:reduce"), "ARISE animations respect reduced-motion preferences");
assert.ok(source.includes("QUEST XP TODAY"), "the XP pill distinguishes daily quest XP from achievement and weekly bonuses");
assert.ok(source.includes("achievements.fresh.length*50"), "achievement unlock messages disclose their XP reward");

console.log("PASS ARISE accessibility and motion preferences");



