import test from 'node:test';
import assert from 'node:assert/strict';
import { FinanceService } from '../../src/services/FinanceService.js';
import { FinanceModel } from '../../src/models/FinanceModel.js';
import { HistoryModel } from '../../src/models/HistoryModel.js';

const service = new FinanceService();
const moneyValue = (result, label) => result.metrics.find((item) => item.label === label)?.value;

test('sequential discounts are calculated one after another, then configured tax is applied', () => {
  const result = service.calculate('final-price', {
    currency: 'COP', price: '100', quantity: '2', discount1: '10', discount2: '20', taxRate: '19', taxIncluded: false,
  });
  assert.equal(moneyValue(result, 'Precio original'), 'COP 200,00');
  assert.equal(moneyValue(result, 'Descuentos acumulados'), 'COP 56,00');
  assert.equal(moneyValue(result, 'Precio tras descuentos'), 'COP 144,00');
  assert.equal(moneyValue(result, 'Impuesto'), 'COP 27,36');
  assert.equal(moneyValue(result, 'Total final'), 'COP 171,36');
  assert.equal(moneyValue(result, 'Precio final por unidad'), 'COP 85,68');
});

test('tax-inclusive purchase separates the tax without adding it twice', () => {
  const result = service.calculate('final-price', {
    currency: 'COP', price: '119', quantity: '1', discount1: '0', discount2: '0', taxRate: '19', taxIncluded: true,
  });
  assert.equal(moneyValue(result, 'Total final'), 'COP 119,00');
  assert.equal(moneyValue(result, 'Impuesto incluido'), 'COP 19,00');
});

test('reverse tax calculation extracts taxable base from the final amount', () => {
  const result = service.calculate('reverse-tax', { currency: 'COP', total: '119', taxRate: '19', quantity: '1' });
  assert.equal(moneyValue(result, 'Precio antes de impuestos'), 'COP 100,00');
  assert.equal(moneyValue(result, 'Impuesto incluido'), 'COP 19,00');
});

test('price comparison supports two alternatives and matches equal content units', () => {
  const result = service.calculate('compare-prices', {
    currency: 'COP',
    'alt1.name': 'A', 'alt1.price': '100', 'alt1.contents': '1', 'alt1.contentsUnit': 'unidad', 'alt1.discount1': '0', 'alt1.discount2': '0', 'alt1.taxRate': '0', 'alt1.taxIncluded': false,
    'alt2.name': 'B', 'alt2.price': '150', 'alt2.contents': '2', 'alt2.contentsUnit': 'unidad', 'alt2.discount1': '0', 'alt2.discount2': '0', 'alt2.taxRate': '0', 'alt2.taxIncluded': false,
    'alt3.price': '',
  });
  assert.match(result.summary, /B/);
  assert.equal(result.table.rows.length, 2);
  assert.equal(result.table.rows[1][3], 'COP 75');
});

test('price comparison retains sub-cent unit prices to rank equivalent products correctly', () => {
  const result = service.calculate('compare-prices', {
    currency: 'COP',
    'alt1.name': 'Presentación pequeña', 'alt1.price': '100', 'alt1.contents': '500', 'alt1.contentsUnit': 'g', 'alt1.discount1': '0', 'alt1.discount2': '0', 'alt1.taxRate': '0', 'alt1.taxIncluded': false,
    'alt2.name': 'Presentación grande', 'alt2.price': '200', 'alt2.contents': '1200', 'alt2.contentsUnit': 'g', 'alt2.discount1': '0', 'alt2.discount2': '0', 'alt2.taxRate': '0', 'alt2.taxIncluded': false,
  });
  assert.match(result.summary, /Presentación grande/);
  assert.equal(result.table.rows[0][3], 'COP 0,2');
  assert.equal(result.table.rows[1][3], 'COP 0,166667');
});

test('price comparison rejects incompatible content units', () => {
  assert.throws(() => service.calculate('compare-prices', {
    currency: 'COP',
    'alt1.price': '100', 'alt1.contents': '500', 'alt1.contentsUnit': 'g', 'alt1.discount1': '0', 'alt1.discount2': '0', 'alt1.taxRate': '0',
    'alt2.price': '100', 'alt2.contents': '0.5', 'alt2.contentsUnit': 'kg', 'alt2.discount1': '0', 'alt2.discount2': '0', 'alt2.taxRate': '0',
  }), /misma unidad de contenido/);
});

test('unit price includes discounts, tax and package content', () => {
  const result = service.calculate('unit-price', {
    currency: 'COP', price: '120', packages: '2', contents: '500', contentUnit: 'g', discount1: '10', discount2: '0', taxRate: '0', taxIncluded: false,
  });
  assert.equal(moneyValue(result, 'Precio final de los paquetes'), 'COP 216,00');
  assert.equal(moneyValue(result, 'Precio por g'), 'COP 0,216');
});

