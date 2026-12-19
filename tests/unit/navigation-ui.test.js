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
  const navigation = await read('../../src/styles/navigation.css');
  assert.match(navigation, /\.topbar\.topbar-without-mode\{height:auto;min-height:100px/);
});

test('mobile brand is a keyboard-accessible button that navigates to calculator and returns to the top', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const css = await read('../../src/styles/layout.css');
  assert.match(html, /<a class="mobile-brand" id="mobile-brand" href="\.\/index\.html\?view=calculator" data-view="calculator"/);
  assert.match(controller, /if \(control\.id === 'mobile-brand'\) \{[\s\S]*?window\.scrollTo\(\{\s*top:\s*0/);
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
<<<<<<< HEAD
  assert.match(worker, /calculadora-static-v6/);
=======
  assert.match(worker, /calculadora-static-v35/);
  assert.match(worker, /MathTemplateModel\.js/);
  assert.match(worker, /MathTemplateService\.js/);
  assert.match(worker, /MathTemplateView\.js/);
  assert.match(worker, /SolverModel\.js/);
  assert.match(worker, /MathSolverService\.js/);
  assert.match(worker, /SolverView\.js/);
  assert.match(worker, /templates\.css/);
  assert.match(worker, /solver\.css/);
  assert.match(worker, /FinanceModel\.js/);
  assert.match(worker, /FinanceService\.js/);
  assert.match(worker, /FinanceView\.js/);
  assert.match(worker, /finances\.css/);
  assert.match(worker, /ConversionModel\.js/);
  assert.match(worker, /UnitConversionService\.js/);
  assert.match(worker, /conversions\.css/);
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
});

test('HTML ids remain unique across Preferences and email confirmation dialog', async () => {
  const html = await read('../../index.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'index.html must not contain duplicate ids');
});


<<<<<<< HEAD
test('mobile calculator hides the keyboard hint and keeps the expression field off the virtual keyboard', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const responsive = await read('../../src/styles/responsive.css');
  assert.match(html, /id="expression-input"[^>]*inputmode="none"[^>]*readonly/);
  assert.match(responsive, /@media\(max-width:700px\)[^]*?\.keyboard-hint\{display:none!important\}/);
  assert.match(responsive, /@media\(pointer:coarse\)\{\.keyboard-hint\{display:none!important\}/);
  assert.match(controller, /input\.readOnly = mobile/);
  assert.match(controller, /Usa las teclas de la calculadora para introducir la operación/);
  assert.match(controller, /expressionInput\.addEventListener\('focus',[\s\S]*?expressionInput\.blur\(\)/);
  assert.match(controller, /addEventListener\('pageshow',[\s\S]*?suppressMobileExpressionFocus/);
  assert.match(controller, /addEventListener\('visibilitychange',[\s\S]*?suppressMobileExpressionFocus/);
  assert.doesNotMatch(controller, /expression\.focus\(/);
});


=======
test('expression input remains editable on mobile and desktop and preserves selection for keypad edits', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const responsive = await read('../../src/styles/responsive.css');
  assert.match(html, /id="expression-input"[^>]*inputmode="text"/);
  assert.doesNotMatch(html.match(/<input[^>]*id="expression-input"[^>]*>/)?.[0] || '', /\sreadonly(?:\s|>)/);
  assert.match(responsive, /@media\(max-width:700px\)[^]*?\.keyboard-hint\{display:none!important\}/);
  assert.match(responsive, /@media\(pointer:coarse\)\{\.keyboard-hint\{display:none!important\}/);
  assert.match(controller, /input\.readOnly = false/);
  assert.match(controller, /rememberExpressionSelection\(\)/);
  assert.match(controller, /this\.expressionSelection/);
  assert.match(controller, /Puedes editar la operación directamente o usar las teclas de la calculadora/);
  assert.doesNotMatch(controller, /expressionInput\.addEventListener\('focus',[\s\S]*?expressionInput\.blur\(\)/);
  assert.doesNotMatch(controller, /this\.view\.expression\.focus\(/);
});

>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
test('expression input formats thousands and always scrolls to the newest end of the expression', async () => {
  const view = await read('../../src/views/CalculatorView.js');
  const formatter = await read('../../src/utils/format.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(view, /formatExpression\(model\.expression\.value\)/);
  assert.match(view, /this\.expression\.scrollLeft = this\.expression\.scrollWidth/);
  assert.match(formatter, /expressionRawPositionToDisplay/);
  assert.match(controller, /expressionDisplayPositionToRaw/);
  assert.doesNotMatch(controller, /this\.view\.expression\.focus\(/);
});
<<<<<<< HEAD
=======


test('mobile sidebar close control dismisses the drawer and returns keyboard focus to its opener', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const navCss = await read('../../src/styles/navigation.css');
  assert.match(controller, /toggleSidebarCollapsed\(\)[\s\S]*?window\.innerWidth <= 960[\s\S]*?this\.setSidebarOpen\(false\)[\s\S]*?mobile-menu.*?focus/);
  assert.match(controller, /const mobileDrawer = window\.innerWidth <= 960/);
  assert.match(controller, /this\.updateSidebarCollapseControl\(\);[\s\S]*?return;[\s\S]*?const state = this\.sidebarScrollLock/);
  assert.match(navCss, /body\.menu-open \.sidebar-collapse-button\{display:grid!important/);
});

test('mobile topbar keeps enough height without the calculator mode switch and centers the global search glyph', async () => {
  const navCss = await read('../../src/styles/navigation.css');
  assert.match(navCss, /\.topbar\.topbar-without-mode\{height:auto;min-height:100px/);
  assert.match(navCss, /\.topbar\.topbar-without-mode \.topbar-actions\{display:flex;align-items:center/);
  assert.match(navCss, /\.global-search-trigger>span:first-child\{display:inline-grid;place-items:center/);
  assert.match(navCss, /@media\(max-width:480px\)[\s\S]*?\.topbar\.topbar-without-mode\{min-height:100px/);
});
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
