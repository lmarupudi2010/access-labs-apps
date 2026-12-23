---
cursor:
  subagentId: "bc-818f9ad1-a97e-55ee-9891-3b686f558376"
---

# Kids shelf block design

Checked Wednesday, 23 December 2026, about 2:33–2:50 PM America/Chicago. Design only. Live site `https://accesslabsapps.com`, public Book records, and the public site source at `lmarupudi2010/access-labs-apps` (`main` at `f98ee34`). Nothing on the site, in the catalog, in DNS, or in Drive was changed.

Standing rule: `/cursor/stores/bc-043cb315-344a-4d2e-9380-65c00356d89d/docs/under-13-age-gate.md`. Age is confirmed and stored at login. Children under 13 must not access 13+ content. UI hiding alone is not the gate.

This design covers the children-only shelf view at `/childrens-books`. It also records the adult set the block must name: every 18+ title, Small Habits, Calm Mind, and the 13+ chapter books already flagged on the shelf checks.

## Recommended mechanism

Use **query filtering** on the children’s shelf. Build the shelf list from published Book records, then keep a title only when its own recorded age sits inside ages 3 to 12. Apply that same filtered list to the shelf cards, the shelf age chips, and the shelf search box.

UI hiding is the display of that filtered list. It is not a separate control, and it is not the access gate.

Route filtering of `/books`, `/search`, `/books/{slug}`, checkout, and redeem is the wrong tool for this shelf job. Those routes still have to serve older readers. Closing them for every visitor would change live library, search, reading, checkout, and redeem behavior.

The stored login age remains the control the standing rule requires for any 13+ open. That step is on hold until it can be added without changing login, reading, search, checkout, or redeem for readers who are allowed to use those titles.

## Functional-impact test

Constraint: the block must not break or degrade any site function. A step that would break reading, search, checkout, redeem, or another live function is held. Only a step with no functional impact is recommended.

**Result: the recommended shelf step passes. The full design, as a finished under-13 block, is on hold for every step that would change a live function.**

| Step | What it would do | Impact on live functions | Result |
| --- | --- | --- | --- |
| Keep query filtering on `/childrens-books` | Shelf cards, chips, and shelf search read only the children’s list | Library `/books`, site search `/search`, book pages, reader, checkout, and redeem stay as they are | **Pass** |
| Name 18+ titles, Small Habits, Calm Mind, and the flagged 13+ chapter books in that same shelf list rule | Makes the adult and chapter-book cases explicit on the shelf | Same shelf-only list. No change to other routes | **Pass** |
| Hide 13+ chips only in the shelf chrome | Would leave a title reachable if the list still held it | Incomplete, and UI hiding alone is not the gate | Not recommended |
| Filter site search, the main library, or book pages for every visitor | Older titles would disappear from search and the library, and some book pages would stop opening | Degrades search and reading for 13+ and adult readers | **Hold** |
| Add stored age at login and enforce it in the reader | Standing-rule gate | Login does not collect age today. Adding the step changes login. Enforcing it before that stored age exists would change reading, redeem, and guest pass | **Hold** |
| Unpublish titles, or take `/health-guide` off the site | Removes adult stock | Changes catalog and a live reading page | **Hold** |
| Block checkout or redeem for named titles | Stops purchase or a guest code from opening a title | Changes checkout and redeem | **Hold** |

The shelf step that passes does not finish the standing rule. A child who leaves the shelf can still open older titles today. That remaining gap is recorded below. Closing it is held, because the steps that would close it change live functions.

## Why a blanket 13+ cutoff is not enough

The children’s shelf already uses `childrenShelfBooks` in `src/lib/childrenShelf.js`. A book stays on the shelf only when `recordAgeRange` in `src/lib/ageBands.js` returns a range whose top age is 12 or under, and whose range still reaches age 3. Live published count on this check: **893**. Shelf count: **836**.

A cutoff that only drops books whose lowest age is 13 or higher would miss the chapter books that start at 10 or 11 and reach 13 or 15. Those titles sit on the Ages 9–12 library chip, because `bandForLowestAge` files a book by its lowest age. The shelf rule uses the top of the range, so a range that reaches 13 stays off.

