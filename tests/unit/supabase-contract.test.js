import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const expectedFunctions = [
  'register',
  'login',
  'logout',
  'session',
  'password-recovery',
  'password-reset',
  'cloud-data',
  'profile',
  'account-security',
];

test('password recovery uses the exact production GitHub Pages URL', async () => {
  const email = await read('../../supabase/functions/_shared/email.ts');
  assert.match(email, /DEFAULT_APP_PUBLIC_URL\s*=\s*'https:\/\/deividd11\.github\.io\/Calculadora\/'/);
  assert.match(email, /PRODUCTION_ORIGIN\s*=\s*'https:\/\/deividd11\.github\.io'/);
  assert.match(email, /PRODUCTION_PATH\s*=\s*'\/Calculadora\/'/);
  assert.match(email, /Deno\.env\.get\('RESEND_API_KEY'\)/);
  assert.match(email, /Deno\.env\.get\('MAIL_FROM'\)/);
  assert.match(email, /resetUrl\.searchParams\.set\('reset', token\)/);
  assert.match(email, /if\s*\(!response\.ok\)/);
});

test('CORS allows localhost and loopback on any port, but not arbitrary origins', async () => {
  const corsSource = await read('../../supabase/functions/_shared/cors.ts');
  const executableCors = corsSource.replaceAll('export function ', 'function ');
  const factory = new Function('Deno', `${executableCors}\nreturn { isLocalDevelopmentOrigin, originAllowed, corsHeaders };`);
  const cors = factory({ env: { get: () => '' } });
  const requestFor = (origin) => new Request('https://project.supabase.co/functions/v1/register', { headers: { Origin: origin } });

  for (const origin of [
    'http://localhost:1001',
    'http://localhost:23456',
    'http://127.0.0.1:4173',
    'http://127.0.0.2:65000',
    'http://[::1]:3000',
    'http://app.localhost:8080',
  ]) {
    assert.equal(cors.isLocalDevelopmentOrigin(origin), true, `${origin} should be allowed`);
    assert.equal(cors.originAllowed(requestFor(origin)), true, `${origin} should pass CORS`);
    assert.equal(cors.corsHeaders(requestFor(origin))['Access-Control-Allow-Origin'], origin);
  }

  for (const origin of [
    'https://localhost:3000',
    'http://localhost.example.com:3000',
    'http://192.168.1.10:3000',
    'http://localhost:3000/path',
    'https://deividd11.github.io.evil.example',
  ]) {
    assert.equal(cors.originAllowed(requestFor(origin)), false, `${origin} must be rejected`);
    assert.equal(cors.corsHeaders(requestFor(origin))['Access-Control-Allow-Origin'], undefined);
  }

  assert.equal(cors.originAllowed(requestFor('https://deividd11.github.io')), true);
  assert.doesNotMatch(corsSource, /localhost:\d+/);
  assert.doesNotMatch(corsSource, /Access-Control-Allow-Origin['"]?\s*:\s*['"]\*['"]/);
});

