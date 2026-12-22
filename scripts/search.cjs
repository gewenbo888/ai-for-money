const path = require("node:path");
const fs = require("node:fs");
const {renderProjects, link} = require("./project-pages.cjs");

const {base:origin,alternates,switcher,social,pageInfo} = require("./locale.cjs");
const zhGuides = [
  {
    slug: "research-brief", name: "研究简报", template: "research",
    title: "如何用 AI 整理一份可核查的研究简报",
    summary: "交付一份研究简报，读者应能从结论追溯到原始证据。用 AI for Money 整理问题、事实、来源与建议，保存为 Markdown，也可以打印成 PDF。",
    steps: [
      ["先写下谁要做决定", "把“研究会议工具”缩小到“每周开两次外部会议的团队，是否需要升级套餐？”先确定参会人数、时长和预算三个比较条件。"],
      ["逐条核对证据", "让 AI 列出待查问题，再打开供应商的原始说明。记录查看日期、适用地区和限制，每行填写一个 HTTPS 来源。找不到依据的项目标记为待确认。"],
      ["写出有条件的建议", "例如，若免费套餐满足时长要求，先试用一周。若录制功能另收费，列出需要补查的费用。让读者看得出哪些是事实，哪些是判断。"],
    ],
    check: "随机选择一条结论，沿链接检查原文是否支持它。先点“保存为成果并下载 Markdown”保留版本。仅打印 PDF 不会添加项目成果。",
  },
  {
    slug: "offline-tool", name: "离线小工具", template: "tool",
    title: "如何制作并验收一个离线 HTML 小工具",
    summary: "在 AI for Money 选择清单去重或文案字数统计，导出可离线打开的 HTML 工具，附上使用说明和测试记录。",
    steps: [
      ["约定一条处理规则", "以清单去重为例，每行一个条目，去掉首尾空格和空行，按首次出现顺序保留。提前说明大小写敏感。"],
      ["用样例验证结果", "依次输入三行“青柠”“薄荷”“青柠”，结果应只有青柠和薄荷两行。再试一次 A 和 a，两行都应保留。"],
      ["断网复测", "保存工具包并解压，断开网络后用浏览器打开其中的 HTML。重新输入一份清单，确认无需返回制作页面也能得到结果。"],
    ],
    check: "请另一位使用者只看随包说明完成一次操作。记录浏览器、输入、预期与实际结果。空行、重复项和大小写都要覆盖。",
  },
  {
    slug: "brand-video", name: "品牌短片", template: "short",
    title: "如何用蓝果制作品牌短片并交付 SRT 字幕",
    summary: "从 AI for Money 将短片需求传给蓝果，制作完成后在原项目接收视频和 SRT 字幕。自动恢复需要同一设备、同一浏览器并保留两个站点的数据。",
    steps: [
      ["写一份镜头简报", "例如用三个镜头介绍一家书店。第一个镜头展示门头，第二个展示选书，第三个告诉观众如何到店。为每个镜头配一句短字幕，确认素材授权。"],
      ["在蓝果制作", "从原项目进入蓝果，确认简报已送达。检查画幅、素材和字幕时长，制作期间保持蓝果页面运行。若提示自动恢复不可用，请保留原页面。"],
      ["回到原项目", "看到蓝果保存成功后，从“我的项目”打开原来的短片项目。不要新建同名项目。查看成片和字幕，确认两个文件都已出现。"],
    ],
    check: "从头播放到结尾，将 SRT 加载到支持外挂字幕的播放器里，核对首尾字幕和每次切镜的时间。交付前下载两个文件备份。",
  },
];
function render(dir) {
  const urls = [], sections = [];
  for (const en of [false,true]) {
    const root = en ? "/en/" : "/";
    const base = origin + root.slice(1);
    const lang = en ? "en" : "zh-CN";
    const recipes = en ? require("../recipes-en.json") : require("../recipes.json");
    const guides = en ? require("./guides-en.cjs") : zhGuides;
    const catalog = en ? {
      slug:"project-library", name:"Project directory", title:"AI project ideas and deliverables",
      summary:`Explore ${recipes.length} project ideas in AI for Money. Choose a deliverable and agree on acceptance criteria with the user. These examples are not job listings or income forecasts.`
    } :  { slug: "project-library", name: "项目目录",
  title: "AI 项目目录与交付物清单",
  summary: `AI for Money 收录 ${recipes.length} 个项目方向。按交付物选择一个可验证的任务，再与使用者确认验收条件。目录不代表在招订单或收益预测。` };
const pages = [catalog, ...guides];
const url = p => base + p.slug + ".html";
const esc = s => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const nav = pages.map(p => `<a href="${root}${p.slug}.html">${p.name}</a>`).join(" ");
const output = path.join(dir,root);
  renderProjects(output,base,recipes,en);
  const write = (file, data) => fs.writeFileSync(output + "/" + file, data);
  for (const p of pages) {
    const list = p === catalog;
    const schema = {
      "@context": "https://schema.org", "@type": list ? "CollectionPage" : "TechArticle",
      url: url(p), name:p.title, description:p.summary, inLanguage:lang, ...pageInfo(url(p)),
      ...(list ? {mainEntity: {"@type":"ItemList", numberOfItems:recipes.length, itemListElement:recipes.map((r,i)=>({
        "@type":"ListItem",position:i+1,name:r.title,url:base+link(r)
      }))}} : {headline:p.title, articleBody:[...p.steps.flat(), p.check].join("\n")})
    };
    const body = list ? recipes.map(r => `<article id="${esc(r.id)}"><h2><a href="${root}${link(r)}">${esc(r.title)}</a></h2>
<p>${esc(r.description)}</p><strong>${en?"Deliverables":"交付物"} · ${esc(r.deliverable)}</strong>
<p><a href="${root}${link(r)}">${en?"View steps and acceptance criteria":"查看步骤与验收标准"}</a>　<a href="/start.html?recipe=${encodeURIComponent(r.id)}&amp;lang=${en?"en":"zh"}">${en?"Start "+esc(r.title):"开始「"+esc(r.title)+"」"} →</a></p></article>`).join("\n")
      : p.steps.map(([title,text],i)=>`<section id="step-${i+1}"><h2>${i+1}. ${title}</h2><p>${text}</p></section>`).join("\n") +
      `<section id="acceptance"><h2>${en?"How to check the deliverable":"交付前如何验收？"}</h2><p>${p.check}</p>
<p>${en?"After acceptance, save the feedback and record actual income, expenses and refunds separately.":"客户确认后记录反馈，按实际发生的金额分别登记收入、支出和退款。"}</p>
<a class="button primary" href="/start.html?template=${p.template}&amp;lang=${en?"en":"zh"}">${en?"Start this workflow":"开始制作"+p.name} →</a></section>`;
    write(p.slug+".html", `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title} | AI for Money</title><meta name="description" content="${p.summary}">
${alternates(p.slug+".html")}<link rel="canonical" href="${url(p)}"><link rel="stylesheet" href="/workbench.css">
<meta property="og:title" content="${p.title}"><meta property="og:description" content="${p.summary}">
<meta property="og:type" content="${list?"website":"article"}"><meta property="og:url" content="${url(p)}">
${social(en)}
<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<","\\u003c")}</script></head>
<body><main class="reading"><a class="brand" href="${root}">AI for Money</a>${switcher(p.slug+".html",en)}
<nav class="guide-links" aria-label="${en?"Delivery guides":"交付指南"}">${nav}</nav><h1>${p.title}</h1><p>${p.summary}</p>
${body}<nav class="guide-links"><a href="${root}#library">${en?"Browse project filters":"返回项目筛选"}</a>${nav}</nav></main></body></html>\n`);
  }
  urls.push(base,...pages.map(url),...recipes.map(r=>base+link(r)));
  sections.push(`## ${en?"English guides":"中文指南"}

- [${en?"Home":"首页"}](${base})
${pages.map(p=>`- [${p.title}](${url(p)}): ${p.summary}${p.check?` [${en?"Acceptance check":"交付验收"}](${url(p)}#acceptance)`:""}`).join("\n")}

## ${en?"English project briefs and examples":"项目详情（模拟需求与交付示例）"}

${recipes.map(r=>`- [${r.title}](${base}${link(r)}): ${r.need} ${r.deliverable}${r.toolGuide?" · "+r.toolGuide:""} [${en?"Sample":"示例"}](${base}${link(r)}#example) · [${en?"Acceptance":"验收"}](${base}${link(r)}#acceptance)`).join("\n")}`);
  }
  function writeMap(name, entries) {
    fs.writeFileSync(path.join(dir,name), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(u=>`  <url><loc>${u}</loc></url>`).join("\n")}
</urlset>\n`);
  }
  // Keep the existing feed stable for subscribers and allow independent fetches per language.
  writeMap("sitemap.xml", urls);
  writeMap("sitemap-en.xml", urls.filter(u=>u.startsWith(origin+"en/")));
  writeMap("sitemap-zh.xml", urls.filter(u=>!u.startsWith(origin+"en/")));
  fs.writeFileSync(path.join(dir,"llms.txt"), `# AI for Money

> AI for Money helps people choose projects, create deliverables and track acceptance and actual costs. Examples are illustrative, not offers of work or earnings forecasts.
> AI for Money 用于选择项目、制作成果、记录验收和实际收支。示例不代表真实订单或预期收益。

${sections.join("\n\n")}

## Project data / 项目资料

- [中文项目数据](${origin}recipes.json)
- [English project data](${origin}recipes-en.json)
`);
}
module.exports = render;
if (require.main === module) render(".");
