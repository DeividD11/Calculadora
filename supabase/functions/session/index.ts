import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { randomToken, sha256Hex } from '../_shared/crypto.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';
import { enforceRateLimit } from '../_shared/security.ts';

const ACCESS_MS = 15 * 60_000;
const TEMPORARY_REFRESH_MS = 24 * 60 * 60_000;
const REMEMBERED_REFRESH_MS = 30 * 86_400_000;

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    if (body.action === 'validate') {
      const identity = await authenticate(req);
      return json(req, { user: { id: identity.userId, email: identity.email } });
    }
    if (body.action !== 'refresh' || typeof body.refreshToken !== 'string' || body.refreshToken.length < 32 || body.refreshToken.length > 256) {
      throw new HttpError(400, 'INVALID_SESSION_ACTION', 'La solicitud de sesión no es válida.');
    }

    const oldHash = await sha256Hex(body.refreshToken);
    const limited = await enforceRateLimit(req, 'session-refresh', oldHash, 20, 900);
    if (limited) return limited;
    const db = database();
    const now = new Date().toISOString();
    const { data: existing, error: lookupError } = await db.from('user_sessions')
      .select('id,user_id,refresh_expires_at,remember_me')
      .eq('refresh_hash', oldHash).is('revoked_at', null).gt('refresh_expires_at', now).maybeSingle();
    if (lookupError) throw new Error(`Refresh lookup failed: ${lookupError.message}`);
    if (!existing) throw new HttpError(401, 'REFRESH_INVALID', 'La sesión ha caducado. Inicia sesión de nuevo.');

    const rememberMe = existing.remember_me === true;
    const accessToken = randomToken();
    const refreshToken = randomToken();
    const expiresAt = new Date(Date.now() + ACCESS_MS).toISOString();
    const refreshExpiresAt = new Date(Date.now() + (rememberMe ? REMEMBERED_REFRESH_MS : TEMPORARY_REFRESH_MS)).toISOString();
    const { data: updated, error: updateError } = await db.from('user_sessions').update({
      token_hash: await sha256Hex(accessToken),
      refresh_hash: await sha256Hex(refreshToken),
      expires_at: expiresAt,
      refresh_expires_at: refreshExpiresAt,
      last_activity_at: now,
    }).eq('id', existing.id).eq('refresh_hash', oldHash).is('revoked_at', null).gt('refresh_expires_at', now).select('id').maybeSingle();
    if (updateError) throw new Error(`Refresh update failed: ${updateError.message}`);
    if (!updated) throw new HttpError(401, 'REFRESH_REUSED', 'La sesión ya se renovó o fue revocada. Inicia sesión de nuevo.');

    const { data: user, error: userError } = await db.from('app_users').select('id,email').eq('id', existing.user_id).eq('status', 'active').maybeSingle();
    if (userError || !user) throw new HttpError(401, 'SESSION_INVALID', 'La cuenta no está disponible.');
    return json(req, {
      user: { id: user.id, email: user.email },
      session: { accessToken, refreshToken, expiresAt, refreshExpiresAt, rememberMe },
    });
  } catch (error) { return handleError(req, error); }
});
