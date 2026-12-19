const pages=[...require("node:fs").readFileSync(require("node:path").join(__dirname,"../sitemap.xml"),"utf8")
  .matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const sources="ChatGPT Claude Gemini Perplexity Copilot DeepSeek Grok Doubao Kimi Google Bing Direct Other".split(" ");
function validate(body) {
  if(!body || typeof body!=="object") return;
  const {id,path,source,via,stage}=body;
  if(typeof id==="string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
    && pages.includes(path) && sources.includes(source) && ["tag","referrer","none"].includes(via)
    && [0,1,2].includes(stage)) return {id,path,source,via,stage};
}
function summarize(events) {
  const visits=new Map();
  for(const e of events) {
    const v=visits.get(e.id);
    if(!v || v.stage<e.stage) visits.set(e.id,e);
  }
  const rows=new Map();
  for(const {path,source,via,stage} of visits.values()) {
    const k=[path,source,via].join("|");
    if(!rows.has(k)) rows.set(k,{path,source,via,visits:0,starts:0,creates:0});
    const r=rows.get(k);
    r.visits++; if(stage>=1)r.starts++; if(stage>=2)r.creates++;
  }
  return [...rows.values()];
}
module.exports={pages,validate,summarize};
