const {sync}=require("./search.cjs");
const fs=require("node:fs");
const {join}=require("node:path");
const dir=join(__dirname,"../.monitor");
fs.mkdirSync(dir,{recursive:true,mode:0o700});
(async()=>{
  await require("./legacy.cjs")().catch(()=>console.warn("访问汇总暂不可用，保留上次快照"));
  const token=join(dir,"google-refresh"); if(!process.env.GSC_REFRESH_TOKEN && fs.existsSync(token))process.env.GSC_REFRESH_TOKEN=fs.readFileSync(token,"utf8").trim();
  for(const provider of ["Google","Bing"]){
    try {
      const report=await sync(provider);
      const file=join(dir,provider+".json");
      if(report.values){
        fs.writeFileSync(file+".tmp",JSON.stringify(report),{mode:0o600});
        fs.renameSync(file+".tmp",file);
      }
      console.log(provider,report.status);
    }catch{console.error(provider,"同步失败，请检查站点权限、网络与配额，保留上次快照。");process.exitCode=1;}
  }
})();
