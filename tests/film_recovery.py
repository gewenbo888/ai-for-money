"""Local-only regression for BlueFruit recovery, using synthetic IndexedDB fixtures.

Serve the built AI for Money and BlueFruit sites on 127.0.0.1 ports 4192 and
4191 respectively, then run python3 tests/film_recovery.py with Playwright
and Chrome installed. Each viewport gets a disposable browser context.
"""

from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome")
    for width in [390, 1440]:
        c = b.new_context(
            viewport={"width": width, "height": 844}, is_mobile=width == 390
        )
        c.route(
            "**/*",
            lambda r: (
                r.continue_()
                if r.request.url.startswith(
                    ("http://127.0.0.1:4192/", "http://127.0.0.1:4191/")
                )
                and "/api/" not in r.request.url
                and r.request.method == "GET"
                else r.fulfill(body="", content_type="application/javascript")
                if r.request.resource_type == "script"
                else r.fulfill(json={"enabled": False})
            ),
        )
        x = c.new_page()
        root = "http://127.0.0.1:4192/start.html"
        x.goto(root)
        data = x.evaluate("""async()=>{
    const {Store,createProject,uid}=await import('/workspace-core.js');
    const s=new Store('money'),a=createProject('money','同名'),b=createProject('money','同名'),key=uid();
    for(const p of [a,b]){
      p.templateId='short';await s.put('projects',p);localStorage.setItem('afm:film:'+p.id,key)
    }
    window.stale={s,a};return {a:a.id,b:b.id,key}
  }""")
        y = c.new_page()
        y.goto("http://127.0.0.1:4191/create.html")
        y.evaluate(
            """async({a,b,key})=>{
    const {Store,createProject,uid}=await import('/workspace-core.js');
    const s=new Store('blue')
    for(const [source,secret,label] of [[a,key,'right'],[a,uid(),'wrong-key'],[b,key,'other-project']]){
      const p=createProject('blue','same');p.sourceProjectId=source
      localStorage.setItem('blue:pair:'+p.id,secret);
      for(let i=1;i<=2;i++){
        const assetId=uid();await s.put('assets',{id:assetId,blob:new Blob(['mock'],{type:'video/mp4'})})
        p.outputs.push({assetId,id:uid(),name:label+i+'.mp4',returnPair:true,captions:'1\\n00:00:00,000 --> 00:00:01,000\\nTEST',created:String(i)})
      }
      await s.put('projects',p)
    }
  }""",
            data,
        )
        y.close()
        z = c.new_page()
        z.set_default_timeout(6000)
        for which, label in [("a", "right"), ("b", "other-project"), ("a", "right")]:
            z.goto(root + "?project=" + data[which] + "&step=2")
            items = z.locator("#maker-result [data-action=download-output]")
            items.nth(3).wait_for()
            z.wait_for_timeout(300)
            assert items.count() == 4 and all(
                label in t for t in items.all_inner_texts()
            ), items.all_inner_texts()
            if which == "a":
                x.evaluate(
                    "async()=>{const {s,a}=window.stale;await s.put('projects',a)}"
                )
        print(
            width,
            "PASS wrong key rejected / same title and key separate IDs / 2 versions / stale tab / reopen",
            flush=True,
        )
        c.close()