test('margin and markup are different metrics and target sale price is derived', () => {
  const result = service.calculate('margin', { currency: 'COP', cost: '60', sale: '100', quantity: '5', targetMargin: '30' });
  assert.equal(moneyValue(result, 'Ganancia bruta total'), 'COP 200,00');
  assert.equal(moneyValue(result, 'Margen sobre venta'), '40 %');
  assert.equal(moneyValue(result, 'Recargo sobre costo (markup)'), '66,67 %');
  assert.equal(moneyValue(result, 'Precio de venta para el margen objetivo'), 'COP 85,71');
});

test('percentage reductions calculate the new value and cannot exceed 100 percent', () => {
  const result = service.calculate('percent-change', { currency: 'COP', initial: '100', rate: '15', direction: 'decrease' });
  assert.equal(moneyValue(result, 'Nuevo valor'), 'COP 85,00');
  assert.throws(() => service.calculate('percent-change', { currency: 'COP', initial: '100', rate: '101', direction: 'decrease' }), /no puede superar el 100/);
});

test('loan calculation provides installment, interest and a closing amortization schedule', () => {
  const result = service.calculate('loan-payment', { currency: 'COP', principal: '1000000', annualRate: '12', months: '12', extraPayment: '0' });
  assert.equal(moneyValue(result, 'Cuota mensual programada'), 'COP 88.848,79');
  assert.equal(moneyValue(result, 'Interés total estimado'), 'COP 66.185,45');
  assert.equal(result.table.rows.length, 12);
  assert.equal(result.table.rows.at(-1).at(-1), 'COP 0,00');
});

test('extra monthly principal payments reduce the term and total interest', () => {
  const baseline = service.calculate('loan-payment', { currency: 'COP', principal: '1000000', annualRate: '12', months: '36', extraPayment: '0' });
  const accelerated = service.calculate('loan-payment', { currency: 'COP', principal: '1000000', annualRate: '12', months: '36', extraPayment: '10000' });
  assert.ok(accelerated.table.rows.length < baseline.table.rows.length);
  assert.ok(Number(moneyValue(accelerated, 'Interés total estimado').replace(/[^0-9,]/g, '').replace(',', '.')) < Number(moneyValue(baseline, 'Interés total estimado').replace(/[^0-9,]/g, '').replace(',', '.')));
});

test('loan comparison evaluates different terms and rates', () => {
  const result = service.calculate('loan-compare', {
    currency: 'COP', principal: '1000000',
    'alt1.name': '12 meses', 'alt1.rate': '12', 'alt1.months': '12', 'alt1.extra': '0',
    'alt2.name': '24 meses', 'alt2.rate': '12', 'alt2.months': '24', 'alt2.extra': '0',
    'alt3.name': '18 meses', 'alt3.rate': '10', 'alt3.months': '18', 'alt3.extra': '0',
  });
  assert.equal(result.table.rows.length, 3);
  assert.equal(result.table.rows[0][2], '12 meses');
});

test('zero-interest loans are amortized without division-by-zero', () => {
  const result = service.calculate('loan-payment', { currency: 'USD', principal: '1200', annualRate: '0', months: '12', extraPayment: '0' });
  assert.equal(moneyValue(result, 'Cuota mensual programada'), 'USD 100,00');
  assert.equal(moneyValue(result, 'Interés total estimado'), 'USD 0,00');
});

test('simple interest and compound interest use distinct calculation models', () => {
  const simple = service.calculate('simple-interest', { currency: 'COP', principal: '1000', annualRate: '10', years: '2' });
  const compound = service.calculate('compound-savings', { currency: 'COP', principal: '1000', annualRate: '12', months: '12', contribution: '0', timing: 'end' });
  assert.equal(moneyValue(simple, 'Capital final'), 'COP 1.200,00');
  assert.equal(moneyValue(simple, 'Interés generado'), 'COP 200,00');
  assert.equal(moneyValue(compound, 'Valor futuro'), 'COP 1.126,83');
});

test('compound savings include monthly contributions and timing convention', () => {
  const result = service.calculate('compound-savings', { currency: 'COP', principal: '1000', annualRate: '12', months: '12', contribution: '100', timing: 'end' });
  assert.equal(moneyValue(result, 'Aportes acumulados'), 'COP 1.200,00');
  assert.equal(moneyValue(result, 'Valor futuro'), 'COP 2.395,08');
});

test('savings goal estimates the first month that reaches or exceeds the target', () => {
  const result = service.calculate('savings-goal', { currency: 'COP', goal: '5000', principal: '1000', annualRate: '6', contribution: '200' });
  assert.equal(moneyValue(result, 'Tiempo estimado'), '1 año(s) y 7 mes(es)');
  assert.ok(Number(result.metrics.find((item) => item.label === 'Saldo al alcanzar la meta').value.replace(/[^0-9,]/g, '').replace(',', '.')) >= 5000);
});

