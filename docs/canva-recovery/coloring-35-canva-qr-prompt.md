# Base44 prompt — QR update via `Book.coloring_qr_url` (35 published coloring books)

Copy the block below into Base44. **Do not run until Rao says so.**  
Scope: **write `coloring_qr_url` only** — no republish, no re-upload of book PDFs, no free/paid changes, no F/G QR PNG apply.

**App support (merged code):** `Book.coloring_qr_url` is the preferred QR destination. The on-site QR renderer (`coloringShortUrl` / `ColoringPageQr`) uses that field when set; otherwise it keeps `/color/{slug}/{page}`.

---

## Live-record map (six duplicate / dual-catalog titles)

Source: Base44 entity backup `book-2026-12-12-after.json` + `digital-2026-12-12-after.json` (read-only). **Do not write to live Base44 in this research pass.**

Among the 35 published coloring folders, these six titles are ambiguous under different catalog numbers. **Always update the Live Book row only.**

| Folder | Title | Live Book (write `coloring_qr_url` here) | Duplicate / do-not-write |
| ---: | --- | --- | --- |
| 564 | Construction Trucks at Work Coloring Book | **ST-0554** Book `6b121f70b622c8db3b03b183` | DigitalProduct **DP-0083** `6b121f74b622c8db3b03b18e` |
| 565 | Dinosaurs Coloring Book | **CL-0003** Book `6aea01e4ecb7a6ef583194fb` | Do not use booklet **ST-0555** (folder 566) |
| 566 | Dinosaurs Coloring Booklet | **ST-0555** Book `6b121f70b622c8db3b03b184` | DigitalProduct **DP-0084**; do not use **CL-0003** (folder 565) |
| 574 | I Am Brave, I Am Kind Coloring Book | **ST-0556** Book `6b121f70b622c8db3b03b185` | DigitalProduct **DP-0085**; storybook **ST-0564** is not the coloring book |
| 591 | Sweet Treats and Cute Food Coloring Book | **ST-0557** Book `6b12b92501c7e4b7b879a840` | DigitalProduct **DP-0086** `6b12b92901c7e4b7b879a84f` (no second CL- Book in the Dec 12 backup) |
| 593 | Unicorns, Mermaids and Fairies Coloring Book | **ST-0560** Book `6b12b92501c7e4b7b879a843` | DigitalProduct **DP-0089** `6b12b92901c7e4b7b879a852` |

Note: several coloring titles were numbered `ST-` instead of `CL-`. The permanent `catalogNumber` stays; the live Book id above is still the write target.

---

