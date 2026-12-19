const {pages}=require("../server/funnel");
const origin="https://ai-for-money.psyverse.fun";
function pathFor(url) {
  try {
    const u=new URL(url);
    if(u.origin!==origin)return;
    const path=u.pathname.replace(/index\.html$/,"");
    if(pages.includes(path))return path;
  } catch {}
}
async function request(url,options={}) {
  const res=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error(String(res.status));
  return res.json();
}
async function googleToken(env,call) {
  if(env.GSC_ACCESS_TOKEN)return env.GSC_ACCESS_TOKEN;
  if(!env.GSC_REFRESH_TOKEN || !env.GSC_CLIENT_ID || !env.GSC_CLIENT_SECRET)return;
  const data=await call("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
    grant_type:"refresh_token",client_id:env.GSC_CLIENT_ID,client_secret:env.GSC_CLIENT_SECRET,refresh_token:env.GSC_REFRESH_TOKEN
  })});
  if(!data.access_token)throw Error("auth");
  return data.access_token;
}
function counts(rows,google) {
  const result={};
  for(const row of rows){
    const path=pathFor(google?row.keys?.[0]:row.Query);
    const c=google?row.clicks:row.Clicks, i=google?row.impressions:row.Impressions;
    if(!path || !Number.isFinite(i)||!Number.isFinite(c))continue;
    const item=result[path]??={clicks:0,impressions:0};
    item.clicks+=c;item.impressions+=i;
  }
  return result;
}
async function sync(provider,env=process.env,call=request) {
  const google=provider==="Google";
  const site=google?(env.GSC_SITE||origin+"/"):(env.BING_SITE||origin+"/");
  const token=google?await googleToken(env,call):env.BING_WEBMASTER_KEY;
  if(!token)return {status:"未授权"};
  const post=(url,body)=>call(url,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body)});
  const bing=async(action,params={})=>{
    const result=await call("https://ssl.bing.com/webmaster/api.svc/json/"+action+"?"+new URLSearchParams({siteUrl:site,...params,apikey:token}));
    if(result.d==null)throw Error("invalid");
    return result.d;
  };
  const day=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10);
  const range={startDate:day(30),endDate:day(3)};
  const data=google?(await post("https://www.googleapis.com/webmasters/v3/sites/"+encodeURIComponent(site)+"/searchAnalytics/query",
    {...range,dimensions:["page"],dimensionFilterGroups:[{filters:[{dimension:"page",operator:"contains",expression:origin+"/"}]}],rowLimit:25000})).rows||[]
    :await bing("GetPageStats");
  if(!Array.isArray(data))throw Error("invalid");
  const values=counts(data,google);
  const period=google?range.startDate+" 至 "+range.endDate:"Bing 热门页面返回范围";
  let errors=0;
  for(const path of pages) {
    const row=values[path]??={};
    try {
      if(google){
        const info=(await post("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",{siteUrl:site,inspectionUrl:origin+path})).inspectionResult.indexStatusResult;
        row.index=info.verdict==="PASS"?"已收录":info.verdict==="FAIL"||info.verdict==="NEUTRAL"?"未收录":"未知";
        row.info=info.coverageState;
      } else {
        const info=await bing("GetUrlInfo",{url:origin+path});
        // IsPage identifies the resource type. Discovery or a 200 response does not prove indexing.
        row.index="未知";
        if(info.HttpStatus)row.info="抓取 HTTP "+info.HttpStatus;
      }
    } catch {errors++;row.index="查询失败";if(errors>=4)break;}
  }
  return {status:errors?"部分检查失败":"已同步",period,values,asOf:new Date().toISOString()};
}
module.exports={sync,counts,pathFor,request};
