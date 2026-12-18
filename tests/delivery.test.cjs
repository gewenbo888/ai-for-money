const test = require("node:test");
const assert = require("node:assert/strict");
const core = import("../workspace-core.js");

test("delivery requires a checked result and keeps its first date across revisions", async () => {
  const { createProject, markSent, reopen } = await core;
  const p = createProject("money", "Brief");
  p.goal = "Review";
  p.checks.push({ title: "Check sources", done: true });
  assert.equal(markSent(p), false);
  p.outputs.push({ url: "https://example.org/brief" });
  assert.equal(markSent(p), true);
  assert.ok(Date.parse(p.firstDeliveredAt));
  p.firstDeliveredAt = "2026-01-01T00:00:00.000Z";
  p.acceptedAt = "2026-01-02T00:00:00.000Z";
  reopen(p);
  assert.equal(p.phase, "active");
  assert.equal(p.acceptedAt, "");
  markSent(p);
  assert.equal(p.firstDeliveredAt, "2026-01-01T00:00:00.000Z");
});

test("backup restores the brief, delivered file, acceptance and actual transactions", async () => {
  const { createProject, backup, restorePackage, uid, markSent } = await core;
  const p = Object.assign(createProject("money", "简报"), {
    goal: "比较格式", audience: "同事", templateId: "research",
    briefTitle: "格式", findings: "事实", sources: "https://example.org/",
    conclusion: "建议", feedback: "已收到",
  });
  const assets = new Map();
  const store = { get: async (_, id) => assets.get(id), put: async (_, a) => assets.set(a.id, a) };
  const id = uid();
  assets.set(id, { id, name: "test.md", mime: "text/markdown", blob: new Blob(["# 格式"]) });
  p.outputs.push({ name: "test.md", assetId: id });
  p.checks.push({ title: "核对", done: true });
  markSent(p);
  p.acceptedAt = new Date().toISOString();
  p.ledger.push({ type: "expense", amount: 10, note: "test" });
  const copy = await restorePackage(await backup(p, store), "money", store);
  assert.equal(copy.phase, "delivered");
  for (const key of ["briefTitle", "findings", "sources", "conclusion", "firstDeliveredAt", "acceptedAt", "feedback"])
    assert.equal(copy[key], p[key]);
  assert.equal(copy.ledger[0].amount, 10);
  assert.equal(await assets.get(copy.outputs[0].assetId).blob.text(), "# 格式");
});
