// Chat start helper (R13s): print only what a build chat needs from pipeline.json.
// Use: node pipeline/step.js <step number>   (no number = the next step)
const d = require("./pipeline.json");
const n = process.argv[2] || d.next;
const step = d.steps.find((s) => String(s.n).toLowerCase() === String(n).toLowerCase());
if (!step) { console.error("No live step " + n + ". Live steps: " + d.steps.map((s) => s.n).join(", ") + " (finished ones are in archive.json)"); process.exit(1); }
console.log(JSON.stringify({ updated: d.updated, app: d.app, week: d.week, next: d.next, modes: d.modes, step }, null, 1));
