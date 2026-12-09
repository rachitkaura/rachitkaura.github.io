const fs = require("node:fs");
const html = fs.readFileSync("fitness/index.html", "utf8");
const blocks = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)];
if (!blocks.length) {
  console.error("No inline JavaScript blocks found in fitness/index.html");
  process.exit(1);
}
let failed = false;
blocks.forEach((match, index) => {
  try {
    // Compile only; browser APIs are intentionally not executed in CI.
    new Function(match[1]);
    console.log("PASS inline script " + (index + 1));
  } catch (error) {
    failed = true;
    console.error("FAIL inline script " + (index + 1) + ": " + error.message);
  }
});
if (failed) process.exit(1);
