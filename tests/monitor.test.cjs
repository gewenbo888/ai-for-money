const test=require("node:test");
const assert=require("node:assert/strict");
const {validate,summarize,pages}=require("../server/funnel");
const {sync,pathFor}=require("../monitor/search.cjs");
const base="https://ai-for-money.psyverse.fun";
test("one visit survives reloads, reversed delivery and duplicate creation",()=>{
 const v={path:"/en/",id:require("crypto").randomUUID(),stage:0,via:"referrer",source:"Claude"};
 assert.deepEqual(validate({...v,goal:"sensitive"}),v);
 for(const patch of [{stage:3},{path:"/account.html"},{source:"arbitrary"},{path:"/?email=x"}])
   assert.equal(validate({...v,...patch}),undefined);
 assert.deepEqual(summarize([2,0,1,2,0].map(stage=>({...v,stage}))),[
  {path:v.path,source:v.source,via:v.via,visits:1,starts:1,creates:1}]);
});
test("Google query and inspection use the correct property without mixing languages",async()=>{
 assert.equal(pages.length,2*(5+require("../recipes.json").length));
 const result=await sync("Google",{GSC_ACCESS_TOKEN:"sample",GSC_SITE:"sc-domain:psyverse.fun"},async(url,options)=>{
  const b=JSON.parse(options.body);
  if(url.endsWith("/query")){
   assert.ok(url.includes("sc-domain%3Apsyverse.fun"));
   assert.deepEqual(b.dimensions,["page"]);
   return {rows:[{keys:[base+"/en/?q=1"],clicks:2,impressions:9},{keys:[base+"/"],clicks:3,impressions:12}]};
  }
  assert.equal(b.siteUrl,"sc-domain:psyverse.fun");
  return {inspectionResult:{indexStatusResult:{verdict:b.inspectionUrl===base+"/"?"PASS":"NEUTRAL"}}};
 });
 assert.equal(Object.keys(result.values).length,pages.length);
 assert.equal(result.values["/"].index,"已收录");
 assert.equal(result.values["/en/"].clicks,2);
 assert.equal(result.values["/en/"].index,"未收录");
 assert.equal(result.values["/projects/issue-fix.html"].impressions,undefined);
});
test("Bing page rows and crawl results do not imply an indexed URL",async()=>{
 const result=await sync("Bing",{BING_WEBMASTER_KEY:"sample"},async url=>{
  if(url.includes("GetPageStats"))return {d:[{Query:base+"/en/",Clicks:2,Impressions:10}]};
  return {d:{IsPage:true,HttpStatus:200}};
 });
 assert.equal(result.values["/en/"].index,"未知");
 assert.equal(result.values["/en/"].impressions,10);
 assert.equal(result.values["/"].clicks,undefined);
 assert.equal(pathFor("https://other.example/en/"),undefined);
 assert.equal(pathFor(base+"/start.html?project=x"),undefined);
 assert.equal((await sync("Google",{})).status,"未授权");
 assert.equal((await sync("Bing",{})).status,"未授权");
});
