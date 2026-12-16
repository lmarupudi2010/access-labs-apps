"""Pilot 589 Canva automation — try CDP attach, pyautogui, then debug Chrome."""
from __future__ import annotations

import json
import subprocess
import time
from pathlib import Path

PDF = Path(r"F:\Coloring Books\589_Sea-Life-Coloring-Book\589_Sea-Life-Coloring-Book_Complete_Canva.pdf")
STORE = Path(
    r"C:\Users\Leeladhara Marupudi\AppData\Local\Cursor\AgentStores"
    r"\cursor_agent_stores\bc-043cb315-344a-4d2e-9380-65c00356d89d\files"
)
MEDIA = STORE / "media"
OUT = STORE / "internal" / "canva-589-automation-results.json"
SHOT = MEDIA / "canva-589-pilot-screen.png"
CHROME = Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe")
DEBUG_DIR = Path(r"C:\Users\Leeladhara Marupudi\AppData\Local\Temp\canva-chrome-debug-589")
CDP = "http://127.0.0.1:9222"

results: list[dict] = []


def log(route: int, status: str, **extra):
    row = {"route": route, "status": status, **extra}
    results.append(row)
    print(json.dumps(row), flush=True)


def bring_canva_chrome_front() -> bool:
    import ctypes
    from ctypes import wintypes

    user32 = ctypes.windll.user32
    found = []

    EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)

    def callback(hwnd, _lparam):
        if not user32.IsWindowVisible(hwnd):
            return True
        length = user32.GetWindowTextLengthW(hwnd)
        buf = ctypes.create_unicode_buffer(length + 1)
        user32.GetWindowTextW(hwnd, buf, length + 1)
        title = buf.value
        if "Canva" in title and "Chrome" in title:
            found.append((hwnd, title))
            return False
        return True

    user32.EnumWindows(EnumWindowsProc(callback), 0)
    if not found:
        return False
    hwnd, title = found[0]
    if user32.IsIconic(hwnd):
        user32.ShowWindow(hwnd, 9)  # SW_RESTORE
    user32.ShowWindow(hwnd, 3)  # SW_MAXIMIZE
    user32.SetForegroundWindow(hwnd)
    time.sleep(0.8)
    log(2, "info", step="brought_canva_chrome_front", title=title)
    return True


def route1_cdp_attach() -> bool:
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        log(1, "failed", why=f"playwright missing: {e}")
        return False
    try:
        with sync_playwright() as p:
            browser = p.chromium.connect_over_cdp(CDP)
            pages = [pg for ctx in browser.contexts for pg in ctx.pages]
            urls = [pg.url for pg in pages]
            log(1, "connected", pages=len(pages), urls=urls[:8])
            return True
    except Exception as e:
        log(1, "failed", why=f"CDP attach {CDP}: {type(e).__name__}: {e}")
        return False


def route2_pyautogui() -> bool:
    try:
        import pyautogui
    except Exception as e:
        log(2, "failed", why=f"pyautogui missing: {e}")
        return False

    pyautogui.FAILSAFE = True
    pyautogui.PAUSE = 0.35
    MEDIA.mkdir(parents=True, exist_ok=True)

    if not bring_canva_chrome_front():
        log(2, "failed", why="No Chrome window titled Canva found")
        return False

    try:
        img = pyautogui.screenshot()
        img.save(SHOT)
        log(2, "info", step="screenshot", path=str(SHOT), size=list(img.size))
    except Exception as e:
        log(2, "failed", why=f"screenshot failed: {e}")
        return False

    # Open PDF import via Canva URL (does not require knowing button coords).
    # Canva PDF import landing / create flow.
    try:
        pyautogui.hotkey("ctrl", "l")
        time.sleep(0.3)
        pyautogui.typewrite("https://www.canva.com/", interval=0.02)
        pyautogui.press("enter")
        time.sleep(4)
        img2 = pyautogui.screenshot()
        shot2 = MEDIA / "canva-589-after-home.png"
        img2.save(shot2)
        log(2, "partial", why="Canva Chrome focused + navigated home; GUI clicks for Create/Import need visual targets — no reliable free OCR/button map yet", screenshot=str(shot2))
        return False
    except Exception as e:
        log(2, "failed", why=f"UI navigation error: {e}")
        return False


