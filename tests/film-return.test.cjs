const test = require("node:test");
const assert = require("node:assert/strict");
const core = import("../workspace-core.js");

test("BlueFruit returns two matching files or neither", async () => {
  const {filmPair, srt, uid} = await core;
  const output = {
    id:uid(), name:"成片-v2.mp4",
    blob:new Blob(["media"],{type:"video/webm;codecs=vp8"}),
    srt:srt({shots:[{narration:"第一幕",duration:2},{narration:"结尾",duration:3}]})
  };
  const files = filmPair(output);
  assert.deepEqual(files.map(f=>f.name),["成片-v2.webm","成片-v2.srt"]);
  assert.equal(await files[1].blob.text(),output.srt);
  assert.notEqual(files[0].id,files[1].id);
  for (const bad of [{srt:""}, {srt:"not subtitles"}, {blob:new Blob([])}, {id:""}, {blob:new Blob(["text"])}])
    assert.throws(()=>filmPair({...output,...bad}));
});
