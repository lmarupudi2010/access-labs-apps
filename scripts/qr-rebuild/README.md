# Coloring-book Canva QR rebuild

Rebuild **coloring book** print QR PNGs so they encode durable **Canva share URLs** (`/design/.../view` or `/s/...`).

**Storybook QRs are out of scope** — do not point `ReadAlong_QR_Code.png` for stories at Canva; those stay `accesslabsapps.com/read/{slug}`.

This PR delivers the script, sample mapping, and fixture test only. **Do not run `--apply` against live F:/G: books** until real Canva share URLs exist and Rao approves.

## Install

```bash
cd scripts/qr-rebuild
npm install
```

## Dry-run (safe — no F/G writes)

Plan only:

```bash
node rebuild-coloring-canva-qr.mjs --map sample-mapping.csv --dry-run
```

Plan **and** emit verified PNGs into a local folder (still no F/G):

```bash
node rebuild-coloring-canva-qr.mjs --map sample-mapping.csv --dry-run --out-dir ./out-dry
```

Or:

```bash
npm run dry
```

## Fixture test (no F: drive)

```bash
cd scripts/qr-rebuild
npm test
```

Generates QRs under a temp directory, decodes them with jsQR, and asserts the payload equals the expected Canva URL. Error correction level **H**, default width **1200px**.

## Mapping input

CSV (`sample-mapping.csv`):

```csv
folder,canva_url
589_Sea-Life-Coloring-Book,https://www.canva.com/design/DAG…/view
```

Text (`sample-mapping.txt`):

```text
589_Sea-Life-Coloring-Book	https://www.canva.com/design/DAG…/view
```

Only real Canva share links are accepted. Rejected: `/edit`, template links, `accesslabsapps.com/read|color|coloring…`.

Replace sample/placeholder URLs before any live apply.

## Later: apply on the desktop (F first, then F→G)

When share URLs are ready:

```bash
node rebuild-coloring-canva-qr.mjs --map mapping.csv --apply
```

What `--apply` does per row:

1. Write `F:\Coloring Books\<folder>\02_Interior\ReadAlong_QR_Code.png` (ECC **H**, high-res PNG).
2. Decode-verify the PNG equals the mapped Canva URL.
3. Write sidecar `F:\Coloring Books\<folder>\05_Metadata\canva-share-url.txt`.
4. Copy those files **F → G** (`G:\My Drive\Coloring books\...`). **Never G → F.**
5. Decode-verify the G copy.

Optional:

| Flag | Meaning |
| --- | --- |
| `--no-copy-g` | Write F only |
| `--f-root` / `--g-root` | Override Windows roots |
| `--qr-relpath` | Override relative QR path |
| `--width 1500` | Larger PNG |
| `--verify-png file.png --expect URL` | Decode one existing PNG |

## Related

- Recovery docs: `docs/canva-recovery/`
- Desktop Canva pilots: `scripts/canva-recovery/` (no QR rewrite there)
