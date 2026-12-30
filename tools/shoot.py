#!/usr/bin/env python3
"""Take the entry's screenshots from the running game in headless Chrome.

Usage: python3 tools/shoot.py [base_url] [out_dir]
Serves nothing itself: run `node serve.ts --port 8099` first. Each shot opens the
game at one of its deterministic ?shot= scenes (see game/src/scenarios.js) so the
frames are real renders of the game's own code, not composites.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "screenshots")
SHOTS = [
    ("1-cover.jpg", "?shot=cover"),
    ("2-aim.jpg", "?shot=aim"),
    ("3-takeout.jpg", "?shot=takeout"),
    ("4-end.jpg", "?shot=end"),
]

def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-color-profile=srgb", "--hide-scrollbars"])
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        for name, query in SHOTS:
            page.goto(BASE + "/" + query, wait_until="load")
            page.wait_for_timeout(700)
            page.screenshot(path=str(OUT / name), type="jpeg", quality=86)
            size = (OUT / name).stat().st_size
            print(f"{name}: {size} bytes")
        if errors:
            print("PAGE ERRORS:")
            for e in errors:
                print("  ", e)
            return 1
        browser.close()
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
