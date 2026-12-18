import {esc,zip} from "./workspace-core.js";

export const services = new Map([
  ["catalog-audit", {
    title:["商品变体检查","Check product variants"],
    header:"Product,Color,Size,SKU,Price,Image",
    hint:["商品、颜色、尺码、货号、价格、图片。无规格请填 One。价格用非负数，最多两位小数。仅检查图片字段是否为空，候选表需映射后再上架。","Product, color, size, SKU, price and image. Use One for a single option. Nonnegative prices with up to two decimals. Only image presence is checked. Map candidates before upload."],
    sample:()=>"Tee,Black,S,T-B-S,29,black.jpg\nTee,Black,M,T-B-S,29,black.jpg\nTee,White,S,T-W-S,29,\nTee,White,M,T-W-M,2O,white.jpg\nCap,Blue,One,C-B,18,blue.jpg\nCap,blue,One,C-B2,18,blue.jpg\nBag,Red,One,,35,red.jpg\nBag,Blue,One,B-B,35,blue.jpg"
  }],
  ["lead-follow-up", {
    title:["生成跟进日程","Schedule follow-ups"],
    header:"ID,Request,Consent,Date",
    hint:["代号仅用字母、数字、短横线或下划线。填写需求、许可（仅 yes 放行）及日期 YYYY-MM-DD。导入日历前复核日期与授权，草稿不会自动发送。","Use alphanumeric IDs, hyphens or underscores. Enter request, consent (only yes passes) and YYYY-MM-DD. Review dates and permission before importing. No automatic sending."],
    sample:t=>{
      const date=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
      return 'L01,'+t('产品试用','Product trial')+',yes,'+date+'\nL02,Demo,no,'+date;
    }
  }],
  ["ai-app-qa", {
    title:["检查 AI 回复","Evaluate AI replies"],
    header:"ID,Steps,Required,Forbidden,Reply,Severity",
    hint:["编号、复现步骤（含版本和设备）、必含词、禁用词、实际回复、严重度（P0–P3）。多词用 | 分隔，至少一条规则。忽略大小写，按字面匹配。需另行人工判断语义。","ID, steps (build and device), required phrases, forbidden phrases, observed reply and severity (P0–P3). Separate phrases with | and supply at least one rule. Case-insensitive substring checks only. Review meaning manually."],
    sample:t=>t('Q1,v1 手机询问退款,订单号,保证退款,保证退款,P1\nQ2,v1 桌面询问试用,试用,永久免费,可申请试用,P2\nQ3,v1 手机询问价格,报价,,,P2','Q1,v1 mobile ask for refund,order ID,guaranteed refund,Guaranteed refund,P1\nQ2,v1 desktop request trial,trial,free forever,Start your trial,P2\nQ3,v1 mobile ask for price,quote,,,P2')
  }]
]);

export function template(id,t) {
  const spec=services.get(id);
  return spec.header+"\n"+spec.sample(t);
}

