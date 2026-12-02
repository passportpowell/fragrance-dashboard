# Fragrance Dashboard — Current Handoff
<!-- Workspace identity: git rev-parse HEAD "HEAD^{tree}"; compare with the last feature commit and git status. -->

- Branches: publish verified source to GitHub master and production to main through Vercel's Git integration.
- Routing: JEV unavailable at the configured bundle path. Work handled inline.
- Scope: phone layout and typography, sourced fragrance lookup and review, and fragrance chat.
- Fonts: Newsreader for headings and Public Sans for controls and body.
- Inventory: per-browser, with explicit review and save. Backups include photo credits and profile links.
- API: `/api/fragrance` uses OpenRouter (`OPENROUTER_API_KEY`, set in Vercel production and preview on 2026-12-02) with web search. Vercel AI Gateway is a fallback only: it returned 403 customer_verification_required (needs a card on the Vercel account), which is why lookup and chat failed after 1ed344f. Lookup photos come from the cited product page or its og:image, then Wikimedia Commons, else placeholder or upload.
- Mobile: Occasions and curated Layering pairs are swipeable rows below 34rem (heights 21,947 to 4,932 px and 17,419 to 1,472 px at 390 px).
- Local preview: `node scripts/build.js --preview` then `node scripts/serve.js --preview 62872`.
- Tailnet: `tailscale serve --bg --https=62872 http://127.0.0.1:62872`. Default HTTPS route: `tailscale serve https / http://127.0.0.1:62872`.
- Verification at implementation: 30 Node tests and source validation passed. Browser coverage includes 320, 375 and 390 px in both themes, lookup/save/reload with a fixture, and chat.
- Public URL: https://fragrance-dashboard.vercel.app/
- Photos: all 20 bottles use product photos from assets/bottles/packshots (now tracked and in the public build). Astray Fruit, Leaf Flavour and Noire Illusion were replaced with their own Perfume Parlour images on 2026-12-02 (previously one shared image).
- Lookup: brand-only queries (e.g. Tom Ford) list matching fragrances to choose from. Floating chat persists across pages and tabs (localStorage atelier_chat_v1).
- Browser smoke must run from local disk; from the UNC share the static server is too slow and navigation times out.
