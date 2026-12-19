import { database } from './database.ts';
import { randomToken, sha256Hex } from './crypto.ts';

const ACCESS_MINUTES = 15;
const TEMPORARY_REFRESH_HOURS = 24;
const REMEMBERED_REFRESH_DAYS = 30;

export async function createSession(userId: string, req: Request, rememberMe = false) {
  const accessToken = randomToken();
  const refreshToken = randomToken();
  const now = Date.now();
  const expiresAt = new Date(now + ACCESS_MINUTES * 60_000).toISOString();
  const refreshLifetime = rememberMe
    ? REMEMBERED_REFRESH_DAYS * 86_400_000
    : TEMPORARY_REFRESH_HOURS * 3_600_000;
  const refreshExpiresAt = new Date(now + refreshLifetime).toISOString();
  const userAgent = req.headers.get('User-Agent') || '';
  const { data, error } = await database().from('user_sessions').insert({
    user_id: userId,
    token_hash: await sha256Hex(accessToken),
    refresh_hash: await sha256Hex(refreshToken),
    expires_at: expiresAt,
    refresh_expires_at: refreshExpiresAt,
    remember_me: rememberMe,
    user_agent_hash: userAgent ? await sha256Hex(userAgent) : null,
    user_agent: userAgent ? userAgent.slice(0, 512) : null,
    ip_country: (req.headers.get('cf-ipcountry') || req.headers.get('x-vercel-ip-country') || '').toUpperCase().slice(0, 2) || null,
  }).select('id').single();
  if (error || !data) throw new Error(`Session creation failed: ${error?.message || 'unknown database error'}`);
  return { sessionId: data.id, accessToken, refreshToken, expiresAt, refreshExpiresAt, rememberMe };
}