```
You are updating Access Labs coloring books on accesslabsapps.com (Base44).

SCOPE: Set Book.coloring_qr_url to the Canva share URL for the 35 already-published coloring books listed below.
DO NOT publish new books. DO NOT re-upload complete PDFs. DO NOT change isFree, price, pageCount, covers, or shelf placement unless saving coloring_qr_url on the same record requires it.
DO NOT write DigitalProduct rows for the six dual-catalog titles (use LIVE_BOOK_MAP).
DO NOT apply or rewrite QR PNGs on F: or G:.

MODE: {{MODE}}
  - single: process only BOOK_NUM = {{BOOK_NUM}}
  - batch: process every book in BOOK_LIST below

FIELD TO WRITE (only this):
  Book.coloring_qr_url = <durable Canva share URL>
The site QR renderer prefers coloring_qr_url when set; otherwise it builds https://accesslabsapps.com/color/{slug}/{page}.

LIVE_BOOK_MAP (resolve duplicates before any write — Live Book id wins):
564 Construction Trucks → Book ST-0554 id=6b121f70b622c8db3b03b183 (skip DP-0083)
565 Dinosaurs Coloring Book → Book CL-0003 id=6aea01e4ecb7a6ef583194fb (skip ST-0555 booklet)
566 Dinosaurs Coloring Booklet → Book ST-0555 id=6b121f70b622c8db3b03b184 (skip CL-0003 and DP-0084)
574 I Am Brave coloring → Book ST-0556 id=6b121f70b622c8db3b03b185 (skip DP-0085 and story ST-0564)
591 Sweet Treats → Book ST-0557 id=6b12b92501c7e4b7b879a840 (skip DP-0086)
593 Unicorns Mermaids Fairies → Book ST-0560 id=6b12b92501c7e4b7b879a843 (skip DP-0089)

BOOK_LIST (35 already published — coloring_qr_url only):
530 Mysterious Book of Magic Coloring Book | folder 530_Mysterious-Book-of-Magic-Coloring-Book | live Book CL-0020
531 Lets Color Coloring Book | folder 531_Lets-Color-Coloring-Book | live Book CL-0021
551 Axolotl Coloring Book | folder 551_Axolotl-Coloring-Book | live Book CL-0034
552 Capybara Coloring Book | folder 552_Capybara-Coloring-Book | live Book CL-0035
553 Solar System Coloring Book | folder 553_Solar-System-Coloring-Book | live Book CL-0036
556 Hidden Pictures and Find It Adventures | folder 556_Hidden-Pictures-and-Find-It-Adventures | live Book CL-0037
557 Color by Number and Shape | folder 557_Color-by-Number-and-Shape | live Book CL-0026
558 Kids Mandala Coloring Book | folder 558_Kids-Mandala-Coloring-Book | live Book CL-0039
560 Festivals of India Coloring Book | folder 560_Festivals-of-India-Coloring-Book | live Book CL-0040
561 Helpers in Our Community Coloring Book | folder 561_Helpers-in-Our-Community-Coloring-Book | live Book CL-0041
562 Alphabet Tracing Coloring Booklet | folder 562_Alphabet-Tracing-Coloring-Booklet | live Book CL-0001
563 Bugs and Garden Friends Coloring book | folder 563_Bugs-and-Garden-Friends-Coloring-book | live Book CL-0002
564 Construction Trucks at Work Coloring Book | folder 564_Construction-Trucks-at-Work-Coloring-Book | live Book ST-0554 id=6b121f70b622c8db3b03b183
565 Dinosaurs Coloring book | folder 565_Dinosaurs-Coloring-book | live Book CL-0003 id=6aea01e4ecb7a6ef583194fb
566 Dinosaurs Coloring Booklet | folder 566_Dinosaurs-Coloring-Booklet | live Book ST-0555 id=6b121f70b622c8db3b03b184
567 Dinosaurs Doing Everyday Things Coloring Book | folder 567_Dinosaurs-Doing-Everyday-Things-Coloring-Book | live Book CL-0038
568 Dinosaurs Lined Styled coloring book | folder 568_Dinosaurs-Lined-Styled-coloring-book | live Book CL-0027
569 Easter and Spring Fun Coloring Book | folder 569_Easter-and-Spring-Fun-Coloring-Book | live Book CL-0028
572 Halloween Friendly Monsters Coloring Book | folder 572_Halloween-Friendly-Monsters-Coloring-Book | live Book CL-0029
573 Happy Mabel Animals Coloring Book | folder 573_Happy-Mabel-Animals-Coloring-Book | live Book CL-0005
574 I Am Brave I Am Kind Coloring Book | folder 574_I-Am-Brave-I-Am-Kind-Coloring-Book | live Book ST-0556 id=6b121f70b622c8db3b03b185
578 My 1 2 3 Counting Coloring book | folder 578_My-1-2-3-Counting-Coloring-book | live Book CL-0007
579 My ABC Coloring Book | folder 579_My-ABC-Coloring-Book | live Book CL-0008
582 My First Big Coloring Book | folder 582_My-First-Big-Coloring-Book | live Book CL-0030
586 My First Shapes Coloring Book | folder 586_My-First-Shapes-Coloring-Book | live Book CL-0010
587 Pets and Baby Animals Coloring Book | folder 587_Pets-and-Baby-Animals-Coloring-Book | live Book CL-0022
588 Safari Animal Coloring book | folder 588_Safari-Animal-Coloring-book | live Book CL-0011
589 Sea Life Coloring Book | folder 589_Sea-Life-Coloring-Book | live Book CL-0012
591 Sweet Treats and Cute Food Coloring Book | folder 591_Sweet-Treats-and-Cute-Food-Coloring-Book | live Book ST-0557 id=6b12b92501c7e4b7b879a840
592 Things That GO | folder 592_Things-That-GO | live Book CL-0014
593 Unicorns Mermaids and Fairies Coloring Book | folder 593_Unicorns-Mermaids-and-Fairies-Coloring-Book | live Book ST-0560 id=6b12b92501c7e4b7b879a843
594 Valentine Hearts and Hugs Coloring Book | folder 594_Valentine-Hearts-and-Hugs-Coloring-Book | live Book CL-0031
595 When I Growup | folder 595_When-I-Growup | live Book CL-0015
596 Winter and Holiday Fun Coloring Book | folder 596_Winter-and-Holiday-Fun-Coloring-Book | live Book CL-0032
597 Yummy Fruits and Vegies | folder 597_Yummy-Fruits-and-Vegies | live Book CL-0016

=== CANVA_SHARE_URL_INPUT (paste here) ===
Paste one Canva share URL per book below. Use folder name OR book number as the key.
Format (one line each):
  <book_num_or_folder> | <https://www.canva.com/design/.../view or https://www.canva.com/s/...>

Examples (replace PASTE_URL with real links):
530 | PASTE_URL
531 | PASTE_URL
551 | PASTE_URL
… (all 35) …
597 | PASTE_URL
=== END CANVA_SHARE_URL_INPUT ===

INSTRUCTIONS FOR URLS:
- The caller pastes real Canva share URLs into CANVA_SHARE_URL_INPUT above.
- Prefer those pasted URLs as the primary source for coloring_qr_url.
- Fallbacks only if a line is still PASTE_URL or blank:
  1) F:\Coloring Books\<folder>\05_Metadata\canva-share-url.txt (or same path on G)
  2) Any sidecar / metadata field that already stores a canva.com share URL for that folder
- If still missing: SKIP that book and list it under MISSING_CANVA_URL — do not invent URLs

For each book with a real Canva share URL, do ONLY:

1) ACCEPT only durable Canva share links:
   - https://www.canva.com/design/.../view... or https://www.canva.com/s/...
   - Reject /edit-only links, Template links, accesslabsapps.com/color..., /coloring..., and /read/... targets

2) UPDATE the Live Book from LIVE_BOOK_MAP / BOOK_LIST:
   - Set Book.coloring_qr_url to that Canva share URL
   - Do NOT write DigitalProduct for dual-catalog titles
   - Do NOT create new Book records

3) DO NOT:
   - Change isPublished, isFree, price, pageCount, cover, PDF, or free/paid shelf placement
   - Point coloring_qr_url at /read/{slug} or native /color/{slug} canvas
   - Create duplicate records
   - Delete or rewrite files on F or G (including QR PNGs)

4) VERIFY PER BOOK
   - Live Book still published
   - Book.coloring_qr_url equals the Canva share URL
   - Report: book number, title, live Book id + catalogNumber, Canva URL used, or SKIP + reason

OUTPUT: table of all 35 with status ok/skip/fail, live Book id, catalogNumber, and Canva URL. List MISSING_CANVA_URL books separately.
```

---

## Ready to run?

Draft ready to copy. Do not run until Rao confirms and Canva share URLs exist for each book (or accept skips). Schema field `coloring_qr_url` must be published to Base44 with the app before writes succeed.
