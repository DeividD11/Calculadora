import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('sync center contains status, module selection, pending list, conflicts and remote events', async () => {
  const html = await read('../../index.html');
  for (const id of ['sync-manager-modal', 'sync-center-status', 'sync-last-sync', 'sync-pending-count', 'sync-conflict-count', 'sync-pending-hint', 'sync-selection-summary', 'sync-module-options', 'sync-retry', 'sync-pending-list', 'sync-conflicts-list', 'sync-events-list', 'sync-manager-open', 'settings-last-sync']) {
    assert.match(html, new RegExp(`id=["']${id}["']`), `Missing sync center element #${id}`);
  }
  for (const module of ['history', 'favorites', 'projects', 'tools', 'preferences']) assert.match(html, new RegExp(`data-sync-module=["']${module}["']`));
});

test('conflict resolution explicitly keeps a chosen side or keeps both independent versions', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(controller, /if \(resolution === 'remote'\) \{\s*replaceSyncCollectionItem\(data, conflict\.collection, conflict\.entityId, conflict\.remote\)/);
  assert.match(controller, /else if \(resolution === 'local'\) \{\s*replaceSyncCollectionItem\(data, conflict\.collection, conflict\.entityId, conflict\.local\)/);
  assert.match(controller, /replaceSyncCollectionItem\(data, conflict\.collection, conflict\.entityId, conflict\.remote\);\s*clearTombstone\(\);\s*const copy = JSON\.parse\(JSON\.stringify\(conflict\.local\)\)/);
  assert.match(controller, /canCopy = conflict\.collection !== 'preferences' && Boolean\(local && remote\)/);
});

test('display actions, record actions, file picker and select chevron use consistent project styling', async () => {
  const calculator = await read('../../src/styles/calculator.css');
  const records = await read('../../src/styles/records.css');
  const transfer = await read('../../src/styles/transfer.css');
  const sync = await read('../../src/styles/sync.css');
  assert.match(calculator, /\.display-footer-actions \.copy-button/);
  assert.match(records, /\.record-actions \.small-icon-button/);
  assert.match(transfer, /\.data-transfer-file::file-selector-button/);
  assert.match(transfer, /select:not\(\[multiple\]\)[^{]*\{[^}]*padding-right:36px/);
  assert.match(transfer, /background-position:calc\(100% - 17px\) 50%,calc\(100% - 12px\) 50%/);
  assert.match(sync, /\.sync-conflict-versions/);
});

test('service worker cache includes offline sync state and styles', async () => {
  const worker = await read('../../sw.js');
  assert.match(worker, /calculadora-static-v37/);
  assert.match(worker, /\.\/src\/models\/SyncStateModel\.js/);
  assert.match(worker, /\.\/src\/styles\/sync\.css/);
});
