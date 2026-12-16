# Canva coloring rebuild plan (plan only — do not create Canva yet)

Tuesday, Dec 15, 2026, evening America/Chicago. **This document is plan-only for Canva design creation** (a separate rebuild worker owns Create). QR rewiring is owned by the MS-234 desktop auditor once share URLs exist.

## Rao approval (Dec 15, 2026 ~7:48 PM America/Chicago)

- **Rebuild from scratch** approved.
- **No live publish** until verified.
- When Canva share URLs exist: rewire QR PNGs on **F first**, then **F→G**.
- Align with the new rebuild worker when it messages.
- **Free Canva only** (Dec 15 evening): no paid plan, no credit purchases. Pilot one book (589) after Free check before any full create.

## Free-tier constraint (checked Dec 15, 2026 ~7:55 PM America/Chicago)

**Verdict: Free CAN create the designs + share links for this rebuild.** Do not buy Pro/Business or AI credits for this path.

| Need | Free? | Notes |
| --- | --- | --- |
| Create designs (no stated design-count cap) | Yes | Manual/create from upload or PDF import |
| Import PDF / uploads | Yes | PDF ≤300 MB / ≤500 pages; 589 `*_Complete_Canva.pdf` ≈11.4 MB |
| Share → Anyone with the link (view or edit) | Yes | Template links are paid-only — **not** used for QRs |
| Cloud storage | 5 GB | All G `*Complete_Canva.pdf` + `*Interior_Canva.pdf` ≈ **0.41 GB**; fits with headroom |
| AI / Magic Media / Dream Lab credits | **Not used** | Rebuild imports existing art/PDFs; no AI generation |
| Brand Kit (Free = 1 kit, 3 colors) | Not required | Coloring pages do not need Brand Kit |
| Bulk Create / Brand Templates / Connect service apps | Paid / gated | Not required for Free manual rebuild |

**Pilot gate:** Free OK → Canva Free login → **589 Sea Life only** → share URL → verify open + paint. Do **not** create all books until Rao okays after pilot.

**Paint caveat (verify on pilot, not a Free billing block):** Canva Free has Draw/marker tools for guests on **Anyone with the link → can edit**; it does **not** offer a paint-bucket flood-fill for enclosed regions, and Background Remover is paid. View-only links do not allow painting. Pilot must confirm whether marker/edit-share meets Rao’s “select color + paint” bar; if not, stop full rebuild and report that product gap (still Free — do not upgrade to “fix” it).

**Account:** Use a **Free** personal Canva account/workspace. Prior studio notes mention a **Business** upload account — do not run this rebuild on paid Business/Pro for cost reasons.

## Goal

Printed coloring-book QRs must open **real `canva.com` share URLs** (`/design/.../view` or `/s/...`), not native Color Online and not read-along. Sidecar/Drive/profile searches found **no stored coloring share URLs** to restore (see `internal/canva-url-search-results.md`). Share links must be created, then QRs rewired.

## First step (do this before anything else)

