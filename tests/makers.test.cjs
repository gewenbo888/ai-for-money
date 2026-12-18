const test = require("node:test");
const assert = require("node:assert/strict");
const core = import("../workspace-core.js");
const maker = import("../tool-maker.js");

test("offline tools run fixtures and escape user-provided text", async () => {
  const { buildTool, tools } = await maker;
  for (const toolKind of Object.keys(tools)) {
    const t = buildTool({toolKind, toolTitle: "</title><script>alert(1)</script>", toolHelp: "<b>note</b>"}, "zh");
    assert.equal(t.tests.length, 4);
    assert.ok(t.tests.every(item => item.pass));
    assert.equal(t.html.match(/<script>/g).length, 1);
    assert.match(t.html, /&lt;b&gt;note/);
    assert.ok(t.readme.includes("index.html"));
  }
  assert.equal(tools.unique.run(" a\nA\na\n"), "a\nA");
  assert.equal(tools.count.run("a b 👋"), "3");
});

test("only a complete deliverable can be reviewed after draft edits or a new film", async () => {
  const { createProject, readiness, uid, validateProject } = await core;
  const p = createProject("money", "Demo");
  p.goal = "Run";
  p.checks.push({title:"Verified", done:true});
  const add = name => p.outputs.push({name,assetId:uid()});
  p.templateId = "tool";
  add("notes.txt");
  assert.deepEqual(readiness(p), ["output"]);
  add("tool-v1.zip");
  assert.deepEqual(readiness(p), []);
  p.makerDirty = true;
  p.toolTitle = "My tool";
  p.toolKind = "count";
  const restored = validateProject(p, "money");
  assert.equal(restored.toolKind, "count");
  assert.equal(restored.toolTitle, "My tool");
  assert.deepEqual(readiness(restored), ["output"]);
  p.makerDirty = false;
  p.templateId = "short";
  add("film-v1.mp4");
  assert.deepEqual(readiness(p), ["output"]);
  add("film-v1.srt");
  assert.deepEqual(readiness(p), []);
  add("film-v2.webm");
  assert.deepEqual(readiness(p), ["output"]);
  add("film-v2.srt");
  assert.deepEqual(readiness(p), []);
  p.outputs.at(-1).archived = true;
  assert.deepEqual(readiness(p), ["output"]);
  p.outputs.push({url:"https://example.org/delivery"});
  assert.deepEqual(readiness(p), []);
});
