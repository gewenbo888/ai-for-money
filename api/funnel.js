const {validate}=require("../server/funnel");
const {rest}=require("../server/platform");
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  if(process.env.AFM_TRAFFIC_ENABLED!=="true")return res.status(204).end();
  if(req.method!=="POST" || !["https://ai-for-money.psyverse.fun","https://aiformoney.fun"].includes(req.headers.origin))
    return res.status(403).end();
  const e=validate(req.body);
  if(!e)return res.status(400).end();
  try {
    await rest("/rest/v1/afm_events?on_conflict=id,stage",{method:"POST",body:e,
      headers:{Prefer:"resolution=ignore-duplicates,return=minimal"}});
    res.status(204).end();
  } catch {res.status(503).end();}
};