**Inventory one pilot book end-to-end:** pick `F:\Coloring Books\` matching `589_Sea-Life-Coloring-Book` (or another title with a complete `*_Complete_Canva.pdf` / interior PDF). Confirm page art source, current QR decode (`ReadAlong_QR_Code.png` → almost certainly `accesslabsapps.com/read/...`), and write that one title’s tracking row. Rebuild worker may open Canva Create after this pilot inventory; QR worker waits for share URLs before rewriting PNGs.

## (1) Which coloring books need Canva pages

Treat every **real book folder** under `G:\My Drive\Coloring books` (and matching `F:\Coloring Books`) as needing a Canva **view/share** destination for its printed QR, except utility folders:

**Skip (not books):** `_New-Cover-Pictures`, `_Reference-Images`, `_Cleanup`, `_Site-Previews_2026-12-04`, `_Rebuild-Prep`, `_Audit`

**Need Canva share (G book folders observed Dec 15):**

| # | Folder |
| ---: | --- |
| 530 | `530_Mysterious-Book-of-Magic-Coloring-Book` |
| 531 | `531_Lets-Color-Coloring-Book` |
| 551 | `551_Axolotl-Coloring-Book` |
| 552 | `552_Capybara-Coloring-Book` |
| 553 | `553_Solar-System-Coloring-Book` |
| 556 | `556_Hidden-Pictures-and-Find-It-Adventures` |
| 557 | `557_Color-by-Number-and-Shape` |
| 558 | `558_Kids-Mandala-Coloring-Book` |
| 560 | `560_Festivals-of-India-Coloring-Book` |
| 561 | `561_Helpers-in-Our-Community-Coloring-Book` |
| 562 | `562_Alphabet-Tracing-Coloring-Booklet` |
| 563 | `563_Bugs-and-Garden-Friends-Coloring-book` |
| 564 | `564_Construction-Trucks-at-Work-Coloring-Book` |
| 565 | `565_Dinosaurs-Coloring-book` |
| 566 | `566_Dinosaurs-Coloring-Booklet` |
| 567 | `567_Dinosaurs-Doing-Everyday-Things-Coloring-Book` |
| 568 | `568_Dinosaurs-Lined-Styled-coloring-book` |
| 569 | `569_Easter-and-Spring-Fun-Coloring-Book` |
| 570 | `570_Farm-Animal-Coloring-Book` |
| 571 | `571_Feelings-Coloring-Book` |
| 572 | `572_Halloween-Friendly-Monsters-Coloring-Book` |
| 573 | `573_Happy-Mabel-Animals-Coloring-Book` |
| 574 | `574_I-Am-Brave-I-Am-Kind-Coloring-Book` |
| 578 | `578_My-1-2-3-Counting-Coloring-book` |
| 579 | `579_My-ABC-Coloring-Book` |
| 582 | `582_My-First-Big-Coloring-Book` |
| 583 | `583_My-First-Books-3-1-Series` |
| 586 | `586_My-First-Shapes-Coloring-Book` |
| 587 | `587_Pets-and-Baby-Animals-Coloring-Book` |
| 588 | `588_Safari-Animal-Coloring-book` |
| 589 | `589_Sea-Life-Coloring-Book` |
| 590 | `590_Space-Coloring-Book` |
| 591 | `591_Sweet-Treats-and-Cute-Food-Coloring-Book` |
| 592 | `592_Things-That-GO` |
| 593 | `593_Unicorns-Mermaids-and-Fairies-Coloring-Book` |
| 594 | `594_Valentine-Hearts-and-Hugs-Coloring-Book` |
| 595 | `595_When-I-Growup` |
| 596 | `596_Winter-and-Holiday-Fun-Coloring-Book` |
| 597 | `597_Yummy-Fruits-and-Vegies` |
| 883–893 | Theme coloring books (`883_Robo-Lab-...` through `893_Rainbow-Hooves-...`) |

**Digital packs** (`G:\My Drive\Digital Products\Digital Coloring Packs`, 18 theme folders): decide per Rao whether pack QRs also must be Canva share (vs product page). Default in this plan: **packs stay product-page QRs** unless Rao says packs need Canva too.

**Counts:** ~50 coloring book folders on G need Canva share destinations (utility folders excluded). F has ~55 coloring book dirs (same set expected).

## (2) Steps to recreate designs from art/PDFs

1. Prefer existing Canva export PDFs in the folder (`*_Complete_Canva.pdf`, `*_Interior_Canva.pdf`) as the page order source.
2. If no Canva PDF, use print interior PDF / line-art page images.
3. In **Canva Free** only: create one design per book (or one design per page if multi-page share is required), import pages in order, keep line art suitable for coloring. No Magic Media / Dream Lab / paid tools.
4. Name designs with folder id + title (e.g. `565 Dinosaurs Coloring Book`).
5. Do **not** rely on native `accesslabsapps.com/coloring*` as the printed QR target.

## (3) Generate new share URLs

1. For each finished design on Free: **Share → Anyone with the link**. Prefer permission that allows kids to paint (likely **can edit** guest); record the exact copied link (`/design/...` or `/s/...`). Confirm paint on pilot before locking QR targets to view-only.
2. Record in a sidecar next to the book (recommended): `05_Metadata/canva-share-url.txt` with the exact URL.
3. Also keep a master sheet (CSV) of `folder_id, folder_name, canva_share_url, qr_path, date`.
4. Reject editor-only `/edit` URLs that are not shareable destinations; reject Template links (paid). Prefer durable `/view` or `/s/` when paint works there; otherwise document the working Free share mode from the 589 pilot.

## (4) Rewire QRs (MS-234 desktop — after share URLs exist)

1. Accept only `/view` or `/s/...` share URLs from rebuild worker / sidecar (`05_Metadata/canva-share-url.txt`).
2. On **F** first: regenerate each coloring `ReadAlong_QR_Code.png` (or `ColorOnline_QR_Code.png`) encoding that Canva share URL.
3. Decode-verify on F: PNG → Canva share; reject `accesslabsapps.com`, `/edit`, native Color Online.
4. Re-export print PDFs on F only if the QR is baked into pages.
5. Then **F→G** sync for those QR (and PDF) files; decode-verify on G.
6. **No live site publish** until Rao verifies.

## Explicit non-actions

- Do not publish Base44 / live site until verified.
- Do not overwrite storybook QRs.
- Do not invent Canva URLs; wait for rebuild worker share links.
- Do not buy Canva Pro/Business or AI credit packs for this rebuild.
- Do not create all books until 589 pilot share + paint verification passes Rao’s bar.

## Related evidence

- Prior investigation: `docs/canva-coloring-disappearance.md` (no Canva coloring URLs in system of record).
- Sample coloring QR decode: `accesslabsapps.com/read/dinosaurs-coloring-book` (wrong under Rao rule).
- F/G text sidecar search for `canva.com/design|s/`: **NONE** in coloring folders completed so far; browser history has unrelated/edit Canva design URLs (story art), not coloring share sidecars.
