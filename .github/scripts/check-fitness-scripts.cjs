const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("fitness/index.html", "utf8");
const blocks = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
if (!blocks.length) throw new Error("No inline JavaScript blocks found in fitness/index.html");

// Check the separately loaded ARISE enhancement module as part of the app bundle.
const enhancement = fs.readFileSync("fitness/enhancements.js", "utf8");
try {
  new vm.Script(enhancement, { filename: "fitness/enhancements.js" });
  console.log("PASS ARISE enhancement module syntax");
} catch (error) {
  failed = true;
  console.error("FAIL ARISE enhancement module: " + error.message);
}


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

const staticHtml = html.slice(0, html.indexOf("<script>"));
for (const tag of ["div", "section"]) {
  let depth = 0;
  const tokens = [...staticHtml.matchAll(new RegExp("<\\/?"+tag+"\\b[^>]*>", "g"))];
  for (const token of tokens) {
    if (token[0].startsWith("</")) depth--;
    else depth++;
    if (depth < 0) {
      failed = true;
      console.error("FAIL unexpected closing <" + tag + "> tag");
      break;
    }
  }
  if (depth !== 0) {
    failed = true;
    console.error("FAIL unbalanced <" + tag + "> containers: depth " + depth);
  } else {
    console.log("PASS balanced <" + tag + "> containers");
  }
}

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
if (duplicates.length) {
  failed = true;
  console.error("FAIL duplicate HTML IDs: " + duplicates.join(", "));
} else {
  console.log("PASS unique static HTML IDs (" + ids.length + ")");
}

const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map(match => match[1]);
const missingViews = tabs.filter(tab => !new RegExp('<section\\b[^>]*\\bid="' + tab + '"').test(html));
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