The adult set also needs its own names. Small Habits, Calm Mind is stored as `ageRange` **Adults**, `age_min` 16, `age_max` 99. Complete Health and Fitness Guide is Ages 18+. A 13+ cutoff would drop both only after the numbers are read. The shelf rule must read `age_min`, `age_max`, and `ageRange` together, and it must treat an Adults or 18+ label as adult even when a later edit fills only one of those fields.

Fields the filter reads, in the order `recordAgeRange` already uses:

1. `age_min` and `age_max`, when both are numbers and `age_max` is at least `age_min`
2. `age_band` or `ageGroup`, when a standard band is stored
3. `ageRange` text, including Adults, Ages 18+, Ages 16+, Ages 13+, and ranges such as Ages 10–13

`category` and `bookType` identify the chapter books. They do not decide the age. `reading_level` and `readingLevel` are not an audience gate. `slug` and `catalogNumber` name the record. `isPublished` keeps unpublished rows off every public list.

## Live routes checked

| Route | What a visitor can do today |
| --- | --- |
| `/childrens-books` | Children’s shelf, **836 books for ages 3–12**. Chips: All ages 3–12, Ages 3–5, Ages 6–8, Ages 9–12. Own search box. The rendered shelf HTML did not contain Small Habits, Complete Health, The Family Business, The Horizon Seekers, 13+, 16+, or 18+. |
| `/books` | Main library, **893 books**. Age browse includes Ages 13+, **26 titles**. |
| `/books?age=13%2B` | 26 books, including Small Habits, Calm Mind, Complete Health and Fitness Guide, Train Your Brain, The Shelf of Screws, and Brave Minds Chapter Stories labeled Ages 47+. |
| `/books?category=Non-Fiction` | 17 books, including Small Habits, Calm Mind and Complete Health and Fitness Guide. |
| `/search?q=Complete Health and Fitness Guide` | 2 book results, both Ages 18+: the English guide and the Telugu guide. |
| `/search?q=Small Habits, Calm Mind` | First page of search reads 300 books. This title is outside that first batch, so the first page says Load more. The published record is still in the catalog, and the Non-Fiction library lists it. |
| `/search?q=The Family Business` and `/search?q=The Horizon Seekers` | Same first-batch limit. The Family Business book page and The Horizon Seekers book page both open. |
| `/books/small-habits-calm-mind` | Opens. Ages 16+. Sample pages. $16.99. No older-reader lock. |
| `/books/complete-guide-for-health-and-fitness` | Opens. Ages 18+. Sample pages. $16.99. No older-reader lock. |
| `/books/the-family-business` | Opens. Chapter Book, Ages 10–13. Read for Me offered. No age lock. |
| `/books/the-horizon-seekers` | Opens. Chapter Book, Ages 11–15. Page text: for ages 11–15. No age lock. |
| `/books/the-shelf-of-screws` | Fiction lock: readers aged 13 and over, device confirmation. |
| `/books/glass-beneath-the-tide` | Book not found on this check. The published Ages 16+ record is still in the library list. |
| `/books/just-being-there` | Children’s book page opens. Ages 6–9. |
| `/checkout?bookId=6b078aab16d1f60d855409cf` | Checkout opens for Small Habits, Calm Mind at $16.99. |
| `/redeem` | Redeem form opens. READFREE7 is offered on the site. |
| `/health-guide` | Full Complete Health and Fitness Guide text opens, with no age lock. |
| `/read-along-library` | Age chips include **Teens**. |

13+ titles are still reachable off the shelf. The children’s shelf list leaves them off. The library, Non-Fiction filter, 13+ filter, book pages, checkout, and `/health-guide` still open them.

## Adult titles the shelf block covers

Adult here means a published title labeled 18+, or labeled Adults. Small Habits, Calm Mind is in this set because the record says Adults. The page shows Ages 16+.

