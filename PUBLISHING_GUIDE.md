# Access Labs Apps — Book Publishing Guide

> **Publisher:** Access Labs Apps · **Website:** [www.accesslabsapps.com](https://www.accesslabsapps.com/)  
> **Print Distribution:** United States & Global (Print-on-Demand via IngramSpark / KDP Print)  
> **Last Updated:** 2026-09-25

---

## 1. Trim Size & Page Count

| Spec | Value |
|---|---|
| **Trim Size** | 8.5″ × 8.5″ (Square) — Standard for picture books |
| **Bleed** | 0.125″ on all outer edges |
| **Interior Margin** | 0.375″ (gutter) |
| **Page Count** | 32–48 pages (multiples of 4 for print) |
| **Binding** | Perfect bound (softcover) or case bound (hardcover) |

---

## 2. Image Specifications

| Spec | Value |
|---|---|
| **Resolution** | 300 DPI (dots per inch) — minimum for print quality |
| **Color Space** | CMYK for print, sRGB for digital reader |
| **Cover Image** | Full-bleed, 300 DPI, includes spine + back cover |
| **Interior Illustrations** | Full-bleed image pages, 300 DPI |
| **File Format** | PDF/X-1a for print, PNG/JPEG for digital |

### Image Enhancement Checklist
- [ ] All images exported at 300 DPI
- [ ] Images sharpened for print (Unsharp Mask, radius 0.8px)
- [ ] Color profile embedded (CMYK for print)
- [ ] Full-bleed images extend 0.125″ beyond trim on all outer edges
- [ ] No upscaling beyond 110% of original size

---

## 3. Page Layout & Borders

### Border Style — Modern Double-Line
Every **text page** uses a modern double-border treatment:
- **Outer line:** 4px solid (thick) — theme accent color
- **Inner line:** 1px solid (thin) — theme accent color
- **Gap between lines:** 8px
- **Border radius:** 0 (sharp corners) or 16px (rounded, modern)

### Page Types — Alternating Facing Spreads
Books follow an **image → text** alternating pattern across facing spreads:

| Page (left) | Page (right) | Layout |
|---|---|---|
| Image page | Text page | Full-bleed image | Bordered text on themed background |
| Image page | Text page | Full-bleed image | Bordered text on themed background |

- **Image pages:** Full-bleed illustration, no border, no page number
- **Text pages:** Themed background gradient, double-line border, circled page number, larger text

### Themed Backgrounds (per scene mood)
Each text page's background matches the scene's emotional mood:

| Mood | Background Gradient | Border Color |
|---|---|---|
| **Bedtime / Calm** | `#EDE7F6 → #E8EAF6` (soft lavender) | `#7E57C2` |
| **Adventure** | `#FFF3E0 → #FFE0B2` (warm amber) | `#E9A23B` |
| **Nature** | `#E8F5E9 → #F1F8E9` (soft green) | `#4CAF50` |
| **Learning** | `#E0F7FA → #E1F5FE` (soft teal) | `#2D6A6A` |
| **Happy / Playful** | `#E8F0FE → #F0E8FE` (soft blue-violet) | `#6B7FB3` |
| **Default** | `#FAF9F5 → #F5F0E8` (warm parchment) | `#2D6A6A` |

Themes are auto-selected from page text keywords (sleep/dream → bedtime, explore/journey → adventure, tree/forest → nature, etc.).

---

## 4. Typography

| Element | Font | Size | Weight |
|---|---|---|---|
| **Story Text** | Inter / system serif | 1.5rem (24px) | 400 |
| **Story Text Line Height** | — | 1.8 | — |
| **Page Title** | Inter | 1.75rem (28px) | 700 |
| **Copyright Text** | Inter | 1rem (16px) | 400 |
| **Back Cover Text** | Inter | 1.125rem (18px) | 400 |
| **Page Number** | Inter | 14px | 600 |

### Page Numbers — Circled
- Font size: **14px**
- Style: **circled** (number inside a 32px circle, 2px border)
- Position: bottom center of each text page
- Image pages: **no page number**

---

## 5. Page Sequence

| Page # | Content | Notes |
|---|---|---|
| 1 | **Front Cover** | Full-bleed cover image, title, author |
| 2 | **Copyright Page** | ISBN, copyright notice, publisher, website, larger text |
| 3 | **Author Story** | Brief author bio, publisher mission |
| 4–N | **Story Spreads** | Alternating image → text pages |
| N+1 | **Back Cover** | Barcode, website, author blurb, publisher logo |

---

## 6. Copyright Page Template

```
© 2026 Access Labs Apps
All rights reserved.

Published by Access Labs Apps
www.accesslabsapps.com

ISBN: [ISBN-13]
Printed in the United States and globally
via IngramSpark and Amazon KDP Print.

No part of this book may be reproduced or
transmitted in any form without written permission
from the publisher.

First Printing: [Month, Year]
```

- Font size: **16px** (increased for readability)
- Text aligned: center
- Positioned: middle of page

---

## 7. Back Cover Specifications

### Layout
- **Top:** Author photo or illustration (optional)
- **Middle:** Book description / author story blurb
- **Bottom Left:** Barcode (EAN-13, generated from ISBN)
- **Bottom Right:** Publisher logo + website URL

### Barcode
- **Format:** EAN-13 (derived from ISBN-13)
- **Size:** 2″ × 1.2″ (standard book barcode)
- **Position:** Bottom-left of back cover
- **Price add-on:** Optional (USD $X.XX)
- **Generation:** Use IngramSpark barcode tool or barcode-generator library

### Website URL
- **www.accesslabsapps.com** — printed on back cover, bottom-right
- Font: 14px, semibold, publisher accent color

---

## 8. Read-Along HTML Files

Each book includes a self-contained **read-along HTML** file for the digital reader:

- **Format:** HTML5 with embedded CSS
- **Features:** Word-by-word highlighting synced with narration
- **Modes:** "Read to Me" (narrated) and "Read by Myself" (text only)
- **Storage:** Saved as BookPage chunks (pageNumber 0, -1, -2, ...)
- **Generation:** Use the `generateBookPublishHtml` backend function from the Production Detail page

### Read-Along HTML Structure
```html
<style>
  /* Themed backgrounds, borders, page numbers — embedded per page */
</style>
<div class="book-page theme-bedtime text-page">
  <div class="page-border">
    <p class="story-text">Story text in readable paragraphs…</p>
  </div>
  <div class="page-number">3</div>
</div>
```

---

## 9. Print Distribution

### United States
- **IngramSpark:** Wholesale distribution to 40,000+ retailers, libraries, and schools
- **Amazon KDP Print:** Amazon.com, Amazon Prime
- **Barnes & Noble:** B&N.com and in-store special order

### Global
- **IngramSpark Global:** 39+ countries including UK, Australia, Canada, EU
- **Amazon KDP Global:** Amazon marketplaces worldwide
- **Bookshop.org:** Independent bookstore network

### Print Locations
Books are printed in the **United States** (primary) and **globally** ( IngramSpark print facilities in UK, Australia, France, Germany, and Brazil) for local fulfillment.

---

## 10. Versioning & Dates

- Every book includes a **publication date** (`publicationDate` field)
- Version numbers tracked per component (cover, interior, audio, timing, QA)
- Reprints update the printing date on the copyright page
- All dates use ISO format (YYYY-MM-DD)

---

## 11. Author Stories

Each book's back cover and copyright page includes:
- **Author name** and brief bio (2–3 sentences)
- **Publisher mission statement** (Access Labs Apps — enriching the modern home)
- **Website:** www.accesslabsapps.com
- **Author story** stored in the Book entity's `description` or `specs` field

---

## 12. Pre-Publish Checklist

- [ ] All images at 300 DPI, CMYK color space
- [ ] Cover image full-bleed with 0.125″ bleed
- [ ] Back cover includes barcode + website URL
- [ ] Copyright page includes ISBN, publisher, website, date
- [ ] Text pages have themed backgrounds + double-line borders
- [ ] Page numbers circled, font 14px, on text pages only
- [ ] Story text at 24px (1.5rem) for readability
- [ ] Alternating image → text spread layout
- [ ] Read-along HTML generated and saved
- [ ] Publication date set on Book entity
- [ ] PDF/X-1a exported for print
- [ ] ISBN registered with Bowker (US) or local ISBN agency