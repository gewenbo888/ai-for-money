const fs = require("node:fs");
const path = require("node:path");
const recipes = require("../recipes.json");
const esc = s => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const link = r => "projects/" + r.slug + ".html";

function renderProjects(dir, base) {
  fs.mkdirSync(path.join(dir,"projects"),{recursive:true});
  for (const r of recipes) {
    const url = base + link(r);
    const title = r.title + "｜制作步骤、交付示例与验收标准";
    const description = r.need + " 交付物包括" + r.deliverable + "。";
    const crumbs = [["首页",base],["项目目录",base+"project-library.html"],[r.title,url]];
    const schema = {
      "@context":"https://schema.org","@graph":[
        {"@type":"TechArticle",url,headline:title,description,inLanguage:"zh-CN",
          image:base+"og.png",about:r.title,articleSection:["具体需求","制作步骤","交付示例","验收标准"],
          articleBody:[r.need,...r.steps,"模拟示例："+r.example,...r.acceptance].join("\n")},
        {"@type":"BreadcrumbList",itemListElement:crumbs.map(([name,item],i)=>({
          "@type":"ListItem",position:i+1,name,item
        }))}
      ]
    };
    const start = `<a class="button primary" href="/start.html?recipe=${encodeURIComponent(r.id)}&amp;lang=zh">开始制作此项目 →</a>`;
    const related = recipes.filter(o=>o!==r && o.category===r.category)
      .sort((a,b)=>Number(b.type===r.type)-Number(a.type===r.type)).slice(0,2);
    const items = a => a.map(s=>`<li>${esc(s)}</li>`).join("\n");
    fs.writeFileSync(path.join(dir,link(r)),`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | AI for Money</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}"><link rel="stylesheet" href="/workbench.css">
<meta property="og:type" content="article"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${base}og.png"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<","\\u003c")}</script>
</head><body><main class="reading project-guide">
<nav aria-label="当前位置"><a class="brand" href="/">AI for Money</a> / <a href="/project-library.html#${r.id}">项目目录</a></nav>
<h1>${esc(r.title)}</h1>
<p class="scope"><strong>交付物</strong>　${esc(r.deliverable)}</p>
<section id="need"><h2>具体需求</h2><p>${esc(r.need)}</p>
${start}<small>打开后可修改需求，再创建项目。</small></section>
<section id="steps"><h2>制作步骤</h2><ol>${items(r.steps)}</ol></section>
<section id="example"><h2>交付示例 <small>模拟样例</small></h2><p>${esc(r.example)}</p></section>
<section id="acceptance"><h2>验收标准</h2><ul>${items(r.acceptance)}</ul>${start}</section>
<nav class="guide-links" aria-label="相关项目">${related.map(o=>`<a href="/${link(o)}">${esc(o.title)}</a>`).join(" ")}<a href="/project-library.html">全部项目 →</a></nav>
</main></body></html>\n`);
  }
}
module.exports = {renderProjects, link};
