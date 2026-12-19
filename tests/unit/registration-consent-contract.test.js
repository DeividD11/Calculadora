import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('la Edge Function de registro exige contraseña fuerte, consentimiento y honeypot vacío', async () => {
  const source = await read('supabase/functions/register/index.ts');
  assert.match(source, /validRegistrationPassword/);
  assert.match(source, /\\p\{Lu\}/);
  assert.match(source, /\\p\{Ll\}/);
  assert.match(source, /\\p\{N\}/);
  assert.match(source, /\\p\{P\}/);
  assert.match(source, /body\.termsAccepted !== true/);
  assert.match(source, /body\.termsVersion !== TERMS_VERSION/);
  assert.match(source, /body\.privacyPolicyVersion !== PRIVACY_VERSION/);
  assert.match(source, /if \(honeypot\)/);
  assert.match(source, /enforceRateLimit\(req, 'register-email', email, 5, 3600\)/);
  assert.match(source, /register_app_user_with_consent/);
});

test('el consentimiento queda registrado de forma atómica y sin acceso público', async () => {
  const migration = await read('supabase/migrations/20261214054500_registration_legal_consents.sql');
  assert.match(migration, /create table if not exists public\.app_user_consents/);
  assert.match(migration, /terms_version text not null/);
  assert.match(migration, /privacy_version text not null/);
  assert.match(migration, /accepted_at timestamptz not null default now\(\)/);
  assert.match(migration, /marketing_opt_in boolean not null default false/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.app_user_consents from public, anon, authenticated/i);
  assert.match(migration, /security definer/i);
  assert.match(migration, /set search_path = pg_catalog, public/i);
  assert.match(migration, /revoke all on function public\.register_app_user_with_consent[\s\S]*?from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.register_app_user_with_consent[\s\S]*?to service_role/i);
});

test('el inventario y la exportación de cuenta incluyen las aceptaciones legales sin hashes ni sesiones', async () => {
  const source = await read('supabase/functions/account-security/index.ts');
  const controller = await read('src/controllers/CalculatorController.js');
  assert.match(source, /countOwnedRows\('app_user_consents', userId\)/);
  assert.match(source, /readAllOwnedRows\('app_user_consents', userId, 'accepted_at'\)/);
  assert.match(source, /preferences: preferencesRows\[0\] \|\| null, profileDetails: profileRows\[0\] \|\| null, notificationPreferences: notificationRows\[0\] \|\| null, syncEvents, consents/);
  assert.match(source, /'password_hash', 'user_sessions'/);
  assert.match(controller, /Aceptaciones legales/);
});

test('el formulario envía exactamente las versiones y el consentimiento que valida register', async () => {
  const controller = await read('src/controllers/CalculatorController.js');
  const backend = await read('supabase/functions/register/index.ts');
  assert.match(controller, /termsAccepted: document\.querySelector\('#auth-terms'\)\.checked/);
  assert.match(controller, /termsVersion: '2026-12-14'/);
  assert.match(controller, /privacyPolicyVersion: '2026-12-14'/);
  assert.match(backend, /body\.termsAccepted !== true/);
  assert.match(backend, /body\.termsVersion !== TERMS_VERSION/);
  assert.match(backend, /body\.privacyPolicyVersion !== PRIVACY_VERSION/);
});
