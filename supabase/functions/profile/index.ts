import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

const AVATAR_BUCKET = 'avatars';
const MAX_AVATAR_BYTES = 1_400_000;
const SIGNED_URL_SECONDS = 604_800;

function normalizeUsername(value: unknown): string | null {
  if (typeof value !== 'string') throw new HttpError(400, 'INVALID_USERNAME', 'El nombre de usuario no es válido.');
  const username = value.trim().toLowerCase();
  if (!username) return null;
  if (username.length < 3 || username.length > 24 || !/^[a-z0-9][a-z0-9._-]{2,23}$/.test(username)) {
    throw new HttpError(400, 'INVALID_USERNAME', 'El usuario debe tener entre 3 y 24 caracteres y solo puede incluir letras, números, puntos, guiones y guiones bajos.');
  }
  return username;
}

function normalizeDisplayName(value: unknown): string {
  if (typeof value !== 'string') throw new HttpError(400, 'INVALID_DISPLAY_NAME', 'El nombre de perfil no es válido.');
  const name = value.trim();
  if (name.length > 80) throw new HttpError(400, 'INVALID_DISPLAY_NAME', 'El nombre no puede superar los 80 caracteres.');
  return name;
}

function decodeBase64(value: unknown): Uint8Array {
  if (typeof value !== 'string' || value.length < 16 || value.length > Math.ceil(MAX_AVATAR_BYTES / 3) * 4 + 8) {
    throw new HttpError(400, 'INVALID_AVATAR', 'La imagen no es válida o supera el tamaño permitido.');
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new HttpError(400, 'INVALID_AVATAR', 'El archivo de imagen está dañado.');
  let binary: string;
  try { binary = atob(value); } catch { throw new HttpError(400, 'INVALID_AVATAR', 'No fue posible leer la imagen.'); }
  if (binary.length === 0 || binary.length > MAX_AVATAR_BYTES) throw new HttpError(413, 'AVATAR_TOO_LARGE', 'La imagen no puede superar 1,4 MB.');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function detectImage(mimeType: unknown, bytes: Uint8Array): { mimeType: string; extension: string } {
  if (mimeType === 'image/jpeg' && bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }
  if (mimeType === 'image/png' && bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return { mimeType: 'image/png', extension: 'png' };
  }
  if (mimeType === 'image/webp' && bytes.length >= 12
      && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
      && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') {
    return { mimeType: 'image/webp', extension: 'webp' };
  }
  throw new HttpError(400, 'UNSUPPORTED_AVATAR', 'Utiliza una imagen JPEG, PNG o WebP válida.');
}

function cleanText(value: unknown, field: string, maximum: number): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new HttpError(400, 'INVALID_PROFILE_FIELD', `El campo ${field} no es válido.`);
  const normalized = value.trim();
  if (normalized.length > maximum) throw new HttpError(400, 'PROFILE_FIELD_TOO_LONG', `El campo ${field} no puede superar ${maximum} caracteres.`);
  return normalized;
}

function normalizeUrl(value: unknown, field: string): string {
  const input = cleanText(value, field, 2048);
  if (!input) return '';
  let parsed: URL;
  try { parsed = new URL(input); } catch { throw new HttpError(400, 'INVALID_PROFILE_URL', `Introduce una dirección web válida en ${field}.`); }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
    throw new HttpError(400, 'INVALID_PROFILE_URL', `La dirección de ${field} debe comenzar con https:// o http:// y no incluir credenciales.`);
  }
  return parsed.toString();
}

function normalizeTimezone(value: unknown): string {
  const timezone = cleanText(value || 'America/Bogota', 'zona horaria', 64);
  try { new Intl.DateTimeFormat('es', { timeZone: timezone }).format(new Date()); }
  catch { throw new HttpError(400, 'INVALID_TIMEZONE', 'Selecciona una zona horaria válida.'); }
  return timezone;
}

