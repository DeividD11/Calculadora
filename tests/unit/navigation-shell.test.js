import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('sidebar uses semantic links, grouped navigation, clear active state and persisted accordion/collapse preferences', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const styles = await read('../../src/styles/navigation.css');
  assert.match(html, /<nav class="primary-nav" aria-label="Navegación principal">/);
  assert.match(html, /<a class="nav-item is-active" href="\.\/index\.html\?view=calculator"[^>]*aria-current="page"/);
  assert.match(html, /data-nav-group="calculo"/);
  assert.match(html, /data-nav-group="analisis"/);
  assert.match(html, /data-nav-group="organizacion"/);
  assert.match(html, /title="Modo gráfico"/);
  assert.match(html, /sidebar-settings-link/);
  assert.match(html, /Centro de ayuda y documentación[^>]*target=\"_blank\"|target=\"_blank\"[^>]*Centro de ayuda y documentación/);
  assert.match(controller, /calculadora-sidebar-collapsed/);
  assert.match(controller, /calculadora-sidebar-groups/);
  assert.match(controller, /setNavigationGroup\(activeNavGroup, true\)/);
  assert.match(styles, /body\.sidebar-collapsed \.nav-item:hover::after/);
  assert.match(styles, /body\.sidebar-collapsed \.sidebar-help-link/);
  assert.match(styles, /body\.sidebar-collapsed \.nav-group-items\[hidden\]\{display:grid!important\}/);
  assert.match(styles, /body\.sidebar-collapsed \.sidebar-help-link\[title\]:hover::after/);
  const scopedStart = styles.indexOf('/* El estado contraído es exclusivamente de escritorio.');
  const desktopRulesStart = styles.indexOf('@media(min-width:961px){', scopedStart);
  const tabletRulesStart = styles.indexOf('@media(max-width:960px)', desktopRulesStart);
  assert.ok(scopedStart >= 0 && desktopRulesStart > scopedStart && tabletRulesStart > desktopRulesStart);
  assert.doesNotMatch(styles.slice(scopedStart, desktopRulesStart), /body\.sidebar-collapsed \.sidebar-head/);
  assert.match(styles.slice(desktopRulesStart, tabletRulesStart), /body\.sidebar-collapsed \.sidebar-head \.brand\{[^}]*overflow:hidden/);
});

test('sidebar drawer works through tablet widths and preserves scroll while open', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const styles = await read('../../src/styles/navigation.css');
  assert.match(html, /id="mobile-menu"[^>]*aria-controls="primary-sidebar"[^>]*aria-expanded="false"/);
  assert.match(html, /id="sidebar-backdrop"[^>]*hidden/);
  assert.match(controller, /window\.innerWidth > 960/);
  assert.match(styles, /@media\(max-width:960px\)/);
  assert.match(styles, /body\.menu-open \.sidebar\{transform:translateX\(0\)\}/);
  assert.match(styles, /\.mode-switch:not\(\[hidden\]\)\{display:flex!important/);
  assert.match(styles, /\.mode-switch\[hidden\]\{display:none!important\}/);
  assert.match(controller, /root\.style\.overscrollBehavior = 'none'/);
  assert.match(controller, /control\.tagName === 'A'[\s\S]*?this\.navigate\(control\.dataset\.view\)/);
});

test('topbar provides breadcrumbs, quick create, notifications, account menu and a Ctrl/Cmd+K command palette', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const styles = await read('../../src/styles/navigation.css');
  assert.match(html, /<nav class="breadcrumbs" aria-label="Ruta de navegación"/);
  assert.match(html, /id="quick-create-menu"/);
  assert.match(html, /data-quick-create="project"/);
  assert.match(html, /id="notifications-menu"/);
  assert.match(html, /id="notifications-mark-read"/);
  assert.match(html, /id="user-menu"/);
  assert.match(html, /data-user-menu-action="logout"/);
  assert.match(html, /id="global-search-modal"/);
  assert.match(controller, /event\.ctrlKey \|\| event\.metaKey\) && event\.key\.toLowerCase\(\) === 'k'/);
  assert.match(controller, /markNotificationsRead\(\)/);
  assert.match(styles, /\.topbar\{height:64px/);
  assert.match(styles, /\.button-danger-soft\.button-small/);
});

test('global search indexes pages, actions, local records, favorites and projects', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(controller, /this\.history\.entries\.slice\(0, 120\)/);
  assert.match(controller, /this\.favorites\.slice\(0, 80\)/);
  assert.match(controller, /this\.projectModel\?\.projects/);
  assert.match(controller, /dataset\.commandType === 'record'[\s\S]*?handleRecordAction/);
  assert.match(controller, /dataset\.commandType === 'project'[\s\S]*?projectModel\.select/);
});

