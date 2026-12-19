import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');

test('el perfil contiene datos personales, contacto privado, identificadores bloqueados y preferencias', async () => {
  const html = await read('index.html');
  const view = await read('src/views/CalculatorView.js');
  const model = await read('src/models/UserModel.js');
  const service = await read('src/services/ProfileService.js');
  for (const id of [
    'profile-avatar-file','profile-avatar-zoom','profile-remove-avatar','profile-first-name','profile-last-name',
    'profile-account-id','profile-username','profile-bio','profile-job-title','profile-company','profile-website-url',
    'profile-social-url','profile-email','profile-new-email','email-change-current-password','profile-phone-country-code',
    'profile-phone-number','profile-country','profile-city','profile-address','profile-timezone','profile-language',
    'theme-select','pref-email-security','pref-email-account-activity','pref-email-product-updates',
    'pref-push-security','pref-sms-security','save-notification-preferences','profile-export-data','profile-delete-account',
  ]) assert.match(html, new RegExp(`id="${id}"`), `Falta el control ${id}`);
  assert.match(html, /id="profile-email"[^>]*disabled[^>]*readonly/);
  assert.match(html, /id="profile-account-id"[^>]*readonly[^>]*disabled/);
  assert.match(html, /id="profile-bio"[^>]*maxlength="240"/);
  assert.match(view, /'profile-account-id': user\.id/);
  assert.match(view, /'profile-first-name': user\.firstName/);
  assert.match(model, /firstName:/);
  assert.match(model, /phoneVerifiedAt:/);
  assert.match(service, /notifications-update/);
  assert.match(service, /avatar-upload/);
  assert.match(view, /profile-avatar-zoom'\)\.disabled = true/);
});

test('cambio de correo y contraseña exigen reautenticación y confirmación del nuevo correo', async () => {
  const controller = await read('src/controllers/CalculatorController.js');
  const backend = await read('supabase/functions/account-security/index.ts');
  const service = await read('src/services/AccountSecurityService.js');
  assert.match(controller, /requestEmailChange\(\)/);
  assert.match(controller, /changePassword\(\)/);
  assert.match(controller, /updatePasswordStrength\(\)/);
  assert.match(backend, /verifyPassword\(currentPassword/);
  assert.match(backend, /sendEmailChangeVerificationEmail/);
  assert.match(backend, /confirm_email_change/);
  assert.match(backend, /change_password_and_revoke_sessions/);
  assert.match(service, /requestEmailChange\(newEmail, currentPassword\)/);
});

test('TOTP crea desafíos de acceso antes de emitir sesión y administra códigos de respaldo de un solo uso', async () => {
  const login = await read('supabase/functions/login/index.ts');
  const totp = await read('supabase/functions/_shared/totp.ts');
  const security = await read('supabase/functions/account-security/index.ts');
  const auth = await read('src/services/AuthenticationService.js');
  const html = await read('index.html');
  assert.match(login, /if \(await hasActiveTotp\(user\.id\)\)/);
  assert.match(login, /verify-totp-login/);
  assert.match(totp, /AES-GCM/);
  assert.match(totp, /HMAC', key, message/);
  assert.match(totp, /MAX_CHALLENGE_ATTEMPTS = 5/);
  assert.match(totp, /used_at/);
  assert.match(security, /totp-begin/);
  assert.match(security, /totp-confirm/);
  assert.match(security, /totp-disable/);
  assert.match(security, /generateBackupCodes\(10\)/);
  assert.match(auth, /verifyTwoFactorLogin/);
  assert.match(totp, /APP_TOTP_ENCRYPTION_KEY/);
  assert.match(html, /id="totp-backup-download"/);
  assert.match(html, /Passkeys[\s\S]*No están habilitadas/);
});

test('las sesiones muestran el dispositivo sin guardar IP exacta y permiten revocar otros dispositivos', async () => {
  const sessions = await read('supabase/functions/_shared/sessions.ts');
  const security = await read('supabase/functions/account-security/index.ts');
  const controller = await read('src/controllers/CalculatorController.js');
  assert.match(sessions, /user_agent:/);
  assert.match(sessions, /ip_country:/);
  assert.doesNotMatch(sessions, /cf-connecting-ip|x-forwarded-for/);
  assert.match(security, /function describeDevice/);
  assert.match(security, /revoke-other-sessions/);
  assert.match(security, /revoke-session/);
  assert.match(controller, /Cerrar sesión en este dispositivo/);
  assert.match(controller, /Cerrar todas las demás sesiones/);
});

test('los cambios no guardados, la pantalla de inicio y la navegación legal conservan el contexto', async () => {
  const controller = await read('src/controllers/CalculatorController.js');
  const main = await read('src/main.js');
  const loading = await read('src/utils/app-loading.js');
  const navigation = await read('src/utils/legal-navigation.js');
  const theme = await read('src/utils/legal-theme.js');
  const terms = await read('terms.html');
  const privacy = await read('privacy-policy.html');
  const worker = await read('sw.js');
  assert.match(controller, /beforeunload/);
  assert.match(controller, /requestProfileConfirmation/);
  assert.doesNotMatch(controller, /window\.(prompt|confirm|alert)\s*\(/);
  assert.match(main, /showAppLoading|hideAppLoading/);
  assert.match(main, /restore.*account-modal/);
  assert.match(loading, /app-loading/);
  assert.match(navigation, /history\.go\(-hops\)/);
  assert.match(navigation, /data-legal-cross-link/);
  assert.match(theme, /calculadora-theme/);
  const format = await read('src/utils/format.js');
  assert.match(format, /calculadora-locale/);
  assert.match(format, /calculadora-timezone/);
  assert.match(terms, /legal-navigation\.js/);
  assert.match(privacy, /legal-navigation\.js/);
  assert.match(worker, /calculadora-static-v36/);
  assert.match(worker, /legal-navigation\.js/);
});

test('al modificar el teléfono se elimina cualquier marca de verificación anterior', async () => {
  const profile = await read('supabase/functions/profile/index.ts');
  assert.match(profile, /phone_verified_at: samePhone \? previousPhone\.phone_verified_at : null/);
  assert.match(profile, /PHONE_VERIFICATION_UNAVAILABLE/);
});
