import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { logger, installProcessErrorLogging } from './lib/terminal-logger.mjs';

installProcessErrorLogging('Verificación completa');
const tasks = [
  { name: 'Análisis de sintaxis, estructura y selectores', command: 'check' },
  { name: 'Pruebas unitarias y de contrato', command: 'test' },
  { name: 'Compilación estática de producción', command: 'build' },
];
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

async function runTask(task, index) {
  logger.step(`[${index + 1}/${tasks.length}] ${task.name}`);
  const started = Date.now();
  return await new Promise((resolve) => {
    const child = spawn(npmCommand, ['run', task.command], {
      cwd: process.cwd(),
      shell: process.platform === 'win32',
      windowsHide: true,
      env: { ...process.env, FORCE_COLOR: process.stdout.isTTY ? '1' : '0' },
      stdio: ['inherit', 'pipe', 'pipe'],
    });
    const stdout = createInterface({ input: child.stdout });
    const stderr = createInterface({ input: child.stderr });
    stdout.on('line', (line) => logger.child(task.command, line));
    stderr.on('line', (line) => logger.child(task.command, line, process.stderr));
    child.once('error', (error) => {
      logger.error(`No se pudo iniciar npm run ${task.command}.`, error);
      resolve({ ok: false, code: null, duration: Date.now() - started });
    });
    child.once('close', (code, signal) => {
      const duration = Date.now() - started;
      const ok = code === 0;
      if (ok) logger.success(`${task.name}: finalizado correctamente en ${(duration / 1000).toFixed(1)} s.`);
      else logger.error(`${task.name}: falló (código ${code ?? 'sin código'}${signal ? `, señal ${signal}` : ''}) después de ${(duration / 1000).toFixed(1)} s.`);
      resolve({ ok, code, signal, duration });
    });
  });
}

try {
  logger.info('Inicio de verificación del proyecto Calculadora.');
  logger.info(`Plataforma: ${process.platform} · Node: ${process.version} · Directorio: ${process.cwd()}`);
  const results = [];
  for (let index = 0; index < tasks.length; index += 1) {
    const result = await runTask(tasks[index], index);
    results.push({ ...tasks[index], ...result });
    if (!result.ok) break;
  }
  const failed = results.filter((result) => !result.ok);
  logger.info('Resumen de procesos:');
  for (const result of results) logger.info(`${result.ok ? 'CORRECTO' : 'ERROR'} · ${result.command} · ${(result.duration / 1000).toFixed(1)} s`);
  if (failed.length) {
    logger.error(`Verificación incompleta: ${failed.length} proceso(s) fallaron. Revisa el detalle inmediatamente anterior.`);
    process.exitCode = 1;
  } else logger.success(`Verificación completa: ${results.length} procesos correctos.`);
} catch (error) {
  logger.error('La verificación general terminó de forma inesperada.', error);
  process.exitCode = 1;
}
