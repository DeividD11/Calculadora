import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logger, installProcessErrorLogging } from './lib/terminal-logger.mjs';

installProcessErrorLogging('Servidor de desarrollo');
const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

const server = createServer(async (req, res) => {
  const started = performance.now();
  let pathname = '/';
  let status = 500;
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
    if (pathname === '/__client-log' && req.method === 'POST') {
      const expectedOrigin = `http://${req.headers.host}`;
      const origin = req.headers.origin || '';
      if (origin !== expectedOrigin || !/^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        status = 403;
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end('{\"ok\":false}');
        return;
      }
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 4096) throw Object.assign(new Error('El reporte del navegador supera el límite permitido.'), { code: 'ETOOBIG' });
      }
      let report;
      try { report = JSON.parse(body); } catch { throw Object.assign(new Error('El reporte del navegador no contiene JSON válido.'), { code: 'EBADJSON' }); }
      const safe = report && typeof report === 'object' ? report : {};
      status = 204;
      logger.error(`Error capturado en el navegador (${String(safe.type || 'error').slice(0, 40)}): ${String(safe.message || 'sin mensaje').slice(0, 600)}`, safe.stack ? String(safe.stack).slice(0, 1800) : undefined);
      res.writeHead(status).end();
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
      status = 405;
      res.writeHead(status, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }).end('Método no permitido');
      return;
    }
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = resolve(join(root, normalize(relative)));
    if (file !== root && !file.startsWith(root + sep)) {
      status = 403;
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Acceso denegado');
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) throw Object.assign(new Error('La ruta no corresponde a un archivo.'), { code: 'ENOENT' });
    status = 200;
    res.writeHead(status, {
      'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else {
      const stream = createReadStream(file);
      stream.on('error', (error) => {
        status = 500;
        logger.error(`Error leyendo ${pathname}.`, error);
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Error del servidor local');
      });
      stream.pipe(res);
    }
  } catch (error) {
    status = error.code === 'ENOENT' ? 404 : 500;
    logger.error(`Solicitud ${status} en ${pathname}.`, error);
    if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(status === 404 ? 'No encontrado' : 'Error del servidor local');
  } finally {
    res.once('finish', () => logger.info(`${req.method} ${pathname} → ${status} · ${Math.round(performance.now() - started)} ms`));
  }
});

server.on('clientError', (error, socket) => {
  logger.error('Error de protocolo HTTP en una conexión local.', error);
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

server.listen(port, '127.0.0.1', () => {
  logger.success(`Calculadora disponible en http://127.0.0.1:${port}/`);
  logger.info('Se registrarán en esta terminal las peticiones HTTP, respuestas 4xx/5xx y errores del servidor.');
  logger.info('Los errores JavaScript no controlados del navegador también se reenvían a esta terminal en desarrollo local.');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => { logger.info(`Servidor detenido por ${signal}.`); process.exit(0); }));
}
