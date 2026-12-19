import { database } from '../_shared/database.ts';
import { hashPassword, randomToken, sha256Hex, validEmail, verifyPassword } from '../_shared/crypto.ts';
import { createSession } from '../_shared/sessions.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { sendLoginCodeEmail } from '../_shared/email.ts';
import { completeLoginChallenge, createLoginChallenge, hasActiveTotp } from '../_shared/totp.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

const GENERIC_CREDENTIAL_ERROR = 'Correo o contraseña incorrectos.';
const GENERIC_CODE_REQUEST = 'Si el correo está asociado a una cuenta activa, enviaremos un código de acceso.';
const GENERIC_CODE_ERROR = 'El código no es válido o ha caducado. Solicita uno nuevo e inténtalo otra vez.';
const CODE_TTL_MS = 10 * 60_000;
const MAX_CODE_ATTEMPTS = 5;

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function validCode(value: unknown): value is string {
  return typeof value === 'string' && /^\d{6}$/.test(value);
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function randomSixDigitCode(): string {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return String(value[0] % 1_000_000).padStart(6, '0');
}

function passwordlessHmacSecret(): string {
  const named = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (named) {
    try {
      const keys = JSON.parse(named) as Record<string, unknown>;
      if (typeof keys.default === 'string' && keys.default.startsWith('sb_secret_')) return keys.default;
    } catch {
      throw new Error('SUPABASE_SECRET_KEYS no contiene un objeto JSON válido.');
    }
  }
  const fallback = Deno.env.get('SUPABASE_SECRET_KEY')
    || Deno.env.get('APP_SERVICE_ROLE_KEY')
    || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!fallback) throw new Error('No está disponible la clave privada para proteger los códigos de acceso.');
  return fallback;
}

