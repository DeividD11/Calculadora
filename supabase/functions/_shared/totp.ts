import { database } from './database.ts';
import { randomToken, sha256Hex } from './crypto.ts';
import { createSession } from './sessions.ts';
import { HttpError } from './http.ts';

const encoder = new TextEncoder();
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const CHALLENGE_TTL_MS = 5 * 60_000;
const MAX_CHALLENGE_ATTEMPTS = 5;

function masterSecret(): string {
  const dedicated = Deno.env.get('APP_TOTP_ENCRYPTION_KEY');
  if (dedicated && dedicated.length >= 32) return dedicated;
  const named = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (named) {
    try {
      const keys = JSON.parse(named) as Record<string, unknown>;
      if (typeof keys.default === 'string' && keys.default.startsWith('sb_secret_')) return keys.default;
    } catch { throw new Error('SUPABASE_SECRET_KEYS no contiene un objeto JSON válido.'); }
  }
  const fallback = Deno.env.get('SUPABASE_SECRET_KEY')
    || Deno.env.get('APP_SERVICE_ROLE_KEY')
    || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!fallback) throw new Error('No hay una clave privada configurada para proteger el secreto TOTP.');
  return fallback;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function encryptionKey(): Promise<CryptoKey> {
  const material = await crypto.subtle.digest('SHA-256', encoder.encode(`calculadora:totp-secret:v1:${masterSecret()}`));
  return crypto.subtle.importKey('raw', material, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptTotpSecret(secret: string): Promise<{ secretCiphertext: string; secretIv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(), encoder.encode(secret));
  return { secretCiphertext: toBase64(new Uint8Array(encrypted)), secretIv: toBase64(iv) };
}

export async function decryptTotpSecret(ciphertext: string, iv: string): Promise<string> {
  try {
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(iv) }, await encryptionKey(), fromBase64(ciphertext));
    return new TextDecoder().decode(decrypted);
  } catch { throw new Error('No fue posible descifrar el factor TOTP; revisa la clave privada de servidor.'); }
}

