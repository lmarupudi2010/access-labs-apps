"""Relaunch Chrome Default profile with CDP, then pilot 589 PDF → share."""
from __future__ import annotations

import json
import subprocess
import time
import urllib.request
from pathlib import Path

PDF = Path(r"F:\Coloring Books\589_Sea-Life-Coloring-Book\589_Sea-Life-Coloring-Book_Complete_Canva.pdf")
CHROME = Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe")
USER_DATA = Path.home() / "AppData" / "Local" / "Google" / "Chrome" / "User Data"
STORE = Path(
    r"C:\Users\Leeladhara Marupudi\AppData\Local\Cursor\AgentStores"
    r"\cursor_agent_stores\bc-043cb315-344a-4d2e-9380-65c00356d89d\files"
)
OUT = STORE / "internal" / "canva-589-cdp-relaunch-results.json"
MEDIA = STORE / "media"
CDP = "http://127.0.0.1:9222"
log: list[dict] = []


def L(**kw):
    log.append(kw)
    print(json.dumps(kw), flush=True)


def kill_chrome():
    subprocess.run(["taskkill", "/IM", "chrome.exe", "/F"], capture_output=True)
    time.sleep(2)
    # Also kill leftover crashpad
    subprocess.run(["taskkill", "/IM", "chrome.exe", "/F"], capture_output=True)
    time.sleep(1)


def start_chrome_cdp():
    args = [
        str(CHROME),
        "--remote-debugging-port=9222",
        f"--user-data-dir={USER_DATA}",
        "--profile-directory=Default",
        "--no-first-run",
        "--no-default-browser-check",
        "https://www.canva.com/",
    ]
    subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for i in range(40):
        time.sleep(1)
        try:
            with urllib.request.urlopen(CDP + "/json/version", timeout=2) as r:
                meta = json.loads(r.read().decode())
                L(step="cdp_up", browser=meta.get("Browser"), waited_s=i + 1)
                return True
        except Exception:
            continue
    L(step="cdp_fail", why="port 9222 never opened")
    return False


