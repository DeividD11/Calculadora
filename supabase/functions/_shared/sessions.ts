import { database } from './database.ts';
import { randomToken, sha256Hex } from './crypto.ts';

const ACCESS_MINUTES = 15;
const REFRESH_DAYS = 14;
export async function createSession(userId: string, req: Request) {
  const accessToken = randomToken();
  const refreshToken = randomToken();
  const now = Date.now();
  const expiresAt = new Date(now + ACCESS_MINUTES * 60_000).toISOString();
  const refreshExpiresAt = new Date(now + REFRESH_DAYS * 86_400_000).toISOString();
  const userAgent = req.headers.get('User-Agent') || '';
  const { data, error } = await database().from('user_sessions').insert({
    user_id: userId,
    token_hash: await sha256Hex(accessToken),
    refresh_hash: await sha256Hex(refreshToken),
    expires_at: expiresAt,
    refresh_expires_at: refreshExpiresAt,
    user_agent_hash: userAgent ? await sha256Hex(userAgent) : null,
  }).select('id').single();
  if (error || !data) throw new Error(`Session creation failed: ${error?.message || 'unknown database error'}`);
  return { sessionId: data.id, accessToken, refreshToken, expiresAt, refreshExpiresAt };
}
