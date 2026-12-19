import test from 'node:test';
import assert from 'node:assert/strict';
import { CloudSyncService } from '../../src/services/CloudSyncService.js';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const record = { id: 'c7d30c12-8b2b-4d37-a351-bdc4da7de814', name: 'Área', expression: '4*5', result: '20', description: '', mode: 'standard', createdAt: '2026-12-10T10:00:00.000Z', tags: ['Trabajo'], usageCount: 7, lastUsedAt: '2026-12-12T10:00:00.000Z', approximate: false, recordType: 'calculation' };

test('cloud sync sends metadata, tags, usage counts and favorite collections', async () => {
  let payload;
  const api = { request: async (_endpoint, body) => { payload = body; return { history: [], favorites: [], favoriteCollections: [] }; } };
  const sync = new CloudSyncService(api);
  const collection = { id: 'd7d30c12-8b2b-4d37-a351-bdc4da7de814', name: 'Trabajo', description: '', color: '#123456', favoriteIds: [record.id], createdAt: record.createdAt, updatedAt: record.createdAt };
  await sync.syncAll({ history: [record], favorites: [record], favoriteCollections: [collection], deletedFavoriteCollectionIds: [] });
  assert.equal(payload.history[0].tags[0], 'Trabajo');
  assert.equal(payload.history[0].usageCount, 7);
  assert.equal(payload.favorites[0].recordType, 'calculation');
  assert.equal(payload.favorites[0].tags[0], 'Trabajo');
  assert.equal(payload.favoriteCollections[0].favoriteIds[0], record.id);
});

test('cloud fetch normalizes favorite records and collections without losing identifiers or tags', async () => {
  const api = { request: async () => ({ history: [], favorites: [{ id: record.id, name: record.name, expression: record.expression, result: record.result, description: '', mode: 'standard', approximate: false, recordType: 'calculation', tags: ['Estudios'], usageCount: 4, createdAt: record.createdAt }], favoriteCollections: [{ id: 'd7d30c12-8b2b-4d37-a351-bdc4da7de814', name: 'Estudios', favoriteIds: [record.id] }] }) };
  const data = await new CloudSyncService(api).fetchAll();
  assert.equal(data.favorites[0].id, record.id);
  assert.deepEqual(data.favorites[0].tags, ['Estudios']);
  assert.equal(data.favorites[0].usageCount, 4);
  assert.equal(data.favoriteCollections[0].favoriteIds[0], record.id);
});

test('private Edge Function validates tags, usage counts and collection ownership scope', async () => {
  const cloud = await read('../../supabase/functions/cloud-data/index.ts');
  const migration = await read('../../supabase/migrations/20261214034407_history_tags_and_favorite_collections.sql');
  assert.match(cloud, /function normalizeRecordTags/);
  assert.match(cloud, /function normalizeUsageCount/);
  assert.match(cloud, /function normalizeFavoriteCollections/);
  assert.match(cloud, /from\('saved_favorite_collections'\)\.select/);
  assert.match(cloud, /from\('saved_favorite_collections'\)\.upsert/);
  assert.match(cloud, /from\('saved_favorite_collections'\)\.delete\(\)\.eq\('user_id', identity\.userId\)/);
  assert.ok(cloud.includes("from('calculation_history').select('client_id,expression,result,mode,angle_mode,is_approximate,record_type,metadata,tags,usage_count,last_used_at,created_at,updated_at')"));
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.saved_favorite_collections from public, anon, authenticated/i);
  assert.match(migration, /grant all on table public\.saved_favorite_collections to service_role/i);
});
