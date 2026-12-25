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
  assert.equal(new Set(urls).size,2*(5+recipes.length));
  assert.equal(urls.length,new Set(urls).size);
  for (const url of urls) {
    assert.ok(url.startsWith(base));
    const file = url.slice(base.length);
    const en = file.startsWith("en/");
    const prefix = en ? "en/" : "";
    const relative = file.slice(prefix.length);
    const html = read(prefix + (relative || "index.html"));
    assert.ok(html.includes('<html lang="'+(en?"en":"zh-CN")+'"'));
    for(const [lang,dir] of [["zh-CN",""],["en","en/"],["x-default",""]])
      assert.ok(html.includes('rel="alternate" hreflang="'+lang+'" href="'+base+dir+relative+'"'));
    assert.ok(html.includes('class="locale" href="/'+(en?"":"en/")+relative+'"'));
    if (en) assert.doesNotMatch(html.replaceAll("中文",""),/[\u4e00-\u9fff]/);
    assert.doesNotMatch(html,/noindex/);
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    const schema = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]);
    assert.equal((schema["@graph"]?.[0] || schema).url,url);
    assert.ok(read("llms.txt").includes("("+url+")"));
    if(relative) assert.ok(read(prefix+(relative.startsWith("projects/") ? "project-library.html":"index.html")).includes('href="/'+file+'"'));
  }
  const catalog = read("project-library.html");
  for (const r of require("../recipes.json")) {
    assert.ok(catalog.includes('id="'+r.id+'"'));
    assert.ok(catalog.includes('?recipe='+encodeURIComponent(r.id)+'&amp;lang=zh"'));
  }
});

for (const lang of ["zh","en"]) test(lang+" recipes have distinct static briefs and matching workflows", () => {
  const recipes = lang==="en" ? require("../recipes-en.json") : require("../recipes.json");
  const prefix = lang==="en" ? "en/" : "";
  assert.deepEqual(recipes.map(r=>[r.id,r.slug]),require("../recipes.json").map(r=>[r.id,r.slug]));
  const catalog = JSON.parse(read(prefix+"project-library.html").match(/ld\+json">(.*?)<\/script>/)[1]);
  for (const key of ["slug","title","need","example"])
    assert.equal(new Set(recipes.map(r=>r[key])).size,recipes.length);
  for (const r of recipes) {
    assert.match(r.slug,/^[a-z0-9-]+$/);
    const file = prefix+"projects/"+r.slug+".html";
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
      assert.ok(body.includes(text.replaceAll("&","&amp;").replaceAll('"',"&quot;")),r.slug);
      assert.ok(article.articleBody.includes(text),r.slug);
    }
    assert.equal(body.split('href="/start.html?recipe='+r.id+'&amp;lang='+lang+'"').length,3);
  }
});

test("Language sitemaps partition the public URLs without changing the original feed",()=>{
  const locations = name => [...read(name).matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  const zh=locations("sitemap-zh.xml"),en=locations("sitemap-en.xml");
  assert.deepEqual(zh.concat(en),locations("sitemap.xml"));
  assert.deepEqual(en,zh.map(url=>url.replace(base,base+"en/")));
  assert.equal(new Set([...zh,...en]).size,2*(5+require("../recipes.json").length));
});

test("All indexed pages have a resolvable preview and cite visible project content", () => {
  const llms = read("llms.txt");
  const image = base + "og.png";
  assert.ok(fs.statSync("og.png").size > 0);
  for (const [,url] of read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)) {
    const file = url.slice(base.length);
    const home = url.endsWith("/");
    const html = read(home ? file+"index.html" : file);
    const schema = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]);
    const page = schema["@graph"]?.[0] || schema;
    assert.equal(page.image,image,url);
    assert.ok(html.includes(`property="og:image" content="${image}"`),url);
    assert.ok(html.includes(`name="twitter:image" content="${image}"`),url);
    if (home) {
      const recipes = require("../recipes.json");
      assert.ok(html.includes(String(recipes.length)+" "),url);
      const samples = [...html.matchAll(/href="\/([^"]+\.html)#example"/g)];
      assert.ok(samples.length >= 3,url);
      for (const [,target] of samples) {
        assert.ok(target.startsWith(file+"projects/"),target);
        assert.ok(read(target).includes('id="example"'),target);
      }
    } else if (page["@type"] === "CollectionPage") {
      assert.equal(page.mainEntity.numberOfItems,page.mainEntity.itemListElement.length);
    } else {
      assert.equal(page.mainEntityOfPage,url);
      assert.ok(page.articleBody,url);
      for (const anchor of file.includes("projects/") ? ["example","acceptance"] : ["acceptance"]) {
        assert.ok(llms.includes(`(${url}#${anchor})`),url);
        assert.ok(html.includes(`<section id="${anchor}">`),url);
      }
    }
  }
});
