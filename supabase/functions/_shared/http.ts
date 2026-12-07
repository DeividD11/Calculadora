import { corsHeaders, originAllowed } from './cors.ts';

export function json(req: Request, payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export function options(req: Request): Response {
  if (!originAllowed(req)) return json(req, { code: 'ORIGIN_NOT_ALLOWED', message: 'Origen no autorizado.' }, 403);
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export function rejectOrigin(req: Request): Response | null {
  return originAllowed(req) ? null : json(req, { code: 'ORIGIN_NOT_ALLOWED', message: 'Origen no autorizado.' }, 403);
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const type = req.headers.get('Content-Type') || '';
  if (!type.toLowerCase().includes('application/json')) throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Se requiere contenido JSON.');
  let raw: string;
  try { raw = await req.text(); } catch { throw new HttpError(400, 'INVALID_JSON', 'No fue posible leer el contenido enviado.'); }
  if (new TextEncoder().encode(raw).byteLength > 2_097_152) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'La solicitud supera el tamaño permitido.');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new HttpError(400, 'INVALID_JSON', 'El contenido enviado no es JSON válido.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_BODY', 'El cuerpo de la solicitud no es válido.');
  return value as Record<string, unknown>;
}

function applicationKeyAllowed(req: Request): boolean {
  const requestKey = req.headers.get('apikey');
  if (!requestKey) return false;
  const configured: string[] = [];
  const named = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (named) {
    try {
      const keys = JSON.parse(named) as Record<string, unknown>;
      for (const value of Object.values(keys)) if (typeof value === 'string') configured.push(value);
    } catch { return false; }
  }
  const single = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY');
  if (single) configured.push(single);
  return configured.includes(requestKey);
}

export function method(req: Request, expected = 'POST'): Response | null {
  if (req.method === 'OPTIONS') return options(req);
  if (req.method !== expected) return json(req, { code: 'METHOD_NOT_ALLOWED', message: 'Método no permitido.' }, 405);
  const originError = rejectOrigin(req);
  if (originError) return originError;
  if (!applicationKeyAllowed(req)) return json(req, { code: 'APPLICATION_KEY_INVALID', message: 'La aplicación no está autorizada para utilizar este servicio.' }, 401);
  return null;
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export function handleError(req: Request, error: unknown): Response {
  if (error instanceof HttpError) return json(req, { code: error.code, message: error.message }, error.status);
  console.error('Edge request failed:', error instanceof Error ? error.message : 'unknown error');
  return json(req, { code: 'INTERNAL_ERROR', message: 'No se pudo completar la solicitud. Inténtalo de nuevo.' }, 500);
}
