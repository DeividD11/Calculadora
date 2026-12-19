import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SYNC_SELECTION,
  SYNC_MODULES,
  SyncStateModel,
  buildSyncFingerprints,
  replaceSyncCollectionItem,
  syncFingerprint,
} from '../../src/models/SyncStateModel.js';

const createdAt = '2026-12-13T10:00:00.000Z';
const updatedAt = '2026-12-13T10:00:00.000Z';
const favorite = (name = 'Área', description = 'Base') => ({
  id: '11111111-1111-4111-8111-111111111111', name, expression: '12 * 4', result: '48',
  mode: 'standard', createdAt, updatedAt,
});

test('sync model exposes a complete module selection and tracks local changes', () => {
  const model = new SyncStateModel();
  assert.deepEqual(model.value.selection, DEFAULT_SYNC_SELECTION);
  assert.deepEqual(SYNC_MODULES, ['history', 'favorites', 'projects', 'tools', 'preferences']);
  const baseline = { history: [{ id: 'h-1', expression: '2+2', result: '4', createdAt, updatedAt }] };
  model.setBaseline(baseline, ['history']);
  const changed = { ...baseline, history: [{ ...baseline.history[0], result: '5', updatedAt: '2026-12-13T11:00:00.000Z' }] };
  const pending = model.refreshPending(changed);
  assert.equal(pending.length, 1);
  assert.equal(pending[0].module, 'history');
  assert.equal(pending[0].action, 'update');
  assert.equal(pending[0].selected, true);
  assert.equal(model.value.status, 'pending');
});

test('sync fingerprints ignore display-only flags but include persistent edits', () => {
  const first = { id: 'f-1', name: 'A', favorite: true, analysisTypeLabel: 'Descriptiva' };
  const second = { id: 'f-1', name: 'A', favorite: false, analysisTypeLabel: 'Regresión' };
  assert.equal(syncFingerprint(first), syncFingerprint(second));
  assert.notEqual(syncFingerprint(first), syncFingerprint({ ...second, name: 'B' }));
});

test('sync model detects divergent local and remote edits and preserves both versions for review', () => {
  const base = favorite('Área original');
  const model = new SyncStateModel();
  model.setBaseline({ favorites: [base] }, ['favorites']);
  const local = favorite('Área local');
  local.updatedAt = '2026-12-13T11:00:00.000Z';
  const remote = favorite('Área nube');
  remote.updatedAt = '2026-12-13T11:05:00.000Z';
  const result = model.reconcileCollection('favorites', 'favorites', [local], [remote]);
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.conflicts[0].local.name, 'Área local');
  assert.equal(result.conflicts[0].remote.name, 'Área nube');
  assert.deepEqual(result.items, [remote]);
  model.replaceConflicts(result.conflicts);
  model.value.lastSyncedAt = '2026-12-13T11:06:00.000Z';
  model.refreshPending({ favorites: [local] });
  assert.equal(model.value.status, 'partial', 'unresolved conflicts must not be shown as fully synchronized');
  assert.equal(model.value.pendingChanges[0].blockedByConflict, true);
});

test('sync model identifies delete-versus-update conflicts', () => {
  const base = favorite('Versión base');
  const model = new SyncStateModel();
  model.setBaseline({ favorites: [base] }, ['favorites']);
  const remote = favorite('Versión remota');
  remote.updatedAt = '2026-12-13T12:00:00.000Z';
  const result = model.reconcileCollection('favorites', 'favorites', [], [remote]);
  assert.equal(result.conflicts.length, 1);
  assert.equal(result.conflicts[0].local, null);
  assert.equal(result.conflicts[0].remote.name, 'Versión remota');
});

test('sync model keeps non-conflicting new records from either device', () => {
  const model = new SyncStateModel();
  model.setBaseline({ history: [] }, ['history']);
  const local = { id: 'local-1', expression: '3*3', result: '9', createdAt };
  const remote = { id: 'remote-1', expression: '4*4', result: '16', createdAt };
  const result = model.reconcileCollection('history', 'history', [local], [remote]);
  assert.equal(result.conflicts.length, 0);
  assert.deepEqual(result.items.map((item) => item.id).sort(), ['local-1', 'remote-1']);
});

test('pending changes identify deletions and selected versus excluded modules', () => {
  const model = new SyncStateModel();
  const history = [{ id: 'h-1', expression: '5+5', result: '10', createdAt }];
  model.setBaseline({ history, projects: [] }, ['history', 'projects']);
  model.setSelection({ history: false, projects: true });
  const pending = model.refreshPending({ history: [], projects: [{ id: 'p-1', name: 'Obra', createdAt }] });
  const deletion = pending.find((item) => item.collection === 'history');
  const creation = pending.find((item) => item.collection === 'projects');
  assert.equal(deletion.action, 'delete');
  assert.equal(deletion.selected, false);
  assert.equal(creation.action, 'create');
  assert.equal(creation.selected, true);
});

test('account switching clears another account sync data and event log', () => {
  const model = new SyncStateModel({ accountId: 'account-a', events: [{ id: 'evt-a' }], conflicts: [{ id: 'conflict-a' }], baseline: { history: { 'history:one': 'x' } } });
  assert.equal(model.setAccount('account-b'), true);
  assert.deepEqual(model.value.events, []);
  assert.deepEqual(model.value.conflicts, []);
  assert.deepEqual(model.value.baseline, {});
  assert.equal(model.value.lastSyncedAt, null);
  assert.equal(model.value.status, 'pending');
  assert.equal(model.setAccount('account-b'), false);
});

test('sync events merge across devices while preserving device origin', () => {
  const model = new SyncStateModel({ deviceId: 'device-local' });
  model.recordEvent({ id: 'evt-local', deviceId: 'device-local', status: 'success', modules: ['history'], startedAt: createdAt, finishedAt: updatedAt });
  model.mergeEvents([{ id: 'evt-remote', deviceId: 'device-remote', status: 'partial', modules: ['favorites'], startedAt: createdAt, finishedAt: '2026-12-13T12:00:00.000Z' }]);
  assert.equal(model.value.events.length, 2);
  assert.equal(model.value.events.find((event) => event.id === 'evt-local').source, 'Este dispositivo');
  assert.equal(model.value.events.find((event) => event.id === 'evt-remote').source, 'Cuenta');
});

test('collection conflict helper replaces the exact local item without touching other records', () => {
  const data = { favorites: [favorite(), { id: 'other', name: 'Otra' }] };
  const remote = { ...favorite('Versión nube'), updatedAt: '2026-12-13T13:00:00.000Z' };
  replaceSyncCollectionItem(data, 'favorites', favorite().id, remote);
  assert.equal(data.favorites.length, 2);
  assert.equal(data.favorites.find((item) => item.id === favorite().id).name, 'Versión nube');
  assert.equal(data.favorites.find((item) => item.id === 'other').name, 'Otra');
});

test('baseline fingerprint structure is separated by selected data modules', () => {
  const data = { history: [{ id: 'h', expression: '1+1', result: '2' }], favorites: [favorite()], projects: [{ id: 'p', name: 'P' }], preferences: { theme: 'dark' } };
  const fingerprints = buildSyncFingerprints(data);
  assert.ok(fingerprints.history['history:h']);
  assert.ok(fingerprints.favorites[`favorites:${favorite().id}`]);
  assert.ok(fingerprints.projects['projects:p']);
  assert.ok(fingerprints.preferences['preferences:preferences']);
});
