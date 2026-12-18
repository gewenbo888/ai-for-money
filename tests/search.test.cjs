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
  for (const file of fs.readdirSync(dir,{recursive:true}).filter(f=>fs.statSync(path.join(dir,f)).isFile()))
    assert.equal(read(file),read(path.join(dir,file)), "Refresh assets with npm run search");
  const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  const recipes = require("../recipes.json");
  assert.equal(new Set(urls).size,5+recipes.length);
  assert.equal(urls.length,new Set(urls).size);
  for (const url of urls) {
    assert.ok(url.startsWith(base));
    const file = url.slice(base.length);
    const html = read(file || "index.html");
    assert.doesNotMatch(html,/noindex/);
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    const schema = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]);
    assert.equal((schema["@graph"]?.[0] || schema).url,url);
    assert.ok(read("llms.txt").includes("("+url+")"));
    if(file) assert.ok(read(file.startsWith("projects/") ? "project-library.html":"index.html").includes('href="/'+file+'"'));
  }
  const catalog = read("project-library.html");
  for (const r of require("../recipes.json")) {
    assert.ok(catalog.includes('id="'+r.id+'"'));
    assert.ok(catalog.includes('?recipe='+encodeURIComponent(r.id)+'"'));
  }
});

test("Each recipe has a distinct static brief and matching workflow", () => {
  const recipes = require("../recipes.json");
  const catalog = JSON.parse(read("project-library.html").match(/ld\+json">(.*?)<\/script>/)[1]);
  for (const key of ["slug","title","need","example"])
    assert.equal(new Set(recipes.map(r=>r[key])).size,recipes.length);
  for (const r of recipes) {
    assert.match(r.slug,/^[a-z0-9-]+$/);
    const file = "projects/"+r.slug+".html";
    const html = read(file);
    const [article,crumbs] = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1])["@graph"];
    assert.equal(article["@type"],"TechArticle");
    assert.equal(crumbs.itemListElement.at(-1).item,base+file);
    assert.equal(catalog.mainEntity.itemListElement.find(i=>i.name===r.title).url,base+file);
    assert.ok(read("sitemap.xml").includes("<loc>"+base+file+"</loc>"));
    assert.equal(r.steps.length,4);
    assert.equal(r.acceptance.length,3);
    const body=html.split("<body>")[1];
    for (const text of [r.need,...r.steps,r.example,...r.acceptance]) {
      assert.ok(body.includes(text),r.slug);
      assert.ok(article.articleBody.includes(text),r.slug);
    }
    assert.equal(body.split('href="/start.html?recipe='+r.id+'&amp;lang=zh"').length,3);
  }
});
