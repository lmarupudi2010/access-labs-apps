# Free access and file storage rules

## Free access

- **3 free read-along books.** Three books are free for everyone, signed in or not: *Maya's Magic Manners*, *The Clever Little Ant* and *The Friendship Tree*. They are the books with `Book.isFree = true`.
- **Draw Every Animal: one free book from each of its three collections.** The collections overlap (Books 1 and 2, Books 3 and 4, and the Complete 5-Book Collection), so the free books are *Draw Every Animal 1: Pets, Farm and Wild Land*, *Draw Every Animal 3: Birds and Flying Creatures* and *Draw Every Animal 5: Dinosaurs, Prehistoric and Fantasy*. Every other Draw Every Animal part (books 2 and 4) and every collection record (ST-0658, ST-0659, ST-0660) has `isFree = false`.
- Coloring books of 3 pages or fewer are also full free downloads.
- Everything else is **sample-only**: a visitor gets preview pictures and a sample of the first pages (at most 3, never more than half the file) until they buy the item or hold a plan that includes it. "Free" on any other record means a sample to encourage buying.

The rule lives in `base44/shared/downloadAccess.js` (`decideDownload`), with tests in `base44/shared/downloadAccess.test.js`.

## Where a paid file lives

- A paid file is **never** stored as a public address on a record. Its copy is in Base44 private storage (`mp/private/...`), referenced by `Book.privateFiles.completePdf`, `Book.sourceCoverPdfUrl` / `Book.privateFiles.coverWrap`, `Printable.privateFileRef` or `DigitalProduct.file_uri`. The server signs a short-lived link only after the caller's purchase, plan or admin role is checked (`getProtectedDownload`, `getDigitalDownloadUrl`, `getStoryPrintableDownload`, `getBookFiles`, `getBookPreview`).
- `Book.completePdfUrl`, `Book.coverWrapPdfUrl`, `Printable.downloadUrl` / `lockedDownloadUrl` and `DigitalProduct.downloadUrl` hold an address only for a free file (cover wraps stay empty for every title — they are print production files, not free samples).
- **Admin-only fields are still searchable.** A field-level "admins only" read rule hides the value from results, but an anonymous `$regex` filter on the field still matches, so a visitor can rebuild a hidden address one character at a time. Entity security rules cannot switch this off. Keep paid addresses out of every entity field, and never filter on a hidden field in the frontend; ask `getProtectedDownload { action: "available" }` which records have a file.
- The R2 bucket serves every key on its public r2.dev domain, so an `r2private://` reference is not private. Do not use R2 for paid files unless the bucket is made private.
