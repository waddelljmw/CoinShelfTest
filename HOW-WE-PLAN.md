# How we plan, check in and review

Read this only in planning, check-in and review chats (with `CLAUDE.md`). Build chats skip it.

## Weekly check-in (Sonnet, ~15 min, ~0-1 weekly point)
Replaces fixed-day planning. Run it as a short chat when the page's **Weekly check-in** card suggests it (after Sunday's fantasy run: Monday evening or Tuesday morning before the 1pm reset).
1. **Last week:** each step done since the last check-in, estimate vs real cost. Fix later `est` values that disagree.
2. **Queue order check:** anything urgent to jump? Anything blocked?
3. **Top up:** at least a few days of ready-to-build work lined up, questions already answered (pull from Later, or post to Questions for you). The page shows **Queue low** when fewer than 3 ready-to-build steps remain; the next chat then pulls from Later and says which, or posts to Questions for you.
4. **One process change to try** (a line, with the reason). Keep it only if it saved usage or time.
5. **Suggest days** for test blocks and the use day around his real schedule (visitors, travel); tentative, never a fixed day.
6. **Review due?** An Opus review is due when 8-10 steps are done since the last one, a change to how coins are saved is coming up, or before testers/buyers. If due, queue a review (see Reviews) in `pipeline.json`. Full Opus planning only when the queue is low, notes pile up, or tester feedback arrives.
- **Early planning rule:** after Sunday's fantasy run, on Monday evening or Tuesday morning before the 1pm reset: if weekly is about **90% or lower**, run the check-in (or planning, or a due review) early, then fill-ins up to **95%**. Skip if above about **93%**.
- After a check-in set `checkin.last` in `pipeline.json` and republish; after a review set `checkin.review_baseline` to the number of done steps at that time (all are in `archive.json`: count its `steps`).

## Planning (when the queue is low or notes pile up)
Before sizing or queuing a step, grep the code and `tests/` for the feature so nothing built is re-queued. Start from the existing queue, never blank: (1) check the queue; (2) sort the page's unsorted notes and new findings into it and mark each note **sorted** with where it went; (3) talk it through with him, push back where you disagree; (4) re-order, urgent can jump; (5) top up past one week plus fill-ins; (6) lock: `PLAN.md`, `pipeline.json` + republish, next prompt. No build plan before his OK. Minutes go to `reviews/NN-planning-minutes-DATE.md`; PLAN.md keeps only decisions.
- **Claude leads (his rule 12-01).** Every planning and check-in brings a **Claude's ideas** list (up to 3, ranked). Each idea goes: draft > fact check (code, repo files, outside sources) > fix mistakes > settle > check again > final check, then is shown with its reasoning, sources (A/B/C), what was corrected, and VERIFIED / GUESS / OPINION chips.

## Reviews
- **Solo Opus review** by default (1–3 weekly): due after 8–10 steps. **Agent review** (Opus + 2 helpers: one attacks the code, one uses the app at real size; ~6 weekly) before testers or buyers and before big saved-data changes, or when he asks.
- Aim at what changed since the last review plus his never-break rules; reproduced problems only; each finding gets one fix, size, model, est points, saved data yes/no. Lead reads the result and pushes back before queuing fixes.

- **Report data for the page's Reports tab:** every review/sim report (R13, S2, FC2) also writes `pipeline/report-data-<id>.json` in the format in `pipeline/REPORT-DATA.md` (read it only when writing a report), lists it in `report-data-index.json`, and republishes both.
