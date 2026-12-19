import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanMigrationDrift } from '../../scripts/clean-migration-drift.mjs';

const pairs = [
  ['20261213120000_conversion_history_metadata.sql', '20261213181125_conversion_history_metadata.sql'],
  ['20261213190000_finance_history_metadata.sql', '20261214012109_finance_history_metadata.sql'],
];

test('migration drift cleanup removes only byte-identical verified duplicates', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'calculadora-migration-clean-'));
  try {
    for (const [obsolete, canonical] of pairs) {
      const bytes = Buffer.from(`-- canonical ${canonical}\nselect 1;\n`);
      await writeFile(join(directory, canonical), bytes);
      await writeFile(join(directory, obsolete), bytes);
    }

    const removed = await cleanMigrationDrift(directory);
    assert.deepEqual(removed, pairs.map(([obsolete]) => obsolete));
    for (const [obsolete, canonical] of pairs) {
      await assert.rejects(readFile(join(directory, obsolete)), { code: 'ENOENT' });
      assert.ok((await readFile(join(directory, canonical))).length > 0);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('migration drift cleanup refuses changed duplicate content without deleting any candidate', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'calculadora-migration-safe-'));
  try {
    for (const [obsolete, canonical] of pairs) {
      await writeFile(join(directory, canonical), `-- canonical ${canonical}\n`);
      await writeFile(join(directory, obsolete), `-- different content for ${obsolete}\n`);
    }

    await assert.rejects(cleanMigrationDrift(directory), /no coincide exactamente/);
    for (const [obsolete] of pairs) {
      assert.ok((await readFile(join(directory, obsolete))).length > 0);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test('npm check and test automatically run the safe migration cleanup first', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
  const cleanupCommand = 'node scripts/clean-migration-drift.mjs';
  assert.equal(packageJson.scripts.precheck, cleanupCommand);
  assert.equal(packageJson.scripts.pretest, cleanupCommand);
  assert.equal(packageJson.scripts['clean:migration-drift'], cleanupCommand);
});
