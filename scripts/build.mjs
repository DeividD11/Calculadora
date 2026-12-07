import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const dist = resolve(root, 'dist');
const entries = [
  'index.html', '404.html', 'manifest.webmanifest', 'sw.js',
  'src', 'public', '.nojekyll'
];

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const entry of entries) {
  try {
    await cp(resolve(root, entry), resolve(dist, entry), { recursive: true, force: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
await writeFile(resolve(dist, '.nojekyll'), '', 'utf8');
console.log(`Compilación estática generada en ${dist}`);
console.log('El artefacto no contiene migraciones, Edge Functions ni secretos de backend.');
