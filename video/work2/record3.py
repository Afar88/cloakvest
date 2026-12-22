import time, json, re
from playwright.sync_api import sync_playwright

T0 = None
marks = []
def mark(label):
    marks.append((label, round(time.time() - T0, 2)))
    print(label, marks[-1][1], flush=True)

SEED = "0x" + "42" * 32  # deterministic demo identity

def main():
    global T0
    with sync_playwright() as p:
        b = p.chromium.connect_over_cdp("http://localhost:29229")
        ctx = b.new_context(
            viewport={"width": 1920, "height": 1440},
            record_video_dir="/home/ubuntu/repos/cloakvest/video/work2/rawvid3",
            record_video_size={"width": 1920, "height": 1440},
        )
        pg = ctx.new_page()
        T0 = time.time()
        # --- landing footage ---
        pg.goto("https://cloakvest.vercel.app", timeout=45000)
        time.sleep(6)
        mark("landing_start")
        time.sleep(4)
        for i in range(12):
            pg.mouse.wheel(0, 200)
            time.sleep(1.0)
        mark("landing_scrolled")
        time.sleep(2)
        pg.evaluate("window.scrollTo(0,0)")
        time.sleep(2.5)
        # seed identity BEFORE app loads it — navigate to app then set and reload
        mark("open_app_click")
        pg.click("text=Open the app")
        time.sleep(4)
        pg.evaluate(f"localStorage.setItem('cloakvest_pq_seed', '{SEED}')")
        pg.reload()
        time.sleep(5)
        mark("app_loaded_keyed")
        # PQ panel with key visible
        pqcard = pg.locator("h3", has_text="post-quantum identity")
        pqcard.scroll_into_view_if_needed()
        time.sleep(2.5)
        mark("pqkey_visible")
        time.sleep(2)
        # --- company create ---
        comp = pg.locator("h3", has_text="Create a confidential allocation")
        comp.scroll_into_view_if_needed()
        time.sleep(1.5)
        usemine = pg.locator("button", has_text="use my browser")
        if usemine.count():
            usemine.first.click()
            time.sleep(1)
        days_input = pg.locator("input").nth(2)
        days_input.click(click_count=3)
        days_input.press("Backspace")
        days_input.type("0")
        time.sleep(0.8)
        mark("create_click")
        pg.locator("button", has_text="Create allocation").first.click()
        ok = False
        for _ in range(100):
            time.sleep(1)
            if "never existed as plaintext" in pg.evaluate("document.body.innerText"):
                ok = True; break
        mark(f"create_done ok={ok}")
        time.sleep(2.5)
        # --- beneficiary refresh + claim ---
        pg.locator("div.tab", has_text="Beneficiary").click()
        time.sleep(2.5)
        mark("beneficiary_tab")
        ben = pg.locator("h3", has_text="Your allocations")
        ben.scroll_into_view_if_needed()
        time.sleep(1.5)
        card = pg.locator("div.card", has=pg.locator("h3", has_text="Your allocations"))
        mark("refresh_click")
        card.locator("button", has_text="refresh").click()
        for _ in range(30):
            time.sleep(1)
            if "open to claim" in pg.evaluate("document.body.innerText") or "vesting" in pg.evaluate("document.body.innerText"):
                break
        mark("alloc_visible")
        time.sleep(2)
        # capture the allocation id from the card text
        txt = card.inner_text()
        m = re.search(r"#(\d+)", txt)
        alloc_id = m.group(1) if m else "0"
        print("ALLOC ID:", alloc_id, flush=True)
        # scroll a bit for framing then claim
        time.sleep(1)
        claimbtn = card.locator("button", has_text="laim").first
        mark("claim_click")
        claimbtn.click()
        okc = False
        for _ in range(100):
            time.sleep(1)
            if "Claimed!" in pg.evaluate("document.body.innerText"):
                okc = True; break
        mark(f"claim_done ok={okc}")
        time.sleep(2.5)
        # --- grant audit ---
        pg.locator("div.tab", has_text="Company").click()
        time.sleep(2)
        mark("company_tab")
        ga = pg.locator("div.card", has=pg.locator("h3", has_text="Grant selective disclosure"))
        ga.scroll_into_view_if_needed()
        time.sleep(1.5)
        inputs = ga.locator("input")
        inputs.nth(0).click(click_count=3)
        inputs.nth(0).press("Backspace")
        inputs.nth(0).type(alloc_id)
        time.sleep(1)
        mark("audit_click")
        ga.locator("button", has_text="Grant audit access").click()
        oka = False
        for _ in range(100):
            time.sleep(1)
            if "cannot forge disclosure" in pg.evaluate("document.body.innerText"):
                oka = True; break
        mark(f"audit_done ok={oka}")
        time.sleep(2.5)
        # --- auditor decrypt ---
        pg.locator("div.tab", has_text="Auditor").click()
        time.sleep(2.5)
        mark("auditor_tab")
        au = pg.locator("div.card", has=pg.locator("h3", has_text="Auditor view"))
        au.scroll_into_view_if_needed()
        time.sleep(1.5)
        ain = au.locator("input").first
        ain.click(click_count=3)
        ain.press("Backspace")
        ain.type(alloc_id)
        time.sleep(1)
        mark("decrypt_click")
        au.locator("button", has_text="Decrypt granted amount").click()
        okd = False
        for _ in range(100):
            time.sleep(1)
            if "Decrypted allocation" in pg.evaluate("document.body.innerText"):
                okd = True; break
        mark(f"decrypt_done ok={okd}")
        time.sleep(4)
        # --- bscscan proofs ---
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
        json.dump(marks, open("marks3.json", "w"))
        pg.close()
        ctx.close()
        print("DONE", flush=True)

main()
