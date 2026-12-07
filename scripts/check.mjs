import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const checked = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (path.endsWith('.js') || path.endsWith('.mjs')) checked.push(path);
  }
}
await walk(resolve(root, 'src'));
await walk(resolve(root, 'tests'));
await walk(resolve(root, 'scripts'));
let failed = false;
for (const file of checked) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`${file}\n${result.stderr}`);
  }
}
const html = await readFile(resolve(root, 'index.html'), 'utf8');
for (const selector of ['#keypad', '#expression-input', '#result-output', '#account-modal', '#account-feedback', '#reset-modal', '#history-list', '#favorites-list', '#profile-display-name', '#profile-username', '#profile-avatar-file', '#account-avatar-image', '#profile-new-email', '#email-change-current-password', '#password-current', '#password-new', '#password-confirm', '#request-email-change', '#change-password', '#mode-switch', '#mobile-brand', '#primary-sidebar', '#sidebar-backdrop', '#discard-settings']) {
  const id = selector.slice(1);
  if (!new RegExp(`id=["']${id}["']`).test(html)) {
    failed = true;
    process.stderr.write(`Falta el elemento ${selector} en index.html\n`);
  }
}
if (failed) process.exit(1);
console.log(`Sintaxis JavaScript y selectores esenciales verificados (${checked.length} archivos).`);
