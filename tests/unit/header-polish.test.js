import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('header has an accessible skip link and three zones without duplicating sidebar navigation', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/navigation.css');
  assert.match(html, /class="skip-link" href="#main-content"/);
  assert.match(html, /<main class="main-content" id="main-content" tabindex="-1" aria-label="Contenido principal de Calculadora">/);
  assert.match(html, /<header class="topbar">[\s\S]*?class="topbar-leading"[\s\S]*?class="topbar-center"[\s\S]*?class="topbar-actions"/);
  assert.match(html, /<nav class="breadcrumbs" aria-label="Ruta de navegación">/);
  assert.match(html, /<a class="brand" href="\.\/index\.html\?view=calculator" data-view="calculator"/);
  assert.match(css, /grid-template-areas:"leading center actions"/);
  assert.match(css, /\.topbar\.is-scrolled\{/);
});

test('mobile brand is a real home link and the header keeps keyboard semantics', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(html, /<a class="mobile-brand" id="mobile-brand" href="\.\/index\.html\?view=calculator" data-view="calculator"/);
  assert.match(controller, /control\.id === 'mobile-brand'[\s\S]*?window\.scrollTo\(\{ top: 0/);
  assert.match(controller, /event\.metaKey \|\| event\.ctrlKey \|\| event\.shiftKey \|\| event\.altKey/);
  assert.match(controller, /initializeTopbarBehavior\(\)/);
  assert.match(controller, /window\.requestAnimationFrame/);
  assert.doesNotMatch(controller, /is-hidden-by-scroll/);
});

test('collapsed sidebar cannot create horizontal scrollbars and brand/status stay centered', async () => {
  const css = await read('../../src/styles/navigation.css');
  assert.match(css, /\.primary-nav\{[^}]*overflow-x:hidden/);
  assert.match(css, /body\.sidebar-collapsed \.sidebar-head \.brand\{[^}]*display:grid;[^}]*place-items:center/);
  assert.match(css, /body\.sidebar-collapsed \.local-status\{[^}]*justify-content:center/);
  assert.match(css, /body\.sidebar-collapsed \.nav-item:hover::after[^}]*content:none/);
});

test('create and account summaries use one vertically centered icon each', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/navigation.css');
  const create = html.match(/<summary class="button button-primary">([\s\S]*?)<\/summary>/)?.[1] || '';
  const user = html.match(/<summary aria-label="Abrir menú de usuario"[^>]*>([\s\S]*?)<\/summary>/)?.[1] || '';
  assert.match(create, /class="quick-create-icon"/);
  assert.doesNotMatch(create, /⌄|quick-create-caret/);
  assert.match(user, /class="user-menu-chevron"/);
  assert.doesNotMatch(user, /⌄/);
  assert.match(css, /\.quick-create-icon\{[^}]*place-items:center;[^}]*align-self:center;/);
  assert.match(css, /\.user-menu>summary\{align-items:center;line-height:1/);
  assert.match(css, /\.user-menu-chevron\{[^}]*border-right:[^}]*border-bottom:/);
});

test('session and workspace status colors follow authenticated state', async () => {
  const html = await read('../../index.html');
  const view = await read('../../src/views/CalculatorView.js');
  const css = await read('../../src/styles/navigation.css');
  assert.match(html, /class="workspace-status is-guest"[^>]*id="workspace-status"/);
  assert.match(html, /id="local-status"[^>]*data-session-state="guest"/);
  assert.match(view, /const signedIn = Boolean\(user\?\.id\)/);
  assert.match(view, /localStatus\.dataset\.sessionState = sessionState/);
  assert.match(view, /workspaceStatus\.classList\.toggle\('is-signed-in', signedIn\)/);
  assert.match(css, /\.local-status\[data-session-state="signed-in"\] \.status-dot\{background:var\(--success\)/);
  assert.match(css, /\.local-status\[data-session-state="guest"\] \.status-dot\{background:var\(--danger\)/);
  assert.match(css, /\.workspace-status\.is-signed-in\{color:var\(--success\)\}/);
  assert.match(css, /\.workspace-status\.is-guest\{color:var\(--danger\)\}/);
});

test('mobile popovers are viewport anchored and remain within safe horizontal bounds', async () => {
  const css = await read('../../src/styles/navigation.css');
  assert.match(css, /@media\(max-width:700px\)\{[\s\S]*?\.topbar-popover\{position:fixed/);
  assert.match(css, /right:max\(12px,env\(safe-area-inset-right\)\)/);
  assert.match(css, /left:auto/);
  assert.match(css, /max-width:calc\(100vw - 24px\)/);
  assert.match(css, /max-height:min\(62dvh,460px\)/);
});

test('remember session and legal consent controls use themed card styling', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/navigation.css');
  assert.match(html, /class="auth-remember"/);
  assert.match(html, /class="auth-consent"/);
  assert.match(css, /\.auth-remember\{[^}]*background:var\(--surface-raised\)/);
  assert.match(css, /\.auth-remember:focus-within\{/);
  assert.match(css, /\.auth-consent-wrap:not\(\[hidden\]\)\{[^}]*background:var\(--surface-raised\)/);
});
