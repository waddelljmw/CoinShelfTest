// R13-21: a built-in, dated silver and gold price, used only until the phone has a live or typed price of its own.
// Refresh the numbers and the date at any app merge when the date is more than 14 days old (see CLAUDE.md).
"use strict";
const BUILTIN_SPOT = window.NO_BUILTIN_SPOT ? null : { date: "2026-12-04", silver: 46.24, gold: 3794.10 };
