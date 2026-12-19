import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('statistics view is connected to navigation and exposes all analysis workflows', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const main = await read('../../src/main.js');
  const model = await read('../../src/models/StatisticsModel.js');
  assert.match(html, /data-view="statistics"/);
  for (const id of ['view-statistics', 'statistics-values', 'statistics-variance', 'statistics-tabs', 'statistics-frequency-form', 'statistics-regression-form', 'statistics-comparison-form', 'statistics-save', 'saved-analyses-list', 'statistics-result']) assert.match(html, new RegExp(`id="${id}"`));
  for (const tab of ['descriptive', 'frequency', 'regression', 'comparison']) assert.match(html, new RegExp(`data-statistics-tab="${tab}"`));
  assert.match(main, /new StatisticsService\(\)/);
  assert.match(main, /new StatisticsModel\(\)/);
  assert.match(main, /new StatisticsView\(\)/);
  assert.match(controller, /runStatisticsAnalysis\('frequency'\)/);
  assert.match(controller, /linearRegression\(xValues, yValues\)/);
  assert.match(controller, /saveCurrentAnalysis\(\)/);
  assert.match(controller, /handleSavedAnalysisAction\(event\)/);
  assert.match(controller, /deletedAnalysisIds/);
  assert.match(controller, /handleStatisticsInputChange\(\)/);
  assert.match(controller, /current\.options \|\|/);
  assert.match(controller, /item\.updatedAt = item\.lastUsedAt/);
  assert.match(model, /MAX_VALUES|100_000/);
});

test('statistics styles and modules are included in the MVC shell and service worker', async () => {
  const css = await read('../../src/styles/statistics.css');
  const mainCss = await read('../../src/styles/main.css');
  const worker = await read('../../sw.js');
  const service = await read('../../src/services/StatisticsService.js');
  const view = await read('../../src/views/StatisticsView.js');
  assert.match(mainCss, /statistics\.css/);
  assert.match(css, /@media\(max-width:700px\)/);
  assert.match(css, /var\(--surface\)/);
  assert.match(worker, /calculadora-static-v38/);
  for (const path of ['StatisticsModel.js', 'StatisticsService.js', 'StatisticsView.js', 'statistics.css']) assert.match(worker, new RegExp(path.replace('.', '\\.')));
  assert.doesNotMatch(service, /\beval\s*\(|new Function\s*\(/);
  assert.match(view, /canvas/);
  assert.match(view, /aria-label/);
});

test('saved analysis collection is bounded and stores reusable numeric datasets', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const service = await read('../../src/services/StatisticsService.js');
  assert.match(controller, /this\.savedAnalyses\.length >= 100/);
  assert.match(controller, /30_000/);
  assert.match(controller, /datasets: current\.datasets/);
  assert.match(controller, /analysisType: current\.type/);
  assert.match(controller, /varianceMode: this\.statisticsModel\.varianceMode/);
  assert.match(controller, /item\.datasets/);
  assert.match(service, /MAX_VALUES = 5000/);
});
