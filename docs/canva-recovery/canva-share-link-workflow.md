# Canva share-link creation workflow (coloring QRs)

**Plan only — do not create designs until Rao approves after the 589 Free-tier pilot.**  
**No live Base44 publish** from this recovery work.

## Goal

Printed coloring-book QRs must open durable Canva share URLs:

- `https://www.canva.com/design/.../view...` or
- `https://www.canva.com/s/...`

Not native Color Online, and **not** storybook read-along URLs.

## Account

Use a **Free** personal Canva account (not Business/Pro). Free supports:

- Create designs + PDF import
- Share → Anyone with the link (view or **can edit** for marker/draw paint)
- Template / Brand Template links are paid — **do not use** for QRs

See `canva-free-tier-pilot-gate.md`.

## Steps (per coloring book)

1. Source art: prefer `F:\Coloring Books\<folder>\*_Complete_Canva.pdf` (then G ready-to-upload). Manual assembly notes: `canva-one-book-into-design.md`.
2. Create design named `{folder_number} {title} — Color Online`.
3. Share → Anyone with the link → **can edit** (pilot must confirm paint UX).
4. Copy the share URL. Record only real Canva-returned links in `canva-share-urls.md` (currently empty).
5. After URLs exist: regenerate coloring QR PNGs on **F first**, then F→G. Storybook QRs stay `/read/{slug}`.
6. Optionally run Base44 field updates via `coloring-35-canva-qr-prompt.md` (published) — **only when Rao says**.

## Automation status

- `scripts/canva-recovery/canva-589-*.py` — pilot attempts only; **no share URL produced**.
- No bulk share-link API script in store/repo.
