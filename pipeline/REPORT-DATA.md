# Report data for the Reports tab

One file per report: `pipeline/report-data-<id>.json`. Then add `"file"` to its line in `report-data-index.json` (`{id, title, file, sample?}`; no `file` shows "not run yet") and republish both (publish_files, mode patch). No personal details or real names.

```
{ "id": "R13", "title": "R13 full review", "date": "YYYY-MM-DD",
  "summary": { "verdict": "one or two lines", "points": ["..."] },
  "findings": [ {
    "id": "R13-1",            // unique in this report
    "key": "backup-hidden",   // same problem = same key in later reports (Compare matches on it)
    "title": "...", "severity": "before" | "later",
    "area": "Albums", "kind": "bug" | "confusing" | "value" | "idea", "size": "S" | "M" | "L",
    "what": "what happened", "fix": "drafted, self-checked fix plan",
    "model": "Sonnet", "est": "~1", "saved_data": false,
    "change": "see" | "logic",     // "see" = he would SEE it differently (layout, button colour/wording/position, new button or function, new drop-down choices); "logic" = number/logic only
    "plain": "one plain line",      // logic fixes: shown instead of "fix"; optional for "see" fixes
    "before": { "img": "shots/R13-3-before.png", "caption": "..." },   // "see" only: REAL screenshot saved in pipeline/shots/ (publish it too)
    "after":  { "caption": "...", "sketch": { "title": "Home", "rows": [
        { "kind": "button" | "dropdown" | "row" | "text", "label": "My Albums", "color": "green|red|gold|blue|grey", "mark": true } ] } },  // "mark" outlines what changed
    "demo": ["Open ?demo", "Tap ..."],   // "See it yourself" taps, every finding
    "result": "open" | "fixed"           // fix checks only: list every re-checked finding
  } ],
  "sims": {                    // S2 only; the Sims tab shows only when present
    "tasks": ["Add a coin"],
    "testers": [ { "name": "First-timer",
      "grid": [0],             // one per task: 0 fine, 1 slow, 2 stuck, null not tried
      "story": [ { "task": "...", "expected": "...", "happened": "...", "taps": 6, "minutes": 1,   // minutes = how long a person takes at a normal pace, NOT how long the sim took
        "path": ["Home", "Tap +", "Pick Lincoln cent"],   // the taps in order, plain words
        "stuck": 0 } ],
      "fields": { "filled": [], "skipped": [], "wished": [] } } ] },
  "tables": [ { "title": "Heat map", "cols": ["Task"], "rows": [["..."]] } ],   // optional, on Summary
  "charts": [ { "title": "Would pay", "bars": [ { "label": "Once", "n": 3 } ] } ]  // optional, on Charts
}
```
(Comments are for reading only; the real file is plain JSON.)

The Sims tab builds its **Jobs table** by itself from `tasks`, `grid` (worst result of any tester: red = stuck, yellow = slow, green = fine) and each story's `taps` and `minutes` (the worst any tester had). Findings without `change` are treated as numbers/logic only. The "For Claude" button at the bottom of every report holds the raw JSON and the copy buttons.

His answers: database `findings/<report>-<finding id>` = `{report, finding, title, decision: "approve"|"hold"|"question"|"", note, at, seen, reply?}`.
