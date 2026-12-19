import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('login includes email username autocomplete, current password, visibility, remember, forgot and registration links', async () => {
  const html = await read('../../index.html');
  assert.match(html, /id="auth-email"[^>]*type="email"[^>]*autocomplete="username"/);
  assert.match(html, /id="auth-password"[^>]*type="password"[^>]*autocomplete="current-password"/);
  for (const selector of ['auth-password-toggle', 'auth-remember', 'forgot-password', 'auth-switch-register', 'auth-submit-spinner']) {
    assert.match(html, new RegExp(`id="${selector}"`));
  }
  assert.match(html, /id="auth-password-requirements"[^>]*hidden/);
  assert.match(html, /id="auth-passwordless-code"[^>]*autocomplete="one-time-code"/);
});

test('login UI hides registration complexity and does not enforce registration length policy on password login', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(controller, /requirements\.hidden = !registering/);
  assert.match(controller, /else if \(registering && !this\.updatePasswordRequirements\(\)\)/);
  assert.doesNotMatch(controller, /!registering && \(Array\.from\(password\)\.length < 10/);
  assert.match(controller, /Correo o contraseña incorrectos\./);
});

test('custom login endpoint applies generic failures, rate limits, remember flag and passwordless OTP safety controls', async () => {
  const login = await read('../../supabase/functions/login/index.ts');
  assert.match(login, /'login', email, 5, 900/);
  assert.match(login, /INVALID_CREDENTIALS', GENERIC_CREDENTIAL_ERROR/);
  assert.match(login, /createSession\(user\.id, req, body\.rememberMe === true\)/);
  assert.match(login, /CODE_TTL_MS = 10 \* 60_000/);
  assert.match(login, /MAX_CODE_ATTEMPTS = 5/);
  assert.match(login, /code_hash/);
  assert.match(login, /consumed_at: now/);
  assert.match(login, /GENERIC_CODE_REQUEST/);
  assert.match(login, /sendLoginCodeEmail/);
  assert.match(login, /passwordlessCodeHash/);
  assert.match(login, /name: 'HMAC', hash: 'SHA-256'/);
  assert.doesNotMatch(login, /sha256Hex\(\`\$\{email\}:\$\{salt\}:\$\{code\}\`\)/);
});

test('session refresh enforces one day or thirty days according to the server-side session flag', async () => {
  const session = await read('../../supabase/functions/session/index.ts');
  assert.match(session, /TEMPORARY_REFRESH_MS = 24 \* 60 \* 60_000/);
  assert.match(session, /REMEMBERED_REFRESH_MS = 30 \* 86_400_000/);
  assert.match(session, /select\('id,user_id,refresh_expires_at,remember_me'\)/);
  assert.match(session, /rememberMe \? REMEMBERED_REFRESH_MS : TEMPORARY_REFRESH_MS/);
});

test('passwordless codes and remember flag are private at database level', async () => {
  const migration = await read('../../supabase/migrations/20261214055607_login_remember_me_passwordless_codes.sql');
  assert.match(migration, /add column if not exists remember_me boolean not null default false/i);
  assert.match(migration, /passwordless_login_codes/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all on table public\.passwordless_login_codes from public, anon, authenticated/i);
  assert.match(migration, /grant select, insert, update, delete on table public\.passwordless_login_codes to service_role/i);
});
