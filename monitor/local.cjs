const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {pages,validate,summarize}=require("../server/funnel");
const {rest}=require("../server/platform");
const {request,pathFor}=require("./search.cjs");
const root=path.resolve(__dirname,"../public"),dir=path.resolve(__dirname,"../.monitor");
const port=Number(process.env.MONITOR_PORT||4391),host="127.0.0.1:"+port, origin="http://"+host;
const events=new Map();
let state,expiry;
function read(name) {
  const file=path.join(dir,name+".json");
  return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):null;
}
async function report(local) {
  const search={};
  for(const k of ["Google","Bing"]){
    const inspection=read(k+"-inspection"),api=read(k);
    search[k]=api||inspection||{status:"未授权",values:{}};
    if(api && inspection){
      for(const [url,item] of Object.entries(inspection.values)){
        const row=api.values[url]??={};
        if(item.index && (!row.index||row.index==="未知"||row.index==="查询失败"||Date.parse(inspection.asOf)>Date.parse(api.asOf))){
          row.index=item.index;
          row.indexDate=inspection.asOf;
        }
      }
      api.sitemap=inspection.sitemap;
      api.inspectionDate=inspection.asOf;
      api.requests=inspection.requests;
    }
  }
  const verified=read("bing-index");
  if(verified)for(const [url,s] of Object.entries(verified.urls)){
    const p=pathFor(url);
    if(p && typeof s==="boolean"){
      const row=search.Bing.values[p]??={};
      row.index=s?"已收录":"未收录";row.info="站长工具核验 "+verified.date;
    }
  }
  const legacy=read("legacy");
  if(local)return {pages,search,legacy,rows:summarize([...events.values()]),mode:"本地测试 · 当前进程，未写入正式站"};
  if(process.env.AFM_TRAFFIC_ENABLED!=="true")return {pages,search,legacy,mode:"正式访问监测尚未启用"};
  const from=new Date(Date.now()-28*86400000).toISOString();
  const list=[];
  for(let offset=0;;){
    const batch=await rest("/rest/v1/afm_events?select=id,path,source,via,stage&seen_at=gte."+from+"&order=seen_at,id,stage&limit=1000&offset="+offset);
    if(!batch.length)break;
    list.push(...batch);offset+=batch.length;
  }
  return {pages,search,legacy,rows:summarize(list),mode:"正式站 · 最近 28 天的阶段记录"};
}
http.createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'");
  const send=(status,body="",type="text/plain")=>{
    res.writeHead(status,{"Content-Type":type+"; charset=utf-8"});res.end(body);
  };
  if(req.headers.host!==host)return send(403);
  try{
    const u=new URL(req.url,origin),p=u.pathname;
    if(p==="/api/funnel" && req.method==="POST" && req.headers.origin===origin){
      let raw="";
      for await(const part of req){raw+=part;if(raw.length>700)return send(413);}
      const e=validate(JSON.parse(raw));
      if(!e)return send(400);
      events.set(e.id+":"+e.stage,e);
      return send(204);
    }
    if(req.method!=="GET")return send(405);
    if(p==="/monitor")return send(200,fs.readFileSync(path.join(__dirname,"index.html")),"text/html");
    if(p==="/report"){
      if(req.headers["sec-fetch-site"]!=="same-origin")return send(403);
      return send(200,JSON.stringify(await report(u.searchParams.has("local"))),"application/json");
    }
    if(p==="/google/connect"){
      if(!process.env.GSC_CLIENT_ID||!process.env.GSC_CLIENT_SECRET)return send(409,"需要在 .env.monitor 配置 Google OAuth Web 客户端。回调地址 "+origin+"/google/callback");
      state=crypto.randomUUID();expiry=Date.now()+600000;
      const q=new URLSearchParams({client_id:process.env.GSC_CLIENT_ID,redirect_uri:origin+"/google/callback",
        response_type:"code",scope:"https://www.googleapis.com/auth/webmasters.readonly",state,access_type:"offline",prompt:"consent"});
      res.writeHead(302,{Location:"https://accounts.google.com/o/oauth2/v2/auth?"+q});return res.end();
    }
    if(p==="/google/callback"){
      if(!state||Date.now()>expiry||u.searchParams.get("state")!==state||!u.searchParams.get("code"))return send(403);
      state=null;
      const token=await request("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
        grant_type:"authorization_code",code:u.searchParams.get("code"),client_id:process.env.GSC_CLIENT_ID,client_secret:process.env.GSC_CLIENT_SECRET,redirect_uri:origin+"/google/callback"})});
      if(!token.refresh_token)return send(409,"未获得离线访问权限");
      fs.mkdirSync(dir,{recursive:true,mode:0o700});
      fs.writeFileSync(path.join(dir,"google-refresh"),token.refresh_token,{mode:0o600});
      return send(200,"已授权。运行 npm run monitor:sync 后刷新看板。");
    }
    const file=path.resolve(root,"."+p+(p.endsWith("/")?"index.html":""));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return send(404);
    const type={".html":"text/html",".css":"text/css",".js":"text/javascript",".xml":"application/xml",".json":"application/json",".png":"image/png"};
    send(200,fs.readFileSync(file),type[path.extname(file)]);
  }catch{send(500,"读取失败，请检查本地配置");}
}).listen(port,"127.0.0.1",()=>console.log(origin+"/monitor"));
