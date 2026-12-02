# Otis Powell Fragrance Collection


**Portfolio:** [otispowell.co.uk/work](https://otispowell.co.uk/work) · **Live demo:** [fragrance-dashboard.vercel.app](https://fragrance-dashboard.vercel.app/)

A five-page personal fragrance dashboard and local browser inventory manager built with semantic HTML, custom CSS tokens, and vanilla JavaScript. The static production build and automated test suite rely exclusively on the Node.js standard library with zero external runtime dependencies.

## Features & Architecture

- **Shelf** opens on the full collection with bottle photos, stock and notes. Drag, swipe or use the arrows to browse. Pin one bottle to compare with another, or open Today’s Pick for the seasonal shortlist.
- **Collection** has a filter rail, searchable bottle photos, ratings and remaining volume. Open a bottle for its notes, accord profile and volume controls.
- **Occasions** groups bottles across 11 wear contexts with jump links.
- **Layering** has 40 curated non-particle pairings rated 90/100 or above. The display count follows the eligible shortlist. You can filter reviewed pairs, choose a base bottle and log your own experiments.
- **Guide** covers application, testing a new bottle, concentration labels, storage and layering.
- **Markup** lives in [page templates](templates/pages/) and a [shared layout](templates/layout.html). The build generates the five root pages with [render-pages.js](scripts/render-pages.js).
- **Catalog and inventory** use the seed data in [data.js](js/data.js) and versioned browser storage in [inventory.js](js/inventory.js). [app.js](js/app.js) handles rendering, edits, photo uploads and backup.
- **Appearance** uses Hedvig Letters Serif, DM Sans, an image-led shelf and paired light and dark palettes in [styles.css](css/styles.css).

## Run and Verify

Use **Node.js 22 or later**. No `npm install` or dependency installation is required.

```sh
# Build the allowlisted production output into public/
node scripts/build.js

# Run all unit, inventory schema, and deployment tests (30 tests + source integrity validator)
npm test

# Build and serve the private review with sourced packshots
node scripts/build.js --preview
node scripts/serve.js --preview 62872
```

Open `http://127.0.0.1:62872` in your browser.

[Published collection](https://fragrance-dashboard.vercel.app/collection) — verify production parity separately after pushing to `main`.

## Inventory and Estimates

- Owner edits, custom bottles, uploaded JPEG/PNG/WebP photos, and volume updates stay in browser `localStorage` on the current origin and do not synchronize across devices. Use **Export backup** / **Import a backup** for backups and cross-device transfers.
- Fragrance scores, volumes, longevity/sillage estimates, and layering ratings are subjective curated heuristics rather than chemical measurements or guaranteed wear performance.

## Deployment & Publication

- [`scripts/build.js`](scripts/build.js) validates sources via `scripts/verify-source.js` and populates `public/` strictly from an explicit allowlist. Source shelf photos, historical studio imagery, internal documentation, and test files remain excluded from `public/`.
- [`vercel.json`](vercel.json) enables `cleanUrls`, legacy route redirects (`/vault`, `/scentscapes`, `/codex`), one-hour revalidating asset caching, and strict security headers (`Content-Security-Policy` forbidding inline scripts, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`).
- GitHub's default branch is `master`, and Vercel deploys production from `main`. Fast-forward push verified commits to both `master` and `main` without force-pushing.
- Local preview: build with `node scripts/build.js --preview` and serve with `node scripts/serve.js --preview 62872`. It mirrors the Vercel clean URLs and legacy redirects and binds to loopback.
- Private tailnet preview (verified 2026-11-30 on node `passportpowell`): `tailscale serve --bg --https=62872 http://127.0.0.1:62872` → `https://passportpowell.tail0be63c.ts.net:62872/`. Remove with `tailscale serve --https=62872 off`. Never use public Funnel without explicit authorization.
- The private preview reads product photos from `assets/bottles/packshots/` and writes to `public-preview/`. Both folders are ignored by Git. The production build serves the original allowlisted crops. The [photo credits](assets/README.md#private-preview-packshots) record the sources and packaging caveats.
- Inventory, photos and pairing experiments are stored per browser origin. Vercel, localhost and the tailnet address keep separate collections. JSON backups transfer inventory and photos. Pairing experiments stay on their original browser and origin.
- **Add bottle** looks up a fragrance by name, brand and concentration. Review the sourced draft before saving. A matching Wikimedia Commons photo is used when available, with its credit and file link. You can also upload your own photo or keep the placeholder.
- **AI provider.** `/api/fragrance` uses OpenRouter when `OPENROUTER_API_KEY` is set (model `openai/gpt-4o-mini` with OpenRouter web search; override with `FRAGRANCE_AI_MODEL`). It falls back to the Vercel AI Gateway, which only serves requests once a card is on the Vercel account. A lookup also fetches the product photo from the cited brand or retailer page (or its `og:image`), and the browser compresses it like an upload.
- **Ask about scents** uses the same provider with the published catalog. Messages are sent to the assistant. Personal inventory and uploaded photos stay in the browser. If the gateway is unavailable, the chat can still answer basic questions about a bottle or occasion from your local collection.
- The Vercel function uses the project's OIDC token by default. For local online testing, set `AI_GATEWAY_API_KEY` in the process environment and use `node scripts/serve.js`. The function caps request sizes and output, and applies a per-instance request limit. Gateway usage is metered by Vercel.

## Sources and Licensing

- See [`assets/README.md`](assets/README.md) for photography provenance and exclusions.
- Source code is licensed under MIT ([`LICENSE`](LICENSE)); bottle photography rights remain separate.
- Built and curated by [Otis Powell](https://github.com/passportpowell) · [Digital Card](https://www.passportpowell.com/card) · [LinkedIn](https://www.linkedin.com/in/otispowell/).