async function passwordlessCodeHash(email: string, salt: string, code: string): Promise<string> {
  const secret = passwordlessHmacSecret();
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${email}:${salt}:${code}`));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function loginWithPassword(req: Request, body: Record<string, unknown>) {
  const email = asString(body.email).trim().toLowerCase();
  const password = asString(body.password);
  if (!validEmail(email) || !password || password.length > 128) {
    throw new HttpError(400, 'INVALID_INPUT', 'Introduce tu correo y contraseña para continuar.');
  }

  const ipLimited = await enforceRateLimit(req, 'login-ip', '', 30, 900);
  if (ipLimited) return ipLimited;
  const limited = await enforceRateLimit(req, 'login', email, 5, 900);
  if (limited) return limited;

  const { data: user, error } = await database().from('app_users')
    .select('id,email,password_hash,display_name,status')
    .eq('email', email)
    .maybeSingle();
  if (error) throw new Error(`Login lookup failed: ${error.message}`);
  if (!user || user.status !== 'active') {
    // Trabajo Argon2 equivalente para evitar diferencias obvias por existencia de correo.
    await hashPassword(crypto.randomUUID());
    throw new HttpError(401, 'INVALID_CREDENTIALS', GENERIC_CREDENTIAL_ERROR);
  }
  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) throw new HttpError(401, 'INVALID_CREDENTIALS', GENERIC_CREDENTIAL_ERROR);

  if (await hasActiveTotp(user.id)) {
    return json(req, await createLoginChallenge(user.id, body.rememberMe === true, 'password'));
  }
  const session = await createSession(user.id, req, body.rememberMe === true);
  return json(req, {
    user: { id: user.id, email: user.email, displayName: user.display_name },
    session,
  });
}

async function requestEmailCode(req: Request, body: Record<string, unknown>) {
  const email = asString(body.email).trim().toLowerCase();
  if (!validEmail(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Introduce un correo electrónico válido.');

  const ipLimited = await enforceRateLimit(req, 'login-code-ip', '', 10, 3600);
  if (ipLimited) return ipLimited;
  const limited = await enforceRateLimit(req, 'login-code-email', email, 3, 900);
  if (limited) return limited;

  const db = database();
  const { data: user, error: userError } = await db.from('app_users')
    .select('id,email,status')
    .eq('email', email)
    .maybeSingle();
  if (userError) throw new Error(`Passwordless account lookup failed: ${userError.message}`);

  // Respuesta idéntica para correo inexistente, desactivado o con código enviado.
  if (!user || user.status !== 'active') {
    await sha256Hex(`${email}:${randomToken()}`);
    return json(req, { ok: true, message: GENERIC_CODE_REQUEST }, 202);
  }

  const now = new Date();
  const code = randomSixDigitCode();
  const salt = randomToken();
  const codeHash = await passwordlessCodeHash(email, salt, code);
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS).toISOString();

  const { error: cleanupError } = await db.from('passwordless_login_codes')
    .delete()
    .eq('user_id', user.id)
    .is('consumed_at', null);
  if (cleanupError) throw new Error(`Could not replace previous login code: ${cleanupError.message}`);

  const { data: storedCode, error: insertError } = await db.from('passwordless_login_codes').insert({
    user_id: user.id,
    code_hash: codeHash,
    salt,
    attempts: 0,
    expires_at: expiresAt,
  }).select('id').single();
  if (insertError || !storedCode) throw new Error(`Login code could not be stored: ${insertError?.message || 'unknown error'}`);

  const sent = await sendLoginCodeEmail(email, code);
  if (!sent) {
    await db.from('passwordless_login_codes').delete().eq('id', storedCode.id);
    console.error('Passwordless login email delivery is unavailable.');
  }

  return json(req, { ok: true, message: GENERIC_CODE_REQUEST }, 202);
}

async function verifyEmailCode(req: Request, body: Record<string, unknown>) {
  const email = asString(body.email).trim().toLowerCase();
  const code = body.code;
  if (!validEmail(email) || !validCode(code)) {
    throw new HttpError(400, 'INVALID_LOGIN_CODE', GENERIC_CODE_ERROR);
  }

  const ipLimited = await enforceRateLimit(req, 'verify-login-code-ip', '', 15, 900);
  if (ipLimited) return ipLimited;
  const limited = await enforceRateLimit(req, 'verify-login-code', email, 5, 900);
  if (limited) return limited;

  const db = database();
  const now = new Date().toISOString();
  const { data: user, error: userError } = await db.from('app_users')
    .select('id,email,display_name,status,email_verified_at')
    .eq('email', email)
    .maybeSingle();
  if (userError) throw new Error(`Passwordless account lookup failed: ${userError.message}`);
  if (!user || user.status !== 'active') {
    throw new HttpError(401, 'INVALID_LOGIN_CODE', GENERIC_CODE_ERROR);
  }

  const { data: storedCode, error: codeError } = await db.from('passwordless_login_codes')
    .select('id,code_hash,salt,attempts,expires_at')
    .eq('user_id', user.id)
    .is('consumed_at', null)
    .gt('expires_at', now)
    .lt('attempts', MAX_CODE_ATTEMPTS)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (codeError) throw new Error(`Login code lookup failed: ${codeError.message}`);
  if (!storedCode) throw new HttpError(401, 'INVALID_LOGIN_CODE', GENERIC_CODE_ERROR);

  const expectedHash = await passwordlessCodeHash(email, storedCode.salt, code);
  if (!constantTimeEqual(expectedHash, storedCode.code_hash)) {
    const nextAttempts = Number(storedCode.attempts || 0) + 1;
    const update = await db.from('passwordless_login_codes').update({
      attempts: nextAttempts,
      ...(nextAttempts >= MAX_CODE_ATTEMPTS ? { consumed_at: now } : {}),
    }).eq('id', storedCode.id).eq('attempts', storedCode.attempts).is('consumed_at', null).select('id').maybeSingle();
    if (update.error) throw new Error(`Login code attempt could not be recorded: ${update.error.message}`);
    throw new HttpError(401, 'INVALID_LOGIN_CODE', GENERIC_CODE_ERROR);
  }

  const { data: consumed, error: consumeError } = await db.from('passwordless_login_codes').update({
    consumed_at: now,
    attempts: Number(storedCode.attempts || 0) + 1,
  }).eq('id', storedCode.id).eq('attempts', storedCode.attempts).is('consumed_at', null).gt('expires_at', now).select('id').maybeSingle();
  if (consumeError) throw new Error(`Login code consumption failed: ${consumeError.message}`);
  if (!consumed) throw new HttpError(401, 'INVALID_LOGIN_CODE', GENERIC_CODE_ERROR);

  if (!user.email_verified_at) {
    const { error: verifyError } = await db.from('app_users').update({ email_verified_at: now, updated_at: now })
      .eq('id', user.id).is('email_verified_at', null);
    if (verifyError) throw new Error(`Email verification timestamp failed: ${verifyError.message}`);
  }

  if (await hasActiveTotp(user.id)) {
    return json(req, await createLoginChallenge(user.id, body.rememberMe === true, 'email_code'));
  }
  const session = await createSession(user.id, req, body.rememberMe === true);
  return json(req, {
    user: { id: user.id, email: user.email, displayName: user.display_name },
    session,
  });
}

async function verifyTotpLogin(req: Request, body: Record<string, unknown>) {
  const challengeToken = asString(body.challengeToken);
  const ipLimited = await enforceRateLimit(req, 'verify-totp-login-ip', '', 20, 900);
  if (ipLimited) return ipLimited;
  const challengeLimited = await enforceRateLimit(req, 'verify-totp-login-token', await sha256Hex(challengeToken), 5, 900);
  if (challengeLimited) return challengeLimited;
  return json(req, await completeLoginChallenge(challengeToken, body.code, req));
}

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    if (body.action === 'request-email-code') return await requestEmailCode(req, body);
    if (body.action === 'verify-email-code') return await verifyEmailCode(req, body);
    if (body.action === 'verify-totp-login') return await verifyTotpLogin(req, body);
    return await loginWithPassword(req, body);
  } catch (error) { return handleError(req, error); }
});
