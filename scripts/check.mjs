import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { logger, installProcessErrorLogging } from './lib/terminal-logger.mjs';

installProcessErrorLogging('Verificación de sintaxis');
const root = process.cwd();
const checked = [];
const sourceFiles = [];
const sourceExtensions = new Set(['.js', '.mjs', '.ts', '.html', '.css', '.sql', '.json', '.webmanifest']);
const requiredSelectors = [
  '#keypad', '#expression-input', '#result-output', '#account-modal', '#account-feedback', '#reset-modal',
  '#history-list', '#favorites-list', '#history-date-from', '#history-date-to', '#history-mode', '#history-tag',
  '#history-accuracy', '#history-sort', '#history-date-error', '#favorites-search', '#favorites-collection-filter',
  '#favorites-tag-filter', '#favorites-date-from', '#favorites-date-to', '#favorites-mode', '#favorites-accuracy',
  '#favorites-sort', '#favorites-date-error', '#history-bulk-bar', '#favorites-bulk-bar', '#favorite-collection-create',
  '#favorite-collections-list', '#project-edit-name', '#project-edit-description', '#profile-first-name', '#profile-last-name', '#profile-account-id',
  '#profile-username', '#profile-avatar-file', '#account-avatar-image', '#profile-new-email', '#email-change-current-password',
  '#password-current', '#password-new', '#password-confirm', '#request-email-change', '#change-password', '#mode-switch',
  '#mobile-brand', '#primary-sidebar', '#sidebar-backdrop', '#discard-settings', '#view-conversions', '#conversion-categories',
  '#conversion-amount', '#conversion-from', '#conversion-to', '#conversion-swap', '#conversion-result-value', '#conversion-copy',
  '#conversion-recent-list', '#view-templates', '#templates-list', '#template-editor-form', '#template-formula',
  '#template-variable-fields', '#template-runner-form', '#template-import-form', '#solver-mode-tabs', '#solver-step-form',
  '#solver-step-expression', '#solver-step-angle', '#solver-step-output', '#solver-equation-form', '#solver-equation-input',
  '#solver-equation-output', '#solver-system-form', '#solver-system-first', '#solver-system-second', '#solver-system-output',
  '#view-graph', '#view-statistics', '#statistics-values', '#statistics-variance', '#statistics-tabs', '#statistics-frequency-form',
  '#statistics-regression-form', '#statistics-comparison-form', '#statistics-save', '#statistics-result', '#saved-analyses-list',
  '#view-projects', '#projects-collection', '#project-workspace', '#project-create', '#project-editor-form', '#project-entry-form',
  '#project-entry-title-caption', '#project-section-form', '#project-scenario-form', '#add-current-to-project', '#graph-form',
  '#graph-function-f', '#graph-function-g', '#graph-function-h', '#graph-x-min', '#graph-x-max', '#graph-y-min', '#graph-y-max',
  '#graph-auto-y', '#graph-angle-mode', '#graph-canvas', '#graph-roots', '#graph-intersections', '#graph-table-container',
  '#saved-graphs-list', '#action-modal', '#action-modal-form', '#share-result', '#export-history', '#import-history',
  '#export-favorites', '#import-favorites', '#export-favorite-collection', '#import-project-backup', '#data-transfer-modal',
  '#data-transfer-scope', '#data-transfer-format', '#data-transfer-export-preview', '#data-transfer-import-preview',
  '#data-transfer-file', '#data-transfer-export-confirm', '#data-transfer-import-confirm', '#share-calculation-modal',
  '#share-calculation-confirm', '#shared-calculation-modal', '#shared-calculation-open', '#sync-manager-modal', '#sync-center-status',
  '#sync-last-sync', '#sync-pending-count', '#sync-conflict-count', '#sync-pending-hint', '#sync-selection-summary',
  '#sync-module-options', '#sync-retry', '#sync-pending-list', '#sync-conflicts-list', '#sync-events-list', '#sync-manager-open',
  '#settings-last-sync', '#view-privacy', '#privacy-refresh', '#privacy-account-summary-text', '#privacy-inventory-status',
  '#privacy-inventory-totals', '#privacy-data-inventory', '#privacy-export-account', '#privacy-clear-history',
  '#privacy-favorites-select', '#privacy-delete-favorites', '#privacy-clear-local', '#privacy-sync-enabled',
  '#privacy-delete-account-open', '#privacy-delete-account-modal', '#privacy-delete-account-form',
  '#privacy-delete-account-password', '#privacy-delete-account-phrase', '#privacy-delete-account-confirm',
  '#auth-form', '#auth-name', '#auth-name-error', '#auth-email-error', '#auth-password-error', '#auth-password-toggle',
  '#auth-password-field', '#auth-remember', '#auth-login-controls', '#auth-passwordless-actions', '#auth-register-link', '#forgot-password', '#auth-password-requirements', '#auth-terms', '#auth-terms-error',
  '#auth-website', '#auth-submit-spinner', '#auth-submit-label', '#auth-passwordless-start', '#auth-passwordless-panel',
  '#auth-passwordless-code', '#auth-passwordless-status', '#auth-passwordless-verify', '#auth-passwordless-send', '#auth-passwordless-cancel',
  '#auth-general-error', '#auth-switch-register',
];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['.git', 'dist', 'node_modules', 'coverage'].includes(entry.name)) continue;
      await walk(path);
    } else {
      const extension = extname(entry.name).toLowerCase();
      if (extension === '.js' || extension === '.mjs') checked.push(path);
      if (sourceExtensions.has(extension)) sourceFiles.push(path);
    }
  }
}

