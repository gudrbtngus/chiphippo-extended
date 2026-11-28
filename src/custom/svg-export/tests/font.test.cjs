// SPDX-License-Identifier: GPL-3.0-or-later
const test = require('node:test');
const assert = require('node:assert/strict');
const { embedInter } = require('../font.cjs');
test('embeds the existing Inter face without replacing font-family or other artwork', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><text style="font-family: Inter, monospace;">123</text></svg>';
  const result = embedInter(svg);
  assert.match(result, /font-family: "Inter"/);
  assert.match(result, /data:font\/ttf;base64,/);
  assert.match(result, /SIL OPEN FONT LICENSE/);
  assert.ok(result.includes('<text style="font-family: Inter, monospace;">123</text>'));
  assert.equal(embedInter('<svg/>'), '<svg/>');
});
