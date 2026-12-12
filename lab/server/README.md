# Values lab server (VL part 1)

The small server the Values lab talks to. It holds the PCGS and Numista keys and asks them for values,
so the keys never sit in the app, the repo or a chat. Plan: the "Values lab (VL) plan" Claude Doc.

**Lab only.** Nothing here is loaded by the real app (`index.html`, `sw.js`). It lives on the lab branch.

## Files
- `handle.js`: the routes (`/api/check`, `/api/counts`, `/api/numista-candidates`) and the order of work for each check.
- `core.js`: grades and Numista bands, copper color default, plain messages, the lookup counter, 7-day PCGS reuse.
- `lock.js`: checks Cloudflare Access's signed sign-in on every request. Fails closed.
- `sources/pcgs.js`, `sources/numista.js`: the real plug-ins. `sources/sample.js`: made-up prices for trying the lab before the keys are in.
  To swap a source (e.g. Greysheet), add a plug-in with the same five parts (`precheck`, `cacheKey`, `needs`, `ready`, `lookup`) and change `PLUGINS` in `handle.js`.
- `numista-series.js`: app coin type -> Numista type number. Numbers are empty until the Numista key is in.
- `../../functions/api/[[path]].js`: runs it as part of the lab site (recommended). `worker.js` + `wrangler.toml`: runs it as a separate Worker.
- Tests: `node tests/run-all.js labserver`.

## Recommended: run it inside the lab site, not as a separate Worker
The plan said "a Worker". A Cloudflare Pages Function is the same thing run by Cloudflare, but on the lab's own
address (`<lab>/api/check`). One address means one Access lock and no cross-site sign-in cookies, which iPhone Safari
blocks. Same free limits. The stand-alone Worker files are kept in case it's ever wanted.

## Settings (Cloudflare dashboard, on the lab's Pages project)
| Name | What | Secret? |
|---|---|---|
| `SOURCES` | `sample` (default) or `live` | no |
| `PCGS_TOKEN` | PCGS API token | **yes, encrypt** |
| `NUMISTA_KEY` | Numista API key | **yes, encrypt** |
| `ACCESS_TEAM` | `<team>.cloudflareaccess.com` | no |
| `ACCESS_AUD` | the Access application's AUD tag | no |
| `VL_KV` | a KV namespace binding (counter + 7-day PCGS answers) | no |
| `NGC_BARCODE_OK` | `yes` only after the NGC barcode test passes | no |

`live` refuses every request until the lock (`ACCESS_TEAM` + `ACCESS_AUD`) and `VL_KV` are set.
`sample` with no lock answers with made-up prices marked "(sample)"; no keys, no real data.

## Rules built in
- One check per tap; nothing runs on its own, nothing retries.
- PCGS: slabbed PCGS coins by cert only (v1). The slab's grade is priced; a different grade on the coin is pointed out.
  An answer is reused for 7 days with its date; `fresh: true` (Check again) always asks again.
- Numista: band price (G, VG, F, VF, XF, AU, UNC) for the exact year + mint issue with no variety note.
  Never stored or cached. Proofs, grades under G-4, varieties and one-per-design series get "No exact match".
  US dollars only; any other currency is refused.
- Counter stops before the limits: PCGS 990 of 1,000 a day, Numista 1,990 of 2,000 a month (UTC).
  Every request that reached the source counts, since the source counts it too; one that never got there doesn't.
- Only lookup fields are read from a coin (type, year, mint, grade, slab, cert, variety, color); never price paid, notes or photos.

## Checkpoint A (after the keys are in)
Open `<lab>/api/check?cert=<one of your PCGS certs>&grade=<its grade>` and see the PCGS value.
Then `<lab>/api/numista-candidates?go=1` once (about 85 Numista lookups) and paste the result to Claude to fill the table.
