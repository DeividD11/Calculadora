import test from 'node:test';
import assert from 'node:assert/strict';
import { CloudSyncService } from '../../src/services/CloudSyncService.js';

const createdAt = '2026-12-14T02:00:00.000Z';
const id = '123e4567-e89b-42d3-a456-426614174099';
const graph = {
  id,
  name: 'Parábola y recta',
  description: 'Comparación de dos funciones',
  functions: [
    { id: 'f', label: 'f(x)', expression: 'x^2 - 4', visible: true },
    { id: 'g', label: 'g(x)', expression: '2*x', visible: true },
    { id: 'h', label: 'h(x)', expression: '', visible: true },
  ],
  viewport: { xMin: -10, xMax: 10, yMin: -10, yMax: 10, autoY: false },
  angleMode: 'RAD',
  createdAt,
  updatedAt: createdAt,
  lastUsedAt: null,
};

test('cloud sync sends saved graphs and deletion tombstones using the private graph contract', async () => {
  let submitted;
  const api = { request: async (_endpoint, body) => { submitted = body; return { history: body.history, favorites: [], templates: [], graphs: body.graphs }; } };
  const service = new CloudSyncService(api);
  const result = await service.syncAll({
    history: [], favorites: [], templates: [], graphs: [graph], deletedGraphIds: ['123e4567-e89b-42d3-a456-426614174098'],
    preferences: { angleMode: 'DEG', syncEnabled: true },
  });
  assert.equal(submitted.graphs[0].name, graph.name);
  assert.equal(submitted.graphs[0].functions[1].expression, '2*x');
  assert.equal(submitted.graphs[0].viewport.xMax, 10);
  assert.equal(submitted.graphs[0].angleMode, 'RAD');
  assert.deepEqual(submitted.deletedGraphIds, ['123e4567-e89b-42d3-a456-426614174098']);
  assert.equal(result.graphs[0].id, graph.id);
  assert.equal(result.graphs[0].angleMode, 'RAD');
});

test('cloud fetch converts saved graphs to the local model and preserves graph history metadata', async () => {
  const metadata = {
    schemaVersion: 1,
    angleMode: 'DEG',
    functions: graph.functions,
    viewport: graph.viewport,
  };
  const api = { request: async () => ({
    history: [{ id: '123e4567-e89b-42d3-a456-426614174097', recordType: 'graph', graph: metadata, expression: 'f(x) = x^2 - 4', result: '1 función', mode: 'standard', createdAt }],
    favorites: [], templates: [], graphs: [{ ...graph, functions: graph.functions }],
  }) };
  const fetched = await new CloudSyncService(api).fetchAll();
  assert.equal(fetched.graphs[0].id, graph.id);
  assert.equal(fetched.graphs[0].functions[0].expression, 'x^2 - 4');
  assert.equal(fetched.graphs[0].angleMode, 'RAD');
  assert.deepEqual(fetched.history[0].graph, metadata);
});

test('local cloud function validates graph history and keeps saved graphs account-scoped', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../../supabase/functions/cloud-data/index.ts', import.meta.url), 'utf8');
  assert.match(source, /normalizeGraphMetadata/);
  assert.match(source, /recordType !== 'graph'/);
  assert.match(source, /row\.solution \?\? row\.graph/);
  assert.match(source, /from\('saved_graphs'\)/);
  assert.match(source, /angle_mode: angleMode/);
  assert.match(source, /select\('client_id,name,description,functions,viewport,angle_mode/);
  assert.match(source, /deletedGraphIds/);
  assert.match(source, /eq\('user_id', identity\.userId\)/);
});
