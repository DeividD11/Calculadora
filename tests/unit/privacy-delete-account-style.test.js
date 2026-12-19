import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const css = await readFile(new URL('src/styles/privacy.css', root), 'utf8');

test('los campos de eliminación de cuenta usan los controles visuales del sistema', () => {
  assert.match(html, /id="privacy-delete-account-password" class="privacy-form-control"/);
  assert.match(html, /id="privacy-delete-account-phrase" class="privacy-form-control"/);
  assert.match(css, /\.privacy-delete-form \.privacy-form-control\{[\s\S]*?border:1px solid var\(--line-strong\)/);
  assert.match(css, /\.privacy-delete-form \.privacy-form-control:focus-visible/);
  assert.match(css, /\.privacy-delete-form \.field-label/);
});
