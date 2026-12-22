const base = "https://ai-for-money.psyverse.fun/";
function alternates(file) {
  return [["zh-CN", ""], ["en", "en/"], ["x-default", ""]]
    .map(([lang, prefix]) => `<link rel="alternate" hreflang="${lang}" href="${base}${prefix}${file}">`).join("");
}
function switcher(file, en) {
  return en ? `<a class="locale" href="/${file}" lang="zh-CN" hreflang="zh-CN">中文</a>`
    : `<a class="locale" href="/en/${file}" lang="en" hreflang="en">English</a>`;
}
// Both language trees share one image at the site root.
const image = base + "og.png";
function social(en) {
  return `<meta property="og:site_name" content="AI for Money"><meta property="og:locale" content="${en?"en_US":"zh_CN"}">
<meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}">`;
}
function pageInfo(url) {
  return {
    image,
    mainEntityOfPage: url,
    isPartOf: {"@type":"WebSite", name:"AI for Money", url:base}
  };
}
module.exports = {base,alternates,switcher,social,pageInfo};
