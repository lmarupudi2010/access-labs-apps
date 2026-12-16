# Canva coloring recovery artifacts

**Status:** Archive / planning only. **Do not publish** Base44 or live site from this folder.

Saved Tuesday, Dec 15, 2026 (America/Chicago) from the Marketing Studio Project store and the Sea Life **589** pilot attempt.

## Inventory

### Docs (this folder)

| File | Role |
| --- | --- |
| `canva-coloring-disappearance.md` | Investigation: why “Canva coloring” disappeared |
| `canva-share-url-recovery.md` | Exhaustive search — **0** recoverable share URLs |
| `canva-share-urls.md` | Empty catalog (no invented URLs) |
| `canva-url-search-results.md` | Sidecar/Drive search notes |
| `canva-coloring-rebuild-plan.md` | Rebuild plan (Free-tier + 589 pilot gate) |
| `canva-free-tier-pilot-gate.md` | Free OK for create + share; pilot blocked on login |
| `canva-one-book-into-design.md` | Manual Canva import / design assembly workflow |
| `coloring-15-publish-prompt.md` | Base44 prompt — 15 unpublished coloring books (**do not run until Rao says**) |
| `coloring-35-canva-qr-prompt.md` | Base44 prompt — write `Book.coloring_qr_url` for 35 published books (**do not run until Rao says**) |
| `coloring-35-live-record-map.md` | Six live-vs-duplicate catalog mappings for those writes |
| `coloring-qr-canva-map.md` | Research map: where QRs are generated vs Canva |

### Scripts (`scripts/canva-recovery/`)

| File | Role |
| --- | --- |
| `canva-589-pilot-automate.py` | Desktop pilot: CDP / pyautogui / debug Chrome for **589 Sea Life** |
| `canva-589-cdp-relaunch-pilot.py` | CDP relaunch attempt for same pilot |
| `canva-589-automation-results.json` | Pilot run log (CDP refused; partial UI steps) |
| `canva-589-cdp-relaunch-results.json` | Relaunch log (port 9222 never opened) |
| `base44-paste-both-prompts.py` | Desktop helper: paste 15+35 prompts into Base44 Comet (**no send**) |

### QR rebuild (`scripts/qr-rebuild/`)

| File | Role |
| --- | --- |
| `rebuild-coloring-canva-qr.mjs` | CLI: map folder → Canva URL → ECC-H PNG; dry-run default; `--apply` writes F then F→G |
| `sample-mapping.csv` / `.txt` | Placeholder mapping for dry-run / fixtures (not live URLs) |
| `test/fixture-test.mjs` | Generate + decode verify without F: |

## Gaps (none beyond docs / pilot stubs)

1. **No completed Canva design or share URL** for 589 (or any coloring book) was produced by the pilot.
2. QR rebuild **script is in repo** at `scripts/qr-rebuild/` — still needs real Canva share URLs before any `--apply` on desktop F/G.
3. Storybook QRs stay **read-along** (`accesslabsapps.com/read/{slug}`). Do **not** point storybook QRs at Canva.

## Already on `main` (do not re-land app code)

- Finger-draw / touch coloring canvas: merge `0e4c355` (PR #25).
- Initial recovery doc stubs: merge `b7e310d` (PR #24); fuller copies updated in this PR where applicable.
