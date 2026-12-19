import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const projectRoot = new URL('../../', import.meta.url);
const source = await readFile(new URL('supabase/functions/account-security/index.ts', projectRoot), 'utf8');
const html = await readFile(new URL('index.html', projectRoot), 'utf8');
const controller = await readFile(new URL('src/controllers/CalculatorController.js', projectRoot), 'utf8');

test('el centro de privacidad ofrece todas las operaciones separadas', () => {
  for (const action of ['data-summary', 'list-favorites', 'export-data', 'delete-history', 'delete-favorites', 'delete-account']) {
    assert.match(source, new RegExp(`body\\.action === '${action}'`));
  }
  assert.match(html, /id="privacy-clear-history"/);
  assert.match(html, /id="privacy-delete-favorites"/);
  assert.match(html, /id="privacy-clear-local"/);
  assert.match(html, /id="privacy-sync-enabled"/);
  assert.match(html, /id="privacy-delete-account-open"/);
});

test('la copia completa excluye credenciales y exporta registros de cuenta + avatares', () => {
  assert.match(source, /readAllOwnedRows\('calculation_history'/);
  assert.match(source, /readAllOwnedRows\('favorite_calculations'/);
  assert.match(source, /readAllOwnedRows\('saved_projects'/);
  assert.match(source, /storage\.from\(AVATAR_BUCKET\)\.download\(path\)/);
  assert.match(source, /'password_hash'/);
  assert.match(source, /'user_sessions'/);
  assert.match(source, /'password_reset_tokens'/);
  assert.match(controller, /getPrivacyLocalSnapshot\(localState\)/);
});

test('la eliminación de cuenta exige contraseña, invalida sesiones y limpia archivos privados', () => {
  assert.match(source, /verifyPassword\(password, user\.password_hash\)/);
  assert.match(source, /user_sessions'\)\.update\(\{ revoked_at:/);
  assert.match(source, /storage\.from\(AVATAR_BUCKET\)\.remove\(/);
  assert.match(source, /from\('app_users'\)\.delete\(\)\.eq\('id', userId\)/);
  assert.match(html, /ELIMINAR MI CUENTA/);
  assert.match(controller, /phrase !== 'ELIMINAR MI CUENTA'/);
});

test('la interfaz evita IDs duplicados en el área de privacidad', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual(duplicates, []);
});

test('las operaciones remotas de cuenta incluyen rate limiting', () => {
  assert.match(source, /account-data-summary', identity\.userId, 30, 300/);
  assert.match(source, /account-export-data', identity\.userId, 5, 3600/);
  assert.match(source, /delete-account', userId, 3, 3600/);
});

test('la preferencia de privacidad bloquea sincronización desde dispositivos con estado local antiguo', async () => {
  const cloud = await readFile(new URL('supabase/functions/cloud-data/index.ts', projectRoot), 'utf8');
  const client = await readFile(new URL('src/services/CloudSyncService.js', projectRoot), 'utf8');
  assert.match(cloud, /select\('sync_enabled'\)\.eq\('user_id', identity\.userId\)/);
  assert.match(cloud, /syncPreferences\?\.sync_enabled === false/);
  assert.doesNotMatch(cloud, /syncPreferences\?\.sync_enabled === false && body\.bootstrap !== true/);
  assert.match(cloud, /'SYNC_DISABLED'/);
  assert.match(client, /bootstrap: bootstrap === true/);
});

test('los errores JavaScript locales se reenvían solo al servidor de desarrollo', async () => {
  const main = await readFile(new URL('src/main.js', projectRoot), 'utf8');
  const server = await readFile(new URL('scripts/serve.mjs', projectRoot), 'utf8');
  assert.match(main, /\['localhost', '127\.0\.0\.1'\]\.includes\(location\.hostname\)/);
  assert.match(main, /fetch\('\/__client-log'/);
  assert.match(main, /window\.__CALCULADORA_DEV_REPORT__ = reportClientError/);
  const controller = await readFile(new URL('src/controllers/CalculatorController.js', projectRoot), 'utf8');
  assert.match(controller, /globalThis\.__CALCULADORA_DEV_REPORT__\?\.\('application', message\)/);
  assert.match(server, /pathname === '\/__client-log' && req\.method === 'POST'/);
  assert.match(server, /logger\.error\(`Error capturado en el navegador/);
});
