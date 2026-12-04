// Moves finished work out of pipeline.json into archive.json, so chats only read live steps.
// Run after marking a step done: node pipeline/archive.js
// The pipeline page reads both files, so nothing disappears from the page. Chats never need to read archive.json.
"use strict";
const fs = require("fs"), path = require("path");
const file = (n) => path.join(__dirname, n);
const read = (n, d) => (fs.existsSync(file(n)) ? JSON.parse(fs.readFileSync(file(n), "utf8")) : d);
const write = (n, o) => fs.writeFileSync(file(n), JSON.stringify(o, null, 2));
const live = read("pipeline.json"), old = read("archive.json", { steps: [], done: [], test_help: {} });
const moved = live.steps.filter((s) => s.status === "done");
old.steps.push(...moved);
live.steps = live.steps.filter((s) => s.status !== "done");
old.done.push(...(live.done || []));
const entries = (live.done || []).length;
live.done = [];
const ids = new Set(old.steps.flatMap((s) => (s.try || []).map((_, i) => `s${s.n}-${i}`)));
Object.keys(live.test_help || {}).filter((k) => ids.has(k)).forEach((k) => { old.test_help[k] = live.test_help[k]; delete live.test_help[k]; });
write("archive.json", old);
write("pipeline.json", live);
console.log(`Archived ${moved.length} steps and ${entries} done entries. Live steps: ${live.steps.length}.`);
