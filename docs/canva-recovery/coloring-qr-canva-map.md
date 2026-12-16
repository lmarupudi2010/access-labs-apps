# Access Labs coloring pages, QR codes, and “Canva online coloring” map

Read-only research across the Marketing Studio Project store and `/agent/repos`. Remote source checked at `https://github.com/lmarupudi2010/access-labs-apps` (public). No local clone of that repo is present in this environment.

**Important distinction:** Online coloring is **not** Canva. Canva is the art-generation / design pipeline. On-screen coloring and drawing are native routes on `accesslabsapps.com`.

---

## 1) Where QR codes are defined / generated

### A. Offline PNGs on F:/G: (print interiors)

| Source | What it encodes | Output file |
| --- | --- | --- |
| `storybook-qr-phase2.py` (agent store `bc-f0c4ca7a-3a6f-5046-a59a-ee954e8600d1`) | `https://accesslabsapps.com/read/{slug}` via **segno** | usually `02_Interior/ReadAlong_QR_Code.png` |
| Printable/coloring/activity/planner QR job (logged in `internal/printable-qr-log.md`) | Same segno rule for coloring + activity books: `/read/{slug}`; digital packs: `/catalog/digital/{id}`; Amazing Me: `/printables/...`; planner: catalog digital id | `ReadAlong_QR_Code.png` or `{Name}_QR.png` |

Docs: `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/qr-metadata-rebuild.md`, `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/printable-qr-log.md`, `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/storybook-qr-check.md`.

There is **no** separate QR URL text/JSON sidecar on F. The address lives only inside the PNG. Sync scripts (`Sync-F-to-G-OneWay.ps1`) copy the PNG as a file; they do not store a URL field.

### B. Live site QR images (generated at render time)

Repo: `lmarupudi2010/access-labs-apps`.

| Module | Role |
| --- | --- |
| `src/lib/coloringQr.js` | Builds coloring QR targets + `api.qrserver.com` image URLs |
| `src/components/coloring/qr/ColoringPageQr.jsx` | UI “Scan to color…” beside Color online |
| `src/components/books/DrawBookQr.jsx` | “Scan to draw” for Draw Every Animal |
| `src/components/books/BookQrCard.jsx` | “Scan to open this page” → `/books/{slug}` |
| `src/lib/drawEveryAnimal.js` | Draw QR wrapper around `coloringQrImageUrl` |

QR image service pattern:

```
https://api.qrserver.com/v1/create-qr-code/?size={N}x{N}&margin=…&ecc=M&data={urlencoded target}
```

`COLORING_PUBLIC_ORIGIN` = `https://accesslabsapps.com`.

### C. Base44 entities / fields (coloring-related)

Not a dedicated “QR entity.” Relevant records:

| Entity | Fields / notes |
| --- | --- |
| `Book` | `slug`, `id`, `bookType`, `pageCount`, `isFree`, `isPublished`, `catalogNumber`, covers/PDFs; storybook flag `public_qr` noted in QR check (almost unused) |
| `DigitalProduct` | `id`, `title`, `category` (e.g. `Coloring Book` / `Printable`), `catalogNumber`, `catalogCategory`, `price` / `price_usd`, `page_count`, `isFree`, `status`, `downloadUrl`, `file_uri`, `imageUrl` |
| `Printable` | `slug`, `skill` (e.g. Colouring), `category`, `show_on_printables_shelf`, download fields |
| `ColoringBookFeedback` | `bookId`, `bookTitle`, `rating`, `comment`, `parentName`, `status` — feedback only, not QR |

App id seen in store backups: `6aac5b702d3cebcc19353126` (also older file host `6a3249c8a143df5d4a35ec1f` in some URLs).

Pilot on-screen packs are **hardcoded**, not Base44 books: `src/lib/coloringPilot.js` → `COLORING_BOOKS` with slugs `my-first-colors`, `kids-mandala`, assets under `public/coloring/...`.

---

## 2) How “Canva online coloring” is linked (actually on-site coloring + draw)

### Canva (art pipeline only)

Canva appears in store docs as Dream Lab / Connect API / design upload for **book art**, not as the coloring destination:

- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/canva-api-access.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/canva-one-book-into-design.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/canva-upload-check.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/plans/canva-cloud-images.plan.md`
- Preferences: leave 332 Canva Dream Lab PNGs alone

No `canva.com/design/...` (or similar) online-coloring destination was found in docs, backups, or the access-labs-apps tree paths.

### Native online coloring / draw URL patterns

| Pattern | Purpose |
| --- | --- |
| `https://accesslabsapps.com/coloring-packs` | Hub for two pilot on-screen packs |
| `https://accesslabsapps.com/coloring-packs/{slug}` | Pack overview |
| `https://accesslabsapps.com/coloring-packs/{slug}/{page}` | Pack page canvas + QR target for pilots |
| `https://accesslabsapps.com/color/{slug}/{page}` | Short link printed for **catalogue** coloring books → redirects to canvas |
| `https://accesslabsapps.com/coloring/{bookId}-{pageNumber}` | Actual canvas route (`coloringPagePath`) |
| `https://accesslabsapps.com/draw/{slug}` | Draw Every Animal on-screen draw view |
| `https://accesslabsapps.com/draw/{slug}/{part}` | Draw part 1/2/3 |
| `https://accesslabsapps.com/catalog/digital?category=Coloring%20Book` | Shop shelf for paid coloring products (`COLORING_PACKS_CATALOG`) |
| `https://accesslabsapps.com/paid-printables?skill=Colouring` | Coloring Books button filter (`COLORING_BOOKS_PATH`) |

