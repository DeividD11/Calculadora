import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('graph mode has reachable navigation, accessible function inputs and analysis tools', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const main = await read('../../src/main.js');
  const service = await read('../../src/services/GraphService.js');
  assert.match(html, /data-view="graph"/);
  assert.match(html, /data-view-panel="graph"/);
  for (const id of ['graph-form','graph-function-f','graph-function-g','graph-function-h','graph-x-min','graph-x-max','graph-y-min','graph-y-max','graph-auto-y','graph-angle-mode','graph-canvas','graph-coordinate-readout','graph-roots','graph-intersections','graph-table-container','saved-graphs-list']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(controller, /this\.graphService\.graph/);
  assert.match(controller, /saveCurrentGraph\(\)/);
  assert.match(controller, /this\.cloudSync\.syncAll/);
  assert.match(main, /new GraphService\(\)/);
  assert.match(main, /new GraphView\(\)/);
  assert.match(service, /refineTouchingRoot/);
});

test('graph history records can be reopened and searched', async () => {
  const history = await read('../../src/models/HistoryModel.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const view = await read('../../src/views/CalculatorView.js');
  assert.match(history, /item\.graph/);
  assert.match(controller, /item\.recordType === 'graph' && item\.graph/);
  assert.match(controller, /openGraphFromHistory\(item\)/);
  assert.match(view, /record-graph/);
});

test('profile avatar controls and record rows use the application surface, focus and responsive styles', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/records.css');
  assert.match(html, /class="profile-avatar-controls"/);
  assert.match(css, /\.profile-avatar-controls input\[type=file\]::file-selector-button/);
  assert.match(css, /\.record-row:hover\{background:var\(--surface-raised\)\}/);
  assert.match(css, /\.record-row:focus-within/);
  assert.match(css, /@media\(max-width:700px\).*\.record-row/);
});

test('username HTML pattern compiles with the Unicode Sets v flag', async () => {
  const html = await read('../../index.html');
  const pattern = html.match(/id="profile-username"[^>]*pattern="([^"]+)"/)?.[1];
  assert.ok(pattern, 'El campo de usuario debe declarar un patrón de validación.');
  const expression = new RegExp(`^(?:${pattern})$`, 'v');
  for (const valid of ['abc', 'A_1', 'a.b-c', 'user_name-2026']) assert.equal(expression.test(valid), true, valid);
  for (const invalid of ['ab', '-abc', 'user/name', 'a'.repeat(25)]) assert.equal(expression.test(invalid), false, invalid);
});

test('graph assets are included in the offline shell and cache version is renewed', async () => {
  const worker = await read('../../sw.js');
  assert.match(worker, /calculadora-static-v36/);
  assert.match(worker, /GraphModel\.js/);
  assert.match(worker, /GraphService\.js/);
  assert.match(worker, /GraphView\.js/);
  assert.match(worker, /graph\.css/);
});
