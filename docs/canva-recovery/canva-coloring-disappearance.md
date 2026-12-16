# Canva coloring disappearance — investigation & regression

Checked Tuesday, Dec 15, 2026, evening America/Chicago (machine UTC). Live: https://accesslabsapps.com. Repo: https://github.com/lmarupudi2010/access-labs-apps. App id: `6aac5b702d3cebcc19353126`.

**Publish status:** HOLD. Do not publish Base44 from this recovery work. Live was rolled back to git `86b736e` (checkpoint `6b1f42f2993227479dd033a5`) after investigation probes. PR #23 is on `main` (`75f02c8`) but **must not** be published until Rao confirms.

---

## Search summary (share / design URLs)

| Source | Result | Status |
| --- | --- | --- |
| Base44 entities + app JSON + Dec 12 backups | **0** `canva.com/design` / `canva.com/s` | Done |
| Git `access-labs-apps` history + PR refs | **0** (`canva.com` never in repo history) | Done |
| GitHub org code search | **0** | Done |
| Project store docs/CSVs/transcripts | **0** real share IDs | Done |
| Google Drive API fullText | **0** design/s; only `canva.com/M/...` media + `*_Complete_Canva.pdf` | Done |
| **F: drive (desktop)** | TBD | **May still be in progress** |
| **G: drive (desktop)** | TBD | **May still be in progress** |
| **Desktop broader scan** | TBD | **May still be in progress** |
| **User profile / Canva account UI** | TBD | **May still be in progress** |

Detail: `canva-share-url-recovery.md`. Empty catalog: `canva-share-urls.md`. Rebuild draft: `canva-coloring-rebuild-plan.md`.

---

## Verdict

There were **never** Canva.com-hosted online coloring pages wired into Access Labs (in completed system-of-record searches).

What Rao remembers as “select + color online via Canva” (~Dec 9–11) was almost certainly the **native** Color online canvas on `accesslabsapps.com` (and/or Canva-exported print PDFs named `*_Complete_Canva.pdf`). The word **Canva** in Drive and backups names print/art files, not a live `canva.com/design/...` coloring destination.

**Cannot restore a Canva.com coloring URL from completed sources** — no lost destination was found there. Rao clarified QRs must open **real canva.com share URLs** (not native Color Online). Rewire is blocked until authentic share links exist (create new, or recover from F/G/desktop/profile if still pending).

The separate QR regression (printed `/read/{slug}` → read-along instead of Color online) is failure mode **A**; native hand-off is already merged on `main` as PR #23 and is **held off live**.

---

## Failure-mode classification

| Code | Meaning | Finding |
| --- | --- | --- |
| **A** | QR scan fails / wrong door | **Primary for site QRs.** Dec 9 printable QR job wrote coloring/activity QRs as `https://accesslabsapps.com/read/{slug}`. Live `/read/{slug}` hands off to read-along (until PR #23 publish). Wrong product for coloring; also wrong if Rao requires Canva.com. |
| **B** | Canva link 404 / dead | **No recovered Canva share target** in Base44/git/Drive API/store. F/G/desktop/profile still open. |
| **C** | Page loads but coloring tool broken | **Not the Dec 9–11 “gone” story for pilots.** Native routes still HTTP 200 on live. |

---

## What “Canva coloring” actually is in this project

| Artifact | Role | Still where? |
| --- | --- | --- |
| `*_Complete_Canva.pdf` on Drive / Base44 file host | Print interiors exported from Canva | Yes |
| Canva Dream Lab / Connect API docs | Book **art** pipeline | Docs only |
| Native Color online (Dec 6 commit `59b0a70`) | On-site canvas | Live routes still answer HTTP 200 |
| Printed QR PNGs | Encode site URLs (not Canva) | F:/G: samples decoded to `accesslabsapps.com/...` |

---

## Timeline (what changed)

| When (America/Chicago) | What |
| --- | --- |
| Sun Dec 6, ~5:47 PM | `59b0a70` — native online coloring + QR link from printed page |
| Dec 6–8 | Pilot packs under `/coloring-packs` |
| Wed Dec 9 | Printable QR job used storybook `/read/{slug}` for coloring/activity — wrong door |
| Fri Dec 11 | Download gating — separate from “Canva pages gone” |
| Tue Dec 15 evening | PR #23 merged on `main` (QR → canvas hand-off) — **not published**; Canva share URL search = empty in completed sources |

---

## Base44 entities

`Book`, `DigitalProduct`, `Printable` schemas have **no** Canva URL / online-coloring fields. Dec 12 backups contain `*_Complete_Canva.pdf` **file** URLs on the Base44 file host, not Canva design links.

---

## Next steps (no publish)

1. Finish any remaining F / G / desktop / Canva-profile searches.
2. If still empty: rebuild per `canva-coloring-rebuild-plan.md` only after Rao approves.
3. Do **not** publish Base44 until Rao says so.