export function randomTotpSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  let buffer = 0; let bits = 0; let output = '';
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte; bits += 8;
    while (bits >= 5) { output += BASE32[(buffer >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += BASE32[(buffer << (5 - bits)) & 31];
  return output;
}

function decodeBase32(value: string): Uint8Array {
  const normalized = value.toUpperCase().replace(/=+$/g, '').replace(/\s/g, '');
  let buffer = 0; let bits = 0; const output: number[] = [];
  for (const character of normalized) {
    const index = BASE32.indexOf(character);
    if (index < 0) throw new Error('Secreto TOTP no válido.');
    buffer = (buffer << 5) | index; bits += 5;
    if (bits >= 8) { output.push((buffer >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(output);
}

async function totpForStep(secret: string, step: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', decodeBase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  let counter = BigInt(step);
  const message = new Uint8Array(8);
  for (let index = 7; index >= 0; index -= 1) { message[index] = Number(counter & 255n); counter >>= 8n; }
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, message));
  const offset = signature[signature.length - 1] & 15;
  const binary = ((signature[offset] & 127) << 24) | (signature[offset + 1] << 16) | (signature[offset + 2] << 8) | signature[offset + 3];
  return String(binary % 1_000_000).padStart(6, '0');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

export async function verifyTotp(secret: string, code: unknown): Promise<number | null> {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(Date.now() / 30_000);
  for (const step of [current - 1, current, current + 1]) {
    if (step < 0) continue;
    if (constantTimeEqual(await totpForStep(secret, step), code)) return step;
  }
  return null;
}

export async function hasActiveTotp(userId: string): Promise<boolean> {
  const { data, error } = await database().from('app_user_totp_factors')
    .select('user_id').eq('user_id', userId).eq('status', 'active').maybeSingle();
  if (error) throw new Error(`No fue posible consultar la autenticación en dos pasos: ${error.message}`);
  return Boolean(data);
}

export async function createLoginChallenge(userId: string, rememberMe: boolean, authMethod: 'password' | 'email_code') {
  const challengeToken = randomToken();
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS).toISOString();
  const { error } = await database().from('app_login_challenges').insert({
    user_id: userId,
    token_hash: await sha256Hex(challengeToken),
    remember_me: rememberMe,
    auth_method: authMethod,
    expires_at: expiresAt,
  });
  if (error) throw new Error(`No fue posible crear el desafío de segundo factor: ${error.message}`);
  return { requiresTwoFactor: true, challengeToken, challengeExpiresAt: expiresAt };
}

async function failChallenge(db: ReturnType<typeof database>, challenge: Record<string, unknown>, now: string) {
  const attempts = Number(challenge.attempts || 0) + 1;
  const { error } = await db.from('app_login_challenges').update({
    attempts,
    ...(attempts >= MAX_CHALLENGE_ATTEMPTS ? { consumed_at: now } : {}),
  }).eq('id', challenge.id).eq('attempts', challenge.attempts).is('consumed_at', null);
  if (error) throw new Error(`No fue posible registrar el intento del segundo factor: ${error.message}`);
}

export async function completeLoginChallenge(challengeToken: unknown, code: unknown, req: Request, rememberMeOverride?: boolean) {
  if (typeof challengeToken !== 'string' || challengeToken.length < 32 || challengeToken.length > 256) {
    throw new HttpError(401, 'TWO_FACTOR_CHALLENGE_INVALID', 'El desafío de seguridad expiró. Inicia sesión de nuevo.');
  }
  const db = database();
  const now = new Date().toISOString();
  const { data: challenge, error: challengeError } = await db.from('app_login_challenges')
    .select('id,user_id,remember_me,attempts,expires_at')
    .eq('token_hash', await sha256Hex(challengeToken))
    .is('consumed_at', null)
    .gt('expires_at', now)
    .lt('attempts', MAX_CHALLENGE_ATTEMPTS)
    .maybeSingle();
  if (challengeError) throw new Error(`No fue posible consultar el desafío de seguridad: ${challengeError.message}`);
  if (!challenge) throw new HttpError(401, 'TWO_FACTOR_CHALLENGE_INVALID', 'El desafío expiró o ya fue utilizado. Inicia sesión de nuevo.');

  const { data: factor, error: factorError } = await db.from('app_user_totp_factors')
    .select('secret_ciphertext,secret_iv,last_used_step').eq('user_id', challenge.user_id).eq('status', 'active').maybeSingle();
  if (factorError || !factor) throw new HttpError(401, 'TWO_FACTOR_NOT_AVAILABLE', 'La autenticación en dos pasos ya no está disponible para esta cuenta.');

  const normalizedCode = typeof code === 'string' ? code.trim() : '';
  let accepted = false;
  const secret = await decryptTotpSecret(factor.secret_ciphertext, factor.secret_iv);
  if (/^\d{6}$/.test(normalizedCode)) {
    const step = await verifyTotp(secret, normalizedCode);
    if (step !== null && (factor.last_used_step === null || factor.last_used_step === undefined || step > Number(factor.last_used_step))) {
      const update = await db.from('app_user_totp_factors').update({ last_used_step: step, updated_at: now })
        .eq('user_id', challenge.user_id).eq('status', 'active')
        .or(`last_used_step.is.null,last_used_step.lt.${step}`).select('user_id').maybeSingle();
      if (update.error) throw new Error(`No fue posible validar el código de segundo factor: ${update.error.message}`);
      accepted = Boolean(update.data);
    }
  } else {
    const recoveryCode = normalizedCode.toUpperCase().replace(/[\s-]/g, '');
    if (/^[A-Z2-7]{10}$/.test(recoveryCode)) {
      const hash = await sha256Hex(`${challenge.user_id}:${recoveryCode}`);
      const used = await db.from('app_user_totp_backup_codes').update({ used_at: now })
        .eq('user_id', challenge.user_id).eq('code_hash', hash).is('used_at', null).select('id').maybeSingle();
      if (used.error) throw new Error(`No fue posible validar el código de respaldo: ${used.error.message}`);
      accepted = Boolean(used.data);
    }
  }

  if (!accepted) {
    await failChallenge(db, challenge, now);
    throw new HttpError(401, 'TWO_FACTOR_CODE_INVALID', 'El código no es válido o ya fue utilizado. Comprueba la hora del dispositivo o usa otro código de respaldo.');
  }

  const { data: consumed, error: consumeError } = await db.from('app_login_challenges').update({ consumed_at: now })
    .eq('id', challenge.id).eq('attempts', challenge.attempts).is('consumed_at', null).gt('expires_at', now).select('id').maybeSingle();
  if (consumeError) throw new Error(`No fue posible consumir el desafío de acceso: ${consumeError.message}`);
  if (!consumed) throw new HttpError(401, 'TWO_FACTOR_CHALLENGE_INVALID', 'El desafío ya fue utilizado. Inicia sesión de nuevo.');

  const { data: user, error: userError } = await db.from('app_users')
    .select('id,email,display_name,status').eq('id', challenge.user_id).eq('status', 'active').maybeSingle();
  if (userError || !user) throw new HttpError(401, 'TWO_FACTOR_CHALLENGE_INVALID', 'La cuenta ya no está disponible.');
  const session = await createSession(user.id, req, rememberMeOverride === true || challenge.remember_me === true);
  return { user: { id: user.id, email: user.email, displayName: user.display_name }, session };
}

export function generateBackupCodes(count = 10): string[] {
  const alphabet = BASE32;
  return Array.from({ length: count }, () => {
    const bytes = crypto.getRandomValues(new Uint8Array(7));
    let value = 0n;
    for (const byte of bytes) value = (value << 8n) | BigInt(byte);
    let output = '';
    for (let index = 0; index < 10; index += 1) { output = alphabet[Number(value & 31n)] + output; value >>= 5n; }
    return output;
  });
}

export async function hashBackupCode(userId: string, code: string): Promise<string> {
  return sha256Hex(`${userId}:${code.toUpperCase().replace(/[\s-]/g, '')}`);
}
