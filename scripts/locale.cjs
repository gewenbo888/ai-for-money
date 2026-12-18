const base = "https://ai-for-money.psyverse.fun/";
function alternates(file) {
  return [["zh-CN", ""], ["en", "en/"], ["x-default", ""]]
    .map(([lang, prefix]) => `<link rel="alternate" hreflang="${lang}" href="${base}${prefix}${file}">`).join("");
}
function switcher(file, en) {
  return en ? `<a class="locale" href="/${file}" lang="zh-CN" hreflang="zh-CN">中文</a>`
    : `<a class="locale" href="/en/${file}" lang="en" hreflang="en">English</a>`;
}
module.exports = {base,alternates,switcher};
