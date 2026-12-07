import { database } from './database.ts';
import { sha256Hex } from './crypto.ts';
import { HttpError } from './http.ts';

export interface AppIdentity { userId: string; sessionId: string; email: string; }
export async function authenticate(req: Request): Promise<AppIdentity> {
  const token = req.headers.get('X-Session-Token');
  if (!token || token.length < 32 || token.length > 256) throw new HttpError(401, 'UNAUTHENTICATED', 'Inicia sesión para continuar.');
  const tokenHash = await sha256Hex(token);
  const db = database();
  const { data: session, error: sessionError } = await db.from('user_sessions')
    .select('id,user_id,expires_at')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (sessionError || !session) throw new HttpError(401, 'SESSION_INVALID', 'La sesión ha expirado. Inicia sesión de nuevo.');
  const { data: user, error: userError } = await db.from('app_users')
    .select('id,email,status')
    .eq('id', session.user_id)
    .eq('status', 'active')
    .maybeSingle();
  if (userError || !user) throw new HttpError(401, 'SESSION_INVALID', 'La sesión no es válida.');

  const inactivityCutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await db.from('user_sessions').update({ last_activity_at: new Date().toISOString() })
    .eq('id', session.id).is('revoked_at', null).lt('last_activity_at', inactivityCutoff);
  return { userId: user.id, sessionId: session.id, email: user.email };
}
