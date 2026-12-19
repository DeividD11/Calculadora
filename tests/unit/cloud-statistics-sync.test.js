import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CloudSyncService } from '../../src/services/CloudSyncService.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const id = 'a31f78d4-6b13-4c25-8f77-1d6cb4d1ec20';
const analysis = {
  id, name: 'Notas de física', description: 'Mediciones', analysisType: 'descriptive',
  datasets: { values: [10, 12.5, 15] }, options: { varianceMode: 'sample', binCount: '' },
  createdAt: '2026-12-13T20:00:00.000Z', updatedAt: '2026-12-13T20:00:00.000Z', lastUsedAt: null,
};

test('cloud sync sends saved analyses and pending deletion identifiers', async () => {
  let sent;
  const api = { request: async (_route, payload) => { sent = payload; return { savedAnalyses: [analysis], history: [], favorites: [], templates: [], graphs: [] }; } };
  const service = new CloudSyncService(api);
  const response = await service.syncAll({ history: [], favorites: [], savedAnalyses: [analysis], preferences: { angleMode: 'DEG', syncEnabled: true }, deletedAnalysisIds: [id] });
  assert.equal(sent.savedAnalyses[0].analysisType, 'descriptive');
  assert.deepEqual(sent.savedAnalyses[0].datasets, analysis.datasets);
  assert.deepEqual(sent.deletedAnalysisIds, [id]);
  assert.equal(response.savedAnalyses[0].analysisTypeLabel, 'Estadística descriptiva');
});

test('fetch maps reusable analyses from the remote collection', async () => {
  const api = { request: async () => ({ savedAnalyses: [{ ...analysis, analysisType: 'regression', datasets: { xValues: [1, 2], yValues: [3, 5] } }] }) };
  const response = await new CloudSyncService(api).fetchAll();
  assert.equal(response.savedAnalyses[0].analysisType, 'regression');
  assert.equal(response.savedAnalyses[0].analysisTypeLabel, 'Regresión lineal');
  assert.deepEqual(response.savedAnalyses[0].datasets.yValues, [3, 5]);
});

test('Edge Function validates datasets, enforces limits and scopes storage by authenticated identity', async () => {
  const fn = await read('../../supabase/functions/cloud-data/index.ts');
  const migration = await read('../../supabase/migrations/20261214030340_statistics_analysis_module.sql');
  assert.match(fn, /function normalizeNumericDataset/);
  assert.match(fn, /function normalizeSavedAnalyses/);
  assert.match(fn, /analysisType/);
  assert.match(fn, /totalValues > 30_000/);
  assert.match(fn, /datasets\.xValues\.length !== datasets\.yValues\.length/);
  assert.match(fn, /from\('saved_analyses'\).*eq\('user_id', userId\)/);
  assert.match(fn, /from\('saved_analyses'\)\.delete\(\)\.eq\('user_id', identity\.userId\)/);
  assert.match(fn, /from\('saved_analyses'\)\.upsert\(rows, \{ onConflict: 'user_id,client_id' \}\)/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on table public\.saved_analyses from public, anon, authenticated/);
  assert.match(migration, /grant all on table public\.saved_analyses to service_role/);
});
