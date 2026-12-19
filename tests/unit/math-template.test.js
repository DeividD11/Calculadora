import test from 'node:test';
import assert from 'node:assert/strict';
import { MathTemplateService } from '../../src/services/MathTemplateService.js';
import { MathTemplateModel } from '../../src/models/MathTemplateModel.js';

const service = new MathTemplateService();
const templateInput = {
  name: 'Costo de materiales',
  description: 'Calcula el costo con un margen configurable.',
  category: 'Trabajo',
  expression: '(precio_unitario * cantidad) * (1 + margen)',
  resultUnit: 'COP',
  variables: [
    { id: 'precio_unitario', label: 'Precio unitario', unit: 'COP', required: true },
    { id: 'cantidad', label: 'Cantidad', unit: 'unidades', required: true },
    { id: 'margen', label: 'Margen', unit: '%', required: false, defaultValue: '0.15' },
  ],
};

test('detects unique variable identifiers and excludes supported functions and constants', () => {
  assert.deepEqual(service.extractVariableIds('(precio_unitario + mano_obra) * (1 + margen) + sin(PI / 2) + e'), ['precio_unitario', 'mano_obra', 'margen']);
});

test('does not treat scientific notation exponent as a variable', () => {
  assert.deepEqual(service.extractVariableIds('3e-4 * distancia'), ['distancia']);
});

test('normalizes the variable labels, descriptions, units and default values', () => {
  const variables = service.normalizeVariables('precio * cantidad', [
    { id: 'precio', label: 'Precio', description: 'Valor por pieza', unit: 'COP', required: true },
    { id: 'cantidad', label: 'Cantidad', required: false },
  ]);
  assert.equal(variables.length, 2);
  assert.equal(variables[0].unit, 'COP');
  assert.equal(variables[1].required, false);
  assert.equal(variables[1].defaultValue, '0');
});

test('evaluates parameterized formulas with optional defaults and result units', () => {
  const template = service.validateTemplate(templateInput);
  const result = service.calculate(template, { precio_unitario: '1000', cantidad: '3', margen: '' }, { precision: 12 });
  assert.equal(result.result.result, '3450');
  assert.equal(result.summary, 'Costo de materiales: 3450 COP');
  assert.equal(result.values.margen, '0.15');
});

test('accepts comma decimal input without introducing floating point artifacts', () => {
  const result = service.calculate({ ...templateInput, expression: 'precio * cantidad', variables: [{ id: 'precio' }, { id: 'cantidad' }], resultUnit: '' }, { precio: '0,1', cantidad: '3' });
  assert.equal(result.result.canonical, '0.3');
});

test('rejects missing required values and malformed numeric input', () => {
  const template = service.validateTemplate(templateInput);
  assert.throws(() => service.calculate(template, { precio_unitario: '', cantidad: '2' }), /Completa el campo/);
  assert.throws(() => service.calculate(template, { precio_unitario: '1.2,3', cantidad: '2' }), /valor numérico válido/);
});

test('rejects unknown functions, reserved identifiers and malformed formulas', () => {
  assert.throws(() => service.extractVariableIds('custom(2)'), /no es una función disponible/);
  assert.throws(() => service.normalizeVariables('pi + cantidad', [{ id: 'pi', label: 'Pi' }]), /no es válido/);
  assert.throws(() => service.validateTemplate({ ...templateInput, expression: 'cantidad *' }), /expresión|paréntesis|número|válid/i);
});

test('share encoding exports formula metadata without local identifiers and round-trips', () => {
  const saved = service.validateTemplate({ ...templateInput, id: 'local-id' });
  const token = service.encodeShare(saved);
  const imported = service.decodeShare(token);
  assert.equal(imported.name, saved.name);
  assert.equal(imported.expression, saved.expression);
  assert.equal(imported.variables.length, 3);
  assert.notEqual(imported.id, saved.id);
  assert.equal(imported.isFavorite, false);
});

test('rejects malformed shared template payloads', () => {
  assert.throws(() => service.decodeShare('%%%not-a-token%%%'), /enlace|contenido compartido/);
});

test('template model saves, duplicates, favorites and merges by updated time', () => {
  const model = new MathTemplateModel(service);
  const saved = model.save(templateInput);
  assert.ok(saved.id);
  assert.equal(model.list().length, 1);
  const copy = model.duplicate(saved.id);
  assert.equal(copy.name, 'Costo de materiales (copia)');
  assert.notEqual(copy.id, saved.id);
  assert.equal(model.toggleFavorite(saved.id).isFavorite, true);
  const cloudUpdate = { ...saved, name: 'Costo revisado', updatedAt: new Date(Date.now() + 1000).toISOString() };
  model.merge([cloudUpdate]);
  assert.equal(model.get(saved.id).name, 'Costo revisado');
  model.remove(copy.id);
  assert.equal(model.list().length, 1);
});
