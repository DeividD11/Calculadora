import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

function luminance(hex) {
  const values = hex.match(/[0-9a-f]{2}/gi).map((part) => parseInt(part, 16) / 255).map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}
function contrast(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('la navegación de cualquier vista vuelve al principio incluso si ya estaba seleccionada', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const navigate = controller.slice(controller.indexOf('  navigate(view,'), controller.indexOf('  requestProfileConfirmation(', controller.indexOf('  navigate(view,')));
  assert.match(navigate, /root\.scrollTop = 0/);
  assert.match(navigate, /document\.body\.scrollTop = 0/);
  assert.match(navigate, /window\.scrollTo\(0, 0\)/);
  assert.doesNotMatch(navigate, /if\s*\(changedView\)[\s\S]*?window\.scrollTo/);
});

test('el modal de transferencia bloquea el documento y restaura la posición al cerrarse', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(controller, /#data-transfer-modal'\)\.addEventListener\('close', \(\) => this\.unlockDocumentScroll\(\)\)/);
  const open = controller.slice(controller.indexOf('  openDataTransfer('), controller.indexOf('  setDataTransferTab('));
  assert.match(open, /this\.lockDocumentScroll\(\)[\s\S]*?dialog\.showModal\(\)/);
  const lock = controller.slice(controller.indexOf('  lockDocumentScroll()'), controller.indexOf('  clearAccountFeedback()'));
  assert.match(lock, /root\.style\.overflow = 'hidden'/);
  assert.match(lock, /body\.style\.position = 'fixed'/);
  assert.match(lock, /body\.style\.overscrollBehavior = 'none'/);
  assert.match(lock, /window\.scrollTo\(0, state\.scrollY\)/);
});

test('las operaciones costosas muestran la pantalla global y siempre la retiran en finally', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const wrapper = controller.slice(controller.indexOf('  async withOperationLoading('), controller.indexOf('  lockDocumentScroll()'));
  assert.match(wrapper, /showAppLoading\(message\)/);
  assert.match(wrapper, /finally\s*\{/);
  assert.match(wrapper, /if \(this\.operationLoadingDepth === 0\) hideAppLoading\(\)/);
  for (const action of [
    "this.withOperationLoading('Eliminando el historial",
    "this.withOperationLoading('Aplicando los cambios seleccionados",
    /this\.withOperationLoading\(project\.kind === 'template'[\s\S]*?Eliminando el proyecto/,
    "this.withOperationLoading('Cerrando las demás sesiones",
    "this.withOperationLoading('Eliminando los favoritos seleccionados",
    "this.withOperationLoading('Verificando la cuenta y eliminando los datos",
  ]) assert.ok(action instanceof RegExp ? action.test(controller) : controller.includes(action), String(action));
  const importFlow = controller.slice(controller.indexOf('  async confirmDataImport()'), controller.indexOf('  openShareCalculation('));
  assert.match(importFlow, /showAppLoading\(/);
  assert.match(importFlow, /finally\s*\{\s*hideAppLoading\(\)/);
});

test('el campo de expresión admite edición directa y preserva rango seleccionado para insertar y borrar', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(html, /id="expression-input"[^>]*inputmode="text"/);
  assert.doesNotMatch(html.match(/<input[^>]*id="expression-input"[^>]*>/)?.[0] || '', /\sreadonly(?:\s|>)/);
  assert.match(controller, /this\.expressionSelection = \{ start: initialCursor, end: initialCursor \}/);
  assert.match(controller, /rememberExpressionSelection\(\)[\s\S]*?expressionDisplayPositionToRaw/);
  assert.match(controller, /insert\(value\)[\s\S]*?this\.expressionSelection\?\.start[\s\S]*?this\.model\.insert/);
  assert.match(controller, /deleteLast\(\)[\s\S]*?this\.expressionSelection\?\.start[\s\S]*?this\.model\.backspace/);
});

test('el tema claro adopta superficies por capas y conserva contraste AA para textos principales', async () => {
  const variables = await read('../../src/styles/variables.css');
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const init = await read('../../src/utils/theme-init.js');
  const legal = await read('../../src/utils/legal-theme.js');
  const light = variables.match(/:root\{([^}]*)\}/)?.[1] || '';
  const token = (name) => light.match(new RegExp(`${name}:([^;]+)`))?.[1];
  assert.equal(token('--page'), '#eef2f7');
  assert.equal(token('--surface'), '#fbfcfe');
  assert.equal(token('--surface-raised'), '#f2f5fa');
  assert.equal(token('--surface-tint'), '#eaf0fa');
  for (const background of ['#eef2f7', '#fbfcfe', '#f2f5fa', '#eaf0fa']) {
    assert.ok(contrast('#1b2639', background) >= 4.5, `principal text contrast on ${background}`);
    assert.ok(contrast('#506078', background) >= 4.5, `secondary text contrast on ${background}`);
    assert.ok(contrast('#5f6e84', background) >= 4.5, `muted text contrast on ${background}`);
  }
  assert.match(html, /meta name="theme-color" content="#eef2f7"/);
  assert.match(controller, /actual === 'dark' \? '#141923' : '#eef2f7'/);
  assert.match(init, /actual === 'dark' \? '#141923' : '#eef2f7'/);
  assert.match(legal, /actual === 'dark' \? '#141923' : '#eef2f7'/);
});

test('las notas de ajustes tienen separación visible de las acciones secundarias', async () => {
  const records = await read('../../src/styles/records.css');
  assert.match(records, /\.settings-card>\.field-note\+\.button-full\{margin-top:10px\}/);
  assert.match(records, /\.settings-card \.field-note~\.button-full\{margin-top:10px\}/);
});
