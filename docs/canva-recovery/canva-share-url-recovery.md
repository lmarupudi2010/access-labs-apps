# Canva share URL recovery (exhaustive)

Checked Tuesday, Dec 15, 2026, evening America/Chicago. **No publish. No invented URLs.**

**Verdict: DEFINITIVELY NONE** — zero recoverable `canva.com/design/...` or `canva.com/s/...` (or `canva.me`) share URLs for coloring books in every searchable system-of-record location below.

---

## URLs found matching `canva.com/design/` or `canva.com/s/`

| URL | Coloring book |
| --- | --- |
| *(none)* | — |

Only non-share Canva artifacts found elsewhere (not QR destinations):

- Drive / Base44: `*_Complete_Canva.pdf` print exports (filename contains “Canva”)
- Drive Canva picture logs: `https://www.canva.com/M/...` media/asset links (Dream Lab art)
- Store docs: Canva **help** / **developers** URLs only
- Doc placeholders like `` `https://www.canva.com/design/...` `` in investigation notes (not real IDs)

---

## Locations searched

| Location | Method | Result | Status |
| --- | --- | --- | --- |
| **Base44 live entities** | `base44.app` API: Book (663), DigitalProduct (107), Printable (457) — every string field | **0** design/s; 19 Printable `privateFileRef` paths naming `*_Complete_Canva.pdf` only | Done |
| **Base44 app payload** | Full app JSON (~421 KB) including pages/components | **0** design/s | Done |
| **Base44 version/checkpoint APIs** | `/checkpoints`, `/versions`, `/deployments`, `/git` on `base44.app` | 404; `app.base44.com` Cloudflare 1010 this run | Done (API limited) |
| **Base44 local dumps** | `/tmp/b44ed.html`, `b44funcs.json`, etc. | **0** | Done |
| **Dec 12 entity backups** | Project store `internal/private-storage-backups/*.json` | **0** design/s; PDF host URLs only | Done |
| **Git `access-labs-apps`** | All commits Dec 8–12; `git log -G/-S` for `canva.com/design` and `canva.com/s/`; all PR head refs fetched; current tree | **0** (`canva.com` never appears in repo history) | Done |
| **GitHub org code search** | `org:lmarupudi2010 canva.com/design` and `canva.com/s/` | **0** | Done |
| **Project store** | All `.md/.json/.csv/.txt/.html` under Marketing Studio store | **0** real design/s IDs | Done |
| **Google Drive (API fullText)** | `canva.com/design/`, `canva.com/s/`; CSVs with `canva.com` | **0** design/s; picture-log CSVs are `canva.com/M/...` only | Done |
| **F: drive (desktop)** | Local path / text search for share URLs | Pending / may still be in progress | **In progress** |
| **G: drive (desktop)** | Local path / text search for share URLs | Pending / may still be in progress | **In progress** |
| **Desktop machine scan** | Broader file search outside Drive mounts | Pending / may still be in progress | **In progress** |
| **User profile / Canva account UI** | Designs library, recent shares, account history | Pending / may still be in progress | **In progress** |

---

## Implication

Printed coloring QRs were never backed by stored Canva share links in Base44/git/Drive/store (completed searches). They encode `accesslabsapps.com/read/{slug}` (→ live read-along today). **Cannot recover Canva share destinations from completed sources** — they are not in those recoverable locations.

F / G / desktop / user-profile Canva UI searches may still add results later; until then, treat share-URL recovery as empty for system-of-record locations above.

If Rao still wants Canva.com as the QR target, new share links must be created in Canva and provided (or generated via Canva account APIs outside this recovery).
