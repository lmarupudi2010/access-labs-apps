# Canva coloring disappearance — investigation & regression

Checked Tuesday, Dec 15, 2026, evening America/Chicago (machine UTC). Live: https://accesslabsapps.com. Repo: https://github.com/lmarupudi2010/access-labs-apps. App id: `6aac5b702d3cebcc19353126`.

**Publish status:** HOLD. Live is on git `86b736e` (checkpoint `6b1f42f2993227479dd033a5`, last deployed ~Dec 14). PR #23 is on `main` (`75f02c8`) but **must not** be published until Rao confirms. An accidental empty `deploy {}` briefly put `75f02c8` live during API probing; live was rolled back to `6b1f42f2` / `86b736e` immediately after. Bundle check after rollback: `/assets/index-ClSChN05.js` with **no** `onlineColoring` string.

---

## Verdict

There were **never** Canva.com-hosted online coloring pages wired into Access Labs.

What Rao remembers as “select + color online via Canva” (~Dec 9–11) was almost certainly the **native** Color online canvas on `accesslabsapps.com` (and/or Canva-exported print PDFs named `*_Complete_Canva.pdf`). The word **Canva** in Drive and backups names print/art files, not a live `canva.com/design/...` coloring destination.

**Cannot restore a Canva.com coloring URL** — no lost destination was found to restore. The fixable regression is the printed `/read/{slug}` door opening **read-along** instead of Color online (failure mode **A**). That native QR hand-off is already merged on `main` as part of [PR #23](https://github.com/lmarupudi2010/access-labs-apps/pull/23) and is **held off live** per Rao.

---

## Failure-mode classification (requested A / B / C)

| Code | Meaning | Finding |
| --- | --- | --- |
| **A** | QR scan fails / wrong door | **Primary.** Dec 9 printable QR job wrote coloring/activity QRs as `https://accesslabsapps.com/read/{slug}`. Live `/read/{slug}` always hands off to `/read-along/{id}?source=qr` for every book type (until PR #23). That is the wrong product for coloring. |
| **B** | Canva link 404 / dead | **Not applicable.** No `canva.com/design/...` (or similar) online-coloring link was found in git history, entity schemas, Dec 12 entity backups, Project store docs, or Drive text search. Nothing Canva-side to unpublish or revive. |
| **C** | Page loads but coloring tool broken | **Not the Dec 9–11 “gone” story for pilots.** `/coloring-packs/my-first-colors/1` and public PNGs still HTTP 200 on live. Catalogue PDF canvas can still fail for guests after Dec 11 download gating (sample/PDF entitlement) — separate from “Canva pages gone.” |

---

## What “Canva coloring” actually is in this project

| Artifact | Role | Still where? |
| --- | --- | --- |
| `*_Complete_Canva.pdf` on Drive / Base44 file host | Print interiors exported from Canva | Yes — Drive + `internal/private-storage-backups/copy-manifest.json` |
| Canva Dream Lab / Connect API docs | Book **art** pipeline | Docs only (`docs/canva-*.md`, `plans/canva-cloud-images.plan.md`) |
| Native Color online (Dec 6 commit `59b0a70`) | On-site canvas: Fill / Brush / colors | Live routes `/coloring-packs`, `/color/{slug}/{page}`, `/coloring/{id}-{page}` still answer HTTP 200 |
| Printed QR PNGs | Encode site URLs (not Canva) | F:/G: `ReadAlong_QR_Code.png`; samples decoded to `accesslabsapps.com/...` |

Decoded Drive QR samples (zxing): storybook/book doors on `accesslabsapps.com` / `www.accesslabsapps.com` — **never** `canva.com`.

---

## Timeline (what changed)

| When (America/Chicago) | What |
| --- | --- |
| Sun Dec 6, ~5:47 PM | `59b0a70` — “Add online coloring with a QR link from the printed page.” Native canvas + `/color/{slug}/{page}` + **Color online** → `/coloring/{bookId}-{page}`. Origin briefly `www.accesslabsapps.com`. |
| Dec 6–8 | Pilot packs `my-first-colors`, `kids-mandala` under `/coloring-packs`; pack QRs pointed at pack pages. |
| Wed Dec 9, ~4:23 PM | `internal/printable-qr-log.md` — missing coloring/activity QRs generated with the **storybook rule**: `/read/{slug}`. That is the wrong door for Color online. |
| Wed Dec 9, ~4:14 PM UTC (`d1708f4`) | `categoryBrowse.js` retires Print-menu link `/coloring-packs` (nav discoverability loss). Menu “Coloring packs” goes to digital catalog filter instead. |
| Fri Dec 11 | Download gating (`7e8915c` et al.) — PDF/line-art for catalogue Color online can become sample-only for guests; does not remove routes. |
| Tue Dec 15 evening | Sibling audit: branch `cursor/coloring-qr-free-shelf-a5ac` → merged as **PR #23** (`75f02c8`) with `/read` → canvas hand-off + free-shelf moves. **Not to be published** until Rao confirms after this Canva investigation. |

Native Color online was **intentional**, not an accidental swap that deleted Canva pages. There is no git or entity evidence of a prior Canva-hosted coloring destination being replaced.

---

## Where links live today (live, pre-PR#23 publish)

| URL / surface | Status on live (rolled-back build) |
| --- | --- |
| `/coloring-packs`, `/coloring-packs/{slug}/{page}` | HTTP 200; pilot PNGs 200 |
| `/color/{slug}/{page}` → `/coloring/{id}-{page}` | Routes present; catalogue art depends on PDF entitlement |
| `/draw/...` | Present |
| `/catalog/digital?category=Coloring%20Book` | Shop shelf |
| Nav “Coloring packs” | Points at catalog filter, **not** `/coloring-packs` |
| Printed coloring QR → `/read/{slug}` | Opens **read-along**, not Color online (**A**) |
| `canva.com/...` coloring | **Nowhere in system of record** |

---

## Base44 entities

`Book`, `DigitalProduct`, `Printable` schemas have **no** Canva URL / online-coloring fields. Dec 12 backups contain `*_Complete_Canva.pdf` **file** URLs on the Base44 file host, not Canva design links. Admin entity list via PAT was rate/ACL limited for bulk skip scans; schema + backups + git are enough to rule out a Canva URL field.

---

## What would restore “select + color” for printed QRs

Not Canva.com. Ship (when Rao allows publish) the already-merged PR #23 hand-off:

- `/read/{coloring-slug}` → `/coloring-packs/...` for pilots, else `/color/{slug}/{page}` → canvas  
- Activity workbooks keep ordinary `/read` → read-along  

Code: `src/lib/onlineColoringTarget.js`, `src/pages/ReadShortLink.jsx`, `src/pages/ColoringShortLink.jsx` on `main` @ `75f02c8`.

Optional follow-ups (not done; not Canva): put `/coloring-packs` back in the menu; regenerate print QRs to `/color/{slug}/1` per `docs/coloring-15-publish-prompt.md`.

---

## Verification status

| Check | Result |
| --- | --- |
| Find lost `canva.com` coloring destinations | **None found** — cannot restore |
| QR → Canva coloring → tool works | **Blocked** — no Canva target exists to verify |
| Live publish of PR #23 | **Held / rolled back** — live on `86b736e` |
| Native Color online routes still exist | Yes (pilots + `/color` / `/coloring`) |
| Unit tests for QR hand-off (on branch/main) | `onlineColoringTarget.test.js` — 4/4 pass when run locally |

**Ready for Rao:** only after he confirms that “Canva online coloring” meant the **native** canvas (then publish PR #23), **or** supplies an actual historical `canva.com` design/share URL that was used outside this repo.

---

## Rao clarification (Dec 15 evening CT) — must be real canva.com share URLs

Rao insists coloring QRs must open **real `canva.com` share URLs** (not native Color Online, not read-along). **Do not publish.** Do not invent URLs.

### Fresh search for share / design links — **NONE FOUND**

| Source searched | What turned up |
| --- | --- |
| Google Drive fullText `canva.com/design` | **0 files** |
| Drive fullText `share?` / `view?mode` + canva | No coloring share destinations |
| Drive Dec 9–11 Canva picture logs (640, 661, etc.) | Only `https://www.canva.com/M/...` **media/asset** links + Dream Lab — art downloads, not interactive coloring shares |
| Drive `*_Complete_Canva.pdf` coloring books (many, Dec 8–10) | **Print PDFs** exported from Canva, not live share URLs |
| Drive Start-Here / Canva-trial HTML (Dec 8–9) | Character reference `canva.com/M/...` links only; **0** `/design/` shares |
| Project store docs / Dec 9 QR log | Printed QRs encode `accesslabsapps.com/read/{slug}` |
| Dec 12 printable/book entity backups | `Complete_Canva.pdf` on Base44 file host only; **no** `canva.com/design` field |
| GitHub `access-labs-apps` code search `canva.com` / `canva.com/design` | **0 hits** |
| Live Base44 entity API (this run) | 403 on entity list with current token — backups already scanned |

**Rewire status:** Not done — there are no authentic Canva share URLs in the system of record to point QRs at.

**Ask Rao:** Please paste the historical `https://www.canva.com/design/...` (or Canva share) links for each coloring book that should open from the printed QR. Once provided, we can rewire + test (still no publish until you say).

**Exhaustive recovery (Dec 15):** **DEFINITIVELY NONE** in Base44 entities (663 Books / 107 Digital / 457 Printables), app JSON, Dec 12 backups, git history (incl. PR refs), Drive fullText, store CSVs/docs, and related agent transcripts. Detail: [`docs/canva-share-url-recovery.md`](./canva-share-url-recovery.md).

---

## Related Project files

- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/coloring-qr-canva-map.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/coloring-site-category-audit.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/printable-qr-log.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/coloring-15-publish-prompt.md`
