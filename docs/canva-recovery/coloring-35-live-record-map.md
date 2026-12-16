# Coloring 35 — live vs duplicate catalog map

Read-only. Source: Dec 12, 2026 Base44 backups under the Marketing Studio store (`book-2026-12-12-after.json`, `digital-2026-12-12-after.json`). No live Base44 writes.

## Why this map exists

QR / Canva URL writes must target a single **Book** record. Six titles among the 35 published coloring folders are easy to mismatch because they appear under more than one catalog number (ST Book + DP shop twin, and/or two Dinosaurs Book editions).

## Six live-vs-duplicate mappings

| # | Folder | Title | Live Book (write target) | Duplicate / skip |
| ---: | ---: | --- | --- | --- |
| 1 | 564 | Construction Trucks at Work Coloring Book | ST-0554 · `6b121f70b622c8db3b03b183` | DP-0083 · `6b121f74b622c8db3b03b18e` |
| 2 | 565 | Dinosaurs Coloring Book | CL-0003 · `6aea01e4ecb7a6ef583194fb` | ST-0555 booklet (folder 566) |
| 3 | 566 | Dinosaurs Coloring Booklet | ST-0555 · `6b121f70b622c8db3b03b184` | CL-0003 (folder 565); DP-0084 |
| 4 | 574 | I Am Brave, I Am Kind Coloring Book | ST-0556 · `6b121f70b622c8db3b03b185` | DP-0085; storybook ST-0564 |
| 5 | 591 | Sweet Treats and Cute Food Coloring Book | ST-0557 · `6b12b92501c7e4b7b879a840` | DP-0086 · `6b12b92901c7e4b7b879a84f` |
| 6 | 593 | Unicorns, Mermaids and Fairies Coloring Book | ST-0560 · `6b12b92501c7e4b7b879a843` | DP-0089 · `6b12b92901c7e4b7b879a852` |

### Sweet Treats note

The earlier example “ST-0557 and a CL record” does **not** match the Dec 12 Book backup: there is no second Book with a `CL-` catalog for this title. The same-title twin is DigitalProduct **DP-0086**. Live write target remains Book **ST-0557**.

## Field the write job must use

`Book.coloring_qr_url` — preferred by `src/lib/coloringQr.js` (`coloringShortUrl`). When empty, QR falls back to `/color/{slug}/{page}`.