async function readProfile(userId: string) {
  const db = database();
  const { data, error } = await db.from('app_users')
    .select('id,email,display_name,username,avatar_path,email_verified_at,created_at')
    .eq('id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error || !data) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil de esta cuenta.');

  const displayParts = String(data.display_name || '').trim().split(/\s+/).filter(Boolean);
  const { error: profileCreateError } = await db.from('user_profiles').upsert({
    user_id: userId,
    first_name: displayParts.shift() || '',
    last_name: displayParts.join(' '),
  }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (profileCreateError) throw new Error(`Profile defaults could not be created: ${profileCreateError.message}`);
  const { error: notificationCreateError } = await db.from('user_notification_preferences')
    .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (notificationCreateError) throw new Error(`Notification defaults could not be created: ${notificationCreateError.message}`);

  const [profileResult, notificationResult] = await Promise.all([
    db.from('user_profiles').select('first_name,last_name,bio,job_title,company,website_url,social_url,phone_country_code,phone_number,phone_verified_at,country,city,address,timezone,preferred_language')
      .eq('user_id', userId).maybeSingle(),
    db.from('user_notification_preferences').select('email_security,email_account_activity,email_product_updates,push_security,push_account_activity,push_product_updates,sms_security,sms_account_activity,sms_product_updates')
      .eq('user_id', userId).maybeSingle(),
  ]);
  if (profileResult.error || !profileResult.data) throw new Error(`Profile details could not be read: ${profileResult.error?.message || 'missing row'}`);
  if (notificationResult.error || !notificationResult.data) throw new Error(`Notification preferences could not be read: ${notificationResult.error?.message || 'missing row'}`);

  let avatarUrl: string | null = null;
  if (data.avatar_path) {
    const { data: signed, error: signedError } = await db.storage.from(AVATAR_BUCKET)
      .createSignedUrl(data.avatar_path, SIGNED_URL_SECONDS);
    if (signedError) throw new Error(`Avatar URL creation failed: ${signedError.message}`);
    avatarUrl = signed.signedUrl;
  }
  const profile = profileResult.data;
  const notifications = notificationResult.data;
  return {
    id: data.id,
    email: data.email,
    emailVerifiedAt: data.email_verified_at,
    displayName: data.display_name || '',
    username: data.username || '',
    avatarUrl,
    firstName: profile.first_name || '',
    lastName: profile.last_name || '',
    bio: profile.bio || '',
    jobTitle: profile.job_title || '',
    company: profile.company || '',
    websiteUrl: profile.website_url || '',
    socialUrl: profile.social_url || '',
    phoneCountryCode: profile.phone_country_code || '+57',
    phoneNumber: profile.phone_number || '',
    phoneVerifiedAt: profile.phone_verified_at,
    country: profile.country || '',
    city: profile.city || '',
    address: profile.address || '',
    timezone: profile.timezone || 'America/Bogota',
    preferredLanguage: profile.preferred_language || 'es',
    notifications,
    createdAt: data.created_at,
  };
}

function normalizeProfile(body: Record<string, unknown>) {
  const firstName = cleanText(body.firstName, 'nombre', 60);
  const lastName = cleanText(body.lastName, 'apellido', 60);
  const displayName = `${firstName} ${lastName}`.trim();
  if (displayName.length > 80) throw new HttpError(400, 'DISPLAY_NAME_TOO_LONG', 'El nombre y el apellido juntos no pueden superar 80 caracteres.');
  const bio = cleanText(body.bio, 'biografía', 240);
  const jobTitle = cleanText(body.jobTitle, 'cargo', 100);
  const company = cleanText(body.company, 'empresa', 100);
  const phoneCountryCode = cleanText(body.phoneCountryCode || '+57', 'código de país', 5);
  if (!/^\+[1-9][0-9]{0,3}$/.test(phoneCountryCode)) throw new HttpError(400, 'INVALID_PHONE_COUNTRY_CODE', 'Selecciona un código de país válido.');
  const phoneNumber = cleanText(body.phoneNumber, 'teléfono', 24);
  if (phoneNumber && !/^[0-9\s().-]{6,24}$/.test(phoneNumber)) throw new HttpError(400, 'INVALID_PHONE', 'El teléfono contiene caracteres no válidos.');
  const preferredLanguage = cleanText(body.preferredLanguage || 'es', 'idioma', 5);
  if (!['es', 'en', 'pt', 'fr'].includes(preferredLanguage)) throw new HttpError(400, 'INVALID_LANGUAGE', 'Selecciona un idioma disponible.');
  const username = normalizeUsername(body.username);
  return {
    displayName,
    username,
    profile: {
      first_name: firstName,
      last_name: lastName,
      bio,
      job_title: jobTitle,
      company,
      website_url: normalizeUrl(body.websiteUrl, 'sitio web'),
      social_url: normalizeUrl(body.socialUrl, 'enlace social'),
      phone_country_code: phoneCountryCode,
      phone_number: phoneNumber,
      country: cleanText(body.country, 'país', 80),
      city: cleanText(body.city, 'ciudad', 100),
      address: cleanText(body.address, 'dirección', 240),
      timezone: normalizeTimezone(body.timezone),
      preferred_language: preferredLanguage,
      updated_at: new Date().toISOString(),
    },
  };
}

async function removeStoredAvatar(path: string | null) {
  if (!path) return;
  const { error } = await database().storage.from(AVATAR_BUCKET).remove([path]);
  if (error) console.warn('Old avatar cleanup failed:', error.message);
}

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;

  try {
    const body = await readJson(req);
    const identity = await authenticate(req);
    const limited = await enforceRateLimit(req, 'profile', identity.userId, 40, 60);
    if (limited) return limited;
    const db = database();

    if (body.action === 'get') {
      return json(req, { user: await readProfile(identity.userId) });
    }

    if (body.action === 'update') {
      const normalized = normalizeProfile(body);
      const { data: previousPhone, error: phoneLookupError } = await db.from('user_profiles')
        .select('phone_country_code,phone_number,phone_verified_at').eq('user_id', identity.userId).maybeSingle();
      if (phoneLookupError) throw new Error(`Profile phone status lookup failed: ${phoneLookupError.message}`);
      const samePhone = previousPhone
        && previousPhone.phone_country_code === normalized.profile.phone_country_code
        && previousPhone.phone_number === normalized.profile.phone_number;
      const { error: detailError } = await db.from('user_profiles').upsert({
        user_id: identity.userId,
        ...normalized.profile,
        phone_verified_at: samePhone ? previousPhone.phone_verified_at : null,
      }, { onConflict: 'user_id' });
      if (detailError) throw new Error(`Profile details update failed: ${detailError.message}`);
      const { error } = await db.from('app_users').update({
        display_name: normalized.displayName,
        username: normalized.username,
        updated_at: new Date().toISOString(),
      }).eq('id', identity.userId);
      if (error?.code === '23505') throw new HttpError(409, 'USERNAME_TAKEN', 'Ese nombre de usuario ya está en uso. Elige otro.');
      if (error) throw new Error(`Profile update failed: ${error.message}`);
      return json(req, { ok: true, user: await readProfile(identity.userId) });
    }

    if (body.action === 'notifications-update') {
      const raw = body.preferences && typeof body.preferences === 'object' ? body.preferences as Record<string, unknown> : {};
      const next = {
        user_id: identity.userId,
        email_security: true,
        email_account_activity: raw.email_account_activity === true,
        email_product_updates: raw.email_product_updates === true,
        push_security: raw.push_security === true,
        push_account_activity: raw.push_account_activity === true,
        push_product_updates: raw.push_product_updates === true,
        sms_security: raw.sms_security === true,
        sms_account_activity: raw.sms_account_activity === true,
        sms_product_updates: raw.sms_product_updates === true,
        updated_at: new Date().toISOString(),
      };
      const { error } = await db.from('user_notification_preferences').upsert(next, { onConflict: 'user_id' });
      if (error) throw new Error(`Notification preferences update failed: ${error.message}`);
      return json(req, { ok: true, preferences: next });
    }

    if (body.action === 'phone-verification-request') {
      throw new HttpError(503, 'PHONE_VERIFICATION_UNAVAILABLE', 'La verificación por SMS no está configurada en este proyecto. El teléfono permanece sin verificar.');
    }

    if (body.action === 'avatar-upload') {
      const bytes = decodeBase64(body.data);
      const image = detectImage(body.mimeType, bytes);
      const { data: current, error: currentError } = await db.from('app_users')
        .select('avatar_path').eq('id', identity.userId).maybeSingle();
      if (currentError || !current) throw new Error('Could not read current profile avatar.');

      const path = `${identity.userId}/${crypto.randomUUID()}.${image.extension}`;
      const { error: uploadError } = await db.storage.from(AVATAR_BUCKET).upload(path, bytes, {
        contentType: image.mimeType,
        cacheControl: '3600',
        upsert: false,
      });
      if (uploadError) throw new Error(`Avatar upload failed: ${uploadError.message}`);

      const { error: updateError } = await db.from('app_users').update({
        avatar_path: path,
        updated_at: new Date().toISOString(),
      }).eq('id', identity.userId);
      if (updateError) {
        await removeStoredAvatar(path);
        throw new Error(`Avatar profile update failed: ${updateError.message}`);
      }

      await removeStoredAvatar(current.avatar_path);
      return json(req, { ok: true, user: await readProfile(identity.userId) });
    }

    if (body.action === 'avatar-delete') {
      const { data: current, error: currentError } = await db.from('app_users')
        .select('avatar_path').eq('id', identity.userId).maybeSingle();
      if (currentError || !current) throw new Error('Could not read current profile avatar.');
      const { error } = await db.from('app_users').update({
        avatar_path: null,
        updated_at: new Date().toISOString(),
      }).eq('id', identity.userId);
      if (error) throw new Error(`Avatar removal failed: ${error.message}`);
      await removeStoredAvatar(current.avatar_path);
      return json(req, { ok: true, user: await readProfile(identity.userId) });
    }

    throw new HttpError(400, 'UNKNOWN_ACTION', 'La acción de perfil solicitada no existe.');
  } catch (error) {
    return handleError(req, error);
  }
});
