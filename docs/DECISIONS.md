# Project decisions

Updated 13 October 2026 by Codex.

1. Retain the five-page editorial design and complete the original inventory-manager scope. The light theme remains default with a persistent dark option.
2. Use plain-English page names: Home, All Fragrances, Occasions, Layering and Guide. Keep permanent legacy route redirects.
3. Use validated versioned browser storage for owner edits, custom bottles and explicit deletions. Seed metadata remains current; stale cached seed descriptions must not replace current source. JSON transfer requires validation and preview before mutation.
4. Uploaded photographs accept bounded decoded JPEG, PNG and WebP only. External image URLs and SVG uploads are excluded.
5. Display supplied owner bottle crops or original project SVG fallbacks. Preserve original source photographs and third-party studio material outside generated production output. Third-party permissions remain unverified; MIT applies to code, not those photographs.
6. Publish only an explicit build allowlist. Keep stable image caching revalidating at one hour; apply CSP, frame, MIME, referrer and permissions headers. Hosting supplies HTTPS/HSTS.
7. Label subjective fragrance ratings, volumes, performance and recommendation scores as provisional curated estimates. Unknown custom fields remain unknown. Layering compatibility is a heuristic, not a chemical or wear-performance guarantee.
8. Keep GitHub's verified default branch `master`. Vercel API confirmed `main` is the production branch; publish by fast-forwarding existing `main` to the reviewed master commit. Preserve histories; no forced branch changes or cloud settings edits. Push/build/live verification are separate states.
9. `docs/HANDOFF.md` owns current continuation state. Root `HANDOVER.md` is only a pointer. Preserve historical audits and notes as evidence.
10. Tailscale configuration remains an operator action. The desktop-smsroim endpoint is a historical project reference. Read-only status identifies this PC as gaming-pc with other project routes and no fragrance 62872 route. A prospective dedicated HTTPS 62872 route must preserve existing routes; no configuration was changed or fragrance connectivity verified.
11. Historical one-off rewriting/download scripts refuse writes and downloads. Future image work preserves sources and explicitly reviews intended crops before publication.
12. (2026-11-30) Detail-modal saves (volume, wear) compare the bottle against the revision captured when the modal opened. On mismatch nothing is saved, the latest values render, and the draft stays in the input; a second save is an explicit overwrite.
13. (2026-11-30) Published curated-pair totals derive from `eligibleCuratedPairs()`; static fallbacks in HTML/JSON-LD/README are pinned by a unit test. Currently 40 of 49 source records are eligible; which pairs should ship remains an owner decision.
14. (2026-11-30) Personal pairing experiments use a separate browser key (`atelier_pairing_notes_v1`) and are not yet part of JSON backups.
15. (2026-11-30) The build renders the five pages from one shared layout and per-page templates. Edit templates as the source of truth for markup.
16. (2026-11-30) Keep the supplied bottle photographs and use Newsreader headings, DM Sans controls and olive tones across both themes. Place inventory controls first within the bottle record and disclose secondary details progressively.
17. (2026-11-30) The dashboard opens on Today’s Pick, with reference and inventory actions available from the same bottle records. Maintain a visible desktop filter rail and a mobile filter disclosure.
18. (2026-11-30) Third-party product packshots are served by the explicit private preview build. The standard build keeps the existing asset allowlist and original photo crops.
19. (2026-11-30) The recommendation’s photo and lead accord drive the stage. Motion runs on selection and respects reduced motion. The original layout is backed up on GitHub master at 3dfa65a before the motion branch.
20. (2026-11-30) The shelf defaults to all bottles. Today's Pick keeps its ranking and controls in a separate mode. Comparison is temporary and uses the same collection records as the inventory.

The interactive shelf decision (20) supersedes the earlier opening screen and motion studies in 16, 17 and 19. The private preview asset boundary in 18 remains in effect.
19. (2026-12-02) At the owner's request, the public site now shows each bottle's maker or retailer product photo (assets/bottles/packshots, committed; supersedes 5 and 18 for display). Each photo links to its product page in the details view (js/data.js PRODUCT_PHOTO_SOURCES, assets/bottles/packshots/sources.json). Owner shelf crops stay in the repo as userPhoto but are not published. Publication rights for third-party photos are not verified.
20. (2026-12-02) A lookup for a brand or partial name returns up to 12 candidates from the cited pages; choosing one runs the full lookup. The lookup retries once when neither a profile nor candidates come back.