| Title | Catalog no. | Slug | `ageRange` | `age_min` | `age_max` | `category` | Shelf treatment |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Small Habits, Calm Mind | NF-0011 | `small-habits-calm-mind` | Adults | 16 | 99 | Non-Fiction | Off the shelf. Range top is 99, and the label is Adults. Book page, Non-Fiction library, 13+ filter, and checkout still open. |
| Complete Health and Fitness Guide | NF-0001 | `complete-guide-for-health-and-fitness` | Ages 18+ | 18 | 99 | Non-Fiction | Off the shelf. Site search finds it. Book page and `/health-guide` still open. |
| సంపూర్ణ ఆరోగ్య మరియు ఫిట్‌నెస్ గైడ్ | NF-0006 | `complete-health-and-fitness-guide-telugu` | Ages 18+ | 18 | empty | Non-Fiction | Off the shelf. `ageRange` Ages 18+ supplies the range when `age_max` is empty. Search finds it. |
| Build an Eighty-Pound Backyard Organic Farm | NF-0007 | `build-an-eighty-pound-backyard-organic-farm` | Ages 18+ | 18 | empty | Non-Fiction | Off the shelf. Same 18+ rule. |
| ఎనభై పౌండ్ల పెరటి సేంద్రియ తోట నిర్మించండి | NF-0008 | `build-an-eighty-pound-backyard-organic-farm-telugu` | Ages 18+ | 18 | empty | Non-Fiction | Off the shelf. Same 18+ rule. |

The shelf rule for these five: drop the title when the recorded range starts at 18 or above, when the range top is 18 or above and the label is adult, or when `ageRange` says Adults or Ages 18+. Small Habits, Calm Mind matches Adults and a range of 16 to 99.

## 13+ chapter books the shelf block covers

These are the published chapter books whose range reaches 13. A lowest-age 13+ cutoff would keep them, because each one starts under 13. The shelf rule drops them because the range top is above 12. `category` is Chapter Book, except the Twelve collection, which is Book Collection.

The Horizon Seekers is the chapter book that runs to 15. The Twelve stories are the chapter books that reach 13.

| Title | Catalog no. | Slug | Age | Shelf treatment |
| --- | --- | --- | --- | --- |
| The Senior Center Tech Club | ST-0327 | `the-senior-center-tech-club` | Ages 10–13 | Off. Top age 13. |
| Many Roads Home | ST-0328 | `many-roads-home` | Ages 10–13 | Off. Top age 13. |
| The Other Side of the Argument | ST-0329 | `the-other-side-of-the-argument` | Ages 10–13 | Off. Top age 13. |
| The Friend Who Moved On | ST-0330 | `the-friend-who-moved-on` | Ages 10–13 | Off. Top age 13. |
| Standing Up to the Group | ST-0331 | `standing-up-to-the-group` | Ages 10–13 | Off. Top age 13. |
| The Long Game | ST-0332 | `the-long-game` | Ages 10–13 | Off. Top age 13. |
| The Job Interview | ST-0333 | `the-job-interview` | Ages 10–13 | Off. Top age 13. |
| It's Okay to Not Be Okay | ST-0334 | `its-okay-to-not-be-okay` | Ages 10–13 | Off. Top age 13. |
| The Girl Who Questioned Everything | ST-0335 | `the-girl-who-questioned-everything` | Ages 10–13 | Off. Top age 13. |
| The Pineapple Plan | ST-0336 | `the-pineapple-plan` | Ages 10–13 | Off. Top age 13. |
| The Robotics Championship | ST-0337 | `the-robotics-championship` | Ages 10–13 | Off. Top age 13. |
| Bigger Than the Screen | ST-0338 | `bigger-than-the-screen` | Ages 10–13 | Off. Top age 13. |
| The Scholarship Dream | ST-0339 | `the-scholarship-dream` | Ages 10–13 | Off. Top age 13. |
| The Viral Video | ST-0340 | `the-viral-video` | Ages 10–13 | Off. Top age 13. |
| The Family Business | ST-0341 | `the-family-business` | Ages 10–13 | Off. Top age 13. Book page still opens, with no age lock. |
| Twelve: Ready for Anything | ST-0203 | `twelve-ready-for-anything-volume` | Ages 10–13 | Off. Collection for the same series. |
| The Horizon Seekers | ST-0393 | `the-horizon-seekers` | Ages 11–15 | Off. Top age 15. Book page still opens. Page text says ages 11–15. |

