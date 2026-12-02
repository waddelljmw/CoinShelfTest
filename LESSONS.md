# Lessons (Claude's mistakes)
One line each: what happened | how it was caught | the rule. Not read in normal chats; read at reviews, where the best lessons move into CLAUDE.md.

- 12-02 | A push of an empty commit did not start the GitHub checks, so the merge sat blocked for about 40 minutes | the merge was refused (checks expected on the newest commit) | after pushing, confirm a check run exists for the newest commit; if not, close and reopen the PR, or open the PR from a commit that already passed.
- 12-02 | Told him to back up before testing in the demo; the demo can't be backed up | he pointed it out | demo = no real data; the backup is of the real app, before he uses a saved-data change on real coins.
- 12-02 | Step 58 (edit a hand-typed coin type) was planned as a new L/Opus job, but F1 had already built it; only Undo was missing | found when reading the code at the start of the build | before sizing or queuing a step, grep the code for the feature (and tests/) so planning doesn't re-queue what exists.
- 12-02 | Step 58 Undo first compared type fields after the save had tidied them (bullion switch, default kind), so a plain re-save said 'Coin type changed' | GitHub test data-version failed | compare what he typed right where the form is read, before later tidy-ups change the fields.
- 12-02 | Told him to test PR #96 in ?demo before merging; ?demo runs the live (merged) app, so he couldn't | he asked | before merge the only test is my self-check (or the test-copy artifact if he asks); ask for his OK to merge, then he tests in ?demo.