try {
  logger.step('Iniciando comprobación de sintaxis JavaScript.');
  await walk(root);
  logger.info(`Archivos JavaScript encontrados: ${checked.length}.`);
  let failures = 0;
  for (const file of checked) {
    const relativePath = relative(root, file).replaceAll('\\', '/');
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (result.error || result.status !== 0) {
      failures += 1;
      logger.error(`Sintaxis inválida en ${relativePath}.`, result.error || result.stderr || `Código de salida ${result.status}`);
    } else logger.success(`Sintaxis correcta: ${relativePath}`);
  }

  logger.step('Buscando marcadores de conflictos de Git en los archivos fuente.');
  const conflictMarker = /^\s*(?:<{7}(?:\s|$)|={7,}\s*$|>{7}(?:\s|$))/m;
  for (const file of sourceFiles) {
    const content = await readFile(file, 'utf8');
    if (conflictMarker.test(content)) {
      failures += 1;
      logger.error(`Marcador de conflicto de Git detectado en ${relative(root, file).replaceAll('\\', '/')}.`);
    }
  }
  if (failures === 0) logger.success(`Sin marcadores de conflicto en ${sourceFiles.length} archivos de código y configuración.`);

  logger.step('Comprobando estructura HTML y selectores esenciales.');
  const html = await readFile(resolve(root, 'index.html'), 'utf8');
  const idCounts = new Map();
  for (const match of html.matchAll(/\bid=["']([^"']+)["']/g)) {
    const id = match[1];
    idCounts.set(id, (idCounts.get(id) || 0) + 1);
  }
  const duplicateIds = [...idCounts.entries()].filter(([, count]) => count > 1);
  for (const [id, count] of duplicateIds) {
    failures += 1;
    logger.error(`ID HTML duplicado #${id}: aparece ${count} veces en index.html.`);
  }
  if (duplicateIds.length === 0) logger.success(`IDs HTML únicos: ${idCounts.size}.`);
  for (const selector of requiredSelectors) {
    const id = selector.slice(1);
    const count = (html.match(new RegExp(`id=["']${id}["']`, 'g')) || []).length;
    if (count !== 1) {
      failures += 1;
      logger.error(`${selector}: se esperaba un único elemento, se encontraron ${count}.`);
    }
  }
  const usernamePattern = html.match(/id=["']profile-username["'][^>]*pattern=["']([^"']+)["']/)?.[1];
  if (!usernamePattern) {
    failures += 1;
    logger.error('No se encontró el patrón de nombre de usuario.');
  } else {
    try { new RegExp(usernamePattern, 'v'); logger.success('Patrón de nombre de usuario válido (Unicode Sets).'); }
    catch (error) { failures += 1; logger.error('El patrón de nombre de usuario no es válido.', error); }
  }

  if (failures) {
    logger.error(`La comprobación terminó con ${failures} error(es).`);
    process.exitCode = 1;
  } else logger.success(`Sintaxis, ${requiredSelectors.length} selectores e integridad HTML verificados correctamente (${checked.length} archivos JavaScript).`);
} catch (error) {
  logger.error('La comprobación no pudo completarse.', error);
  process.exitCode = 1;
}
