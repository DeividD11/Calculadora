import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

function headOf(html) {
  const match = html.match(/<head>([\s\S]*?)<\/head>/i);
  assert.ok(match, 'document must contain a head element');
  return match[1];
}

test('dashboard head declares privacy-safe indexing, a canonical URL and truthful social metadata', async () => {
  const html = await read('../../index.html');
  const head = headOf(html);
  assert.match(head, /<meta charset="utf-8">/i);
  assert.match(head, /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/);
  assert.match(head, /name="robots" content="noindex, nofollow, noarchive"/);
  assert.match(head, /rel="canonical" href="https:\/\/deividd11\.github\.io\/Calculadora\/"/);
  assert.match(head, /property="og:title"/);
  assert.match(head, /property="og:description"/);
  assert.match(head, /property="og:image"/);
  assert.match(head, /name="twitter:card" content="summary_large_image"/);
  assert.match(head, /rel="preconnect" href="https:\/\/pelanbadatwmwsutssjh\.supabase\.co"/);
  assert.match(head, /rel="modulepreload" href="\.\/src\/main\.js"/);
  assert.equal((head.match(/<title>/g) || []).length, 1);
  const description = head.match(/name="description" content="([^"]+)"/)?.[1] || '';
  assert.ok(description.length >= 140 && description.length <= 160, `description length was ${description.length}`);
});

test('legal documents declare independent indexable metadata and canonical URLs', async () => {
  for (const [file, title, canonical] of [
    ['terms.html', 'Términos de servicio', 'https://deividd11.github.io/Calculadora/terms.html'],
    ['privacy-policy.html', 'Política de privacidad', 'https://deividd11.github.io/Calculadora/privacy-policy.html'],
  ]) {
    const html = await read(`../../${file}`);
    const head = headOf(html);
    assert.match(head, new RegExp(`<title>${title}`));
    assert.match(head, /name="robots" content="index, follow"/);
    assert.ok(head.includes(`rel="canonical" href="${canonical}"`));
    assert.match(head, /property="og:image"/);
    assert.match(head, /name="twitter:card"/);
    const description = head.match(/name="description" content="([^"]+)"/)?.[1] || '';
    assert.ok(description.length >= 140 && description.length <= 160);
  }
});

test('PWA icons, social preview and theme initialization assets exist and are declared', async () => {
  const manifest = JSON.parse(await read('../../manifest.webmanifest'));
  const html = await read('../../index.html');
  const worker = await read('../../sw.js');
  for (const asset of ['public/icons/icon-192.png', 'public/icons/icon-512.png', 'public/icons/apple-touch-icon.png', 'public/icons/og-calculadora.png']) {
    await stat(new URL(`../../${asset}`, import.meta.url));
    assert.match(worker, new RegExp(asset.replaceAll('.', '\\.').replaceAll('/', '\\/')));
  }
  assert.ok(manifest.icons.some((item) => item.sizes === '192x192' && item.type === 'image/png'));
  assert.ok(manifest.icons.some((item) => item.sizes === '512x512' && item.type === 'image/png'));
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(worker, /calculadora-static-v36/);
});

test('theme is resolved before first render and transitions begin only after startup', async () => {
  const init = await read('../../src/utils/theme-init.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const main = await read('../../src/main.js');
  const styles = await read('../../src/styles/layout.css');
  assert.match(init, /localStorage\.getItem\('calculadora-theme'\)/);
  assert.match(init, /legacyState\?\.preferences\?\.theme/);
  assert.match(init, /root\.dataset\.theme = actual/);
  assert.match(controller, /meta\[name=\"theme-color\"\]/);
  assert.match(main, /await controller\.initialize\(\);[\s\S]*?classList\.add\('theme-ready'\)/);
  assert.match(styles, /html\.theme-ready body\{transition:/);
  assert.match(styles, /html\[data-theme-booting="true"\] body[\s\S]*?transition:none!important/);
});

test('view navigation updates document title and descriptions for the active tool', async () => {
  const view = await read('../../src/views/CalculatorView.js');
  assert.match(view, /document\.title = title === 'Calculadora'/);
  assert.match(view, /descriptions = \{/);
  assert.match(view, /meta\[name="description"\]/);
  assert.match(view, /meta\[property="og:title"\]/);
  assert.match(view, /meta\[name="twitter:description"\]/);
});

test('mobile recent activity collapses into an accessible disclosure and remembers expansion', async () => {
  const html = await read('../../index.html');
  const controller = await read('../../src/controllers/CalculatorController.js');
  const calculator = await read('../../src/styles/calculator.css');
  assert.match(html, /<details class="surface rail-card recent-activity-card" id="recent-activity-card" open>/);
  assert.match(html, /<summary class="rail-heading" aria-label="Mostrar u ocultar actividad reciente">/);
  assert.match(html, /id="recent-history"/);
  assert.match(controller, /initializeMobileRecentActivity\(\)/);
  assert.match(controller, /calculadora-mobile-recent-activity-expanded/);
  assert.match(controller, /disclosure\.open = expanded/);
  assert.match(calculator, /@media\(max-width:700px\)\{\.right-rail/);
  assert.match(calculator, /\.recent-activity-card:not\(\[open\]\)/);
});

test('account profile and cloud dataset retrieval begin in parallel after login', async () => {
  const controller = await read('../../src/controllers/CalculatorController.js');
  const method = controller.slice(controller.indexOf('async afterLogin()'), controller.indexOf('\n  openImportChoice()', controller.indexOf('async afterLogin()')));
  assert.ok(method.indexOf('this.profileService.getProfile()') < method.indexOf('this.cloudSync.fetchAll()'));
  assert.ok(method.indexOf('this.cloudSync.fetchAll()') < method.indexOf('await profileRequest'));
  assert.match(method, /const cloudRequest = this\.cloudSync\.fetchAll\(\)\.then/);
});
