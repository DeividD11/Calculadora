import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('existing history, favorites, collection and project views expose safe export/import entry points', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  for (const id of ['export-history','import-history','export-favorites','import-favorites','export-favorite-collection','import-project-backup','data-transfer-modal','data-transfer-scope','data-transfer-format','data-transfer-export-preview','data-transfer-import-preview','data-transfer-file','data-transfer-export-confirm','data-transfer-import-confirm']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(controller, /openDataTransfer\('export', 'history'\)/);
  assert.match(controller, /openDataTransfer\('import', 'projects'\)/);
  assert.match(controller, /Los identificadores existentes se omitirán y no se sobrescribirá información local/);
});

test('exports offer restorable JSON, spreadsheet CSV, printable PDF and plain text with content controls', async () => {
  const html = await read('../../index.html');
  const service = await read('../../src/services/DataTransferService.js');
  for (const format of ['json','csv','pdf','txt']) assert.match(html, new RegExp(`<option value="${format}"`));
  for (const id of ['transfer-include-dates','transfer-include-expressions','transfer-include-descriptions']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(service, /buildPDF\(/);
  assert.match(service, /application\/pdf/);
  assert.match(service, /application\/json/);
  assert.match(service, /text\/csv/);
  assert.match(service, /text\/plain/);
});

test('shared expressions use a review modal and a private URL fragment, not a public account record', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const service = await read('../../src/services/DataTransferService.js');
  const main = await read('../../src/main.js');
  for (const id of ['share-result','share-calculation-modal','share-calculation-confirm','shared-calculation-modal','shared-calculation-open']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /El enlace no está cifrado/);
  assert.match(html, /No da acceso a tu historial, favoritos, proyectos ni cuenta/);
  assert.match(service, /url\.hash = `share=\$\{token\}`/);
  assert.match(service, /url\.search = ''/);
  assert.match(controller, /decodeShare\(token\)/);
  assert.match(controller, /this\.engine\.evaluate\(shared\.expression/);
  assert.match(main, /get\('share'\)/);
});

test('data-transfer service is injected into MVC controller and included in the PWA app shell', async () => {
  const main = await read('../../src/main.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const worker = await read('../../sw.js');
  const styles = await read('../../src/styles/main.css');
  assert.match(main, /import \{ DataTransferService \} from '\.\/services\/DataTransferService\.js'/);
  assert.match(main, /new DataTransferService\(\)/);
  assert.match(main, /dataTransferService/);
  assert.match(controller, /this\.dataTransferService = dataTransferService/);
  assert.match(worker, /DataTransferService\.js/);
  assert.match(worker, /transfer\.css/);
  assert.match(styles, /@import url\('\.\/transfer\.css'\)/);
  assert.match(worker, /calculadora-static-v36/);
});

test('imported preferences are whitelisted and never modify sync or credentials', async () => {
  const service = await read('../../src/services/DataTransferService.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(service, /function exportPreferences\(/);
  assert.match(service, /Account synchronization is a device\/account decision/);
  assert.match(service, /normalized\.preferences = preferences/);
  assert.match(controller, /this\.preferences\.update\(contents\.preferences\)/);
});
