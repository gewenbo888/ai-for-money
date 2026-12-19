// Attribute one funnel per tab and 30-minute visit. No URL parameters or editor data leave the browser.
(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  const key="afm-traffic-v1", now=Date.now(), page=location.pathname.replace(/index\.html$/,"");
  const editor=page==="/start.html";
  if (editor && new URLSearchParams(location.search).has("project")) return;
  let ref, visit;
  try { ref=new URL(document.referrer); } catch {}
  try { visit=JSON.parse(sessionStorage.getItem(key)); } catch {}
  const newNavigation=performance.getEntriesByType("navigation")[0]?.type==="navigate";
  const external=ref && ref.origin!==location.origin;
  const utm=new URLSearchParams(location.search).get("utm_source");
  const sources={
    ChatGPT:["chatgpt.com","chat.openai.com"], Claude:["claude.ai"], Gemini:["gemini.google.com"],
    Perplexity:["perplexity.ai"], Copilot:["copilot.microsoft.com"], DeepSeek:["chat.deepseek.com"],
    Grok:["grok.com"], Doubao:["doubao.com"], Kimi:["kimi.com","kimi.moonshot.cn"],
    Google:["google.com","google.co.uk","google.com.tw","google.com.hk"], Bing:["bing.com"]
  };
  function source(name,tag) {
    const v=(name||"").toLowerCase();
    return Object.keys(sources).find(k=>(tag && k.toLowerCase()===v) ||
      sources[k].some(h=>v===h||v.endsWith("."+h)));
  }
  if (!visit || now-visit.last>1800000 || (newNavigation && (external || (!editor && utm)))) {
    if (editor) return;
    const tagged=source(utm,true);
    visit={id:crypto.randomUUID(),path:page,source:tagged || source(ref?.hostname) || (external?"Other":"Direct"),
      via:tagged?"tag":external?"referrer":"none",stage:0};
  }
  function mark(stage) {
    try {
      if (Date.now()-visit.last>1800000) return;
      visit.last=Date.now();
      visit.stage=Math.max(visit.stage,stage);
      sessionStorage.setItem(key,JSON.stringify(visit));
      if (visit.stage!==stage) return;
      const {id,path,source,via}=visit;
      fetch("/api/funnel",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",keepalive:true,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({id,path,source,via,stage})}).catch(()=>{});
    } catch {}
  }
  if (!editor) mark(0);
  else {
    window.addEventListener("afm:ready",()=>mark(1),{once:true});
    window.addEventListener("afm:created",()=>mark(2),{once:true});
  }
})();
