import { database } from './database.ts';
import { json } from './http.ts';
import { sha256Hex, clientAddressHash } from './crypto.ts';

export async function enforceRateLimit(req: Request, route: string, subject = '', limit = 10, seconds = 900): Promise<Response | null> {
  const ipHash = await clientAddressHash(req, route);
  const bucket = await sha256Hex(`${ipHash}|${subject.toLowerCase().slice(0, 254)}`);
  const { data, error } = await database().rpc('consume_rate_limit', {
    p_bucket_key: bucket,
    p_limit: limit,
    p_window_seconds: seconds,
  });
  if (error) throw new Error(`Rate limiter unavailable: ${error.message}`);
  if (data !== true) {
    return json(req, { code: 'RATE_LIMITED', message: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.' }, 429);
  }
  return null;
}
