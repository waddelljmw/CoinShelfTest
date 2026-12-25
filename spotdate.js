// R13-21: a built-in, dated silver and gold price, used only until the phone has a live or typed price of its own.
// Refresh the numbers and the date at any app merge when the date is more than 14 days old (see CLAUDE.md).
"use strict";
// 2026-12-24: USAGold daily market report (usagold.com).
const BUILTIN_SPOT = window.NO_BUILTIN_SPOT ? null : { date: "2026-12-24", silver: 43.11, gold: 3646 };
