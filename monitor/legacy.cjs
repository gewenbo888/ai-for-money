const fs=require("node:fs"),path=require("node:path");
const {request}=require("./search.cjs");
const url="https://analytics-dashboard-two-blue.vercel.app/api/stats?project=ai-for-money";
async function refresh(file){
  const data=file?JSON.parse(fs.readFileSync(file,"utf8")):await request(url);
  if(data.project!=="ai-for-money"||!Number.isSafeInteger(data.total)||!Array.isArray(data.daily)||!Array.isArray(data.referrers))throw Error("invalid");
  const snapshot={total:data.total,days:data.daily.length,last:data.daily.at(-1)?.date,
    views:data.daily.reduce((n,d)=>n+d.views,0),asOf:new Date().toISOString(),
    referrers:data.referrers.filter(r=>Number.isSafeInteger(r.count)&&typeof r.name==="string")
      .map(r=>({name:r.name.slice(0,100),count:r.count}))};
  const dir=path.resolve(__dirname,"../.monitor");
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  fs.writeFileSync(path.join(dir,"legacy.json"),JSON.stringify(snapshot),{mode:0o600});
  console.log("站点访问统计已更新",snapshot.total);
}
module.exports=refresh;
if(require.main===module)refresh(process.argv[2]).catch(()=>{console.error("访问统计读取失败");process.exitCode=1;});