Routes in `src/App.jsx`: `/coloring-packs`, `/coloring-packs/:book`, `/coloring-packs/:book/:picture`, `/coloring/:pageId`, `/draw/:slug`, `/draw/:slug/:part`, `/color/:slug/:page`.

UI: book pages show **Color online** → `/coloring/{bookId}-{page}` (`ColoringBookActions.jsx`). Pilot packs use `ColoringPacksPage.jsx` + `ColoringPageQr` with `coloringPackPageUrl`.

Pilot slugs / catalog ties:

- `my-first-colors` — My First Colors, catalog `ST-0558`, 8 pages in `public/coloring/my-first-colors/`
- `kids-mandala` — Kids Mandala book **558**, 50 pages in `public/coloring/kids-mandala/`

---

## 3) Expected destinations when a QR is scanned

Depends which QR was printed/generated:

| Product / QR kind | Expected destination |
| --- | --- |
| Storybook print QR (`ReadAlong_QR_Code.png`) | `https://accesslabsapps.com/read/{slug}` |
| Coloring / activity book print QR (Dec 9 F: job) | **Same** `/read/{slug}` (not `/color/...`) |
| Digital coloring pack print QR | `https://accesslabsapps.com/catalog/digital/{DigitalProduct.id}` |
| Amazing Me printable QR | `https://accesslabsapps.com/printables/amazing-me-free-printables-v0N` |
| Just in Case Family Planner QR | `https://accesslabsapps.com/catalog/digital/6ad77e359acb10f6dfbeb6d5` |
| On-site catalogue coloring page QR (`ColoringPageQr`) | `https://accesslabsapps.com/color/{slug}/{page}` → canvas `/coloring/{id}-{page}` |
| On-site pilot pack QR | `https://accesslabsapps.com/coloring-packs/{slug}/{page}` |
| Draw Every Animal “Scan to draw” | `https://accesslabsapps.com/draw/draw-every-animal-complete-5-book-collection` (+ `/1`–`/3` from guides) |
| Book page “Scan to open this page” (`BookQrCard`) | `https://accesslabsapps.com/books/{slug}` |

**Mismatch risk:** print QR PNGs for coloring books target `/read/{slug}` (reader door), while the live “Scan to color” / Color online path targets `/color/{slug}/{page}` or `/coloring-packs/...`. Those are different products of different generators.

Example 10-page pack DigitalProduct ids (shop QR targets), from `internal/private-storage-backups/digital-2026-12-12-after.json`:

| Title | id | price_usd |
| --- | --- | ---: |
| Winter Fun Printable Coloring Pack (10-page edition) | `6aea9eb1385148248518d9e4` | 4.99 |
| Things That Go … | `6aea9eb131a5547f65b41da3` | 4.99 |
| On the Farm … | `6aea9eb24a0375fe345d10d6` | 4.99 |
| Bugs and Garden Friends … | `6aea9eb242a375e18bbe52b0` | 4.99 |
| Space Adventure … | `6aea9eb2482828cd70c83f95` | 4.99 |
| Yummy Fruits and Veggies … | `6aea9eb30c7a8a1307bc3560` | 4.99 |
| When I Grow Up … | `6aea9eb3ee9a99bb29a4c99a` | 4.99 |
| My Feelings … | `6aea9eb317304f57c48c2a60` | 4.99 |
| All 8 Printable Coloring Packs | `6aea9eb474d39e7e5e5c6972` | 19.99 |

URL inventory sample: `/tmp/coloring-urls.txt` (books, catalog digital ids, printables).

---

## 4) Prior fix reports / known broken QR or coloring issues

