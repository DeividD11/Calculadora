import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { logger, installProcessErrorLogging } from './lib/terminal-logger.mjs';

installProcessErrorLogging('Compilación estática');
const root = process.cwd();
const dist = resolve(root, 'dist');
const entries = ['index.html', '404.html', 'terms.html', 'privacy-policy.html', 'manifest.webmanifest', 'sw.js', 'src', 'public', '.nojekyll'];

try {
  logger.step('Preparando artefacto estático para GitHub Pages.');
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  for (const entry of entries) {
    try {
      logger.info(`Copiando ${entry}…`);
      await cp(resolve(root, entry), resolve(dist, entry), { recursive: true, force: true });
      logger.success(`Elemento incluido: ${entry}`);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      logger.warn(`Elemento opcional ausente y omitido: ${entry}`);
    }
  }
  await writeFile(resolve(dist, '.nojekyll'), '', 'utf8');
  const indexInfo = await stat(resolve(dist, 'index.html'));
  logger.success(`Compilación estática generada: ${dist}`);
  logger.success(`Tamaño de index.html: ${indexInfo.size.toLocaleString('es-CO')} bytes.`);
  logger.info('El artefacto no contiene migraciones, Edge Functions ni secretos de backend.');
} catch (error) {
  logger.error('Falló la compilación estática.', error);
  process.exitCode = 1;
}
