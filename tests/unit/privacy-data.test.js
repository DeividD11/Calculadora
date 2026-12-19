import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PrivacyDataService } from '../../src/services/PrivacyDataService.js';

const root = new URL('../../', import.meta.url);

function createService() {
  const calls = [];
  const api = {
    request: async (...args) => { calls.push(args); return { ok: true }; },
  };
  return { service: new PrivacyDataService(api), calls };
}

test('PrivacyDataService usa account-security para consultar y exportar datos', async () => {
  const { service, calls } = createService();
  await service.getSummary();
  await service.exportAccount();
  await service.listFavorites();
  assert.deepEqual(calls.map(([name, body]) => [name, body.action]), [
    ['account-security', 'data-summary'],
    ['account-security', 'export-data'],
    ['account-security', 'list-favorites'],
  ]);
});

test('PrivacyDataService expone borrado selectivo sin mezclarlo con eliminación de cuenta', async () => {
  const { service, calls } = createService();
  const favoriteIds = ['00000000-0000-4000-8000-000000000001'];
  await service.deleteHistory();
  await service.deleteFavorites(favoriteIds);
  await service.deleteAccount('contraseña-de-prueba');
  assert.deepEqual(calls[0][1], { action: 'delete-history' });
  assert.deepEqual(calls[1][1], { action: 'delete-favorites', ids: favoriteIds });
  assert.deepEqual(calls[2][1], { action: 'delete-account', currentPassword: 'contraseña-de-prueba' });
  assert.deepEqual(calls[2][2], { allowRefresh: false });
});

test('la limpieza local borra únicamente el almacén propio y el fallback de Calculadora', async () => {
  const source = await readFile(new URL('src/repositories/LocalRepository.js', root), 'utf8');
  assert.match(source, /indexedDB\.open\(DB_NAME, 1\)/);
  assert.match(source, /objectStore\(STORE\)\.clear\(\)/);
  assert.match(source, /if \(!db && 'indexedDB' in globalThis\)/);
  assert.match(source, /localStorage\.removeItem\('calculadora-state'\)/);
  assert.doesNotMatch(source, /localStorage\.clear\(\)/);
});
