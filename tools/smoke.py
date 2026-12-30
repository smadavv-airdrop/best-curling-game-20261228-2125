#!/usr/bin/env python3
"""Drive a real match in headless Chrome and report what happened.

Usage: python3 tools/smoke.py [base_url] [seconds]
Loads the game without ?shot, starts a match, throws with SPACE (hold to charge,
release to deliver), sweeps with SHIFT while the stone slides, and advances end
summaries. Fails (exit 1) on any page error or if no stone ever comes to rest.
"""
import sys
import time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8099"
SECONDS = float(sys.argv[2]) if len(sys.argv) > 2 else 60.0

STATE_JS = """() => {
  const g = window.rinkAndStone && window.rinkAndStone.game;
  if (!g) return null;
  const m = g.match;
  return {
    phase: g.phase, end: m.end, scores: m.scores, hammer: m.hammer,
    throwsInEnd: m.throwsInEnd, thrown: m.stones.filter(s => s.inPlay).length,
    moving: m.stones.some(s => s.inPlay && s.moving),
    weight: +g.aim.weight.toFixed(3), time: +g.time.toFixed(2),
    outcome: m.winner ?? null,
  };
}"""

def main() -> int:
    errors = []
    log = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--hide-scrollbars"])
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(BASE + "/", wait_until="load")
        page.wait_for_timeout(600)
        page.keyboard.press("Enter")
        page.wait_for_timeout(300)
        page.mouse.move(760, 300)  # aim toward the house
        t0 = time.time()
        saw_slide = False
        last_phase = None
        while time.time() - t0 < SECONDS:
            st = page.evaluate(STATE_JS)
            if st is None:
                errors.append("game object missing")
                break
            if st["phase"] != last_phase:
                log.append(f"{time.time()-t0:5.1f}s {st['phase']:<10} end {st['end']} score {st['scores']} "
                           f"throws {st['throwsInEnd']} weight {st['weight']}")
                last_phase = st["phase"]
            if st["phase"] == "aim":
                page.keyboard.down("Space")
                page.wait_for_timeout(420)
                page.keyboard.up("Space")
                page.wait_for_timeout(200)
            elif st["phase"] == "sliding":
                saw_slide = True
                page.keyboard.down("Shift")
                page.wait_for_timeout(300)
                page.keyboard.up("Shift")
                page.wait_for_timeout(200)
            elif st["phase"] in ("endSummary", "final"):
                page.screenshot(path="/tmp/smoke-panel.png")
                page.keyboard.press("Enter")
                page.wait_for_timeout(400)
            else:
                page.wait_for_timeout(250)
            if st["outcome"] is not None:
                log.append(f"final: winner {st['outcome']} score {st['scores']}")
                break
        page.screenshot(path="/tmp/smoke-end.png")
        browser.close()
    for line in log:
        print(line)
    if errors:
        print("PAGE ERRORS:")
        for e in errors:
            print("  ", e)
        return 1
    if not saw_slide:
        print("no stone ever slid")
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
