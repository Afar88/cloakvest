import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.connect_over_cdp("http://localhost:29229")
    ctx = b.new_context(viewport={"width": 1920, "height": 1440})
    pg = ctx.new_page()
    pg.goto("https://cloakvest.vercel.app", timeout=45000)
    time.sleep(5)
    pg.click("text=Open the app")
    time.sleep(5)
    print(pg.evaluate("""[...document.querySelectorAll('button,input,textarea,select,h3,label')].filter(e=>e.offsetParent).map(e=>e.tagName+'|'+(e.innerText||e.placeholder||'').slice(0,70)).join('\\n')"""))
    pg.close(); ctx.close()