test('legal documents stay in the same tab and restore the previous account registration or login state', async () => {
  const html = await read('../../index.html');
  const terms = await read('../../terms.html');
  const privacy = await read('../../privacy-policy.html');
  const navigation = await read('../../src/utils/legal-navigation.js');
  const main = await read('../../src/main.js');
  assert.match(html, /data-legal-link="terms" target="_self"/);
  assert.match(html, /data-legal-link="privacy" target="_self"/);
  assert.match(terms, /data-legal-return target="_self"/);
  assert.match(privacy, /data-legal-return target="_self"/);
  assert.match(navigation, /history\.go\(-hops\)/);
  assert.match(navigation, /auth-tab=register/);
  assert.match(main, /query\.get\('auth-tab'\) === 'register'[\s\S]*?switchAuthMode\('register'\)/);
  assert.match(main, /controller\.navigate\(requestedView, \{ syncUrl: false \}\)/);
});

test('the loading screen receives the selected theme before styles render and offline cache includes the new shell assets', async () => {
  const html = await read('../../index.html');
  const init = await read('../../src/utils/theme-init.js');
  const variables = await read('../../src/styles/variables.css');
  const records = await read('../../src/styles/records.css');
  const worker = await read('../../sw.js');
  assert.ok(html.indexOf('theme-init.js') < html.indexOf('styles/main.css'));
  assert.match(init, /calculadora-theme/);
  assert.match(init, /root\.dataset\.theme = actual/);
  assert.match(init, /themeColor\.setAttribute\('content'/);
  assert.match(init, /dataset\.themeBooting = 'true'/);
  assert.match(variables, /:root\[data-theme="dark"\]/);
  assert.match(records, /\.app-loading\{[^}]*background:var\(--app-bg/);
  assert.match(worker, /calculadora-static-v36/);
  assert.match(worker, /\.\/src\/utils\/theme-init\.js/);
  assert.match(worker, /\.\/src\/styles\/navigation\.css/);
  assert.match(html, /rel="modulepreload" href="\.\/src\/main\.js"/);
  assert.match(html, /name="color-scheme" content="light dark"/);
});

test('avatar zoom and drag update the visible crop and are applied to the final canvas export', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const styles = await read('../../src/styles/records.css');
  assert.match(html, /id="profile-avatar-zoom" class="profile-avatar-zoom" type="range"/);
  assert.match(controller, /profile-avatar-preview'[\s\S]*?pointerdown/);
  assert.match(controller, /moveAvatarCropDrag\(event\)/);
  assert.match(controller, /updateAvatarCropPreview\(\)/);
  assert.match(controller, /createAvatarCrop\(this\.pendingAvatarFile, this\.profileAvatarZoom, this\.profileAvatarOffsetX, this\.profileAvatarOffsetY\)/);
  assert.match(controller, /const cropOffsetX = Math\.max\(-maxOffsetX, Math\.min\(maxOffsetX, offsetX \* 512\)\)/);
  assert.match(styles, /\.profile-avatar-crop\.is-dragging\{cursor:grabbing/);
  assert.match(styles, /\.profile-avatar-zoom::-webkit-slider-thumb/);
});

test('profile bio, password meter, TOTP spacing and destructive soft buttons have explicit theme-aware styling', async () => {
  const html = await read('../../index.html');
  const styles = await read('../../src/styles/records.css');
  const nav = await read('../../src/styles/navigation.css');
  assert.match(html, /id="profile-bio"/);
  assert.match(styles, /#profile-bio:focus/);
  assert.match(styles, /#password-strength-meter::-webkit-meter-optimum-value/);
  assert.match(styles, /\.totp-password-step\{display:grid;gap:12px/);
  assert.match(nav, /\.button-danger-soft\{[^}]*background:color-mix\(in srgb,var\(--danger\)/);
  assert.match(nav, /\.button-danger-soft\.button-small/);
});

test('each password input has exactly one reveal control', async () => {
  const html = await read('../../index.html');
  const inputs = [...html.matchAll(/<input\b(?=[^>]*type="password")(?=[^>]*id="([^"]+)")[^>]*>/g)].map((match) => match[1]);
  assert.ok(inputs.length >= 8);
  for (const id of inputs) {
    if (id === 'auth-password') {
      assert.equal((html.match(/id="auth-password-toggle"/g) || []).length, 1);
    } else {
      assert.equal((html.match(new RegExp(`data-toggle-password="${id}"`, 'g')) || []).length, 1, `${id} must have one reveal control`);
    }
  }
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(controller, /document\.addEventListener\('click', \(event\) => \{[\s\S]*?data-toggle-password/);
});

test('mass session revocation excludes and verifies the authenticated current session', async () => {
  const endpoint = await read('../../supabase/functions/account-security/index.ts');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(endpoint, /body\.action === 'revoke-other-sessions'[\s\S]*?eq\('id', identity\.sessionId\)[\s\S]*?is\('revoked_at', null\)\.gt\('expires_at', now\)/);
  assert.match(endpoint, /\.neq\('id', identity\.sessionId\)\.is\('revoked_at', null\)\.select\('id'\)/);
  assert.match(endpoint, /currentSessionPreserved: true, otherSessionsRemaining: 0/);
  assert.match(endpoint, /const \{ data: remaining/);
  assert.match(controller, /result\.currentSessionPreserved !== true/);
  assert.match(controller, /result\.otherSessionsRemaining\) !== 0/);
});
