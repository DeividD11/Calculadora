import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
const navCss = await readFile(new URL('../../src/styles/navigation.css', import.meta.url), 'utf8');
const bodyCss = await readFile(new URL('../../src/styles/body.css', import.meta.url), 'utf8');
const controller = await readFile(new URL('../../src/controllers/CalculatorController.js', import.meta.url), 'utf8');
const worker = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');

test('cada vista del dashboard tiene un único h1 y una etiqueta accesible', () => {
  const panels = [...html.matchAll(/<section class="view-panel"[^>]*id="(view-[^"]+)"[^>]*>([\s\S]*?)(?=<section class="view-panel"|\n\s*<\/main>)/g)];
  assert.equal(panels.length, 12);
  for (const [, panelId, contents] of panels) {
    const view = panelId.replace('view-', '');
    assert.match(html.match(new RegExp(`<section class="view-panel"[^>]*id="${panelId}"[^>]*>`))[0], new RegExp(`aria-labelledby="view-title-${view}"`));
    assert.equal((contents.match(/<h1\b/g) || []).length, 1, `${panelId} debe tener un solo h1`);
    assert.match(contents, new RegExp(`<h1 id="view-title-${view}"`));
  }
  assert.equal((html.match(/<main\b/g) || []).length, 1);
});

test('estados reutilizables de carga, vacío y error están estilizados', () => {
  for (const token of ['.view-skeleton', '.view-empty-state', '.view-error-state', '[aria-busy="true"]', 'prefers-reduced-motion']) assert.ok(bodyCss.includes(token), token);
  assert.match(html, /id="privacy-inventory-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="active-session-list"[^>]*aria-live="polite"/);
  assert.match(worker, /calculadora-static-v36/);
  assert.match(worker, /src\/styles\/body\.css/);
});

test('acciones del header mantienen un layout móvil con centro y acciones en la misma fila', () => {
  assert.match(navCss, /grid-template-areas:"leading leading" "center actions"/);
  assert.match(navCss, /\.topbar-actions\{display:flex;grid-area:actions/);
  assert.doesNotMatch(navCss, /\.topbar-actions\{display:contents/);
});

test('los tres popovers móviles comparten ancla y límites del viewport', () => {
  assert.match(navCss, /\.topbar-popover\{position:fixed;top:var\(--topbar-popover-top/);
  for (const selector of ['.quick-create-popover', '.notifications-popover', '.user-menu-popover']) assert.ok(navCss.includes(selector));
  assert.match(navCss, /max-width:calc\(100vw - 24px\)/);
});

test('los menús se cierran al hacer clic fuera y al pulsar Escape', () => {
  assert.match(controller, /document\.addEventListener\('click',[\s\S]*?\.removeAttribute\('open'\)/);
  assert.match(controller, /document\.addEventListener\('keydown',[\s\S]*?event\.key === 'Escape'/);
});

test('el icono de colapsar sidebar se centra con grid', () => {
  assert.match(navCss, /\.sidebar-collapse-button\{display:grid;place-items:center;padding:0/);
  assert.match(navCss, /\.sidebar-collapse-button>span\{display:grid;place-items:center/);
});


test('estadística presenta un estado vacío útil antes de ejecutar análisis', async () => {
  const statsView = await readFile(new URL('../../src/views/StatisticsView.js', import.meta.url), 'utf8');
  assert.match(html, /id="statistics-result"[^>]*>[\s\S]*?class="view-empty-state"/);
  assert.match(statsView, /clearResult\(\)[\s\S]*?class="view-empty-state"/);
});
