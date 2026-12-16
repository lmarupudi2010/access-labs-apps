# Canva coloring rebuild plan (draft — do not create yet)

**Status:** Plan only. No Canva designs or share URLs created until Rao approves.

**Trigger:** Recoverable `canva.com/design/` / `canva.com/s/` share URLs were not found in Base44, git, or Project store. F/G drive text search results TBD from desktop.

## 1) Which coloring books need Canva pages

Priority set = published + unpublished coloring books that currently have printed QRs pointing at `accesslabsapps.com/read/{slug}` (wrong for Canva-hosted coloring).

Start from:
- G:\\My Drive\\Coloring books\\ numbered folders with QR PNGs
- Live Base44 `Book` / `DigitalProduct` where `bookType` or category is Coloring Book
- The 15 unpublished ready books: 570, 571, 583, 590, 883–893 (if they get QRs before publish)

Desktop audit (MS-234) will refine the exact list (present QR vs missing).

## 2) Recreate Canva designs from existing art/PDFs

For each book folder (prefer F master, then G):
1. Collect page line art (PNG/JPG interiors) and/or `*_Complete_Canva.pdf` / interior PDF.
2. In Canva: new design at print page size matching the book.
3. Import each page as a layer; convert to Canva Color / whiteboard-style interactive page if that was the Dec 9–11 product pattern Rao used.
4. Name design: `{folder_number} {title} — Color Online`.
5. Export/share as **view/collaborate share link** (`canva.com/design/...` or `canva.com/s/...`), not media `canva.com/M/...`.

## 3) Generate new Canva share URLs

- One share URL per book (or per page if historical product was per-page — confirm with Rao before batch).
- Save a catalog CSV in Project store: `book_num, title, canva_share_url, qr_png_path`.
- Do not invent URLs; only record links Canva returns after create.

## 4) Rewire QR codes

1. Encode each new share URL into a replacement QR PNG (same filename/path conventions as current ReadAlong/Coloring QR).
2. Replace on F then copy F→G (never G→F).
3. Update any Base44 fields that store the online coloring URL if present.
4. Verify scan → Canva coloring works on desktop + iPhone/iPad before site publish.

## First step (when Rao says go)

**Inventory + Canva account access:** finish the list of coloring folders that have (or need) a Color Online QR, confirm Canva team/login for Access Labs, and create **one pilot** share (e.g. My First Colors or Kids Mandala) end-to-end before batching the rest.