def main():
    MEDIA.mkdir(parents=True, exist_ok=True)
    if not PDF.exists():
        L(status="failed", why="PDF missing", pdf=str(PDF))
        OUT.write_text(json.dumps(log, indent=2), encoding="utf-8")
        return

    L(step="kill_chrome_for_cdp_relaunch")
    kill_chrome()
    if not start_chrome_cdp():
        OUT.write_text(json.dumps(log, indent=2), encoding="utf-8")
        return

    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.connect_over_cdp(CDP)
        context = browser.contexts[0]
        page = context.pages[0] if context.pages else context.new_page()
        page.bring_to_front()
        page.goto("https://www.canva.com/", wait_until="domcontentloaded", timeout=90000)
        time.sleep(4)
        url, title = page.url, page.title()
        body = page.inner_text("body")[:2000]
        L(step="home", url=url, title=title, body_snip=body[:400])
        page.screenshot(path=str(MEDIA / "canva-589-cdp-home.png"))

        logged_out = any(
            x in body for x in ("Log in", "Sign up free", "Continue with Google", "Log in to Canva")
        ) and ("Home" not in title and "Projects" not in title)
        # Softer check
        if "Log in" in body[:800] and "Create a design" not in body and "Projects" not in body:
            L(status="failed", why="Default profile CDP session still shows login wall", url=url)
            OUT.write_text(json.dumps(log, indent=2), encoding="utf-8")
            return

        # Try PDF editor / import surfaces
        for import_url in (
            "https://www.canva.com/",
            "https://www.canva.com/pdf-editor/",
            "https://www.canva.com/create/",
        ):
            page.goto(import_url, wait_until="domcontentloaded", timeout=90000)
            time.sleep(3)
            n = page.locator('input[type="file"]').count()
            L(step="probe_file_input", url=page.url, count=n)
            if n > 0:
                break

        n = page.locator('input[type="file"]').count()
        if n == 0:
            # Click Create a design if present
            for sel in (
                'button:has-text("Create a design")',
                '[aria-label="Create a design"]',
                'a:has-text("Create a design")',
                'button:has-text("Create")',
            ):
                try:
                    page.locator(sel).first.click(timeout=2500)
                    time.sleep(2)
                    L(step="clicked", sel=sel)
                    break
                except Exception:
                    continue
            # Upload / Import file menu items
            for sel in (
                'button:has-text("Import file")',
                'button:has-text("Upload")',
                '[aria-label="Upload"]',
                'text=Import file',
                'text=Upload files',
            ):
                try:
                    page.locator(sel).first.click(timeout=2500)
                    time.sleep(2)
                    L(step="clicked_upload", sel=sel)
                    break
                except Exception:
                    continue
            n = page.locator('input[type="file"]').count()
            L(step="file_inputs_after_clicks", count=n)

        if n == 0:
            # Force a hidden file input via JS evaluation — last resort won't attach Canva handler
            page.screenshot(path=str(MEDIA / "canva-589-cdp-no-file-input.png"))
            L(
                status="failed",
                why="Logged into Canva via CDP but no file input found for PDF import (UI map incomplete)",
                url=page.url,
                title=page.title(),
            )
            OUT.write_text(json.dumps(log, indent=2), encoding="utf-8")
            return

        page.locator('input[type="file"]').first.set_input_files(str(PDF))
        L(step="set_input_files", pdf=str(PDF))
        # Wait for design editor / import processing
        for i in range(60):
            time.sleep(2)
            u, t = page.url, page.title()
            L(step="wait_import", i=i, url=u, title=t)
            if "/design/" in u or "editor" in u.lower() or "Edit" in t:
                break
            if i in (5, 15, 30):
                page.screenshot(path=str(MEDIA / f"canva-589-import-wait-{i}.png"))

        page.screenshot(path=str(MEDIA / "canva-589-after-import.png"))
        # Share flow
        shared = False
        share_url = None
        for sel in (
            'button:has-text("Share")',
            '[aria-label="Share"]',
            'button:has-text("share")',
        ):
            try:
                page.locator(sel).first.click(timeout=4000)
                time.sleep(2)
                L(step="share_open", sel=sel)
                shared = True
                break
            except Exception as e:
                L(step="share_miss", sel=sel, err=str(e)[:120])

        if shared:
            body2 = page.inner_text("body")[:8000]
            page.screenshot(path=str(MEDIA / "canva-589-share-panel.png"))
            # Try anyone with the link
            for sel in (
                'text=Anyone with the link',
                'button:has-text("Anyone with the link")',
                '[aria-label*="Anyone"]',
            ):
                try:
                    page.locator(sel).first.click(timeout=2500)
                    time.sleep(1)
                    L(step="anyone_link", sel=sel)
                    break
                except Exception:
                    continue
            for sel in (
                'text=Can view',
                'button:has-text("Can view")',
                'text=view',
            ):
                try:
                    page.locator(sel).first.click(timeout=2000)
                    break
                except Exception:
                    continue
            for sel in (
                'button:has-text("Copy link")',
                'button:has-text("Copy")',
                '[aria-label="Copy link"]',
            ):
                try:
                    page.locator(sel).first.click(timeout=2500)
                    time.sleep(1)
                    L(step="copy_link_clicked", sel=sel)
                    break
                except Exception:
                    continue
            # Read clipboard via playwright is hard; scrape hrefs
            hrefs = page.eval_on_selector_all(
                "a[href*='canva.com']",
                "els => els.map(e => e.href)",
            )
            candidates = [
                h
                for h in hrefs
                if ("/s/" in h or "/view" in h or "/design/" in h) and "login" not in h
            ]
            L(step="href_candidates", candidates=candidates[:20])
            if candidates:
                share_url = candidates[0]

        # Fallback: current design URL
        if not share_url and "/design/" in page.url:
            share_url = page.url.split("?")[0]
            if not share_url.endswith("/view"):
                # normalize to view if possible
                base = share_url.rstrip("/")
                if "/edit" in base:
                    share_url = base.replace("/edit", "/view")
                elif "/view" not in base:
                    share_url = base + "/view"

        L(status="partial" if share_url else "failed", share_url=share_url, final_url=page.url, title=page.title())

        if share_url:
            side = Path(r"F:\Coloring Books\589_Sea-Life-Coloring-Book\05_Metadata")
            side.mkdir(parents=True, exist_ok=True)
            (side / "canva-share-url.txt").write_text(share_url.strip() + "\n", encoding="utf-8")
            L(step="wrote_sidecar", path=str(side / "canva-share-url.txt"))
            # Verify open
            page.goto(share_url, wait_until="domcontentloaded", timeout=60000)
            time.sleep(3)
            page.screenshot(path=str(MEDIA / "canva-589-share-open.png"))
            L(step="opened_share", url=page.url, title=page.title())

    OUT.write_text(json.dumps(log, indent=2), encoding="utf-8")
    print("WROTE", OUT, flush=True)


if __name__ == "__main__":
    main()
