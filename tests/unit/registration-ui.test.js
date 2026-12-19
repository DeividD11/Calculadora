import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('el registro solicita nombre, correo, contraseña segura y consentimiento legal sin duplicar contraseña', async () => {
  const html = await read('index.html');
  const form = html.match(/<form class="auth-form" id="auth-form"[\s\S]*?<\/form>/)?.[0] || '';
  assert.ok(form);
  assert.match(form, /id="auth-name"[^>]*autocomplete="name"/);
  assert.match(form, /id="auth-email"[^>]*type="email"[^>]*autocomplete="username"/);
  const controller = await read('src/controllers/CalculatorController.js');
  assert.match(controller, /email\.autocomplete = registering \? 'email' : 'username'/);
  assert.match(form, /id="auth-password"[^>]*type="password"[^>]*autocomplete="current-password"/);
  assert.match(form, /id="auth-password-toggle"/);
  assert.match(form, /data-password-rule="length"/);
  assert.match(form, /data-password-rule="uppercase"/);
  assert.match(form, /data-password-rule="lowercase"/);
  assert.match(form, /data-password-rule="number"/);
  assert.match(form, /data-password-rule="symbol"/);
  assert.match(form, /id="auth-terms"[^>]*type="checkbox"[^>]*required/);
  assert.match(form, /href="\.\/terms\.html(?:\?restore=account-modal)?"/);
  assert.match(form, /href="\.\/privacy-policy\.html(?:\?restore=account-modal)?"/);
  assert.doesNotMatch(form, /confirm-password-wrap|auth-confirm-password/);
  assert.match(form, /id="auth-website"[^>]*tabindex="-1"/);
  assert.match(form, /id="auth-submit-spinner"/);
  assert.match(form, /id="auth-email-error"[^>]*role="alert"/);
  assert.match(form, /id="auth-password-error"[^>]*role="alert"/);
});

test('la validación en tiempo real refleja reglas de contraseña y estados accesibles', async () => {
  const controller = await read('src/controllers/CalculatorController.js');
  const css = await read('src/styles/auth.css');
  assert.match(controller, /authPasswordRequirements\(password\)/);
  assert.match(controller, /updatePasswordRequirements\(\)/);
  assert.match(controller, /setAuthFieldError\(id, message\)/);
  assert.match(controller, /aria-invalid/);
  assert.match(controller, /toggleAuthPasswordVisibility\(\)/);
  assert.match(controller, /auth\.register\(email, password, payload\.displayName, payload\)/);
  assert.match(css, /\.auth-honeypot/);
  assert.match(css, /\.auth-submit-spinner/);
  assert.match(css, /\.auth-consent/);
});

test('los documentos legales están incluidos en el sitio estático', async () => {
  const [terms, privacy, build, worker] = await Promise.all([
    read('terms.html'), read('privacy-policy.html'), read('scripts/build.mjs'), read('sw.js'),
  ]);
  assert.match(terms, /Términos de servicio/);
  assert.match(privacy, /Política de privacidad/);
  assert.match(build, /'terms\.html', 'privacy-policy\.html'/);
  assert.match(worker, /'\.\/terms\.html', '\.\/privacy-policy\.html'/);
});
