// R13-21: a built-in, dated silver and gold price, used only until the phone has a live or typed price of its own.
// Refresh the numbers and the date at any app merge when the date is more than 14 days old (see CLAUDE.md).
"use strict";
// 2026-12-09: USAGold daily market report (usagold.com), spot on the day of the C1a build.
const BUILTIN_SPOT = window.NO_BUILTIN_SPOT ? null : { date: "2026-12-09", silver: 45.22, gold: 3777.01 };
