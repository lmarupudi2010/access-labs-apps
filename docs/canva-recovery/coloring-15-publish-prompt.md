# Base44 prompt — publish 15 unpublished coloring books

Copy the block below into Base44. Do not run until Rao says so.

---

```
You are publishing Access Labs coloring books on accesslabsapps.com (Base44).

MODE: {{MODE}}
  - single: process only BOOK_NUM = {{BOOK_NUM}}
  - batch: process every book in BOOK_LIST below

BOOK_LIST (15 unpublished, size/DPI accepted — no upscale required):
570 Farm Animal Coloring Book | folder 570_Farm-Animal-Coloring-Book
571 Feelings Coloring Book | folder 571_Feelings-Coloring-Book
583 My First Books 3-1 Series | folder 583_My-First-Books-3-1-Series
590 Space Coloring Book | folder 590_Space-Coloring-Book
883 Robo Lab Inventors and Robots Coloring Book | folder 883_Robo-Lab-Inventors-and-Robots-Coloring-Book
884 Dragon Riders of Skyhold Coloring Book | folder 884_Dragon-Riders-of-Skyhold-Coloring-Book
885 World Wonders Adventure Coloring Book | folder 885_World-Wonders-Adventure-Coloring-Book
886 Sports Stars Play Every Game Coloring Book | folder 886_Sports-Stars-Play-Every-Game-Coloring-Book
887 Fashion Design Studio Coloring Book | folder 887_Fashion-Design-Studio-Coloring-Book
888 The Detective Club Mystery Case Files Coloring Book | folder 888_The-Detective-Club-Mystery-Case-Files-Coloring-Book
889 Space Station Crew Life in Orbit Coloring Book | folder 889_Space-Station-Crew-Life-in-Orbit-Coloring-Book
890 Time Travel Twins Ancient Worlds Coloring Book | folder 890_Time-Travel-Twins-Ancient-Worlds-Coloring-Book
891 Mermaid Academy Under the Sea Coloring Book | folder 891_Mermaid-Academy-Under-the-Sea-Coloring-Book
892 Turbo Track Race Cars and Monster Trucks Coloring Book | folder 892_Turbo-Track-Race-Cars-and-Monster-Trucks-Coloring-Book
893 Rainbow Hooves Unicorn Coloring Book | folder 893_Rainbow-Hooves-Unicorn-Coloring-Book

SOURCE FILES (prefer G ready-to-upload; F is master if G incomplete):
G:\My Drive\Coloring books\<folder>\
F:\Coloring Books\<folder>\

For each book, do ALL of the following. Skip any already isPublished=true.

1) UPLOAD FILES
- Upload cover image, interior PDF (and page images if required by current Coloring Book pipeline).
- Keep private storage / signed download URLs consistent with existing published coloring books.
- Do not delete or overwrite other books.

2) REGISTER CATALOG (Book + DigitalProduct as used by live coloring)
Create or update records with:
- title (human title from folder name, spaces not underscores)
- catalog / folder number
- bookType = "Coloring Book"
- category = "Coloring Book"
- pageCount (count interior pages accurately)
- cover image URL
- download / PDF URL
- slug (kebab-case from title)
- isPublished = true when upload + metadata succeed
- QR / online coloring target: https://accesslabsapps.com/color/{slug}/1
  (or coloring-packs pilot path if this title is a pilot pack)
  NEVER point QR or public_qr to /read/{slug} (read-along). Coloring must open the online coloring canvas.

3) FREE VS PAID SECTION PLACEMENT (audit rules)
- FREE (full download / Free Samples / free printables coloring): only coloring books with pageCount ≤ 3, OR true single-page coloring samples. Put those on the free shelf / Free Samples; isFree=true; show on free section.
- PAID: every coloring book with pageCount > 3. Place under paid printables Colouring / coloring books shelf; isFree=false; price per Access Labs coloring book rules ($4.99 if ≤10 pages, $6.99 if >10 and <100 unless a known exception).
- Do NOT leave free samples in the paid Colouring chip.
- Do NOT put full coloring books in Activity Packs.
- Theme packs / digital coloring packs (e.g. Robo Lab … Turbo Track when sold as digital packs) also need DigitalProduct rows under Digital Products with category Coloring Book / Printable Coloring Pack as matching existing published packs.

4) VERIFY PER BOOK
- Record appears published on site catalog.
- Cover shows.
- Free vs paid section matches pageCount rule.
- Opening the coloring QR /color/{slug}/… loads the canvas (not read-along).
- Report: book number, title, pageCount, free/paid, URLs, any failure.

OUTPUT: a table of all processed books with status ok/fail and links. Stop on auth or missing-file errors and list which books still need files.
```

---

## Ready to run?

Draft ready to copy. Do not run until Rao confirms. Note: 883–892 may lack standalone images on G; verify PDF/cover exist before batch publish.

## Base44 editor load status

- **Workspace skill:** `coloring-15-publish` (Base44 Workspace → Skills; enabled for Builder).
- **Chat composer on Rao’s right screen:** not confirmed from this VM (no Base44 window on agent DISPLAY; computer-use agent blocked by model quota). Do not treat as pasted into the open chat until Rao or a desktop worker confirms.
