const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {services,template,analyze,bundle}=require("../service-tools.js");
const en=(_,english)=>english;
function evaluate(id,rows){
  return analyze(id,services.get(id).header+"\r\n"+rows,en,"test-id").files;
}

test("The three tools and both static directories have matching input contracts",async()=>{
  for(const prefix of ["","en/"]){
    const recipes=require(prefix?"../recipes-en.json":"../recipes.json").slice(29);
    assert.deepEqual(recipes.map(r=>r.id),Array.from(services.keys()));
    for(const r of recipes){
      const page=fs.readFileSync(prefix+"projects/"+r.slug+".html","utf8");
      assert.ok(page.includes(r.toolGuide));
      assert.ok(fs.readFileSync("llms.txt","utf8").includes(r.toolGuide));
      assert.ok(r.toolGuide.replaceAll(" ","").includes(services.get(r.id).header));
      const {files}=analyze(r.id,template(r.id,en),en,"test-id");
      const zip=await bundle(files);
      assert.ok(zip.size>100);
    }
  }
});
test("Catalog holds both duplicates and handles quoted fields and formula prefixes",()=>{
  const f=evaluate("catalog-audit",'A,Blue,S,SKU,3,img\na,BLUE,s,sku,5,img\n"Text, ""new""",Blue,M,=1+1,9.95,img');
  assert.equal(f["review.csv"].match(/Duplicate SKU/g).length,2);
  assert.equal(f["review.csv"].match(/Duplicate variant/g).length,2);
  assert.match(f["candidates.csv"],/"'=1\+1"/);
  assert.match(f["candidates.csv"],/"Text, ""new"""/);
});
test("Deny ambiguous consent, repeated IDs, invalid calendar dates and injected event fields",()=>{
  const f=evaluate("lead-follow-up",'X,test,yes,2028-02-29\nx,test,no,2028-02-29\nA,test,,2027-01-02\nB,test,yes,2027-02-29\n"C\nSUMMARY:bad",test,yes,2028-03-04\nD,test,YES,2028-02-29');
  assert.equal(f["follow-up.ics"].match(/BEGIN:VEVENT/g).length,1);
  assert.match(f["follow-up.ics"],/DATE:20280229/);
  assert.doesNotMatch(f["follow-up.ics"],/SUMMARY:bad/);
  assert.equal(f["queue.csv"].split("\r\n").length,2);
});
test("QA checks multiple terms and multiline replies without collapsing duplicate cases",()=>{
  const f=evaluate("ai-app-qa",'A,phone,Free|trial,annual,"FREE\nAnnual",P0\nB,desktop,OK,,ok,P1');
  assert.match(f["review.csv"],/Missing trial · Forbidden annual/);
  assert.match(f["results.csv"],/Rule match/);
  assert.throws(()=>evaluate("ai-app-qa","A,web,ok,,ok,P1\na,web,ok,,ok,P2"));
});
test("Reject malformed CSV and unsupported record counts",()=>{
  for(const rows of ['"broken','a,b','',Array(1001).fill("x,ask,no,2026-01-02").join("\n")])
    assert.throws(()=>evaluate("lead-follow-up",rows));
});
