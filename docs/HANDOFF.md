# Fragrance Dashboard — Current Handoff
<!-- Overwrite this snapshot. Use the base bundle templates/HANDOFF.md command
to calculate index-tree/worktree-tree on a throwaway index. History is in SHARED_NOTES.md. -->

- Updated: 2026-11-30T20:57:54Z | Codex / GPT-6.2 Sol (medium, T3 Code)
- Root: repository root. Use the project workspace from the current session.
- Branch: interactive-shelf locally. Publication branch: GitHub master.
- App revision at entry: b93ee0cf698d54b9d2cf16fefc6f2d9e2cfa9988.
- Workspace ID before this checkpoint: 33ac2610e33ba96d1724c0de685d39a9ea930b5c/ca49edebfc09c47ae8d8a59cecbac80bf609738e.
- Status: READY for the owner to decide on a production release.
- Routing: Direct follow-up and deterministic verification, handled inline.
- Capabilities: Base bundle handoff template, session log, Git and CI verification.

## Done
- Interactive shelf shows bottle photos, stock and note pyramids. Browse by pointer, touch or keyboard and pin a bottle for side-by-side comparison.
- Today’s Pick retains season, occasion and time filters. Comparison is temporary. See [decisions](DECISIONS.md).
- The app was pushed to GitHub master. The production Vercel branch main was verified at bb41b29 before this documentation push.

## Preview
- Local: http://127.0.0.1:62872/
- Tailnet: https://passportpowell.tail0be63c.ts.net:62872/
- From repo root: `node scripts/build.js --preview` then `node scripts/serve.js --preview 62872`.
- Tailnet route: `tailscale serve --bg --https=62872 http://127.0.0.1:62872`.
- The preview uses local third-party packshots. The GitHub/Vercel build uses the existing publishable assets. Each origin has its own browser inventory.

## Verification
- Baseline: 30 Node tests, source validator and 38 Chromium checks passed locally. Both preview origins served the interactive shelf.
- [Previous GitHub CI run](https://github.com/passportpowell/fragrance-dashboard/actions/runs/46511207962) failed because Playwright 1.49.1 used string evaluation while polling for the animation. The test now checks the animation through locator evaluation with the existing CSP.
- After the test fix, 38 Chromium checks passed locally with Playwright 1.49.1 and installed Chrome. This push triggers fresh GitHub CI on master.

## Next steps
1. From the repo root, check the latest master workflow with `gh run list --repo passportpowell/fragrance-dashboard --branch master --limit 1`. Expect a successful CI run.
2. Await explicit approval to update main and verify Vercel. Any publication of third-party replacement packshots requires confirmed rights.

## Pointers
- Checklist: [ACTIVE.md](ACTIVE.md)
- Session history: [SHARED_NOTES.md](../SHARED_NOTES.md)
- Catalog image sources: [assets/README.md](../assets/README.md)