Chapter books that stay on the shelf, because the range ends at 12 or under: Kyle’s Doodle Diary, Ages 8–12; Brave Minds titles The Just-in-Case Club, Ask Before You Answer, and Chef Nia’s Lunchbox Challenge, Ages 6–12; Brave Minds Chapter Stories: Books 1-3, Ages 6–12; Amazing Me chapter stories through Ages 9–11.

Brave Minds Chapter Stories, the Picture Book record labeled Ages 47–47, stays off because the stored top age is 47. That 47 looks like a bad age. The three Brave Minds chapter books themselves are children’s titles and stay eligible.

## Other titles the same shelf rule already leaves off

The shelf view also leaves off 13+ and 16+ titles that are not in the adult 18+ set and are not chapter books. They stay off because the range top is above 12. They remain reachable off the shelf.

- 13+ fiction: The Shelf of Screws, The List in the Toolbox.
- 13+ and 15+ non-fiction: Life of Positive Thinking and Growth and the Telugu edition; Train Your Brain and the Telugu edition.
- 16+ novels, including Glass Beneath the Tide, Shift Lead, Echoes Beneath the Veil, and the Whispers of Blackwood Bay records.
- Ranges that start under 13 and cross 12, beside the chapter books: Life Skills Quest Ages 10–14, The Maybe Box collections, Joe and the Whisper That Grew Ages 11–13, Tessa and the Box That Wasn’t Magic Ages 12–14, The Burping Bunny Bandit Ages 8+.
- Published books with no usable age, including Tides of Fire and Glass and the second Echoes Beneath the Veil row.

## Where each mechanism applies

| Place | Mechanism | Why |
| --- | --- | --- |
| `/childrens-books` list | Query filtering | `useLibraryIndex` loads published books. `childrenShelfBooks` keeps only ages 3 to 12. This is the shelf gate for the view. |
| Children’s shelf search and age chips | Query filtering, then UI display | Search and chips run on the already filtered list. A 13+ or adult title is absent before the visitor types. |
| Children’s shelf cards | UI display of the filtered list | Cards show the titles the query kept. Hiding a card while the list still held the title would not be enough. |
| `/books` and `/books?age=13%2B` | No shelf filter | The main library still lists every published title. Changing that list would degrade library browse. Hold any library-wide hide. |
| `/search` | No shelf filter | Site search still reads the published catalog. Changing that result set would degrade search. Hold any site-wide search hide. |
| `/books/{slug}` and the reader | No shelf filter | Direct links still open. Fiction novels use a device confirmation, which is not the stored login age. Closing these pages for every visitor would degrade reading. Hold. |
| Checkout and redeem | No shelf filter | Checkout for Small Habits, Calm Mind still opens. Redeem still opens the library. Changing either would degrade those functions. Hold. |
| Login | Stored age, later | The standing rule needs age confirmed and stored at login. Login does not ask for age today. Adding that step changes login. Hold until it can be done without breaking sign-in for current readers. |
| Reader access check | Stored age, later | `verifyBookAccess` checks sign-in, purchase, plan, and guest pass. It does not check a stored age. Adding that check changes reading. Hold until the login age exists and allowed readers still open the titles they can open today. |

## What this design does not do

This design does not change the site. It does not unpublish adult titles. It does not add a login age question. It does not treat the current fiction confirmation as the under-13 gate.

The children-only shelf can keep 18+ titles, Small Habits, Calm Mind, and the flagged 13+ chapter books out of that shelf view with the query filter already on the shelf. That step passes the functional-impact test.

Keeping an under-13 reader from reaching those titles off the shelf needs the stored login age, enforced on search, book pages, the reader, redeem, and direct links. Those steps change live functions, so they stay on hold.
