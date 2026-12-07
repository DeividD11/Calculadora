import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('mode switch is visible only on calculator view', async () => {
  const view = await read('../../src/views/CalculatorView.js');
  const html = await read('../../index.html');
  assert.match(html, /id="mode-switch"/);
  assert.match(view, /#mode-switch'\)\.hidden = !calculatorActive/);
  assert.match(view, /topbar-without-mode/);
  assert.match((await read('../../src/styles/responsive.css')), /topbar\.topbar-without-mode\{min-height:66px/);
});

test('mobile brand is a keyboard-accessible button that navigates to calculator and returns to the top', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const css = await read('../../src/styles/layout.css');
  assert.match(html, /<button class="mobile-brand" id="mobile-brand" type="button"/);
  assert.match(controller, /#mobile-brand'\)\.addEventListener\('click',[\s\S]*?this\.navigate\('calculator'\)[\s\S]*?window\.scrollTo\(\{\s*top:\s*0/);
  assert.match(css, /\.brand-mark svg\{[^}]*display:block;[^}]*stroke-linejoin:round/);
  assert.match(html, /<svg viewBox="0 0 24 24"[^>]*aria-hidden="true"[^>]*><path d="M18 5H6l8 7-8 7h12"\/>/);
});

test('mobile sidebar has a dismissible backdrop and closes on Escape', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const responsive = await read('../../src/styles/responsive.css');
  assert.match(html, /id="primary-sidebar"/);
  assert.match(html, /id="sidebar-backdrop"[^>]*aria-label="Cerrar navegación"[^>]*hidden/);
  assert.match(controller, /#sidebar-backdrop'\)\.addEventListener\('click', \(\) => this\.setSidebarOpen\(false\)\)/);
  assert.match(controller, /event\.key === 'Escape' && document\.body\.classList\.contains\('menu-open'\)/);
  assert.match(responsive, /body\.menu-open \.sidebar-backdrop\{opacity:1;pointer-events:auto\}/);
});

test('opening mobile sidebar locks body scroll and closing restores the previous scroll position', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(controller, /setSidebarOpen\(open\)[\s\S]*?body\.style\.position = 'fixed'/);
  assert.match(controller, /body\.style\.overscrollBehavior = 'none'/);
  assert.match(controller, /window\.scrollTo\(0, state\.scrollY\)/);
  assert.match(controller, /rootScrollBehavior: root\.style\.scrollBehavior/);
  assert.match(controller, /window\.addEventListener\('resize',[\s\S]*?this\.setSidebarOpen\(false\)/);
});

test('discard button starts hidden and restores persisted preference and profile values', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(html, /id="discard-settings" hidden/);
  assert.match(html, /<button(?=[^>]*id="discard-settings")(?=[^>]*type="button")[^>]*hidden>/);
  assert.match(controller, /captureSettingsBaseline\(scope = 'all'\)/);
  assert.match(controller, /hasSettingsChanges\(\)[\s\S]*?this\.settingsBaseline\.some/);
  assert.match(controller, /discardSettingsChanges\(\)[\s\S]*?this\.view\.renderSettings\(this\.preferences\.value\)[\s\S]*?this\.view\.renderProfileSettings\(this\.user\.value\)/);
  assert.match(controller, /button\.hidden = !changed/);
});

test('email change links open an explicit confirmation dialog instead of consuming the token on page load', async () => {
  const main = await read('../../src/main.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const html = await read('../../index.html');
  assert.match(main, /controller\.promptEmailChangeConfirmation\(emailChangeToken\)/);
  assert.doesNotMatch(main, /controller\.confirmEmailChange\(emailChangeToken\)/);
  assert.match(controller, /promptEmailChangeConfirmation\(token\)/);
  assert.match(html, /id="email-change-confirm"/);
  assert.match(html, /id="email-change-confirm-status"/);
  assert.match(html, /id="email-change-cancel"/);
});

test('service worker cache version is bumped so installed clients refresh the changed UI', async () => {
  const worker = await read('../../sw.js');
  assert.match(worker, /calculadora-static-v5/);
});

test('HTML ids remain unique across Preferences and email confirmation dialog', async () => {
  const html = await read('../../index.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'index.html must not contain duplicate ids');
});
