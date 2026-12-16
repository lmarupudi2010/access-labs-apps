#!/usr/bin/env python3
"""Wire Book.privateFiles.completePdf from Complete Book Printable.privateFileRef.

For the 15 published activity books (865-878, 881). Does not invent files —
only copies an existing mp/private/... reference from the linked Complete Book
printable onto the Book record so getProtectedDownload { kind: book } can sign it.

Usage:
  python scripts/wire-activity-book-private-refs.py           # dry run
  python scripts/wire-activity-book-private-refs.py --apply   # write Base44
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request

APP = "6aac5b702d3cebcc19353126"
BASE = f"https://base44.app/api/apps/{APP}"

# G folder # -> live Book id (MS-242 inventory)
BOOKS = {
    "865": ("6b0eda258f126a99f5bf0b51", "Smart Kids Activity Book"),
    "866": ("6b0eda258f126a99f5bf0b52", "Activity Book for Kids: Fun Every Day"),
    "867": ("6b0eda258f126a99f5bf0b53", "Kids Activity Book: Think, Play, Create and Celebrate"),
    "868": ("6b0eda258f126a99f5bf0b54", "Little Kids Puzzle Book"),
    "869": ("6b0eda258f126a99f5bf0b55", "Animal Adventure Activity Book"),
    "870": ("6b0eda258f126a99f5bf0b56", "Big Activity Bundle, Volume 1"),
    "871": ("6b0eda258f126a99f5bf0b57", "Big Activity Bundle, Volume 2"),
    "872": ("6b17196ed59f414984ef0964", "Snip-Snip Scissor Skills Activity Book"),
    "873": ("6b17199b3cb958907c9bb915", "Trace, Write and Grow Pre-Writing Workbook"),
    "874": ("6b1719b85a2f0c2193cf2aa6", "Make Your Own Comic Book"),
    "875": ("6b171a32696d684655b97d24", "Math Fun Activity Book"),
    "876": ("6b06f8e881aaba22ab5aea31", "Learn to Draw Step by Step Ages 5-9"),
    "877": ("6b12c86bc412c14ad09e2e01", "Little Leaders Money and Business Workbook"),
    "878": ("6aea8d6e2855bd2cb3b11e78", "Mazes and Dot-to-Dots Activity Book"),
    "881": ("6b06f8e881aaba22ab5aea30", "My First Drawing Book Ages 3-6"),
}


def key() -> str:
    k = os.environ.get("base44_api_key") or os.environ.get("BASE44_API_KEY") or ""
    if not k:
        sys.exit("Missing base44_api_key")
    return k


def api(method: str, path: str, body: dict | None = None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {key()}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            raw = r.read().decode()
            return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            parsed = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            parsed = raw
        return e.code, parsed


def list_all(entity: str) -> list:
    out = []
    for skip in range(0, 2000, 100):
        status, data = api("GET", f"/entities/{entity}?limit=100&skip={skip}")
        if status != 200:
            raise RuntimeError(f"list {entity} failed: {status} {data}")
        rows = data if isinstance(data, list) else (data or {}).get("items") or []
        out.extend(rows)
        if len(rows) < 100:
            break
    return out


def is_complete_book(row: dict) -> bool:
    title = str(row.get("title") or "").lower()
    kind = str(row.get("file_kind") or row.get("fileKind") or "").lower()
    if "complete book" in kind or kind == "complete":
        return True
    if "complete book" in title:
        return True
    if title.endswith(" - complete") or " - complete book" in title:
        return True
    return False


def pick_complete(printables: list, book_id: str) -> dict | None:
    linked = [p for p in printables if p.get("related_book") == book_id]
    completes = [p for p in linked if is_complete_book(p)]
    if completes:
        # Prefer one that already has a private ref
        with_ref = [p for p in completes if str(p.get("privateFileRef") or "").strip()]
        return (with_ref or completes)[0]
    with_ref = [p for p in linked if str(p.get("privateFileRef") or "").strip()]
    return with_ref[0] if with_ref else (linked[0] if linked else None)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    printables = list_all("Printable")
    books = {b["id"]: b for b in list_all("Book")}

    results = []
    for folder, (book_id, title) in BOOKS.items():
        book = books.get(book_id)
        printable = pick_complete(printables, book_id)
        ref = str((printable or {}).get("privateFileRef") or "").strip()
        existing = None
        if book and isinstance(book.get("privateFiles"), dict):
            existing = str(book["privateFiles"].get("completePdf") or "").strip() or None

        entry = {
            "folder": folder,
            "book_id": book_id,
            "title": title,
            "book_found": bool(book),
            "published": bool(book and book.get("isPublished")),
            "printable_id": (printable or {}).get("id"),
            "printable_title": (printable or {}).get("title"),
            "existing_completePdf": existing,
            "new_completePdf": ref or None,
            "action": "skip",
            "error": None,
        }

        if not book:
            entry["action"] = "missing_book"
        elif not ref:
            entry["action"] = "no_printable_ref"
        elif existing == ref:
            entry["action"] = "already_set"
        elif existing and existing != ref:
            entry["action"] = "replace" if args.apply else "would_replace"
        else:
            entry["action"] = "set" if args.apply else "would_set"

        if args.apply and entry["action"] in ("set", "replace"):
            private_files = dict(book.get("privateFiles") or {}) if isinstance(book.get("privateFiles"), dict) else {}
            private_files["completePdf"] = ref
            status, data = api("PUT", f"/entities/Book/{book_id}", {"privateFiles": private_files})
            if status not in (200, 201):
                # some Base44 stacks use PATCH
                status2, data2 = api("PATCH", f"/entities/Book/{book_id}", {"privateFiles": private_files})
                if status2 not in (200, 201):
                    entry["action"] = "write_failed"
                    entry["error"] = {"put": status, "put_body": data, "patch": status2, "patch_body": data2}
                else:
                    entry["action"] = "set" if not existing else "replaced"
                    entry["write"] = "PATCH"
            else:
                entry["action"] = "set" if not existing else "replaced"
                entry["write"] = "PUT"

            # verify download
            st, body = api("POST", "/functions/getProtectedDownload", {"kind": "book", "id": book_id})
            entry["download_check"] = {
                "status": st,
                "allowed": bool(isinstance(body, dict) and body.get("allowed")),
                "reason": (body or {}).get("reason") if isinstance(body, dict) else None,
                "has_url": bool(isinstance(body, dict) and body.get("url")),
            }

        results.append(entry)
        print(
            f"{folder} {entry['action']}: {title} | "
            f"printable={entry['printable_id']} | ref={'yes' if ref else 'no'} | "
            f"existing={'yes' if existing else 'no'}"
        )

    out_path = os.path.join(
        os.path.dirname(__file__),
        "..",
        "..",
        "AppData",
        "Local",
        "Cursor",
        "AgentStores",
        "cursor_agent_stores",
        "bc-043cb315-344a-4d2e-9380-65c00356d89d",
        "files",
        "internal",
        "activity-book-private-refs-result.json",
    )
    # Prefer explicit store path when present
    store = r"C:\Users\Leeladhara Marupudi\AppData\Local\Cursor\AgentStores\cursor_agent_stores\bc-043cb315-344a-4d2e-9380-65c00356d89d\files\internal\activity-book-private-refs-result.json"
    path = store
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"apply": args.apply, "results": results}, f, indent=2)
    print("wrote", path)

    ok = sum(1 for r in results if r["action"] in ("already_set", "set", "replaced", "would_set", "would_replace"))
    print(f"summary: {ok}/{len(results)} ready or written")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
