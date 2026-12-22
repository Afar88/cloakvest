import time, sys
from playwright.sync_api import sync_playwright

# Records the full demo flow on the live site in one continuous take.
# Playwright video: 1920x1440 viewport, saved on context close.

def main():
    with sync_playwright() as p:
        b = p.chromium.connect_over_cdp("http://localhost:29229")
        ctx = b.new_context(
            viewport={"width": 1920, "height": 1440},
            record_video_dir="/home/ubuntu/repos/cloakvest/video/work2/rawvid",
            record_video_size={"width": 1920, "height": 1440},
        )
        pg = ctx.new_page()
        pg.goto("https://cloakvest.vercel.app", timeout=45000)
        time.sleep(6)
        pg.screenshot(path="probe.png")
        print("loaded, body len:", len(pg.evaluate("document.body.innerText")))
        # dump interactive structure
        print(pg.evaluate("""[...document.querySelectorAll('button,input,textarea,select,a')].filter(e=>e.offsetParent).map(e=>e.tagName+'|'+(e.innerText||e.placeholder||e.value||'').slice(0,60)).join('\\n')"""))
        pg.close()
        ctx.close()

main()
