import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CloudSyncService } from '../../src/services/CloudSyncService.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('cloud sync sends selective module options and per-device sync event', async () => {
  let captured;
  const api = { request: async (_route, payload) => { captured = payload; return { history: [], favorites: [], syncEvents: [] }; } };
  const service = new CloudSyncService(api);
  await service.syncAll({
    history: [{ id: '11111111-1111-4111-8111-111111111111', expression: '2+2', result: '4', mode: 'standard', createdAt: '2026-12-13T10:00:00.000Z', updatedAt: '2026-12-13T11:00:00.000Z' }],
    favorites: [], favoriteCollections: [], projects: [], preferences: null,
    syncSelection: { history: true, favorites: false, projects: false, tools: false, preferences: false },
    syncEvent: { id: '22222222-2222-4222-8222-222222222222', deviceId: '33333333-3333-4333-8333-333333333333', status: 'success', modules: ['history'], summary: { pending: 1, conflicts: 0 }, startedAt: '2026-12-13T11:00:00.000Z', finishedAt: '2026-12-13T11:00:01.000Z', message: 'OK' },
  });
  assert.equal(captured.action, 'sync');
  assert.equal(captured.syncSelection.history, true);
  assert.equal(captured.syncSelection.favorites, false);
  assert.equal(captured.history[0].updatedAt, '2026-12-13T11:00:00.000Z');
  assert.equal(captured.syncEvent.deviceId, '33333333-3333-4333-8333-333333333333');
});

test('cloud sync normalizes returned remote event timestamps and device IDs', async () => {
  const api = { request: async () => ({ syncEvents: [{ id: 'event-1', deviceId: 'device-2', status: 'partial', modules: ['favorites'], startedAt: '2026-12-13T10:00:00.000Z', finishedAt: '2026-12-13T10:00:01.000Z' }] }) };
  const result = await new CloudSyncService(api).fetchAll();
  assert.equal(result.syncEvents[0].deviceId, 'device-2');
  assert.equal(result.syncEvents[0].status, 'partial');
});

test('private cloud-data validates selection, reads and writes account-scoped sync history', async () => {
  const source = await read('../../supabase/functions/cloud-data/index.ts');
  const config = await read('../../supabase/config.toml');
  assert.match(source, /function normalizeSyncSelection\(value: unknown\)/);
  assert.match(source, /EMPTY_SYNC_SELECTION/);
  assert.match(source, /syncSelection\.history && liveHistory\.length/);
  assert.match(source, /syncSelection\.favorites && liveFavorites\.length/);
  assert.match(source, /syncSelection\.projects && liveProjects\.length/);
  assert.match(source, /syncSelection\.tools && liveTemplates\.length/);
  assert.match(source, /syncSelection\.preferences && preferences/);
  assert.match(source, /from\('app_sync_events'\)\.select\([^]*?\.eq\('user_id', userId\)/);
  assert.match(source, /from\('app_sync_events'\)\.upsert\(\{ \.\.\.syncEvent, user_id: identity\.userId \}/);
  assert.match(source, /from\('calculation_history'\)\.select\([^]*?updated_at/);
  assert.match(source, /authenticate\(req\)/);
  assert.match(config, /\[functions\.cloud-data\][\s\S]*?verify_jwt = false/);
});

test('sync history migration keeps private access and modification timestamps', async () => {
  const migration = await read('../../supabase/migrations/20261214042242_offline_sync_conflicts_and_sync_history.sql');
  assert.match(migration, /calculation_history[\s\S]*?add column if not exists updated_at timestamptz not null default now\(\)/i);
  assert.match(migration, /create table if not exists public\.app_sync_events/i);
  assert.match(migration, /device_id uuid not null/i);
  assert.match(migration, /status text not null check \(status in \('success', 'partial'\)\)/i);
  assert.match(migration, /alter table public\.app_sync_events enable row level security/i);
  assert.match(migration, /revoke all on table public\.app_sync_events from public, anon, authenticated/i);
  assert.match(migration, /grant all on table public\.app_sync_events to service_role/i);
  assert.match(migration, /where updated_at is distinct from created_at/i);
});
