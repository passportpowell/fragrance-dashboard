# Fragrance Dashboard — Current Handoff
<!-- Workspace identity: git rev-parse HEAD "HEAD^{tree}"; compare with the last feature commit and git status. -->

- Branches: publish verified source to GitHub master and production to main through Vercel's Git integration.
- Routing: JEV unavailable at the configured bundle path. Work handled inline.
- Scope: phone layout and typography, sourced fragrance lookup and review, and fragrance chat.
- Fonts: Newsreader for headings and Public Sans for controls and body.
- Inventory: per-browser, with explicit review and save. Backups include photo credits and profile links.
- API: `/api/fragrance` uses Vercel AI Gateway OIDC or `AI_GATEWAY_API_KEY`. Photo search uses Wikimedia Commons, with a placeholder or user upload when there is no verified photo match.
- Local preview: `node scripts/build.js --preview` then `node scripts/serve.js --preview 62872`.
- Tailnet: `tailscale serve --bg --https=62872 http://127.0.0.1:62872`. Default HTTPS route: `tailscale serve https / http://127.0.0.1:62872`.
- Verification at implementation: 30 Node tests and source validation passed. Browser coverage includes 320, 375 and 390 px in both themes, lookup/save/reload with a fixture, and chat.
- Public URL: https://fragrance-dashboard.vercel.app/
