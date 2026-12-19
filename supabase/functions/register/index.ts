import { database } from '../_shared/database.ts';
import { hashPassword, validEmail } from '../_shared/crypto.ts';
import { createSession } from '../_shared/sessions.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

const TERMS_VERSION = '2026-12-14';
const PRIVACY_VERSION = '2026-12-14';

function normalizeFullName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/gu, ' ');
}

function validFullName(value: string): boolean {
  const length = Array.from(value).length;
  return length >= 2 && length <= 80 && !/[\u0000-\u001F\u007F]/u.test(value);
}

function validRegistrationPassword(value: unknown): value is string {
  return typeof value === 'string'
    && Array.from(value).length >= 10
    && value.length <= 128
    && new TextEncoder().encode(value).byteLength <= 256
    && /\p{Lu}/u.test(value)
    && /\p{Ll}/u.test(value)
    && /\p{N}/u.test(value)
    && /[\p{P}\p{S}]/u.test(value);
}

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    const honeypot = typeof body.website === 'string' ? body.website.trim() : '';
    if (honeypot) {
      throw new HttpError(400, 'REGISTRATION_REJECTED', 'No fue posible completar el registro. Revisa los datos e inténtalo de nuevo.');
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = body.password;
    const displayName = normalizeFullName(body.displayName);
    if (!validEmail(email)) throw new HttpError(400, 'INVALID_EMAIL', 'Introduce una dirección de correo electrónico válida.');
    if (!validFullName(displayName)) throw new HttpError(400, 'INVALID_FULL_NAME', 'Escribe tu nombre completo (entre 2 y 80 caracteres).');
    if (!validRegistrationPassword(password)) {
      throw new HttpError(400, 'WEAK_PASSWORD', 'La contraseña debe tener al menos 10 caracteres e incluir mayúscula, minúscula, número y símbolo.');
    }
    if (body.termsAccepted !== true || body.termsVersion !== TERMS_VERSION || body.privacyPolicyVersion !== PRIVACY_VERSION) {
      throw new HttpError(400, 'CONSENT_REQUIRED', 'Debes revisar y aceptar la versión vigente de los Términos de Servicio y la Política de Privacidad.');
    }

    const ipLimited = await enforceRateLimit(req, 'register-ip', '', 20, 3600);
    if (ipLimited) return ipLimited;
    const emailLimited = await enforceRateLimit(req, 'register-email', email, 5, 3600);
    if (emailLimited) return emailLimited;

    const passwordHash = await hashPassword(password);
    const { data: user, error } = await database().rpc('register_app_user_with_consent', {
      p_email: email,
      p_password_hash: passwordHash,
      p_display_name: displayName,
      p_terms_version: TERMS_VERSION,
      p_privacy_version: PRIVACY_VERSION,
    });

    if (error) {
      if (error.code === '23505') throw new HttpError(409, 'ACCOUNT_NOT_CREATED', 'No se pudo crear una cuenta con esos datos.');
      if (error.code === '22023') throw new HttpError(400, 'INVALID_REGISTRATION', 'Los datos de registro no cumplen los requisitos.');
      throw new Error('Account creation failed: ' + error.message);
    }
    if (!user || typeof user.id !== 'string' || typeof user.email !== 'string') {
      throw new Error('Atomic registration RPC returned an invalid account record.');
    }
    const session = await createSession(user.id, req, false);
    return json(req, { user: { id: user.id, email: user.email, displayName: user.display_name }, session }, 201);
  } catch (error) {
    return handleError(req, error);
  }
});
