export const uid=()=>crypto.randomUUID();
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const text=(v,n=10000)=>typeof v==='string'?v.slice(0,n):'';
export function safeURL(v){try{const u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}}
export function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000)}
export class Store{
 constructor(kind){this.kind=kind;this.memory={projects:new Map(),assets:new Map()};this.healthy=true;this.ready=new Promise(resolve=>{let r;try{r=indexedDB.open('psy-'+kind+'-projects-v1',1)}catch{this.healthy=false;resolve();return}r.onupgradeneeded=()=>{for(const name of ['projects','assets'])r.result.createObjectStore(name,{keyPath:'id'})};r.onsuccess=()=>{this.db=r.result;this.db.onversionchange=()=>{this.db.close();this.healthy=false};resolve()};r.onerror=()=>{this.healthy=false;resolve()};r.onblocked=()=>{this.healthy=false;resolve()}})}
 async all(name){await this.ready;let items=[];if(this.db&&this.healthy)try{items=await new Promise((resolve,reject)=>{const r=this.db.transaction(name).objectStore(name).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}catch{this.healthy=false}for(const v of items){const current=this.memory[name].get(v.id);if(!current||(name==='projects'&&String(v.updated||'')>String(current.updated||'')))this.memory[name].set(v.id,v)}return [...this.memory[name].values()]}
 async get(name,id){await this.ready;if(this.memory[name].has(id))return this.memory[name].get(id);if(!this.db||!this.healthy)return null;try{const v=await new Promise((resolve,reject)=>{const r=this.db.transaction(name).objectStore(name).get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});if(v)this.memory[name].set(id,v);return v}catch{this.healthy=false;return null}}
 async put(name,value){await this.ready;const snapshot=structuredClone(value);this.memory[name].set(snapshot.id,snapshot);if(!this.db||!this.healthy)throw Error('storage');try{await new Promise((resolve,reject)=>{const tx=this.db.transaction(name,'readwrite');const table=tx.objectStore(name);
 if(name==='projects' && snapshot.kind==='money'){
   const read=table.get(snapshot.id);
   read.onsuccess=()=>{
     // A stale tab saving a form must not erase a pair received by another tab.
     const incoming=read.result?.outputs?.filter(o=>o.sourceOutputId &&
       !snapshot.outputs.some(item=>item.id===o.id)) || [];
     if(incoming.length){
       snapshot.outputs.push(...incoming);
       reopen(snapshot);
       snapshot.checks.forEach(c=>c.done=false);
     }
     table.put(snapshot);
   };
 }else table.put(snapshot);
 tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}catch(e){this.healthy=false;throw e}}
}
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc(data){let c=0xffffffff;for(const b of data)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
export async function zip(files){const enc=new TextEncoder(),parts=[],central=[];let offset=0;for(const file of files){const data=new Uint8Array(await file.blob.arrayBuffer()),name=enc.encode(file.name),sum=crc(data),head=new Uint8Array(30),v=new DataView(head.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,2048,true);v.setUint32(14,sum,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);parts.push(head,name,data);const c=new Uint8Array(46),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,2048,true);cv.setUint32(16,sum,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);central.push(c,name);offset+=head.length+name.length+data.length}const size=central.reduce((a,b)=>a+b.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/zip'})}
export async function unzip(blob){if(blob.size>150*1024*1024)throw Error('size');const bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer),files=new Map(),decoder=new TextDecoder();let at=0;while(at+30<=bytes.length&&v.getUint32(at,true)===0x04034b50){const method=v.getUint16(at+8,true),flags=v.getUint16(at+6,true),size=v.getUint32(at+18,true),nl=v.getUint16(at+26,true),extra=v.getUint16(at+28,true),start=at+30+nl+extra,end=start+size;if(method!==0||(flags&9)||end>bytes.length||files.size>200)throw Error('archive');const name=decoder.decode(bytes.slice(at+30,at+30+nl));if(name.includes('..')||name.startsWith('/')||files.has(name))throw Error('archive');const data=bytes.slice(start,end);if(crc(data)!==v.getUint32(at+14,true))throw Error('archive');files.set(name,new Blob([data]));at=end}if(!files.has('project.json'))throw Error('archive');return files}
export function createProject(kind,title=''){return{id:uid(),kind,title,goal:'',audience:'',scope:'',style:'',ratio:'16:9',client:'',due:'',currency:'CNY',phase:'draft',created:new Date().toISOString(),updated:new Date().toISOString(),archived:false,tasks:[],shots:[],characters:[],checks:[],outputs:[],ledger:[],feedback:'',sourceProjectId:'',templateId:'',filmFit:'contain',toolKind:'unique',toolTitle:'',toolHelp:'',makerDirty:false,recipeId:'',briefTitle:'',findings:'',sources:'',conclusion:'',firstDeliveredAt:'',acceptedAt:'',aiHistory:[],previousIds:[],audioAssetId:'',audioHistory:[],audioVolume:.8}}
export function validateProject(raw,kind){if(!raw||raw.kind!==kind||typeof raw.title!=='string')throw Error('project');const p=createProject(kind);for(const k of ['title','goal','audience','scope','style','client','due','feedback','sourceProjectId','templateId','recipeId','briefTitle','findings','sources','conclusion','firstDeliveredAt','acceptedAt'])p[k]=text(raw[k]);p.filmFit=raw.filmFit==='cover'?'cover':'contain';p.toolKind=raw.toolKind==='count'?'count':'unique';p.toolTitle=text(raw.toolTitle,80);p.toolHelp=text(raw.toolHelp,500);p.serviceCSV=text(raw.serviceCSV,200000);p.makerDirty=raw.makerDirty===true;p.currency=['CNY','USD'].includes(raw.currency)?raw.currency:'CNY';p.ratio=raw.ratio==='9:16'?'9:16':'16:9';p.audioVolume=Number.isFinite(raw.audioVolume)?Math.min(1,Math.max(0,raw.audioVolume)):.8;p.phase=['draft','active','ready','delivered'].includes(raw.phase)?raw.phase:'draft';const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v)?v:'';
 p.audioAssetId=id(raw.audioAssetId);p.audioHistory=(Array.isArray(raw.audioHistory)?raw.audioHistory:[]).slice(0,20).map(id).filter(Boolean);
 p.tasks=(Array.isArray(raw.tasks)?raw.tasks:[]).slice(0,60).map(x=>({id:uid(),title:text(x.title,300),status:['todo','doing','done'].includes(x.status)?x.status:'todo',evidence:text(x.evidence),archived:x.archived===true}));
 p.checks=(Array.isArray(raw.checks)?raw.checks:[]).slice(0,40).map(x=>({id:uid(),title:text(x.title,500),done:x.done===true,archived:x.archived===true}));
 p.characters=(Array.isArray(raw.characters)?raw.characters:[]).slice(0,12).map(x=>({id:id(x.id)||uid(),name:text(x.name,100),description:text(x.description,2000),assetId:id(x.assetId),archived:x.archived===true}));
 p.shots=(Array.isArray(raw.shots)?raw.shots:[]).slice(0,30).map(x=>({id:uid(),title:text(x.title,200),description:text(x.description,3000),narration:text(x.narration,1000),duration:Math.min(30,Math.max(.5,Number(x.duration)||3)),assetId:id(x.assetId),assetHistory:(Array.isArray(x.assetHistory)?x.assetHistory:[]).slice(0,30).map(id).filter(Boolean),characterId:id(x.characterId),archived:x.archived===true}));
 p.outputs=(Array.isArray(raw.outputs)?raw.outputs:[]).slice(0,40).map(x=>({id:uid(),name:text(x.name,200),url:safeURL(x.url),assetId:id(x.assetId),sourceOutputId:id(x.sourceOutputId),created:text(x.created),archived:x.archived===true}));
 p.previousIds=[...new Set([...(Array.isArray(raw.previousIds)?raw.previousIds:[]),raw.id].map(id).filter(Boolean))].slice(0,30);p.aiHistory=(Array.isArray(raw.aiHistory)?raw.aiHistory:[]).slice(-100).map(x=>({at:text(x.at,50),model:text(x.model,100)}));
 p.ledger=(Array.isArray(raw.ledger)?raw.ledger:[]).slice(0,200).filter(x=>['income','expense','refund'].includes(x.type)&&Number.isFinite(x.amount)&&x.amount>=0).map(x=>({id:uid(),type:x.type,amount:Math.round(Math.min(x.amount,1e9)*100)/100,note:text(x.note,500),date:text(x.date,40),archived:x.archived===true}));return p}
export async function backup(project,store){const ids=new Set([project.audioAssetId,...(project.audioHistory||[]),...project.shots.flatMap(s=>[s.assetId,...(s.assetHistory||[])]),...project.characters.map(c=>c.assetId),...project.outputs.map(o=>o.assetId)].filter(Boolean)),assets=[],files=[];let total=0;for(const id of ids){const a=await store.get('assets',id);if(!a?.blob)throw Error('missing');total+=a.blob.size;if(total>120*1024*1024)throw Error('size');const path='assets/'+id;assets.push({id,path,name:a.name,mime:a.mime});files.push({name:path,blob:a.blob})}const manifest={version:1,kind:project.kind,project,assets};files.unshift({name:'project.json',blob:new Blob([JSON.stringify(manifest,null,2)],{type:'application/json'})});return zip(files)}
export async function restorePackage(file,kind,store){const files=await unzip(file);if(files.get('project.json').size>2000000)throw Error('size');const manifest=JSON.parse(await files.get('project.json').text());if(manifest.version!==1||manifest.kind!==kind||!Array.isArray(manifest.assets)||manifest.assets.length>150)throw Error('project');if(files.get('project.json').size>2000000)throw Error('size');const p=validateProject(manifest.project,kind);const remap=new Map();for(const a of manifest.assets){if(!files.has(a.path)||typeof a.id!=='string')throw Error('missing');const blob=files.get(a.path);if(blob.size>80*1024*1024)throw Error('size');const id=uid();remap.set(a.id,id);await store.put('assets',{id,name:text(a.name,200),mime:text(a.mime,100),blob:new Blob([blob],{type:text(a.mime,100)})}).catch(()=>{})}p.audioAssetId=remap.get(p.audioAssetId)||'';p.audioHistory=p.audioHistory.map(id=>remap.get(id)).filter(Boolean);for(const s of p.shots){s.assetId=remap.get(s.assetId)||'';s.assetHistory=s.assetHistory.map(id=>remap.get(id)).filter(Boolean)}for(const x of [...p.characters,...p.outputs])x.assetId=remap.get(x.assetId)||'';p.title+=' (import)';return p}
export async function addAsset(file,store,limitMB=25){if(file.size>limitMB*1024*1024)throw Error('size');const a={id:uid(),name:file.name.slice(0,200),mime:file.type||'application/octet-stream',blob:file,created:new Date().toISOString()};await store.put('assets',a).catch(()=>{});return a}
export function srt(project){let at=0;const clock=t=>{let n=Math.round(t*1000),ms=n%1000;n=Math.floor(n/1000);const s=n%60,m=Math.floor(n/60)%60,h=Math.floor(n/3600);return`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')},${String(ms).padStart(3,'0')}`};return project.shots.filter(s=>!s.archived).map((s,i)=>{const start=at;at+=s.duration;return`${i+1}\n${clock(start)} --> ${clock(at)}\n${s.narration||s.description||s.title}\n`}).join('\n')}
export function markSent(p) {
  if (readiness(p).length) return false;
  p.phase = 'delivered';
  p.firstDeliveredAt ||= new Date().toISOString();
  return true;
}
export function reopen(p) {
  if (['ready','delivered'].includes(p.phase)) p.phase = 'active';
  p.acceptedAt = '';
}
export function readiness(p){const problems=[];if(!p.goal.trim())problems.push('goal');const checks=p.checks.filter(c=>!c.archived);if(!checks.length||checks.some(c=>!c.done))problems.push('checks');if(p.kind==='blue'){const shots=p.shots.filter(s=>!s.archived);if(!shots.length||shots.some(s=>!s.assetId))problems.push('media');if(!p.outputs.some(o=>!o.archived&&o.assetId&&o.name.match(/\.(webm|mp4)$/i)))problems.push('render')}else{const files=p.outputs.filter(o=>!o.archived);
 const linked=files.some(o=>safeURL(o.url));
 let valid=linked||files.some(o=>o.assetId);
 if (!p.recipeId && p.templateId==='short') {
   const video=files.findLastIndex(o=>o.assetId && /\.(mp4|webm)$/i.test(o.name));
   valid=linked||(video>=0 && files.slice(video+1).some(o=>o.assetId && /\.srt$/i.test(o.name)));
 }
 if (!p.recipeId && p.templateId==='tool') valid=linked||files.some(o=>o.assetId && /\.(zip|html?)$/i.test(o.name));
 if(!valid||p.makerDirty) problems.push('output');if(p.tasks.some(t=>!t.archived&&t.status!=='done'))problems.push('tasks')}return problems}

// Read the latest project and commit its two files in one IndexedDB transaction.
// A second message with the same render ID cannot create a second pair.
export function filmPair(output) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(output?.id || "") ||
      typeof output.id !== "string" || !(output.blob instanceof Blob) ||
      !output.blob.size || output.blob.size > 80 * 1024 * 1024) throw Error("media");
  const mime = output.blob.type.split(";")[0];
  if (!["video/mp4","video/webm"].includes(mime)) throw Error("media");
  const captions = output.srt;
  if (typeof captions !== "string" || captions.length > 250000 ||
      !/^1\r?\n\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}\r?\n\S/.test(captions))
    throw Error("captions");
  const stem = text(output.name, 200).replace(/\.(mp4|webm)$/i,"")
    .replace(/[\\/:*?"<>|\x00-\x1f]/g,"-").slice(0,190) || "BlueFruit";
  const created = new Date().toISOString();
  return [
    {id:uid(),name:stem+"."+mime.slice(6),mime,blob:output.blob,created},
    {id:uid(),name:stem+".srt",mime:"text/plain",blob:new Blob([captions],{type:"text/plain;charset=utf-8"}),created}
  ];
}

export async function receiveFilm(store, projectId, output) {
  const files = filmPair(output);
  await store.ready;
  if (!store.healthy || !store.db) throw Error("storage");
  return new Promise((resolve,reject)=>{
    const tx=store.db.transaction(["projects","assets"],"readwrite");
    const projects=tx.objectStore("projects");
    const read=projects.get(projectId);
    let updated, existing;
    tx.onabort=()=>reject(tx.error || Error("storage"));
    tx.oncomplete=()=>{
      if (updated) {
        store.memory.projects.set(projectId,structuredClone(updated));
        for (const file of files) store.memory.assets.set(file.id,file);
      }
      if (existing) store.memory.projects.set(projectId,structuredClone(existing));
      resolve(updated || existing);
    };
    read.onsuccess=()=>{
      const target=read.result;
      if (!target || target.kind!=="money" || target.archived) return tx.abort();
      const prior=target.outputs.filter(o=>o.sourceOutputId===output.id);
      if (prior.length===2) {
        // Another tab may have committed this version while this one was suspended.
        const cached=store.memory.projects.get(projectId);
        if (!cached?.outputs.some(o=>o.sourceOutputId===output.id)) existing=target;
        return;
      }
      if (prior.length || target.outputs.length+2>40) return tx.abort();
      for (const file of files) {
        tx.objectStore("assets").add(file);
        target.outputs.push({id:uid(),name:file.name,assetId:file.id,url:"",
          sourceOutputId:output.id,created:file.created,archived:false});
      }
      target.updated=files[0].created;
      reopen(target);
      target.makerDirty=false;
      target.checks.forEach(c=>c.done=false);
      projects.put(target);
      updated=target;
    };
  });
}
