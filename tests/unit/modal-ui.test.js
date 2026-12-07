import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('account feedback is rendered inside the modal top layer with readable states', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const styles = await read('../../src/styles/records.css');
  const dialog = html.match(/<dialog class="modal" id="account-modal"[\s\S]*?<\/dialog>/)?.[0] || '';

  assert.match(dialog, /id="account-feedback"/);
  assert.match(dialog, /role="status"/);
  assert.match(dialog, /aria-live="polite"/);
  assert.match(controller, /if\s*\(accountModal\?\.open\)[\s\S]*?#account-feedback/);
  assert.match(styles, /\.account-feedback\.error\{/);
  assert.match(styles, /\.account-feedback\.success\{/);
});

test('account modal locks page scrolling and restores the previous position on close', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const reset = await read('../../src/styles/reset.css');

  assert.match(controller, /account-modal'\)\.addEventListener\('close'[\s\S]*?unlockDocumentScroll/);
  assert.match(controller, /lockDocumentScroll\(\)[\s\S]*?body\.style\.position = 'fixed'/);
  assert.match(controller, /unlockDocumentScroll\(\)[\s\S]*?window\.scrollTo\(0, state\.scrollY\)/);
  assert.match(reset, /html\.dialog-scroll-locked,body\.dialog-scroll-locked\{overscroll-behavior:none\}/);
});
