const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("fitness/index.html", "utf8");
const blocks = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)];
if (!blocks.length) throw new Error("No inline JavaScript blocks found in fitness/index.html");

let failed = false;
blocks.forEach((match, index) => {
  try {
    new vm.Script(match[1], { filename: "fitness/index.html:inline-script-" + (index + 1) });
    console.log("PASS inline script " + (index + 1));
  } catch (error) {
    failed = true;
    console.error("FAIL inline script " + (index + 1) + ": " + error.message);
  }
});

const ids = [...html.matchAll(/\\bid="([^"]+)"/g)].map(match => match[1]);
const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
if (duplicates.length) {
  failed = true;
  console.error("FAIL duplicate HTML IDs: " + duplicates.join(", "));
} else {
  console.log("PASS unique static HTML IDs (" + ids.length + ")");
}

const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map(match => match[1]);
const missingViews = tabs.filter(tab => !new RegExp('<section\\\\b[^>]*\\\\bid="' + tab + '"').test(html));
if (missingViews.length) {
  failed = true;
  console.error("FAIL navigation tabs without matching sections: " + missingViews.join(", "));
} else {
  console.log("PASS navigation tab targets");
}

for (const required of [
  'id="restClock"', 'id="restProgress"', 'id="restPauseBtn"',
  'function startRest(', 'function pauseRest(', 'function resumeRest(',
  'function resetRest(', 'function stopRest(', 'function dedupeWorkoutRecords(',
  'function saveWorkout(', 'fitnessOS_sync_worker_url'
]) {
  if (!html.includes(required)) {
    failed = true;
    console.error("FAIL required Fitness OS feature missing: " + required);
  }
}
if (!failed) console.log("PASS required workout, timer and sync features");
if (failed) process.exit(1);
