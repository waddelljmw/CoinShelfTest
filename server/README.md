# Value server

Runs as a Cloudflare Pages Function (`functions/api/[[path]].js`) at the same address as the app, so there is one
address, one sign-in cookie and no cross-site rules. All the work is in `handle.js`.

- `/api/whoami`, `/api/owner-signin`, `/api/owner-signout`: Values is on for one person (the owner). The passcode is the
  secret `OWNER_PASSCODE` (12+ characters). The cookie is signed and lasts about 400 days.
- `/api/check`: one coin, one lookup. Needs the owner cookie, except in the practice demo (`demo: true`), which only ever
  answers with made-up sample prices.
- `/api/counts`, `/api/numista-*`: owner only (counter, one-time fills and reports).
- Kill switch: set `VALUES=off` in Cloudflare. Every route is refused and the app hides Values.
- Settings: `SOURCES=live`, secrets `NUMISTA_KEY` and `OWNER_PASSCODE`, KV binding `VL_KV`. `NUMISTA_SAVE=yes` only after
  the paid Numista plan starts (it allows saving a Numista price to the user's own record; the free key does not).
- Each price source is a plug-in in `sources/` (`PLUGINS` in `handle.js`), so a source can be swapped without touching the app.
- Tests: `node tests/valuesserver.js`. No keys or passcodes belong in this repo.
