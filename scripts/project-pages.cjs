const fs = require("node:fs");
const path = require("node:path");
const {alternates,switcher,social,pageInfo} = require("./locale.cjs");
const esc = s => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const link = r => "projects/" + r.slug + ".html";

function renderProjects(dir, base, recipes, en) {
  const t = (zh, english) => en ? english : zh;
  const root = en ? "/en/" : "/";
  const lang = en ? "en" : "zh-CN";
  fs.mkdirSync(path.join(dir,"projects"),{recursive:true});
  for (const r of recipes) {
    const url = base + link(r);
    const title = r.title + t("｜制作步骤、交付示例与验收标准", " | Steps, example and acceptance criteria");
    const description = en ? r.deliverable + ". " + r.need : r.need + " 交付物包括" + r.deliverable + "。";
    const crumbs = [[t("首页","Home"),base],[t("项目目录","Project directory"),base+"project-library.html"],[r.title,url]];
    const sections = [
      ["need",t("具体需求","Project brief")],
      ...(r.toolGuide ? [["tool",t("工具用法","Tool guide")]] : []),
      ["steps",t("制作步骤","Production steps")],
      ["example",t("交付示例","Example deliverable")],
      ["acceptance",t("验收标准","Acceptance criteria")]
    ];
    const schema = {
      "@context":"https://schema.org","@graph":[
        {"@type":"TechArticle",url,headline:title,description,inLanguage:lang,
          ...pageInfo(url), about:r.title, articleSection:sections.map(([,label])=>label),
          articleBody:[r.deliverable,r.need,...(r.toolGuide?[r.toolGuide]:[]),...r.steps,t("模拟示例：","Illustrative example. ")+r.example,...r.acceptance].join("\n")},
        {"@type":"BreadcrumbList",itemListElement:crumbs.map(([name,item],i)=>({
          "@type":"ListItem",position:i+1,name,item
        }))}
      ]
    };
    const start = `<a class="button primary" href="/start.html?recipe=${encodeURIComponent(r.id)}&amp;lang=${en?"en":"zh"}">${t("开始制作此项目","Start this project")} →</a>`;
    const checkoutCta = `<a class="button" href="${root}?checkout=${encodeURIComponent(r.id)}#checkout-builder-form">${t("生成此项目收款页","Build 0%-fee checkout")} →</a>`;
    const related = recipes.filter(o=>o!==r && o.category===r.category)
      .sort((a,b)=>Number(b.type===r.type)-Number(a.type===r.type)).slice(0,2);
    const items = a => a.map(s=>`<li>${esc(s)}</li>`).join("\n");
    fs.writeFileSync(path.join(dir,link(r)),`<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | AI for Money</title>
<meta name="description" content="${esc(description)}">
${alternates(link(r))}<link rel="canonical" href="${url}"><link rel="stylesheet" href="/workbench.css">
<meta property="og:type" content="article"><meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
${social(en)}
<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<","\\u003c")}</script>
</head><body><main class="reading project-guide">
<nav aria-label="${t("当前位置","Breadcrumb")}"><a class="brand" href="${root}">AI for Money</a> / <a href="${root}project-library.html#${r.id}">${t("项目目录","Project directory")}</a>${switcher(link(r),en)}</nav>
<h1>${esc(r.title)}</h1>
<p class="scope"><strong>${t("交付物","Deliverables")}</strong>　${esc(r.deliverable)}</p>
<nav class="guide-links" aria-label="${t("本页目录","On this page")}">${sections.map(([id,label])=>`<a href="#${id}">${label}</a>`).join(" ")}</nav>
<section id="need"><h2>${t("具体需求","Project brief")}</h2><p>${esc(r.need)}</p>
${start}<small>${t("打开后可修改需求，再创建项目。","Edit the brief before creating your project.")}</small></section>
${r.toolGuide?`<section id="tool"><h2>${t("工具怎么用？","How to use the tool")}</h2><p>${esc(r.toolGuide)}</p><p>${t("在第三步载入模拟样例或导入脱敏数据。工具在浏览器本地运行，最多处理 1000 条记录。完成自检后自行发送，收到反馈后记录验收和实际收支。","In step three, load the sample or import redacted data. The tool runs locally in your browser with up to 1,000 records. Review and send the work yourself, then record acceptance and actual costs and payments.")}</p></section>\n`:""}<section id="steps"><h2>${t("制作步骤","Production steps")}</h2><ol>${items(r.steps)}</ol></section>
<section id="example"><h2>${t("交付示例","Example deliverable")} <small>${t("模拟样例","Illustrative only")}</small></h2><p>${esc(r.example)}</p></section>
<section id="acceptance"><h2>${t("验收标准","Acceptance criteria")}</h2><ul>${items(r.acceptance)}</ul><div class="actions">${start} ${checkoutCta}</div></section>
<nav class="guide-links" aria-label="${t("相关项目","Related projects")}">${related.map(o=>`<a href="${root}${link(o)}">${esc(o.title)}</a>`).join(" ")}<a href="${root}project-library.html">${t("全部项目","All projects")} →</a></nav>
</main></body></html>\n`);
  }
}
module.exports = {renderProjects, link};
