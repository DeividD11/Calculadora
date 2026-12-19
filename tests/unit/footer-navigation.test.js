import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('private dashboard footer stays compact, semantic and avoids fabricated commercial controls', async () => {
  const html = await read('../../index.html');
  const css = await read('../../src/styles/footer.css');
  const main = await read('../../src/main.js');
  const footer = html.match(/<footer class="app-footer"[\s\S]*?<\/footer>/)?.[0] || '';
  assert.match(html, /<footer class="app-footer" aria-label="Pie de página de Calculadora">/);
  assert.match(html, /<nav class="app-footer-nav" aria-label="Enlaces del pie de página">/);
  assert.match(html, /data-legal-link="terms" target="_self"/);
  assert.match(html, /data-legal-link="privacy" target="_self"/);
  assert.match(html, /data-view="privacy"[^>]*>Mis datos<\/a>/);
  assert.match(html, /id="footer-year"/);
  assert.match(main, /footerYear\.textContent = String\(new Date\(\)\.getFullYear\(\)\)/);
  assert.match(css, /background:var\(--surface-raised\)/);
  assert.match(css, /@media\(max-width:700px\)/);
  assert.doesNotMatch(footer, /newsletter|Suscribirse|Visa|Mastercard|Instagram|LinkedIn/i);
});

test('footer legal navigation preserves the current view and only restores an account modal that was open', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const html = await read('../../index.html');
  assert.match(html, /class="app-footer-nav"[\s\S]*?data-legal-link="terms"/);
  assert.match(controller, /prepareLegalNavigation\(event, link\)[\s\S]*?searchParams\.set\('view', this\.activeView/);
  assert.match(controller, /if \(accountModal\?\.open\) \{[\s\S]*?searchParams\.set\('restore', 'account-modal'\)/);
  assert.match(controller, /else \{[\s\S]*?destination\.searchParams\.delete\('restore'\)/);
  assert.match(controller, /sessionStorage\.setItem\('calculadora-legal-return-url', returnUrl\.href\)/);
});

test('sticky topbar does not translate off-screen during scroll and scroll updates are animation-frame throttled', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const styles = await read('../../src/styles/navigation.css');
  const layout = await read('../../src/styles/layout.css');
  assert.match(controller, /initializeTopbarBehavior\(\)[\s\S]*?window\.requestAnimationFrame/);
  assert.match(controller, /topbar\.classList\.toggle\('is-scrolled', currentY > 4\)/);
  assert.doesNotMatch(controller, /is-hidden-by-scroll/);
  assert.doesNotMatch(styles, /topbar\.is-hidden-by-scroll\s*\{/);
  assert.match(layout, /\.topbar\{[^}]*position:sticky;top:0/);
});

test('collapsed sidebar keeps its brand centered while the collapse control no longer pushes it sideways', async () => {
  const styles = await read('../../src/styles/navigation.css');
  assert.match(styles, /body\.sidebar-collapsed \.sidebar-head \.brand\{[^}]*justify-self:center;[^}]*margin-inline:auto/);
  assert.match(styles, /body\.sidebar-collapsed \.sidebar-collapse-button\{[^}]*position:absolute/);
});

test('footer stylesheet is part of the service-worker shell and cache is bumped', async () => {
  const worker = await read('../../sw.js');
  const main = await read('../../src/styles/main.css');
  assert.match(worker, /calculadora-static-v37/);
  assert.match(worker, /\.\/src\/styles\/footer\.css/);
  assert.match(main, /@import '\.\/footer\.css';/);
});
