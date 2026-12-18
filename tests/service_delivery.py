"""Serve public on localhost:4832 and run with Python Playwright and Chrome."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import json, zipfile, os

BASE = "http://127.0.0.1:4832/"


def run(browser, width, lang, r):
    ctx = browser.new_context(
        viewport={"width": width, "height": 844},
        is_mobile=width == 390,
        has_touch=width == 390,
    )
    ctx.route(
        "**/*",
        lambda route: (
            route.continue_()
            if route.request.url.startswith(BASE)
            and route.request.method == "GET"
            and "/api/" not in route.request.url
            else route.fulfill(body="{}", content_type="application/json")
        ),
    )
    p = ctx.new_page()
    p.set_default_timeout(4000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def fit():
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), p.url

    def click(a):
        p.locator('[data-action="' + a + '"]').first.click()

    def shot(stage):
        if os.getenv("AFM_SHOTS") and lang == "zh":
            p.screenshot(
                path=f"{os.environ['AFM_SHOTS']}/{r['id']}-{width}-{stage}.png",
                full_page=True,
            )

    try:
        p.goto(
            BASE + ("en/" if lang == "en" else "") + "projects/" + r["slug"] + ".html"
        )
        assert p.locator("h1").inner_text() == r["title"]
        fit()
        p.locator("a.locale").click()
        assert p.locator("html").get_attribute("lang") == (
            "zh-CN" if lang == "en" else "en"
        )
        p.locator("a.locale").click()
        p.locator("a.primary").first.click()
        assert p.locator('[data-project="goal"]').input_value() == r["need"]
        fit()
        click("next")
        p.locator("[data-task-done]").first.wait_for()
        assert [x.input_value() for x in p.locator('[data-task="title"]').all()] == r[
            "steps"
        ]
        for x in p.locator("[data-task-done]").all():
            x.check()
        fit()
        click("next")
        click("service-example")
        data = p.locator("#service-data").input_value()
        assert data
        p.locator("#service-preview strong").wait_for()
        fit()
        p.locator('#service-status[data-saved="yes"]').wait_for()
        p.reload()
        assert p.locator("#service-data").input_value() == data
        p.on("dialog", lambda d: d.accept())
        p.locator("#service-file").set_input_files(
            {
                "name": "fixture.csv",
                "mimeType": "text/csv",
                "buffer": (data + "\n").encode(),
            }
        )
        p.wait_for_function(
            "document.querySelector('#service-data').value.endsWith('\\n')"
        )
        shot("tool")
        click("service-save")
        with p.expect_download() as d:
            click("download-output")
        with zipfile.ZipFile(d.value.path()) as z:
            assert z.testzip() is None
            if os.getenv("AFM_SHOTS") and width == 390 and lang == "zh":
                d.value.save_as(str(Path(os.environ["AFM_SHOTS"]) / (r["id"] + ".zip")))
            assert (
                len(z.read("review.csv").decode().splitlines())
                == {"catalog-audit": 8, "lead-follow-up": 2, "ai-app-qa": 3}[r["id"]]
            )
        p.locator("#maker-result .primary").click()
        p.locator("[data-check]").first.wait_for()
        assert [
            x.inner_text().strip() for x in p.locator("label:has([data-check])").all()
        ] == r["acceptance"]
        for x in p.locator("[data-check]").all():
            x.check()
        click("review")
        click("complete")
        p.locator('[data-project="feedback"]').fill("TEST - verified")
        click("accept")
        p.get_by_text(
            "Acceptance recorded" if lang == "en" else "已记录客户验收", exact=True
        ).wait_for()
        fit()
        url = p.url
        for kind, n in [("expense", "12"), ("income", "36")]:
            p.locator('a[href*="type=' + kind + '"]').click()
            p.locator('[name="amount"]').fill(n)
            p.locator('[name="note"]').fill("TEST " + kind)
            p.locator("#ledger-form button").click()
            p.get_by_text("TEST " + kind, exact=False).first.wait_for()
            p.goto(url)
            p.get_by_text(
                "Acceptance recorded" if lang == "en" else "已记录客户验收", exact=True
            ).wait_for()
        totals = p.locator(".afm-panel").first.inner_text()
        assert "36.00" in totals and "12.00" in totals, totals
        shot("delivery")
        p.locator('[data-step="2"]').first.click()
        p.locator("#service-data").fill(
            data.replace("L01", "L03").replace("Tee", "Shirt").replace("Q1", "Q4")
        )
        p.locator('#service-status[data-saved="yes"]').wait_for()
        p.locator('[data-step="3"]').click()
        assert not any(x.is_checked() for x in p.locator("[data-check]").all())
        click("review")
        assert p.locator('[data-action="review"]').is_visible()
        p.locator('[data-step="2"]').first.click()
        click("service-save")
        p.locator("#maker-result").get_by_text("v2.zip", exact=False).wait_for()
        assert p.locator('#maker-result [data-action="download-output"]').count() == 1
        assert not errors, errors
        print("PASS", width, lang, r["id"], flush=True)
    except Exception:
        print(p.url, errors, p.locator("body").inner_text()[-750:])
        raise
    finally:
        ctx.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome")
    for width in [390, 1440]:
        for lang in ["zh", "en"]:
            for recipe in json.loads(
                Path("recipes" + ("-en" if lang == "en" else "") + ".json").read_text()
            )[-3:]:
                run(b, width, lang, recipe)
    b.close()
