import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const controller = await readFile(new URL('src/controllers/CalculatorController.js', root), 'utf8');

test('el inventario de privacidad se vuelve a consultar después de login si la vista está abierta', () => {
  assert.match(controller, /if \(document\.querySelector\('#view-privacy'\)\?\.hidden === false\) await this\.refreshPrivacyData\(\)/);
  assert.match(controller, /async refreshPrivacyData\(\)/);
});

test('al cerrar sesión, el inventario visible se limpia y vuelve a mostrar el estado local', () => {
  const logout = controller.match(/async logout\(\) \{[\s\S]*?\n  \}/)?.[0] || '';
  assert.match(logout, /this\.user\.set\(null\)/);
  assert.match(logout, /#view-privacy/);
  assert.match(logout, /refreshPrivacyData\(\)/);
});