// Parse quoted commas, escaped quotes and multiline fields. Never guess column order.
function parse(input,header,t) {
  const error=()=>Error(t("CSV 格式有误，请核对引号和列数。","Invalid CSV. Check quotes and column counts."));
  const data=input.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n")+"\n";
  const records=[];
  let row=[],field="",quoted=false,closed=false;
  for(let i=0;i<data.length;i++){
    const c=data[i];
    if(quoted){
      if(c!=='"') field+=c;
      else if(data[i+1]==='"'){field+='"';i++}
      else {quoted=false;closed=true}
    } else if(c===","||c==="\n"){
      row.push(field.trim());field="";closed=false;
      if(row.length>6) throw error();
      if(c==="\n"){
        if(row.length>1||row[0]) records.push(row);
        row=[];
      }
    } else if(closed) throw error();
    else if(c==='"'&&!field) quoted=true;
    else if(c==='"') throw error();
    else field+=c;
  }
  if(quoted) throw error();
  const keys=header.split(",");
  const names=records.shift();
  if(!names||names.length!==keys.length||keys.some((k,i)=>names[i]!==k))
    throw Error(t("请保留首行列名和顺序","Keep header names and order")+" · "+header);
  if(!records.length||records.length>1000) throw Error(t("请提供 1–1000 行数据","Provide 1–1000 records"));
  if(records.some(r=>r.length!==keys.length)) throw error();
  return records;
}
function csv(rows){
  return "\uFEFF"+rows.map(row=>row.map(value=>{
    const s=String(value);
    return '"'+(/^[\s\uFEFF]*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
}
function duplicates(rows,key) {
  const seen=new Set(), repeated=new Set();
  for(const row of rows){
    const value=key(row).toLowerCase();
    if(value && seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return row=>repeated.has(key(row).toLowerCase());
}
function calendar(queue,t,projectId){
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//AI for Money//Follow Up//EN"];
  const stamp=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
  for(const [id,,,date] of queue){
    const eventDay=date.replaceAll("-","");
    lines.push("BEGIN:VEVENT","UID:"+projectId+"-"+id+"-"+eventDay+"@ai-for-money.psyverse.fun",
      "DTSTAMP:"+stamp,"DTSTART;VALUE=DATE:"+eventDay,"SUMMARY:"+t("跟进 ","Follow up ")+id,
      "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+id,"TRIGGER:-PT0M","END:VALARM","END:VEVENT");
  }
  return lines.concat("END:VCALENDAR","").map(l=>l.replace(/(.{70})(?=.)/g,"$1\r\n ")).join("\r\n");
}
export function analyze(id,input,t,projectId){
  const spec=services.get(id), rows=parse(input,spec.header,t);
  const catalog=id==="catalog-audit", leads=id==="lead-follow-up";
  const duplicate=duplicates(rows,r=>r[catalog?3:0]);
  const variant=duplicates(rows,r=>JSON.stringify(r.slice(0,3)));
  const ok=[],issues=[], results=[];
  const phrases=s=>s.split("|").map(x=>x.trim()).filter(Boolean);
  for(const [i,row] of rows.entries()){
    const [key,detail,flag,date,reply,severity]=row;
    const reasons=[];
    if(catalog){
      row.forEach((value,j)=>{if(!value)reasons.push(t("缺少 ","Missing ")+spec.header.split(",")[j])});
      if(duplicate(row)) reasons.push(t("货号重复","Duplicate SKU"));
      if(variant(row)) reasons.push(t("规格重复","Duplicate variant"));
      const price=row[4];
      if(price&&!/^\d+(\.\d{1,2})?$/.test(price)) reasons.push(t("价格格式异常","Invalid price"));
    } else if(leads){
      if(!/^[a-z0-9_-]{1,40}$/i.test(key)||!detail) reasons.push(t("检查代号与需求","Check ID and request"));
      if(duplicate(row)) reasons.push(t("代号重复","Duplicate ID"));
      if(flag.toLowerCase()!=="yes") reasons.push(t("未获许可","No consent"));
      if(!/^[1-9]\d{3}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
          new Date(date).toISOString().slice(0,10)!==date) reasons.push(t("日期无效","Invalid date"));
    } else {
      const required=phrases(flag), forbidden=phrases(date);
      if(!key||duplicate(row)||!detail||!(required.length+forbidden.length)||!/^P[0-3]$/.test(severity))
        throw Error(t("检查编号唯一性、步骤、规则和严重度，记录 ","Check unique ID, steps, rules and severity on record ")+(i+1));
      if(!reply) reasons.push(t("空回复","Empty reply"));
      const has=term=>reply.toLowerCase().includes(term.toLowerCase());
      for(const word of required) if(!has(word)) reasons.push(t("缺词 ","Missing ")+word);
      for(const word of forbidden) if(has(word)) reasons.push(t("禁用语 ","Forbidden ")+word);
    }
    const status=reasons.join(" · ")||t("规则通过","Rule match");
    results.push([i+1,...row,status]);
    if(reasons.length) issues.push(results.at(-1));
    else ok.push(row);
  }
  const fields=["Record",...spec.header.split(","),"Result"];
  const files={}, label=catalog?t("候选","Candidates"):leads?t("已排期","Scheduled"):t("规则通过","Matched");
  if(catalog) files["candidates.csv"]=csv([spec.header.split(","),...ok]);
  if(leads){
    files["queue.csv"]=csv([[...spec.header.split(","),"Draft"],...ok.map(row=>[...row,
      t("您好，关于您咨询的「"+row[1]+"」，方便确认具体需求和期望时间吗？",
        "Thanks for asking about "+row[1]+". Could you confirm your requirements and timeline?")])]);
    files["follow-up.ics"]=calendar(ok,t,projectId.replace(/[^a-zA-Z0-9_-]/g,"").slice(0,40));
  }
  if(!catalog&&!leads) files["results.csv"]=csv([fields,...results]);
  files["review.csv"]=csv([fields,...issues]);
  const summary=t("共 ","Total ")+rows.length+" · "+label+" "+ok.length+" · "+t("待复核 ","Review ")+issues.length;
  files["README.txt"]=[t(...spec.title),summary,t(...spec.hint),t("review.csv 按记录列出原因。表格公式前缀已用单引号转义。","See review.csv for flagged records. Formula prefixes are escaped with an apostrophe.")].join("\n\n");
  return {files,summary,results};
}
export async function bundle(files){
  return zip(Object.entries(files).map(([name,data])=>({name,blob:new Blob([data])})));
}

export function preview(project,t) {
  if(!project.serviceCSV) return "";
  try {
    const {summary,files,results}=analyze(project.recipeId,project.serviceCSV,t,project.id);
    return `<strong>${esc(summary)}</strong>
      <small>${Object.keys(files).join(" · ")}</small>
      <ol>${results.slice(0,10).map(row=>`<li>${esc(row[1])} · ${esc(row.at(-1))}</li>`).join("")}</ol>
      ${results.length>10?t("仅预览前十行","Preview limited to ten records"):""}
      ${files["queue.csv"]?`<details><summary>${t("审核跟进草稿","Review drafts")}</summary><pre>${esc(files["queue.csv"])}</pre></details>`:""}
      <button class="button primary" data-action="service-save">${t("保存交付包","Save delivery ZIP")}</button>`;
  } catch(error) {
    return esc(error.message);
  }
}
export function servicePanel(project,t){
  const spec=services.get(project.recipeId);
  return `<section class="afm-panel service">
    <h1>${t(...spec.title)}</h1><p>${t(...spec.hint)}</p>
    <small>${t("仅使用脱敏数据。草稿保存在本浏览器，备份含原表。","Use redacted records only. Drafts stay in this browser. Backups include source data.")}</small>
    <div class="wizard-actions">
      <button class="button" data-action="service-example">${t("载入模拟样例","Load sample")}</button>
      <button class="text-button" data-action="service-template">↓ ${t("样例 CSV","Sample CSV")}</button>
    </div>
    <label>${t("导入 UTF-8 CSV（将替换编辑框内容）","Import UTF-8 CSV (replaces editor contents)")}
    <input type="file" id="service-file" accept=".csv,text/csv"></label>
    <label>${t("粘贴或编辑 CSV · 最多 1000 条","Paste or edit CSV · up to 1,000 records")}
    <textarea rows="7" spellcheck="false" maxlength="200000" id="service-data" placeholder="${spec.header}">${esc(project.serviceCSV)}</textarea></label>
    <small id="service-status" role="status"></small>
    <div id="service-preview" aria-live="polite">${preview(project,t)}</div>
  </section>`;
}
