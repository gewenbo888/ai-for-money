const i18n = require('../i18n.js');
const assert = require('assert');

describe('i18n module', () => {
  it('should export words object with expected translations', () => {
    assert.ok(i18n);
    assert.strictEqual(i18n["开始第一个项目"], "Start your first project");
  });
});