test('Edge Function preflight returns a bodyless 204 response', async () => {
  const http = await read('../../supabase/functions/_shared/http.ts');
  assert.match(http, /new Response\(null,\s*\{\s*status:\s*204,\s*headers:\s*corsHeaders\(req\)\s*\}\)/);
  assert.doesNotMatch(http, /new Response\(['"]ok['"],\s*\{\s*status:\s*204/);
});

test('the local Supabase function set and gateway configuration are complete', async () => {
  const config = await read('../../supabase/config.toml');
  const directory = new URL('../../supabase/functions/', import.meta.url);
  const folders = await readdir(directory, { withFileTypes: true });
  const present = folders.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

  for (const name of expectedFunctions) {
    assert.ok(present.includes(name), `Missing Edge Function folder: ${name}`);
    assert.match(config, new RegExp(`\\[functions\\.${name}\\][\\s\\S]*?verify_jwt = false`));
    await read(`../../supabase/functions/${name}/index.ts`);
  }
});

test('all registered remote migration versions are included in the local project', async () => {
  const directory = new URL('../../supabase/migrations/', import.meta.url);
  const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  assert.deepEqual(files, [
    '20261206063741_initial_schema.sql',
    '20261206063743_security_and_functions.sql',
    '20261206063745_indexes_and_constraints.sql',
    '20261206064147_restrict_rls_auto_enable_execution.sql',
    '20261207055433_user_profiles_and_private_avatars.sql',
    '20261207064318_account_email_change_and_password.sql',
  ]);
});


test('profile service and Edge Function protect profile fields and private avatar storage', async () => {
  const html = await read('../../index.html');
  const view = await read('../../src/views/CalculatorView.js');
  const model = await read('../../src/models/UserModel.js');
  const service = await read('../../src/services/ProfileService.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const fn = await read('../../supabase/functions/profile/index.ts');
  const migration = await read('../../supabase/migrations/20261207055433_user_profiles_and_private_avatars.sql');
  const worker = await read('../../sw.js');

  assert.match(html, /id="profile-display-name"/);
  assert.match(html, /id="profile-username"/);
  assert.match(html, /id="profile-avatar-file"/);
  assert.match(html, /id="account-avatar-image"/);
  assert.match(view, /user\?\.username\?\.trim\(\) \|\| user\?\.displayName\?\.trim\(\) \|\| user\?\.email/);
  assert.match(model, /get label\(\)/);
  assert.match(service, /avatar-upload/);
  assert.match(controller, /async saveProfile\(\)/);
  assert.match(controller, /promptEmailChangeConfirmation\(token\)/);
  assert.match(controller, /#email-change-confirm/);
  assert.match(html, /id="email-change-modal"/);
  assert.match(controller, /profileService\.getProfile\(\)/);
  assert.match(fn, /authenticate\(req\)/);
  assert.match(fn, /createSignedUrl/);
  assert.match(fn, /MAX_AVATAR_BYTES = 1_400_000/);
  assert.match(fn, /avatar-upload/);
  assert.match(migration, /public = false/);
  assert.match(migration, /app_users_username_unique/);
  assert.match(worker, /ProfileService\.js/);

  const accountSecurity = await read('../../supabase/functions/account-security/index.ts');
  const emailHelper = await read('../../supabase/functions/_shared/email.ts');
  const securityMigration = await read('../../supabase/migrations/20261207064318_account_email_change_and_password.sql');
  assert.match(accountSecurity, /change_password_and_revoke_sessions/);
  assert.match(accountSecurity, /confirm_email_change/);
  assert.match(accountSecurity, /verifyPassword\(currentPassword/);
  assert.match(accountSecurity, /sendEmailChangeVerificationEmail/);
  assert.match(accountSecurity, /request-email-change/);
  assert.match(accountSecurity, /change-password/);
  assert.match(accountSecurity, /email_change_tokens/);
  assert.doesNotMatch(accountSecurity, /req\.method === 'GET'/);
  assert.match(emailHelper, /confirmationUrl\.searchParams\.set\('email-change', token\)/);
  assert.match(emailHelper, /isLocalDevelopmentOrigin\(requestOrigin\)/);
  assert.match(emailHelper, /new URL\('\/', requestOrigin\)/);
  assert.match(emailHelper, /PRODUCTION_PATH/);
  assert.match(securityMigration, /email_change_tokens/);
  assert.match(securityMigration, /security invoker/i);
  assert.match(securityMigration, /grant execute on function public\.confirm_email_change\(text\) to service_role/i);
});

test('result output does not create a horizontal scrollbar and small mobile topbar wraps mode controls', async () => {
  const calculator = await read('../../src/styles/calculator.css');
  const responsive = await read('../../src/styles/responsive.css');
  assert.match(calculator, /\.result-output\{[^}]*overflow:visible[^}]*white-space:normal/);
  assert.doesNotMatch(calculator, /\.result-output\{[^}]*overflow-x:auto/);
  assert.match(responsive, /@media\(max-width:390px\)[^]*\.topbar\{[^}]*flex-wrap:wrap/);
  assert.match(responsive, /\.mode-switch\{order:2/);
});
