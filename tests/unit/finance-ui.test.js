import test from 'node:test';
import assert from 'node:assert/strict';
import { FinanceModel } from '../../src/models/FinanceModel.js';
import { FinanceService } from '../../src/services/FinanceService.js';
import { FinanceView } from '../../src/views/FinanceView.js';

test('finance workspace renders all areas and the current tool with mobile-friendly field modes', () => {
  const originalDocument = globalThis.document;
  const elements = new Map();
  globalThis.document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { innerHTML: '', dataset: {} });
      return elements.get(selector);
    },
  };
  try {
    const model = new FinanceModel(new FinanceService());
    const view = new FinanceView();
    view.render(model);

    const areas = elements.get('#finance-area-tabs').innerHTML;
    const tools = elements.get('#finance-tool-list').innerHTML;
    const form = elements.get('#finance-form-container').innerHTML;
    assert.equal((areas.match(/data-finance-area=/g) || []).length, 3);
    assert.match(areas, /Compras y precios/);
    assert.match(areas, /Préstamos y financiación/);
    assert.match(areas, /Ahorro y crecimiento/);
    assert.equal((tools.match(/data-finance-tool=/g) || []).length, 6);
    assert.match(form, /data-finance-input="price"/);
    assert.match(form, /<input(?=[^>]*data-finance-input="currency")(?=[^>]*inputmode="text")[^>]*>/);
    assert.match(form, /<input(?=[^>]*data-finance-input="price")(?=[^>]*inputmode="decimal")[^>]*>/);

    model.setTool('compare-prices');
    view.render(model);
    const comparisonForm = elements.get('#finance-form-container').innerHTML;
    assert.match(comparisonForm, /<input(?=[^>]*data-finance-input="alt1\.name")(?=[^>]*inputmode="text")[^>]*>/);
    assert.match(comparisonForm, /<input(?=[^>]*data-finance-input="alt1\.contentsUnit")(?=[^>]*inputmode="text")[^>]*>/);
    assert.equal((comparisonForm.match(/class="finance-option-card"/g) || []).length, 3);

    model.setInput('alt1.name', '<img src=x onerror=alert(1)>');
    view.render(model);
    const escapedForm = elements.get('#finance-form-container').innerHTML;
    assert.match(escapedForm, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(escapedForm, /<img src=x onerror=/);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('finance loan result includes the amortization table and save-to-history action', () => {
  const originalDocument = globalThis.document;
  const elements = new Map();
  globalThis.document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, { innerHTML: '', dataset: {} });
      return elements.get(selector);
    },
  };
  try {
    const model = new FinanceModel(new FinanceService());
    model.setTool('loan-payment');
    model.setInput('principal', '1000000');
    model.setInput('annualRate', '12');
    model.setInput('months', '12');
    const view = new FinanceView();
    view.render(model);
    const output = elements.get('#finance-result').innerHTML;
    assert.match(output, /Cuota y amortización/);
    assert.match(output, /Ver desglose completo/);
    assert.match(output, /Saldo final/);
    assert.match(output, /data-finance-action="save"/);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('finance inputs use a mobile touch font size that prevents iOS Safari auto-zoom', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../../src/styles/finances.css', import.meta.url), 'utf8');
  assert.match(css, /@media\s*\(pointer:\s*coarse\)[\s\S]*?\.finance-field input[\s\S]*?font-size:\s*16px/);
  assert.match(css, /\.finance-option-card \.finance-field input/);
});