test('savings comparison handles two or three explicit scenarios', () => {
  const result = service.calculate('savings-compare', {
    currency: 'COP', principal: '1000', months: '12',
    'alt1.name': 'A', 'alt1.rate': '5', 'alt1.contribution': '100',
    'alt2.name': 'B', 'alt2.rate': '7', 'alt2.contribution': '100',
  });
  assert.equal(result.table.rows.length, 2);
  assert.match(result.summary, /B/);
});

test('currency codes and invalid percentage, loan and horizon inputs are rejected', () => {
  assert.throws(() => service.calculate('final-price', { currency: 'PESOS', price: '100', quantity: '1', discount1: '0', discount2: '0', taxRate: '0' }), /código de moneda/);
  assert.throws(() => service.calculate('final-price', { currency: 'COP', price: '100', quantity: '1', discount1: '101', discount2: '0', taxRate: '0' }), /primer descuento/);
  assert.throws(() => service.calculate('loan-payment', { currency: 'COP', principal: '1000', annualRate: '12', months: '0', extraPayment: '0' }), /plazo en meses/);
  assert.throws(() => service.calculate('savings-goal', { currency: 'COP', goal: '1000', principal: '0', annualRate: '0', contribution: '0' }), /Necesitas un aporte/);
});

test('FinanceModel stores inputs independently by tool and restores a saved finance record', () => {
  const model = new FinanceModel(service);
  model.setInput('price', '100');
  model.setInput('discount1', '10');
  model.setInput('taxRate', '0');
  const result = model.result;
  assert.ok(result);
  const record = {
    finance: {
      schemaVersion: 1,
      toolId: 'final-price',
      title: result.title,
      currency: 'COP',
      inputs: { ...model.values },
      snapshot: result.history,
    },
  };
  model.setTool('margin');
  model.setInput('cost', '20');
  assert.equal(model.loadRecord(record), true);
  assert.equal(model.activeTool, 'final-price');
  assert.equal(model.values.price, '100');
  assert.equal(model.result.summary, 'Total final: COP 90,00');
});


test('financial inputs accept Spanish grouping and decimal separators without changing the interpreted value', () => {
  const grouped = service.calculate('final-price', {
    currency: 'COP', price: '150.000', quantity: '1', discount1: '0', discount2: '0', taxRate: '0',
  });
  const groupedDecimal = service.calculate('final-price', {
    currency: 'COP', price: '150.000,50', quantity: '1', discount1: '0', discount2: '0', taxRate: '0',
  });
  const decimal = service.calculate('final-price', {
    currency: 'COP', price: '150000,50', quantity: '1', discount1: '0', discount2: '0', taxRate: '0',
  });
  const groupedQuantity = service.calculate('final-price', {
    currency: 'COP', price: '10', quantity: '1.000', discount1: '0', discount2: '0', taxRate: '0',
  });
  assert.equal(moneyValue(grouped, 'Total final'), 'COP 150.000,00');
  assert.equal(moneyValue(groupedDecimal, 'Total final'), 'COP 150.000,50');
  assert.equal(moneyValue(decimal, 'Total final'), 'COP 150.000,50');
  assert.equal(moneyValue(groupedQuantity, 'Total final'), 'COP 10.000,00');
});

test('unit prices retain useful decimal precision for small per-gram or per-millilitre values', () => {
  const result = service.calculate('unit-price', {
    currency: 'COP', price: '10', packages: '1', contents: '100000', contentUnit: 'g', discount1: '0', discount2: '0', taxRate: '0', taxIncluded: false,
  });
  assert.equal(moneyValue(result, 'Precio por g'), 'COP 0,0001');
  assert.match(result.summary, /COP 0,0001/);
});

test('tax-inclusive final-price breakdown includes the pre-tax base explicitly', () => {
  const result = service.calculate('final-price', {
    currency: 'COP', price: '119', quantity: '1', discount1: '0', discount2: '0', taxRate: '19', taxIncluded: true,
  });
  assert.equal(moneyValue(result, 'Base antes de impuestos'), 'COP 100,00');
  assert.equal(moneyValue(result, 'Impuesto incluido'), 'COP 19,00');
  assert.equal(moneyValue(result, 'Total final'), 'COP 119,00');
});


test('financial history entries can be found by tool title, currency and saved result', () => {
  const history = new HistoryModel([{ 
    id: 'finance-1', recordType: 'finance', expression: 'Precio final', result: 'Total final: COP 90,00',
    finance: { title: 'Precio final', toolId: 'final-price', currency: 'COP', snapshot: { summary: 'Total final: COP 90,00' } },
    createdAt: new Date().toISOString(),
  }]);
  assert.equal(history.search('final-price').length, 1);
  assert.equal(history.search('COP').length, 1);
  assert.equal(history.search('90,00').length, 1);
});
