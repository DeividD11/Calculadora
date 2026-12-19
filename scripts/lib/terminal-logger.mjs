import { format } from 'node:util';

const useColor = Boolean(process.stdout.isTTY && !process.env.NO_COLOR && process.env.FORCE_COLOR !== '0');
const palette = {
  reset: '\u001b[0m', dim: '\u001b[2m', blue: '\u001b[34m', cyan: '\u001b[36m',
  green: '\u001b[32m', yellow: '\u001b[33m', red: '\u001b[31m', magenta: '\u001b[35m',
};

function paint(color, value) {
  const text = String(value);
  return useColor ? `${palette[color] || ''}${text}${palette.reset}` : text;
}

function timestamp() {
  return new Date().toLocaleTimeString('es-CO', { hour12: false, timeZone: 'America/Bogota' });
}

function write(level, message, details, stream = process.stdout) {
  const colors = { INFO: 'cyan', STEP: 'blue', OK: 'green', WARN: 'yellow', ERROR: 'red', DEBUG: 'magenta' };
  const prefix = `${paint('dim', timestamp())} ${paint(colors[level] || 'cyan', `[${level}]`)}`;
  stream.write(`${prefix} ${format(message)}${details ? ` ${format(details)}` : ''}\n`);
}

export const logger = Object.freeze({
  info: (message, details) => write('INFO', message, details),
  step: (message, details) => write('STEP', message, details),
  success: (message, details) => write('OK', message, details),
  warn: (message, details) => write('WARN', message, details, process.stderr),
  debug: (message, details) => write('DEBUG', message, details),
  error(message, error) {
    write('ERROR', message, undefined, process.stderr);
    if (error instanceof Error) {
      write('ERROR', `${error.name}: ${error.message}`, undefined, process.stderr);
      if (error.stack) process.stderr.write(`${error.stack}\n`);
      if (error.cause) process.stderr.write(`Causa: ${error.cause instanceof Error ? error.cause.stack || error.cause.message : format(error.cause)}\n`);
    } else if (error !== undefined) {
      write('ERROR', format(error), undefined, process.stderr);
    }
  },
  child(label, line, stream = process.stdout) {
    const clean = String(line).replace(/\r?\n$/, '');
    if (clean) write(stream === process.stderr ? 'WARN' : 'INFO', `[${label}] ${clean}`, undefined, stream);
  },
});

export function installProcessErrorLogging(label = 'Proceso') {
  const terminateAfterLogging = () => {
    process.exitCode = 1;
    // Evita mantener vivo un servidor/proceso en estado desconocido después
    // de una excepción que no pudo recuperarse.
    setImmediate(() => process.exit(1));
  };
  process.on('uncaughtException', (error) => {
    logger.error(`${label}: excepción no controlada`, error);
    terminateAfterLogging();
  });
  process.on('unhandledRejection', (reason) => {
    logger.error(`${label}: promesa rechazada sin capturar`, reason);
    terminateAfterLogging();
  });
}