def start_debug_chrome() -> bool:
    DEBUG_DIR.mkdir(parents=True, exist_ok=True)
    if not CHROME.exists():
        log(3, "failed", why=f"Chrome not found at {CHROME}")
        return False
    # Fresh profile so we do not fight the locked default profile.
    args = [
        str(CHROME),
        f"--remote-debugging-port=9222",
        f"--user-data-dir={DEBUG_DIR}",
        "--no-first-run",
        "--no-default-browser-check",
        "https://www.canva.com/",
    ]
    subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(20):
        time.sleep(1)
        try:
            import urllib.request

            with urllib.request.urlopen(CDP + "/json/version", timeout=2) as r:
                meta = json.loads(r.read().decode())
                log(3, "info", step="debug_chrome_up", browser=meta.get("Browser"))
                return True
        except Exception:
            continue
    log(3, "failed", why="Debug Chrome did not open CDP on 9222 within 20s")
    return False


def route3_debug_chrome_pilot() -> dict | None:
    if not start_debug_chrome():
        return None
    try:
        from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
    except Exception as e:
        log(3, "failed", why=f"playwright missing: {e}")
        return None

    with sync_playwright() as p:
        browser = p.chromium.connect_over_cdp(CDP)
        context = browser.contexts[0] if browser.contexts else browser.new_context()
        page = context.pages[0] if context.pages else context.new_page()
        page.goto("https://www.canva.com/", wait_until="domcontentloaded", timeout=60000)
        time.sleep(3)
        url = page.url
        title = page.title()
        body = ""
        try:
            body = page.inner_text("body")[:1200]
        except Exception:
            pass
        logged_in = ("Log in" not in body[:400]) and ("login" not in url.lower())
        # Heuristic: login page or homepage CTA
        has_login_cta = any(
            s in body for s in ("Log in", "Sign up", "Log in to Canva", "Continue with Google")
        )
        shot = MEDIA / "canva-589-debug-chrome.png"
        try:
            page.screenshot(path=str(shot), full_page=False)
        except Exception:
            shot = None

        if has_login_cta or "login" in url.lower():
            log(
                3,
                "failed",
                why="Fresh debug Chrome has separate profile — Canva not logged in (login wall). Cannot reuse Rao's open session cookies without relaunching his Default profile with --remote-debugging-port (would close/reopen Chrome).",
                url=url,
                title=title,
                screenshot=str(shot) if shot else None,
            )
            return None

        # Attempt PDF import via Canva file picker is OS-native — use set_input_files if input exists.
        log(3, "info", step="session_looks_logged_in", url=url, title=title)
        # Try common upload input
        try:
            page.goto("https://www.canva.com/", wait_until="domcontentloaded")
            # Look for file inputs
            inputs = page.locator('input[type="file"]')
            count = inputs.count()
            log(3, "info", step="file_inputs", count=count)
            if count == 0:
                # Navigate to import help / create
                page.goto("https://www.canva.com/pdf-editor/", wait_until="domcontentloaded", timeout=60000)
                time.sleep(2)
                inputs = page.locator('input[type="file"]')
                count = inputs.count()
                log(3, "info", step="pdf_editor_file_inputs", count=count, url=page.url)
            if count > 0 and PDF.exists():
                inputs.first.set_input_files(str(PDF))
                time.sleep(8)
                log(3, "info", step="pdf_uploaded", url=page.url, title=page.title())
                # Try Share
                for sel in [
                    'button:has-text("Share")',
                    '[aria-label="Share"]',
                    'button:has-text("share")',
                ]:
                    try:
                        page.locator(sel).first.click(timeout=3000)
                        time.sleep(2)
                        log(3, "info", step="share_clicked", sel=sel)
                        break
                    except Exception:
                        continue
                content = page.content()
                share_hint = "/s/" in content or "Anyone with the link" in page.inner_text("body")[:5000]
                log(3, "partial" if share_hint else "failed", why="Upload attempted; share link extraction incomplete", url=page.url)
            else:
                log(
                    3,
                    "failed",
                    why="Logged-in heuristic unclear or no file input found for PDF import without UI map",
                    url=page.url,
                    title=page.title(),
                    body_snip=body[:500],
                )
        except PWTimeout as e:
            log(3, "failed", why=f"timeout: {e}")
        except Exception as e:
            log(3, "failed", why=f"{type(e).__name__}: {e}")
    return None


def main():
    MEDIA.mkdir(parents=True, exist_ok=True)
    log(0, "info", pdf=str(PDF), pdf_exists=PDF.exists(), pdf_mb=round(PDF.stat().st_size / 1e6, 1) if PDF.exists() else None)

    ok1 = route1_cdp_attach()
    if not ok1:
        route2_pyautogui()
        # Route 3: fresh debug Chrome (will likely hit login wall)
        route3_debug_chrome_pilot()
        # Retry route1 after debug chrome up
        route1_cdp_attach()

    OUT.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print("WROTE", OUT, flush=True)


if __name__ == "__main__":
    main()
