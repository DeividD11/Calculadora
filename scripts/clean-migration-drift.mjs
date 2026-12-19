import { readFile, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const migrationDirectory = resolve(projectRoot, 'supabase/migrations');

const duplicatePairs = [
  {
    obsolete: '20261213120000_conversion_history_metadata.sql',
    canonical: '20261213181125_conversion_history_metadata.sql',
  },
  {
    obsolete: '20261213190000_finance_history_metadata.sql',
    canonical: '20261214012109_finance_history_metadata.sql',
  },
];

/**
 * Remove only the two known stale migration copies, and only when their bytes
 * exactly match the canonical migration that is already in the verified set.
 * All candidates are validated before any file is deleted.
 */
export async function cleanMigrationDrift(directory = migrationDirectory) {
  const candidates = [];

  for (const pair of duplicatePairs) {
    let obsoleteBytes;
    try {
      obsoleteBytes = await readFile(resolve(directory, pair.obsolete));
    } catch (error) {
      if (error?.code === 'ENOENT') continue;
      throw error;
    }

    let canonicalBytes;
    try {
      canonicalBytes = await readFile(resolve(directory, pair.canonical));
    } catch (error) {
      throw new Error(`No se pudo validar ${pair.obsolete}: falta la migración canónica ${pair.canonical}.`, { cause: error });
    }

    if (!obsoleteBytes.equals(canonicalBytes)) {
      throw new Error(`No se eliminó ${pair.obsolete}: su contenido no coincide exactamente con ${pair.canonical}. Revisión manual necesaria.`);
    }

    candidates.push(pair.obsolete);
  }

  for (const filename of candidates) {
    await unlink(resolve(directory, filename));
  }

  return candidates;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    const removed = await cleanMigrationDrift();
    if (removed.length) {
      for (const filename of removed) console.log(`[OK] Migración duplicada eliminada: ${filename}`);
    } else {
      console.log('[OK] No hay migraciones duplicadas heredadas que limpiar.');
    }
    console.log('[OK] La limpieza no ejecutó SQL ni modificó Supabase.');
  } catch (error) {
    console.error(`[ERROR] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
