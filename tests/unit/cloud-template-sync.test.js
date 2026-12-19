import test from 'node:test';
import assert from 'node:assert/strict';
import { CloudSyncService } from '../../src/services/CloudSyncService.js';

const createdAt = '2026-12-14T00:00:00.000Z';
const id = '123e4567-e89b-42d3-a456-426614174000';
const template = {
  id,
  name: 'Costo de materiales',
  description: 'Costo por material y cantidad',
  category: 'Trabajo',
  expression: 'precio_unitario * cantidad',
  resultUnit: 'COP',
  variables: [
    { id: 'precio_unitario', label: 'Precio unitario', description: '', unit: 'COP', required: true, defaultValue: '' },
    { id: 'cantidad', label: 'Cantidad', description: '', unit: 'und', required: true, defaultValue: '' },
  ],
  angleMode: 'DEG',
  isFavorite: true,
  createdAt,
  updatedAt: createdAt,
  lastUsedAt: null,
};

function cloudTemplate() {
  return {
    id,
    name: template.name,
    description: template.description,
    category: template.category,
    formula: template.expression,
    resultUnit: template.resultUnit,
    variables: template.variables.map(({ id: key, ...rest }) => ({ key, ...rest })),
    angleMode: 'DEG',
    favorite: true,
    createdAt,
    updatedAt: createdAt,
    lastUsedAt: null,
  };
}

test('cloud sync translates local template model to the current Supabase contract', async () => {
  let submitted;
  const api = {
    request: async (_endpoint, body) => {
      submitted = body;
      return { history: body.history, favorites: [], templates: body.templates, preferences: body.preferences };
    },
  };
  const service = new CloudSyncService(api);
  const historyRecord = {
    id: '123e4567-e89b-42d3-a456-426614174001',
    recordType: 'template',
    expression: template.expression,
    result: '25000 COP',
    mode: 'standard',
    createdAt,
    template: {
      schemaVersion: 1,
      templateId: id,
      templateName: template.name,
      category: template.category,
      description: template.description,
      expression: template.expression,
      resultUnit: template.resultUnit,
      angleMode: 'DEG',
      resultCanonical: '25000',
      resultDisplay: '25.000',
      values: { precio_unitario: '5000', cantidad: '5' },
      variables: template.variables,
      templateSnapshot: template,
    },
  };
  const result = await service.syncAll({
    history: [historyRecord],
    favorites: [],
    templates: [template],
    preferences: { angleMode: 'DEG', syncEnabled: true },
  });
  assert.equal(submitted.templates[0].formula, template.expression);
  assert.equal(submitted.templates[0].variables[0].key, 'precio_unitario');
  assert.equal(submitted.templates[0].favorite, true);
  assert.equal(submitted.history[0].templateRun.formula, template.expression);
  assert.deepEqual(submitted.history[0].templateRun.inputValues, { precio_unitario: '5000', cantidad: '5' });
  assert.equal(submitted.history[0].templateRun.templateSnapshot.formula, template.expression);
  assert.equal(result.templates[0].expression, template.expression);
  assert.equal(result.templates[0].variables[0].id, 'precio_unitario');
  assert.equal(result.history[0].template.templateId, id);
});

test('cloud fetch translates template runs back to the local history and template model', async () => {
  const run = {
    schemaVersion: 1,
    templateId: id,
    templateName: template.name,
    formula: template.expression,
    category: template.category,
    description: template.description,
    angleMode: 'DEG',
    inputValues: { precio_unitario: '5000', cantidad: '5' },
    variables: [
      { key: 'precio_unitario', label: 'Precio unitario', value: '5000', unit: 'COP' },
      { key: 'cantidad', label: 'Cantidad', value: '5', unit: 'und' },
    ],
    resultCanonical: '25000',
    resultDisplay: '25.000',
    resultUnit: 'COP',
    templateSnapshot: cloudTemplate(),
  };
  const api = { request: async () => ({
    history: [{ id: '123e4567-e89b-42d3-a456-426614174001', recordType: 'template', templateRun: run, expression: template.expression, result: '25000 COP', mode: 'standard', createdAt }],
    favorites: [],
    templates: [cloudTemplate()],
  }) };
  const fetched = await new CloudSyncService(api).fetchAll();
  assert.equal(fetched.templates[0].expression, template.expression);
  assert.equal(fetched.templates[0].isFavorite, true);
  assert.equal(fetched.history[0].template.values.cantidad, '5');
  assert.equal(fetched.history[0].template.templateSnapshot.expression, template.expression);
});

test('solution history metadata is sent unchanged for server-side validation and sync', async () => {
  const solution = {
    schemaVersion: 1,
    solverType: 'linear',
    input: '2x + 6 = 14',
    secondInput: '',
    result: 'x = 4',
    approximate: false,
    angleMode: null,
    solutions: [{ variable: 'x', value: '4' }],
    steps: [{ number: 1, title: 'Comprobar', description: 'Sustituye x por 4.', before: '2(4) + 6 = 14', after: '14 = 14', value: '' }],
  };
  let submitted;
  const api = { request: async (_endpoint, body) => { submitted = body; return { history: body.history, favorites: [], templates: [] }; } };
  await new CloudSyncService(api).syncAll({
    history: [{ id: '123e4567-e89b-42d3-a456-426614174002', recordType: 'solution', solution, expression: solution.input, result: solution.result, mode: 'standard', createdAt }],
    favorites: [], templates: [], preferences: { angleMode: 'DEG', syncEnabled: true },
  });
  assert.deepEqual(submitted.history[0].solution, solution);
});
