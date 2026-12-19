import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('existing history and favorites include advanced filters and shared multi-selection actions', async () => {
  const html = await read('../../index.html');
  const view = await read('../../src/views/CalculatorView.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  for (const id of ['history-date-from','history-date-to','history-mode','history-tag','history-accuracy','history-sort','history-bulk-bar','favorites-search','favorites-collection-filter','favorites-tag-filter','favorites-date-from','favorites-date-to','favorites-mode','favorites-accuracy','favorites-sort','favorites-bulk-bar']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /data-bulk-action="favorite"/);
  assert.match(html, /data-bulk-action="tags"/);
  assert.match(html, /data-bulk-action="export"/);
  assert.match(html, /data-bulk-action="project"/);
  assert.match(html, /data-bulk-action="delete"/);
  assert.match(html, /data-bulk-action="collection"/);
  assert.match(view, /data-record-select/);
  assert.match(view, /class="record-tag"/);
  assert.match(controller, /filterRecords\(items, query, 'all', options\)/);
  assert.match(controller, /favoriteCollectionModel\?\.removeFavoriteReferences/);
  assert.match(controller, /this\.projectModel\.addEntry/);
});

test('project name and description fields use the project editor visual system', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/projects.css');
  assert.match(html, /id="project-edit-name"/);
  assert.match(html, /id="project-edit-description"/);
  assert.match(css, /\.project-editor-modal \.field-label input/);
  assert.match(css, /\.project-editor-modal \.field-label textarea/);
  assert.match(css, /\.project-editor-modal \.field-label input:focus/);
});

test('PWA cache includes favorite collection model and current cache revision', async () => {
  const worker = await read('../../sw.js');
  assert.match(worker, /calculadora-static-v36/);
  assert.match(worker, /FavoriteCollectionModel\.js/);
});
