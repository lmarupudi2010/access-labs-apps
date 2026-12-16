# Base44 prompt — QR update to Canva links (35 published coloring books)

Copy the block below into Base44. **Do not run until Rao says so.**  
Scope: **QR / Canva share URL updates only** — no republish, no re-upload of book PDFs, no free/paid changes.

---

```
You are updating Access Labs coloring books on accesslabsapps.com (Base44).

SCOPE: QR UPDATE TO CANVA LINKS ONLY for the 35 already-published coloring books listed below.
DO NOT publish new books. DO NOT re-upload complete PDFs. DO NOT change isFree, price, pageCount, covers, or shelf placement unless a QR field update requires saving the same record.

MODE: {{MODE}}
  - single: process only BOOK_NUM = {{BOOK_NUM}}
  - batch: process every book in BOOK_LIST below

BOOK_LIST (35 already published — QR → Canva only):
530 Mysterious Book of Magic Coloring Book | folder 530_Mysterious-Book-of-Magic-Coloring-Book
531 Lets Color Coloring Book | folder 531_Lets-Color-Coloring-Book
551 Axolotl Coloring Book | folder 551_Axolotl-Coloring-Book
552 Capybara Coloring Book | folder 552_Capybara-Coloring-Book
553 Solar System Coloring Book | folder 553_Solar-System-Coloring-Book
556 Hidden Pictures and Find It Adventures | folder 556_Hidden-Pictures-and-Find-It-Adventures
557 Color by Number and Shape | folder 557_Color-by-Number-and-Shape
558 Kids Mandala Coloring Book | folder 558_Kids-Mandala-Coloring-Book
560 Festivals of India Coloring Book | folder 560_Festivals-of-India-Coloring-Book
561 Helpers in Our Community Coloring Book | folder 561_Helpers-in-Our-Community-Coloring-Book
562 Alphabet Tracing Coloring Booklet | folder 562_Alphabet-Tracing-Coloring-Booklet
563 Bugs and Garden Friends Coloring book | folder 563_Bugs-and-Garden-Friends-Coloring-book
564 Construction Trucks at Work Coloring Book | folder 564_Construction-Trucks-at-Work-Coloring-Book
565 Dinosaurs Coloring book | folder 565_Dinosaurs-Coloring-book
566 Dinosaurs Coloring Booklet | folder 566_Dinosaurs-Coloring-Booklet
567 Dinosaurs Doing Everyday Things Coloring Book | folder 567_Dinosaurs-Doing-Everyday-Things-Coloring-Book
568 Dinosaurs Lined Styled coloring book | folder 568_Dinosaurs-Lined-Styled-coloring-book
569 Easter and Spring Fun Coloring Book | folder 569_Easter-and-Spring-Fun-Coloring-Book
572 Halloween Friendly Monsters Coloring Book | folder 572_Halloween-Friendly-Monsters-Coloring-Book
573 Happy Mabel Animals Coloring Book | folder 573_Happy-Mabel-Animals-Coloring-Book
574 I Am Brave I Am Kind Coloring Book | folder 574_I-Am-Brave-I-Am-Kind-Coloring-Book
578 My 1 2 3 Counting Coloring book | folder 578_My-1-2-3-Counting-Coloring-book
579 My ABC Coloring Book | folder 579_My-ABC-Coloring-Book
582 My First Big Coloring Book | folder 582_My-First-Big-Coloring-Book
586 My First Shapes Coloring Book | folder 586_My-First-Shapes-Coloring-Book
587 Pets and Baby Animals Coloring Book | folder 587_Pets-and-Baby-Animals-Coloring-Book
588 Safari Animal Coloring book | folder 588_Safari-Animal-Coloring-book
589 Sea Life Coloring Book | folder 589_Sea-Life-Coloring-Book
591 Sweet Treats and Cute Food Coloring Book | folder 591_Sweet-Treats-and-Cute-Food-Coloring-Book
592 Things That GO | folder 592_Things-That-GO
593 Unicorns Mermaids and Fairies Coloring Book | folder 593_Unicorns-Mermaids-and-Fairies-Coloring-Book
594 Valentine Hearts and Hugs Coloring Book | folder 594_Valentine-Hearts-and-Hugs-Coloring-Book
595 When I Growup | folder 595_When-I-Growup
596 Winter and Holiday Fun Coloring Book | folder 596_Winter-and-Holiday-Fun-Coloring-Book
597 Yummy Fruits and Vegies | folder 597_Yummy-Fruits-and-Vegies

CANVA URL SOURCE (prefer in this order):
1) F:\Coloring Books\<folder>\05_Metadata\canva-share-url.txt (or same path on G)
2) Any sidecar / metadata field that already stores a canva.com share URL for that folder
3) If missing: SKIP that book and list it under MISSING_CANVA_URL — do not invent URLs

For each book with a real Canva share URL, do ONLY:

1) ACCEPT only durable Canva share links:
   - https://www.canva.com/design/.../view... or https://www.canva.com/s/...
   - Reject /edit-only links, Template links, accesslabsapps.com/color..., /coloring..., and /read/... targets

2) UPDATE Base44 catalog QR / public coloring link fields on the matching published Book (and DigitalProduct if it stores the same QR target) so the live QR / “color online” / public_qr points to that Canva share URL.

3) DO NOT:
   - Change isPublished, isFree, price, pageCount, cover, PDF, or free/paid shelf placement
   - Point QR at /read/{slug} (read-along) or native /color/{slug} canvas
   - Create new books or duplicate records
   - Delete files on F or G

4) VERIFY PER BOOK
   - Record still published
   - QR / coloring link field equals the Canva share URL
   - Report: book number, title, Canva URL used, fields updated, or SKIP + reason

OUTPUT: table of all 35 with status ok/skip/fail and Canva URL. List MISSING_CANVA_URL books separately.
```

---

## Ready to run?

Draft ready to copy. Do not run until Rao confirms and Canva share URLs exist for each book (or accept skips).

## Base44 editor load status

- **Workspace skill:** `coloring-35-canva-qr` (Base44 Workspace → Skills; enabled for Builder).
- **Chat composer on Rao’s right screen:** not confirmed from this VM (no Base44 window on agent DISPLAY; computer-use agent blocked by model quota). Do not treat as pasted into the open chat until Rao or a desktop worker confirms.
