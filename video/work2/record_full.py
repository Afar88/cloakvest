import time, json
from playwright.sync_api import sync_playwright

T0 = None
marks = []
def mark(label):
    marks.append((label, round(time.time() - T0, 2)))
    print(label, marks[-1][1], flush=True)

def main():
    global T0
    with sync_playwright() as p:
        b = p.chromium.connect_over_cdp("http://localhost:29229")
        ctx = b.new_context(
            viewport={"width": 1920, "height": 1440},
            record_video_dir="/home/ubuntu/repos/cloakvest/video/work2/rawvid",
            record_video_size={"width": 1920, "height": 1440},
        )
        pg = ctx.new_page()
        T0 = time.time()
        # --- 1. landing ---
        pg.goto("https://cloakvest.vercel.app", timeout=45000)
        time.sleep(6)
        mark("landing_start")
        time.sleep(4)
        # slow scroll down the landing page
        for i in range(10):
            pg.mouse.wheel(0, 220)
            time.sleep(1.1)
        mark("landing_scrolled")
        time.sleep(2)
        # scroll back up a bit then open app
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(2)
        mark("open_app_click")
        pg.click("text=Open the app")
        time.sleep(5)
        mark("app_loaded")
        # --- 2. generate PQ key ---
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(1.5)
        btn = pg.locator("button", has_text="Generate post-quantum key").first
        btn.scroll_into_view_if_needed()
        time.sleep(1.5)
        mark("pqgen_click")
        btn.click()
        # wait for key to exist (button disappears or key hash visible)
        for _ in range(40):
            time.sleep(1)
            if pg.evaluate("document.body.innerText").count("0x") > 3 and "Generate post-quantum key" not in pg.evaluate("document.body.innerText"):
                break
        mark("pqgen_done")
        time.sleep(2)
        # --- 3. company create allocation ---
        comp = pg.locator("h3", has_text="Create a confidential allocation")
        comp.scroll_into_view_if_needed()
        time.sleep(1.5)
        usemine = pg.locator("button", has_text="use my browser")
        if usemine.count():
            usemine.first.click()
            time.sleep(1)
        # set days = 0 so it is instantly claimable
        days_input = pg.locator("input").nth(2)
        days_input.click(click_count=3)
        days_input.type("0")
        time.sleep(1)
        mark("create_click")
        pg.locator("button", has_text="Create allocation").first.click()
        # wait for success tx link
        for _ in range(90):
            time.sleep(1)
            txt = pg.evaluate("document.body.innerText")
            if "never existed as plaintext" in txt:
                break
        mark("create_done")
        time.sleep(3)
        # --- 4. beneficiary claim ---
        txt = pg.evaluate("document.body.innerText")
        # scroll to beneficiary card
        ben = pg.locator("h3", has_text="eneficiar").first
        if ben.count():
            ben.scroll_into_view_if_needed()
        time.sleep(2)
        # refresh allocations if there's a button
        pg.evaluate("window.scrollBy(0,300)")
        time.sleep(2)
        mark("claim_seek")
        claimbtn = pg.locator("button", has_text="laim").first
        for _ in range(30):
            if claimbtn.count() and claimbtn.is_enabled():
                break
            time.sleep(1)
            pg.evaluate("window.scrollBy(0,120)")
        mark("claim_click")
        try:
            claimbtn.scroll_into_view_if_needed()
            time.sleep(1)
            claimbtn.click()
        except Exception as e:
            print("claim click fail", e)
        for _ in range(90):
            time.sleep(1)
            txt = pg.evaluate("document.body.innerText")
            if "laimed" in txt and "open to claim" not in txt:
                break
        mark("claim_done")
        time.sleep(2)
        # --- 5. grant audit ---
        ga = pg.locator("h3", has_text="Grant selective disclosure")
        ga.scroll_into_view_if_needed()
        time.sleep(1.5)
        aid = ga.locator("..").locator("input").first
        # fill allocation id 0 — find inputs inside that card
        card = pg.locator("div.card", has=pg.locator("h3", has_text="Grant selective disclosure"))
        inputs = card.locator("input")
        inputs.nth(0).click(click_count=3)
        inputs.nth(0).type("0")
        time.sleep(0.8)
        mark("audit_click")
        card.locator("button", has_text="Grant audit access").click()
        for _ in range(60):
            time.sleep(1)
            txt = pg.evaluate("document.body.innerText")
            if "udit" in txt and ("granted" in txt.lower() or "tx" in txt):
                pass
            if "success" in txt.lower() or "granted" in txt.lower():
                break
        mark("audit_done")
        time.sleep(2)
        # --- 6. auditor decrypt ---
        aud = pg.locator("h3", has_text="uditor").first
        if aud.count():
            aud.scroll_into_view_if_needed()
            time.sleep(1.5)
        card2 = pg.locator("div.card", has=pg.locator("h3", has_text="uditor"))
        if card2.count():
            btn2 = card2.locator("button").first
            if btn2.count():
                mark("decrypt_click")
                try:
                    btn2.click()
                except Exception:
                    pass
                time.sleep(8)
        mark("decrypt_done")
        time.sleep(3)
        # --- 7. bscscan proof txs ---
        for i, tx in enumerate(["0x1de492832317ceaf14aaf5d487e3f89f41a805f20f9670a74ad46200063d1fd3",
                                "0xe60f9aaf1df2a778dc9c1edf02ce9cdb7b28c7c8fe15f5348398d6cfd36e3134",
                                "0x7b82eb17c502412caa21c6b189727271838492734146e3f9a4346d9e127b324a"]):
            pg.goto(f"https://testnet.bscscan.com/tx/{tx}", timeout=45000)
            time.sleep(6)
            mark(f"bscscan_{i}")
            for j in range(3):
                pg.mouse.wheel(0, 300)
                time.sleep(1.2)
        mark("end")
        time.sleep(2)
        json.dump(marks, open("marks.json", "w"))
        pg.close()
        ctx.close()
        print("MARKS:", json.dumps(marks))

main()
