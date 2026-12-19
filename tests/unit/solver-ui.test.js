import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('solver has reachable navigation, three modes and accessible forms', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const main = await read('../../src/main.js');
  assert.match(html, /data-view="solver"/);
  assert.match(html, /data-view-panel="solver"/);
  for (const id of ['solver-step-form','solver-equation-form','solver-system-form','solver-step-output','solver-equation-output','solver-system-output']) assert.match(html, new RegExp(`id="${id}"`));
  for (const mode of ['steps','equation','system']) assert.match(html, new RegExp(`data-solver-mode="${mode}"`));
  assert.match(controller, /solveLinearSystem\(event\)/);
  assert.match(main, /new MathSolverService\(\)/);
  assert.match(main, /new SolverView\(\)/);
});

test('solver history records are searchable and can be reopened', async () => {
  const history = await read('../../src/models/HistoryModel.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const view = await read('../../src/views/CalculatorView.js');
  assert.match(history, /item\.solution/);
  assert.match(controller, /item\.recordType === 'solution' && item\.solution/);
  assert.match(controller, /openSolutionFromHistory\(record\)/);
  assert.match(view, /record-solution/);
});

test('template category filter uses the project field styling and responsive rules', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/templates.css');
  assert.match(html, /class="template-category-filter-field"/);
  assert.match(css, /\.template-category-filter-field select\{[^}]*var\(--surface-raised\)/);
  assert.match(css, /\.template-category-filter-field select:focus/);
  assert.match(css, /@media\(max-width:560px\)\{\.template-category-filter-field/);
});

test('solver assets are precached and cache version is renewed', async () => {
  const worker = await read('../../sw.js');
  assert.match(worker, /calculadora-static-v38/);
  assert.match(worker, /SolverModel\.js/);
  assert.match(worker, /MathSolverService\.js/);
  assert.match(worker, /SolverView\.js/);
  assert.match(worker, /solver\.css/);
});

test('solution history metadata is included in the cloud synchronization contract', async () => {
  const cloud = await read('../../supabase/functions/cloud-data/index.ts');
  assert.match(cloud, /normalizeSolutionMetadata/);
  assert.match(cloud, /recordType !== 'solution'/);
  assert.match(cloud, /solution: item\.record_type === 'solution'/);
});

test('solver inputs use a mobile-safe font size to prevent iOS Safari auto-zoom', async () => {
  const css = await read('../../src/styles/solver.css');
  assert.match(css, /@media\(max-width:760px\)\{\.solver-field input,\.solver-field select\{font-size:16px\}/);
});
