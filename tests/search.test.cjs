const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const base = "https://ai-for-money.psyverse.fun/";
const read = file => fs.readFileSync(file,"utf8");

test("Public search assets match the build and contain only indexable pages", t => {
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"afm-search-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  require("../scripts/search.cjs")(dir);
  for (const file of fs.readdirSync(dir))
    assert.equal(read(file),read(path.join(dir,file)), "Refresh assets with npm run search");
  const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(urls).size,5);
  for (const url of urls) {
    assert.ok(url.startsWith(base));
    const file = url.slice(base.length);
    const html = read(file || "index.html");
    assert.doesNotMatch(html,/noindex/);
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    assert.equal(JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]).url,url);
    assert.ok(read("llms.txt").includes("("+url+")"));
    if(file) assert.ok(read("index.html").includes('href="/'+file+'"'));
  }
  const catalog = read("project-library.html");
  for (const r of require("../recipes.json")) {
    assert.ok(catalog.includes('id="'+r.id+'"'));
    assert.ok(catalog.includes('?recipe='+encodeURIComponent(r.id)+'"'));
  }
});
