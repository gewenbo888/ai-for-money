import { esc } from "./workspace-core.js";

// These functions also run in the exported, standalone document.
function uniqueLines(value) {
  return [...new Set(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean))].join("\n");
}
function countText(value) {
  return String([...value.replace(/\s/gu, "")].length);
}
export const tools = {
  unique: {
    run: uniqueLines,
    zh: ["清单去重", "每行一个条目。去掉首尾空格和空行，按首次出现的顺序保留，区分大小写。"],
    en: ["List cleaner", "Enter one item per line. Trim spaces, drop blanks and keep the first occurrence. Case sensitive."],
    cases: [["A\nB\nA","A\nB"],[" 甲 \r\n\n甲\n乙","甲\n乙"],["a\nA","a\nA"],["",""]],
  },
  count: {
    run: countText,
    zh: ["文案字数统计", "粘贴文案，统计非空白 Unicode 码点。组合表情可能计为多个字符。"],
    en: ["Character counter", "Paste text to count non-whitespace Unicode code points. A combined emoji may count as several characters."],
    cases: [["Hi AI","4"],[" 甲\n乙 ","2"],["🍏","1"],["","0"]],
  },
};

export function buildTool(project, lang) {
  const key = project.toolKind === "count" ? "count" : "unique";
  const tool = tools[key], en = lang === "en";
  const [label, help] = tool[en ? "en" : "zh"];
  const title = project.toolTitle?.trim() || label;
  const intro = project.toolHelp?.trim() || "";
  const tests = tool.cases.map(([input, expected]) => {
    const actual = tool.run(input);
    return {input, expected, actual, pass: actual === expected};
  });
  const html = `<!doctype html><html lang="${en?"en":"zh-CN"}"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>${esc(title)}</title>
<style>*{box-sizing:border-box}body{margin:auto;max-width:680px;padding:20px;font:16px/1.55 system-ui;color:#193d34;background:#fff;overflow-wrap:anywhere}h1{font-size:24px;margin:0}p{font-size:14px;white-space:pre-wrap}textarea{font:inherit;color:inherit;background:#f4f8f6;border:1px solid #adc6bc;border-radius:8px;padding:10px;width:100%;display:block;margin:5px 0 14px}button{display:block;font:inherit;background:#205740;color:white;padding:10px 18px;border:0;border-radius:8px;margin-bottom:14px}</style>
<h1>${esc(title)}</h1><p>${esc(intro)}</p><p>${esc(help)}</p>
<label>${en?"Input":"输入"}<textarea id="source" rows="3"></textarea></label>
<button id="run">${en?"Run":"运行"}</button>
<label>${en?"Result":"结果"}<textarea id="result" readonly rows="3"></textarea></label>
<script>const transform = ${tool.run.toString()};
document.getElementById("run").onclick=()=>{document.getElementById("result").value=transform(document.getElementById("source").value)};</script></html>`;
  const readme = [title, intro, en?"Open index.html in a browser. No installation or network needed.":"解压后用浏览器打开 index.html，无需安装或联网。", help,
    en?"Press Run and copy the result. Input stays in this tab.":"点击运行，复制结果。输入仅在当前页面处理。"].join("\n\n");
  return {html, readme, tests, title, label};
}
