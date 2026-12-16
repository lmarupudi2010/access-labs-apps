"""Paste coloring-15 + coloring-35 prompts into open Base44 Comet chat (no send)."""
from __future__ import annotations

import ctypes
import re
import time
from ctypes import wintypes
from pathlib import Path

import pyautogui
import pyperclip

STORE = Path(
    r"C:\Users\Leeladhara Marupudi\AppData\Local\Cursor\AgentStores"
    r"\cursor_agent_stores\bc-043cb315-344a-4d2e-9380-65c00356d89d\files"
)
DOC15 = STORE / "docs" / "coloring-15-publish-prompt.md"
DOC35 = STORE / "docs" / "coloring-35-canva-qr-prompt.md"
MEDIA = STORE / "media"
SHOT = MEDIA / "base44-both-prompts-composer.png"


def extract_fence(md_path: Path) -> str:
    text = md_path.read_text(encoding="utf-8")
    m = re.search(r"```\r?\n(.*?)```", text, re.DOTALL)
    if not m:
        raise ValueError(f"No fenced block in {md_path}")
    return m.group(1).strip("\n")


def bring_base44_comet_front() -> tuple[int, str]:
    user32 = ctypes.windll.user32
    found: list[tuple[int, str]] = []

    EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, wintypes.LPARAM)

    def callback(hwnd, _lparam):
        if not user32.IsWindowVisible(hwnd):
            return True
        length = user32.GetWindowTextLengthW(hwnd)
        buf = ctypes.create_unicode_buffer(length + 1)
        user32.GetWindowTextW(hwnd, buf, length + 1)
        title = buf.value
        if "Base44" in title and "Comet" in title:
            found.append((hwnd, title))
        return True

    user32.EnumWindows(EnumWindowsProc(callback), 0)
    if not found:
        raise RuntimeError("No visible Comet window with 'Base44' in title")
    # Prefer Access Labs Apps builder (Rao's right-screen target), then Superagent
    def rank(item: tuple[int, str]) -> tuple[int, str]:
        t = item[1]
        if "Access Labs Apps" in t:
            return (0, t)
        if "Superagent" in t:
            return (1, t)
        return (2, t)

    found.sort(key=rank)
    hwnd, title = found[0]
    if user32.IsIconic(hwnd):
        user32.ShowWindow(hwnd, 9)
    user32.ShowWindow(hwnd, 3)
    user32.SetForegroundWindow(hwnd)
    time.sleep(0.9)
    return hwnd, title


def click_composer_area(hwnd: int) -> None:
    user32 = ctypes.windll.user32
    rect = wintypes.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(rect))
    w = rect.right - rect.left
    h = rect.bottom - rect.top
    # Bottom-left chat composer in Access Labs Apps builder sidebar
    x = rect.left + int(w * 0.22)
    y = rect.top + int(h * 0.93)
    pyautogui.click(x, y)
    time.sleep(0.35)


def main() -> None:
    pyautogui.FAILSAFE = True
    pyautogui.PAUSE = 0.2
    MEDIA.mkdir(parents=True, exist_ok=True)

    p15 = extract_fence(DOC15)
    p35 = extract_fence(DOC35)
    combined = (
        "========== coloring-15-publish (15 unpublished — full publish) ==========\n\n"
        + p15
        + "\n\n\n========== coloring-35-canva-qr (35 published — QR to Canva only) ==========\n\n"
        + p35
    )

    hwnd, title = bring_base44_comet_front()
    print(f"Focused: {title}")

    click_composer_area(hwnd)
    pyperclip.copy(combined)
    pyautogui.hotkey("ctrl", "v")
    time.sleep(1.2)

    # Read back from composer (do not scroll — avoids losing draft focus)
    pyautogui.hotkey("ctrl", "a")
    time.sleep(0.15)
    pyautogui.hotkey("ctrl", "c")
    time.sleep(0.25)
    clip = pyperclip.paste()

    img = pyautogui.screenshot()
    img.save(SHOT)

    # Sanity: composer copy has both section headers and key phrases
    checks = [
        "BOOK_LIST (15 unpublished" in clip,
        "BOOK_LIST (35 already published" in clip,
        "You are publishing Access Labs" in clip,
        "SCOPE: QR UPDATE TO CANVA" in clip,
    ]
    print(f"Screenshot: {SHOT}")
    print(f"Clipboard checks: {checks}")
    print(f"Combined length: {len(combined)} chars; composer copy length: {len(clip)} chars")
    if len(clip) < 8000 or not all(checks):
        raise RuntimeError("Paste verification failed — composer copy missing expected prompt text")


if __name__ == "__main__":
    main()