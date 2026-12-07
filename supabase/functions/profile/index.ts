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

async function readProfile(userId: string) {
  const db = database();
  const { data, error } = await db.from('app_users')
    .select('id,email,display_name,username,avatar_path')
    .eq('id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error || !data) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil de esta cuenta.');

  let avatarUrl: string | null = null;
  if (data.avatar_path) {
    const { data: signed, error: signedError } = await db.storage.from(AVATAR_BUCKET)
      .createSignedUrl(data.avatar_path, SIGNED_URL_SECONDS);
    if (signedError) throw new Error(`Avatar URL creation failed: ${signedError.message}`);
    avatarUrl = signed.signedUrl;
  }

  return {
    id: data.id,
    email: data.email,
    displayName: data.display_name || '',
    username: data.username || '',
    avatarUrl,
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
      const displayName = normalizeDisplayName(body.displayName);
      const username = normalizeUsername(body.username);
      const { error } = await db.from('app_users').update({
        display_name: displayName,
        username,
        updated_at: new Date().toISOString(),
      }).eq('id', identity.userId);
      if (error?.code === '23505') throw new HttpError(409, 'USERNAME_TAKEN', 'Ese nombre de usuario ya está en uso. Elige otro.');
      if (error) throw new Error(`Profile update failed: ${error.message}`);
      return json(req, { ok: true, user: await readProfile(identity.userId) });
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
