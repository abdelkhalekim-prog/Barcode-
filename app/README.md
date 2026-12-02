# Items Barcode — source

- `app/index.html` + `app/src/*` = the source of the page. `npm run build` writes the built page to the repo root
  (`index.html`, `assets/app.js`, `assets/app.css`), next to the data files that GitHub Actions updates.
- Cloudflare Pages serves the repo root as before (no build step on Cloudflare).
- After any change: `npm run build`, then `python3 tests/parity.py <folder of live copy> <folder of new copy>` must print `DIFF KEYS: []`.
- `bench/` = the measurement page (open `/bench/` on a phone).