| Path | What it records |
| --- | --- |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/storybook-qr-check.md` | Broken/undecodable storybook QRs; Phase 1 rewrites; G still had wrong Little Leaders QR pointing at Young Animal Rescuers |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/qr-metadata-rebuild.md` | Metadata sync cannot recreate QR URLs; 397 QR PNGs on F missing on G at that time |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/storybook-qr-f-to-g.md` | Later F→G copy of 500 `ReadAlong_QR_Code.png` |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/printable-qr-log.md` | Generated missing coloring/activity/pack/printable/planner QRs (71 items) |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/site-audit.md` | `/coloring-packs` menu link removed by `withCategoryNav`; QR `…/coloring-packs/{slug}/{page}` still works; sitemap omits `/coloring-packs` |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/accesslabsapps-audit.md` | Pilot packs work; QR panel printed raw URL (later fix branch removed raw URL under code) |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/live-site-audit-fixes.md` | Branch fixed QR panels not printing raw URL; coloring chip labeling; etc. |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/accesslabsapps-live-visual-audit-2026-12-10.md` | Draw QR + `/draw/` verified working |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/coloring-pack-publication.md` | Published coloring books filtered off free Colouring shelf; sample pages fail when no PDF |
| `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/access-labs-access-rules.md` | Coloring canvas CORS depends on image host; `ColoringCanvas.jsx` uses `crossOrigin = "anonymous"` |

No prior report was found that says coloring QRs wrongly open **Canva**. Broken-QR work is mostly storybook decode/`/read` resolution and menu discoverability for `/coloring-packs`.

---

## 5) access-labs-apps source: local vs remote

| Location | Status |
| --- | --- |
| `/agent/repos/` | Only `terrave-sales-intel` — **no** `access-labs-apps` |
| Historical path in docs | `/agent/repos/access-labs-apps`, `/tmp/access-labs-apps`, Windows `C:\Users\Leeladhara Marupudi\access-labs-apps` |
| Remote | `https://github.com/lmarupudi2010/access-labs-apps` — public, Base44 app, default branch `main`, pushed recently |

This VM has remote references and store docs only; clone is not currently checked out under `/agent/repos`.

---

## 6) Free vs paid vs activity packs vs digital products — placement map

Documented rules (preferences + principles + audits):

### Drive / folder placement

| Type | F: (source) | G: (ready) |
| --- | --- | --- |
| Storybooks | `F:\Stories` | `G:\My Drive\Books Upload Ready` |
| Coloring books | `F:\Coloring Books` | `G:\My Drive\Coloring books` |
| Activity books | `F:\Activity Books` (also mixed historically under Coloring Books) | `G:\My Drive\Activity Books` / coloring tree |
| Digital products | `F:\Digital Products` | `G:\My Drive\Digital Products` |
| Digital coloring packs (10-page themes) | `F:\Digital Products\Digital Coloring Packs\<Theme>` | `G:\My Drive\Digital Products\Digital Coloring Packs\<Theme>` |

`principles/file-set-rules.md`: coloring folders = pages + interior + cover + PDF; digital packs = pack PDF/zip (QR PNG does not count as the pack); activity books = sheets + cover + PDF + checklist.

### Site / catalog placement

| Surface | What belongs there |
| --- | --- |
| Free unpaid printables / free shelf | Flagged `show_on_printables_shelf` free PDFs; Colouring skill filter shows almost no full packs (often 1 sample page). Free download rule: only 3 free read-along books + coloring books of **≤3 pages** |
| `/coloring-packs` | Two **pilot** on-screen packs only (hardcoded), not the paid 10-page shop set |
| `/catalog/digital` Coloring Packs chip | Mixes 10-page $4.99 packs **and** full coloring books ($4.99/$6.99) — known UX bug |
| Book library (`bookType` Coloring Book / Activity) | Full numbered coloring/activity books (CL-/ST- catalog numbers) |
| Activity Packs page | Printable category Activity Packs + some paid kits; not the same as Digital Coloring Packs |
| `/draw/...` | Draw Every Animal collection only |

### Pricing band (documented)

- ≤10 pages → $4.99 (matches 10-page packs)
- >10 and <100 pages → $6.99
- ≥100 pages → no auto price / needs explicit price (many full coloring books wrongly still $4.99)
- Bundles / kits keep set prices (All 8 packs $19.99, etc.)

### Book vs activity filter (registration plan)

`docs/coloring-pack-registration-plan.md`: keep only true coloring `bookType`; activity/workbook records stay out of “coloring packs” even if category says Coloring Book.

---

## Key source file index (absolute Project paths + remote paths)

**Store**

- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/printable-qr-log.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/qr-metadata-rebuild.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/storybook-qr-check.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/site-audit.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/accesslabsapps-audit.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/coloring-pack-publication.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/coloring-pack-registration-plan.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/coloring-digital-activity-audit.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/principles/file-set-rules.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/preferences.md`
- `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/internal/private-storage-backups/digital-2026-12-12-after.json`

**Remote repo (`lmarupudi2010/access-labs-apps`)**

- `src/lib/coloringQr.js`, `coloringPilot.js`, `coloringPageId.js`, `drawEveryAnimal.js`, `drawMatch.js`
- `src/pages/ColoringPacksPage.jsx`, `ColoringShortLink.jsx`, `ColoringCanvasPage.jsx`, `DrawBookPage.jsx`
- `src/components/coloring/qr/ColoringPageQr.jsx`, `coloring/ColoringCanvas.jsx`
- `src/components/books/ColoringBookActions.jsx`, `DrawBookQr.jsx`, `BookQrCard.jsx`
- `base44/entities/ColoringBookFeedback.jsonc`
- `public/coloring/my-first-colors/*`, `public/coloring/kids-mandala/*`
