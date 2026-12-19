import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { hashPassword, randomToken, sha256Hex, validEmail, validPassword, validUuid, verifyPassword } from '../_shared/crypto.ts';
import { sendEmailChangeVerificationEmail } from '../_shared/email.ts';
import { decryptTotpSecret, encryptTotpSecret, generateBackupCodes, hashBackupCode, randomTotpSecret, verifyTotp } from '../_shared/totp.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}


const AVATAR_BUCKET = 'avatars';
const EXPORT_BATCH_SIZE = 500;

function describeDevice(userAgent: string | null) {
  const ua = userAgent || '';
  const browser = /Edg\//.test(ua) ? 'Microsoft Edge'
    : /OPR\//.test(ua) ? 'Opera'
    : /Firefox\//.test(ua) ? 'Mozilla Firefox'
    : /Chrome\//.test(ua) ? 'Google Chrome'
    : /Safari\//.test(ua) ? 'Safari'
    : ua ? 'Navegador no identificado' : 'Navegador no disponible';
  const operatingSystem = /Windows NT/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS'
    : /iPhone|iPad|iPod/.test(ua) ? 'iOS / iPadOS'
    : /Android/.test(ua) ? 'Android'
    : /Linux/.test(ua) ? 'Linux'
    : 'Sistema no identificado';
  const deviceType = /Mobile|Android|iPhone|iPod/i.test(ua) ? 'Móvil' : /iPad|Tablet/i.test(ua) ? 'Tableta' : 'Escritorio';
  return { browser, operatingSystem, deviceType, label: `${browser} · ${operatingSystem}` };
}

const COUNTRY_NAMES: Record<string, string> = { CO: 'Colombia', ES: 'España', US: 'Estados Unidos', MX: 'México', AR: 'Argentina', CL: 'Chile', PE: 'Perú', BR: 'Brasil', GB: 'Reino Unido', CA: 'Canadá' };

async function listSessions(req: Request, userId: string, currentSessionId: string) {
  const { data, error } = await database().from('user_sessions')
    .select('id,created_at,last_activity_at,expires_at,remember_me,user_agent,ip_country')
    .eq('user_id', userId).is('revoked_at', null).gt('refresh_expires_at', new Date().toISOString())
    .order('last_activity_at', { ascending: false }).limit(50);
  if (error) throw new Error(`No fue posible cargar las sesiones activas: ${error.message}`);
  return (data || []).map((session) => {
    const device = describeDevice(session.user_agent);
    const countryCode = typeof session.ip_country === 'string' ? session.ip_country.toUpperCase() : '';
    return {
      id: session.id,
      current: session.id === currentSessionId,
      ...device,
      location: countryCode ? (COUNTRY_NAMES[countryCode] || countryCode) : 'Ubicación aproximada no disponible',
      createdAt: session.created_at,
      lastActivityAt: session.last_activity_at,
      expiresAt: session.expires_at,
      remembered: session.remember_me === true,
    };
  });
}

async function beginTotpSetup(req: Request, userId: string, body: Record<string, unknown>) {
  const limited = await enforceRateLimit(req, 'totp-begin', userId, 3, 1800);
  if (limited) return limited;
  const password = asString(body.currentPassword);
  if (!password || password.length > 128) throw new HttpError(400, 'CURRENT_PASSWORD_REQUIRED', 'Introduce tu contraseña actual para configurar la autenticación en dos pasos.');
  const db = database();
  const { data: user, error: userError } = await db.from('app_users').select('email,password_hash').eq('id', userId).eq('status', 'active').maybeSingle();
  if (userError || !user) throw new HttpError(404, 'ACCOUNT_NOT_FOUND', 'No se encontró la cuenta.');
  if (!await verifyPassword(password, user.password_hash)) throw new HttpError(401, 'CURRENT_PASSWORD_INVALID', 'La contraseña actual es incorrecta.');
  const { data: existing, error } = await db.from('app_user_totp_factors').select('status').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(`No fue posible consultar el factor TOTP: ${error.message}`);
  if (existing?.status === 'active') throw new HttpError(409, 'TOTP_ALREADY_ENABLED', 'La autenticación con app ya está activada.');

  const secret = randomTotpSecret();
  const encrypted = await encryptTotpSecret(secret);
  const pendingExpiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  const { error: saveError } = await db.from('app_user_totp_factors').upsert({
    user_id: userId,
    secret_ciphertext: encrypted.secretCiphertext,
    secret_iv: encrypted.secretIv,
    status: 'pending',
    pending_expires_at: pendingExpiresAt,
    last_used_step: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (saveError) throw new Error(`No fue posible guardar el inicio de configuración TOTP: ${saveError.message}`);
  const label = encodeURIComponent(`Calculadora:${user.email}`);
  const issuer = encodeURIComponent('Calculadora');
  return { ok: true, secret, otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`, expiresAt: pendingExpiresAt };
}

async function confirmTotpSetup(userId: string, code: unknown) {
  const db = database();
  const { data: factor, error } = await db.from('app_user_totp_factors')
    .select('secret_ciphertext,secret_iv,pending_expires_at,status').eq('user_id', userId).maybeSingle();
  if (error || !factor || factor.status !== 'pending' || !factor.pending_expires_at || Date.parse(factor.pending_expires_at) <= Date.now()) {
    throw new HttpError(400, 'TOTP_SETUP_EXPIRED', 'La configuración caducó. Inicia el proceso de nuevo.');
  }
  const secret = await decryptTotpSecret(factor.secret_ciphertext, factor.secret_iv);
  const matchedStep = await verifyTotp(secret, code);
  if (matchedStep === null) throw new HttpError(400, 'TOTP_CODE_INVALID', 'El código no coincide. Comprueba la hora del teléfono y vuelve a intentarlo.');

  const backupCodes = generateBackupCodes(10);
  const rows = await Promise.all(backupCodes.map(async (codeValue) => ({ user_id: userId, code_hash: await hashBackupCode(userId, codeValue) })));
  const { error: cleanupError } = await db.from('app_user_totp_backup_codes').delete().eq('user_id', userId);
  if (cleanupError) throw new Error(`No fue posible preparar los códigos de respaldo: ${cleanupError.message}`);
  const { error: insertError } = await db.from('app_user_totp_backup_codes').insert(rows);
  if (insertError) throw new Error(`No fue posible guardar los códigos de respaldo: ${insertError.message}`);
  const { data: updated, error: updateError } = await db.from('app_user_totp_factors').update({
    status: 'active', pending_expires_at: null, last_used_step: matchedStep, updated_at: new Date().toISOString(),
  }).eq('user_id', userId).eq('status', 'pending').select('user_id').maybeSingle();
  if (updateError || !updated) {
    await db.from('app_user_totp_backup_codes').delete().eq('user_id', userId);
    throw new Error(`No fue posible activar el factor TOTP: ${updateError?.message || 'factor no disponible'}`);
  }
  return { ok: true, enabled: true, backupCodes, backupCodesRemaining: backupCodes.length };
}

async function getTotpStatus(userId: string) {
  const db = database();
  const [factor, codes] = await Promise.all([
    db.from('app_user_totp_factors').select('status').eq('user_id', userId).maybeSingle(),
    db.from('app_user_totp_backup_codes').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('used_at', null),
  ]);
  if (factor.error || codes.error) throw new Error(`No fue posible consultar el estado de la autenticación en dos pasos: ${factor.error?.message || codes.error?.message}`);
  return { enabled: factor.data?.status === 'active', pending: factor.data?.status === 'pending', backupCodesRemaining: codes.count || 0, methods: { authenticatorApp: true, passkeys: false, sms: false } };
}

async function disableTotp(req: Request, userId: string, body: Record<string, unknown>) {
  const limited = await enforceRateLimit(req, 'totp-disable', userId, 4, 1800);
  if (limited) return limited;
  const password = asString(body.currentPassword);
  const code = asString(body.code);
  if (!password || !code) throw new HttpError(400, 'TOTP_DISABLE_INPUT_REQUIRED', 'Introduce tu contraseña y un código de autenticación o respaldo.');
  const db = database();
  const [user, factor] = await Promise.all([
    db.from('app_users').select('password_hash').eq('id', userId).eq('status', 'active').maybeSingle(),
    db.from('app_user_totp_factors').select('secret_ciphertext,secret_iv,last_used_step,status').eq('user_id', userId).maybeSingle(),
  ]);
  if (user.error || !user.data || factor.error || !factor.data || factor.data.status !== 'active') throw new HttpError(400, 'TOTP_NOT_ENABLED', 'La autenticación en dos pasos no está activada.');
  if (!await verifyPassword(password, user.data.password_hash)) throw new HttpError(401, 'CURRENT_PASSWORD_INVALID', 'La contraseña actual es incorrecta.');
  let accepted = false;
  const secret = await decryptTotpSecret(factor.data.secret_ciphertext, factor.data.secret_iv);
  if (/^\d{6}$/.test(code)) {
    const step = await verifyTotp(secret, code);
    if (step !== null && (factor.data.last_used_step === null || factor.data.last_used_step === undefined || step > Number(factor.data.last_used_step))) accepted = true;
  } else {
    const hash = await hashBackupCode(userId, code);
    const used = await db.from('app_user_totp_backup_codes').update({ used_at: new Date().toISOString() })
      .eq('user_id', userId).eq('code_hash', hash).is('used_at', null).select('id').maybeSingle();
    if (used.error) throw new Error(`No fue posible consumir el código de respaldo: ${used.error.message}`);
    accepted = Boolean(used.data);
  }
  if (!accepted) throw new HttpError(401, 'TOTP_CODE_INVALID', 'El código de autenticación o respaldo no es válido.');
  const { error: updateError } = await db.from('app_user_totp_factors').update({
    status: 'disabled', secret_ciphertext: '', secret_iv: '', pending_expires_at: null, last_used_step: null, updated_at: new Date().toISOString(),
  }).eq('user_id', userId).eq('status', 'active');
  if (updateError) throw new Error(`No fue posible desactivar el segundo factor: ${updateError.message}`);
  const { error: deleteError } = await db.from('app_user_totp_backup_codes').delete().eq('user_id', userId);
  if (deleteError) throw new Error(`El segundo factor se desactivó, pero no se pudieron limpiar los códigos antiguos: ${deleteError.message}`);
  return { ok: true, enabled: false };
}

async function countOwnedRows(table: string, userId: string): Promise<number> {
  const { count, error } = await database().from(table).select('user_id', { count: 'exact', head: true }).eq('user_id', userId);
  if (error) throw new Error(`No fue posible contar ${table}: ${error.message}`);
  return count || 0;
}

async function listUserAvatarFiles(userId: string) {
  const storage = database().storage.from(AVATAR_BUCKET);
  const files: Array<{ name: string; id?: string; metadata?: Record<string, unknown> | null }> = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.list(userId, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new Error(`No fue posible consultar los archivos del perfil: ${error.message}`);
    files.push(...(data || []).filter((entry) => entry.name && entry.id));
    if (!data || data.length < 1000) break;
  }
  return files;
}

async function readAllOwnedRows(table: string, userId: string, orderColumn: string, tieBreaker = 'id') {
  const db = database();
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += EXPORT_BATCH_SIZE) {
    const { data, error } = await db.from(table).select('*').eq('user_id', userId)
      .order(orderColumn, { ascending: true }).order(tieBreaker, { ascending: true }).range(offset, offset + EXPORT_BATCH_SIZE - 1);
    if (error) throw new Error(`No fue posible exportar ${table}: ${error.message}`);
    rows.push(...(data || []));
    if (!data || data.length < EXPORT_BATCH_SIZE) break;
  }
  return rows;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

async function getAccountDataSummary(userId: string) {
  const db = database();
  const [profileResult, history, favorites, favoriteCollections, projects, templates, graphs, savedAnalyses, preferences, syncEvents, consents, avatarFiles, profileDetails, notificationPreferences] = await Promise.all([
    db.from('app_users').select('id,email,display_name,username,avatar_path,status,email_verified_at,created_at,updated_at').eq('id', userId).eq('status', 'active').maybeSingle(),
    countOwnedRows('calculation_history', userId), countOwnedRows('favorite_calculations', userId),
    countOwnedRows('saved_favorite_collections', userId), countOwnedRows('saved_projects', userId),
    countOwnedRows('math_templates', userId), countOwnedRows('saved_graphs', userId),
    countOwnedRows('saved_analyses', userId), countOwnedRows('user_preferences', userId),
    countOwnedRows('app_sync_events', userId), countOwnedRows('app_user_consents', userId), listUserAvatarFiles(userId),
    countOwnedRows('user_profiles', userId), countOwnedRows('user_notification_preferences', userId),
  ]);
  if (profileResult.error || !profileResult.data) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil de esta cuenta.');
  const profile = profileResult.data;
  const counts: Record<string, number> = { history, favorites, favoriteCollections, projects, templates, graphs, savedAnalyses, preferences, syncEvents, consents, avatarFiles: avatarFiles.length, profileDetails, notificationPreferences };
  counts.total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return { generatedAt: new Date().toISOString(), account: {
    id: profile.id, email: profile.email, displayName: profile.display_name || '', username: profile.username || '',
    createdAt: profile.created_at, updatedAt: profile.updated_at, hasAvatar: Boolean(profile.avatar_path),
  }, counts };
}

async function listAccountFavorites(userId: string) {
  const rows = await readAllOwnedRows('favorite_calculations', userId, 'created_at');
  return rows.map((row) => ({ id: row.client_id, name: row.name, expression: row.expression,
    lastResult: row.last_result, recordType: row.record_type, createdAt: row.created_at }));
}

async function exportAccountData(userId: string) {
  const db = database();
  const [profileResult, history, favorites, favoriteCollections, projects, templates, graphs, savedAnalyses, preferencesRows, syncEvents, consents, avatarFiles, profileRows, notificationRows] = await Promise.all([
    db.from('app_users').select('id,email,display_name,username,avatar_path,status,email_verified_at,created_at,updated_at').eq('id', userId).eq('status', 'active').maybeSingle(),
    readAllOwnedRows('calculation_history', userId, 'created_at'),
    readAllOwnedRows('favorite_calculations', userId, 'created_at'),
    readAllOwnedRows('saved_favorite_collections', userId, 'created_at'),
    readAllOwnedRows('saved_projects', userId, 'created_at'),
    readAllOwnedRows('math_templates', userId, 'created_at'),
    readAllOwnedRows('saved_graphs', userId, 'created_at'),
    readAllOwnedRows('saved_analyses', userId, 'created_at'),
    readAllOwnedRows('user_preferences', userId, 'updated_at', 'user_id'),
    readAllOwnedRows('app_sync_events', userId, 'finished_at'),
    readAllOwnedRows('app_user_consents', userId, 'accepted_at'),
    listUserAvatarFiles(userId),
    readAllOwnedRows('user_profiles', userId, 'updated_at', 'user_id'),
    readAllOwnedRows('user_notification_preferences', userId, 'updated_at', 'user_id'),
  ]);
  if (profileResult.error || !profileResult.data) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'No se encontró el perfil de esta cuenta.');
  const profile = profileResult.data;
  const avatars: Array<{ path: string; mimeType: string; dataBase64: string }> = [];
  for (const file of avatarFiles) {
    const path = `${userId}/${file.name}`;
    const { data, error } = await db.storage.from(AVATAR_BUCKET).download(path);
    if (error || !data) throw new Error(`No fue posible incluir el archivo de perfil ${file.name} en la copia: ${error?.message || 'archivo no disponible'}`);
    avatars.push({ path, mimeType: data.type || String(file.metadata?.mimetype || 'application/octet-stream'),
      dataBase64: bytesToBase64(new Uint8Array(await data.arrayBuffer())) });
  }
  return {
    exportedAt: new Date().toISOString(),
    account: { id: profile.id, email: profile.email, displayName: profile.display_name || '', username: profile.username || '', status: profile.status,
      emailVerifiedAt: profile.email_verified_at, createdAt: profile.created_at, updatedAt: profile.updated_at, avatarPath: profile.avatar_path || null },
    data: { history, favorites, favoriteCollections, projects, templates, graphs, savedAnalyses,
      preferences: preferencesRows[0] || null, profileDetails: profileRows[0] || null, notificationPreferences: notificationRows[0] || null, syncEvents, consents, avatarFiles: avatars },
    excludedSecurityData: ['password_hash', 'user_sessions', 'password_reset_tokens', 'email_change_tokens', 'app_rate_limits', 'app_user_totp_factors', 'app_user_totp_backup_codes', 'app_login_challenges'],
  };
}

async function deleteAccountHistory(userId: string) {
  const { count, error } = await database().from('calculation_history').delete({ count: 'exact' }).eq('user_id', userId);
  if (error) throw new Error(`No fue posible eliminar el historial de la cuenta: ${error.message}`);
  return { ok: true, deleted: count ?? null };
}

async function deleteSelectedFavorites(userId: string, rawIds: unknown) {
  if (!Array.isArray(rawIds) || rawIds.length < 1 || rawIds.length > 500 || rawIds.some((id) => !validUuid(id))) {
    throw new HttpError(400, 'INVALID_FAVORITE_IDS', 'Selecciona entre 1 y 500 favoritos válidos.');
  }
  const ids = [...new Set(rawIds as string[])];
  const db = database();
  const { data: ownedFavorites, error: lookupError } = await db.from('favorite_calculations')
    .select('client_id').eq('user_id', userId).in('client_id', ids);
  if (lookupError) throw new Error(`No fue posible comprobar los favoritos seleccionados: ${lookupError.message}`);
  const deletedIds = (ownedFavorites || []).map((row) => row.client_id as string);
  if (!deletedIds.length) return { ok: true, deleted: 0, deletedIds: [] };

  // Primero se limpian las referencias de las colecciones. Si algo falla aquí,
  // los favoritos originales siguen intactos y la operación se puede reintentar.
  const { data: collections, error: collectionError } = await db.from('saved_favorite_collections')
    .select('client_id,favorite_ids').eq('user_id', userId);
  if (collectionError) throw new Error(`No fue posible consultar las colecciones de favoritos: ${collectionError.message}`);
  const deleted = new Set(deletedIds);
  for (const collection of collections || []) {
    const before = Array.isArray(collection.favorite_ids) ? collection.favorite_ids : [];
    const after = before.filter((id: string) => !deleted.has(id));
    if (after.length !== before.length) {
      const { error } = await db.from('saved_favorite_collections').update({ favorite_ids: after, updated_at: new Date().toISOString() })
        .eq('user_id', userId).eq('client_id', collection.client_id);
      if (error) throw new Error(`No se pudo actualizar una colección; los favoritos siguen conservados: ${error.message}`);
    }
  }

  const { error: deleteError } = await db.from('favorite_calculations').delete()
    .eq('user_id', userId).in('client_id', deletedIds);
  if (deleteError) throw new Error(`Las colecciones ya se actualizaron, pero no se pudieron eliminar los favoritos: ${deleteError.message}`);
  return { ok: true, deleted: deletedIds.length, deletedIds };
}

async function deleteCompleteAccount(req: Request, userId: string, rawPassword: unknown) {
  const limited = await enforceRateLimit(req, 'delete-account', userId, 3, 3600);
  if (limited) return limited;
  const password = asString(rawPassword);
  if (!password || password.length > 128) throw new HttpError(400, 'CURRENT_PASSWORD_REQUIRED', 'Introduce tu contraseña actual para eliminar la cuenta.');
  const db = database();
  const { data: user, error: userError } = await db.from('app_users').select('password_hash').eq('id', userId).eq('status', 'active').maybeSingle();
  if (userError || !user) throw new HttpError(404, 'ACCOUNT_NOT_FOUND', 'La cuenta ya no está disponible.');
  if (!await verifyPassword(password, user.password_hash)) throw new HttpError(401, 'CURRENT_PASSWORD_INVALID', 'La contraseña actual es incorrecta. No se eliminó la cuenta.');
  const files = await listUserAvatarFiles(userId);
  const paths = files.map((file) => `${userId}/${file.name}`);
  for (let offset = 0; offset < paths.length; offset += 100) {
    const { error } = await db.storage.from(AVATAR_BUCKET).remove(paths.slice(offset, offset + 100));
    if (error) throw new Error(`No se pudo eliminar el almacenamiento del perfil. La cuenta sigue activa: ${error.message}`);
  }
  const { error: revokeError } = await db.from('user_sessions').update({ revoked_at: new Date().toISOString() }).eq('user_id', userId).is('revoked_at', null);
  if (revokeError) throw new Error(`No fue posible invalidar todas las sesiones; la cuenta no se eliminó: ${revokeError.message}`);
  const { data: deleted, error: deleteError } = await db.from('app_users').delete().eq('id', userId).select('id');
  if (deleteError) throw new Error(`No fue posible eliminar la cuenta; sus sesiones fueron invalidadas: ${deleteError.message}`);
  if (!deleted?.length) throw new HttpError(409, 'ACCOUNT_NOT_DELETED', 'La cuenta ya no existe o no pudo eliminarse.');
  return { ok: true, deleted: true, cascadedRecords: true, deletedAvatarFiles: paths.length };
}

async function changePassword(req: Request, body: Record<string, unknown>) {
  const identity = await authenticate(req);
  const limited = await enforceRateLimit(req, 'change-password', identity.userId, 6, 900);
  if (limited) return limited;

  const currentPassword = asString(body.currentPassword);
  const newPassword = body.newPassword;
  if (!currentPassword || !validPassword(newPassword)) {
    throw new HttpError(400, 'INVALID_PASSWORD', 'La contraseña nueva debe tener entre 10 y 128 caracteres.');
  }

  const db = database();
  const { data: user, error } = await db.from('app_users')
    .select('password_hash')
    .eq('id', identity.userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error || !user) throw new Error('No fue posible verificar las credenciales de la cuenta.');

  if (!await verifyPassword(currentPassword, user.password_hash)) {
    throw new HttpError(401, 'CURRENT_PASSWORD_INVALID', 'La contraseña actual es incorrecta.');
  }
  if (await verifyPassword(newPassword, user.password_hash)) {
    throw new HttpError(400, 'PASSWORD_UNCHANGED', 'La contraseña nueva debe ser diferente de la actual.');
  }

  const passwordHash = await hashPassword(newPassword);
  const { data: updated, error: updateError } = await db.rpc('change_password_and_revoke_sessions', {
    p_user_id: identity.userId,
    p_current_session_id: identity.sessionId,
    p_password_hash: passwordHash,
  });
  if (updateError) throw new Error('Password update failed: ' + updateError.message);
  if (updated !== true) throw new HttpError(409, 'PASSWORD_NOT_UPDATED', 'No fue posible actualizar la contraseña. Vuelve a iniciar sesión.');

  return json(req, { ok: true, message: 'Contraseña actualizada. Las demás sesiones se cerraron por seguridad.' });
}

async function requestEmailChange(req: Request, body: Record<string, unknown>) {
  const identity = await authenticate(req);
  const limited = await enforceRateLimit(req, 'request-email-change', identity.userId, 5, 1800);
  if (limited) return limited;

  const newEmail = asString(body.newEmail).trim().toLowerCase();
  const currentPassword = asString(body.currentPassword);
  if (!validEmail(newEmail) || !currentPassword) {
    throw new HttpError(400, 'INVALID_EMAIL_CHANGE', 'Introduce un correo válido y tu contraseña actual.');
  }
  if (newEmail === identity.email) {
    throw new HttpError(400, 'EMAIL_UNCHANGED', 'El correo nuevo coincide con el correo actual.');
  }

  const db = database();
  const { data: user, error: userError } = await db.from('app_users')
    .select('password_hash')
    .eq('id', identity.userId)
    .eq('status', 'active')
    .maybeSingle();
  if (userError || !user) throw new Error('No fue posible verificar la cuenta.');
  if (!await verifyPassword(currentPassword, user.password_hash)) {
    throw new HttpError(401, 'CURRENT_PASSWORD_INVALID', 'La contraseña actual es incorrecta.');
  }

  const { data: existing, error: lookupError } = await db.from('app_users')
    .select('id')
    .eq('email', newEmail)
    .maybeSingle();
  if (lookupError) throw new Error('Email availability lookup failed: ' + lookupError.message);
  if (existing) throw new HttpError(409, 'EMAIL_ALREADY_USED', 'Ese correo ya está asociado a otra cuenta.');

  const { error: pendingDeleteError } = await db.from('email_change_tokens')
    .delete()
    .eq('user_id', identity.userId)
    .is('used_at', null);
  if (pendingDeleteError) throw new Error('Could not replace pending email confirmation: ' + pendingDeleteError.message);

  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
  const { error: insertError } = await db.from('email_change_tokens').insert({
    user_id: identity.userId,
    new_email: newEmail,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });
  if (insertError?.code === '23505') throw new HttpError(409, 'EMAIL_ALREADY_USED', 'Ese correo ya está asociado a otra cuenta.');
  if (insertError) throw new Error('Email change token could not be stored: ' + insertError.message);

  let sent = false;
  try {
    sent = await sendEmailChangeVerificationEmail(newEmail, token, req.headers.get('Origin') || undefined);
  } catch (error) {
    console.error('Email change delivery failed:', error instanceof Error ? error.message : 'unknown error');
  }
  if (!sent) {
    await db.from('email_change_tokens').delete().eq('token_hash', tokenHash);
    throw new HttpError(503, 'EMAIL_DELIVERY_UNAVAILABLE', 'No se pudo enviar el correo de confirmación. Comprueba la configuración de Resend e inténtalo de nuevo.');
  }

  return json(req, {
    ok: true,
    message: 'Enviamos un enlace al correo nuevo. La dirección solo cambiará cuando confirmes ese enlace.',
  }, 202);
}

async function consumeEmailChangeToken(req: Request, token: string) {
  if (token.length < 32 || token.length > 256) {
    throw new HttpError(400, 'INVALID_EMAIL_CHANGE_TOKEN', 'El enlace de confirmación no es válido.');
  }
  const limited = await enforceRateLimit(req, 'confirm-email-change', '', 10, 900);
  if (limited) throw new HttpError(429, 'RATE_LIMITED', 'Demasiados intentos. Espera un momento e inténtalo de nuevo.');

  const { data, error } = await database().rpc('confirm_email_change', {
    p_token_hash: await sha256Hex(token),
  });
  if (error) throw new Error('Email change confirmation failed: ' + error.message);
  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.success || typeof result?.changed_email !== 'string') {
    throw new HttpError(400, 'EMAIL_CHANGE_TOKEN_INVALID', 'El enlace ha caducado, ya fue utilizado o el correo ya no está disponible.');
  }
  return result.changed_email as string;
}

async function confirmEmailChangePost(req: Request, body: Record<string, unknown>) {
  const email = await consumeEmailChangeToken(req, asString(body.token));
  return json(req, {
    ok: true,
    email,
    message: 'Correo actualizado correctamente. Por seguridad, inicia sesión de nuevo.',
  });
}

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    if (body.action === 'confirm-email-change') return await confirmEmailChangePost(req, body);
    if (body.action === 'change-password') return await changePassword(req, body);
    if (body.action === 'request-email-change') return await requestEmailChange(req, body);
    if (body.action === 'list-sessions') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'account-list-sessions', identity.userId, 30, 300);
      if (limited) return limited;
      return json(req, { sessions: await listSessions(req, identity.userId, identity.sessionId), currentSessionId: identity.sessionId });
    }
    if (body.action === 'revoke-other-sessions') {
      const identity = await authenticate(req);
      const db = database();
      const now = new Date().toISOString();
      const { data: current, error: currentError } = await db.from('user_sessions').select('id')
        .eq('id', identity.sessionId).eq('user_id', identity.userId)
        .is('revoked_at', null).gt('expires_at', now).maybeSingle();
      if (currentError) throw new Error('No fue posible comprobar la sesión actual: ' + currentError.message);
      if (!current) throw new HttpError(409, 'CURRENT_SESSION_NOT_ACTIVE', 'La sesión actual ya no está activa. Inicia sesión de nuevo.');
      const { data, error } = await db.from('user_sessions').update({ revoked_at: now })
        .eq('user_id', identity.userId).neq('id', identity.sessionId).is('revoked_at', null).select('id');
      if (error) throw new Error('No fue posible cerrar las otras sesiones: ' + error.message);
      const { data: stillCurrent, error: verifyCurrentError } = await db.from('user_sessions').select('id')
        .eq('id', identity.sessionId).eq('user_id', identity.userId).is('revoked_at', null).maybeSingle();
      if (verifyCurrentError) throw new Error('No fue posible verificar que este dispositivo siga conectado: ' + verifyCurrentError.message);
      if (!stillCurrent) throw new Error('La sesión actual dejó de estar activa durante la operación.');
      const { data: remaining, error: remainingError } = await db.from('user_sessions').select('id')
        .eq('user_id', identity.userId).neq('id', identity.sessionId).is('revoked_at', null).limit(1);
      if (remainingError) throw new Error('No fue posible verificar el cierre de las otras sesiones: ' + remainingError.message);
      if (remaining?.length) throw new HttpError(409, 'OTHER_SESSIONS_REMAIN', 'Algunas sesiones no pudieron cerrarse. Actualiza la lista e inténtalo de nuevo.');
      return json(req, { ok: true, revoked: data?.length || 0, currentSessionPreserved: true, otherSessionsRemaining: 0 });
    }
    if (body.action === 'revoke-session') {
      const identity = await authenticate(req);
      if (!validUuid(body.sessionId)) throw new HttpError(400, 'INVALID_SESSION_ID', 'La sesión seleccionada no es válida.');
      const { data, error } = await database().from('user_sessions').update({ revoked_at: new Date().toISOString() })
        .eq('user_id', identity.userId).eq('id', body.sessionId).is('revoked_at', null).select('id');
      if (error) throw new Error(`No fue posible cerrar la sesión seleccionada: ${error.message}`);
      if (!data?.length) throw new HttpError(404, 'SESSION_NOT_FOUND', 'La sesión ya estaba cerrada o no pertenece a esta cuenta.');
      return json(req, { ok: true, current: body.sessionId === identity.sessionId });
    }
    if (body.action === 'totp-status') {
      const identity = await authenticate(req);
      return json(req, await getTotpStatus(identity.userId));
    }
    if (body.action === 'totp-begin') {
      const identity = await authenticate(req);
      return json(req, await beginTotpSetup(req, identity.userId, body));
    }
    if (body.action === 'totp-confirm') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'totp-confirm', identity.userId, 5, 900);
      if (limited) return limited;
      return json(req, await confirmTotpSetup(identity.userId, body.code));
    }
    if (body.action === 'totp-disable') {
      const identity = await authenticate(req);
      return json(req, await disableTotp(req, identity.userId, body));
    }
    if (body.action === 'data-summary') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'account-data-summary', identity.userId, 30, 300);
      if (limited) return limited;
      return json(req, await getAccountDataSummary(identity.userId));
    }
    if (body.action === 'list-favorites') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'account-list-favorites', identity.userId, 30, 300);
      if (limited) return limited;
      return json(req, { favorites: await listAccountFavorites(identity.userId) });
    }
    if (body.action === 'export-data') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'account-export-data', identity.userId, 5, 3600);
      if (limited) return limited;
      return json(req, await exportAccountData(identity.userId));
    }
    if (body.action === 'delete-history') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'account-delete-history', identity.userId, 10, 3600);
      if (limited) return limited;
      return json(req, await deleteAccountHistory(identity.userId));
    }
    if (body.action === 'delete-favorites') {
      const identity = await authenticate(req);
      const limited = await enforceRateLimit(req, 'account-delete-favorites', identity.userId, 20, 3600);
      if (limited) return limited;
      return json(req, await deleteSelectedFavorites(identity.userId, body.ids));
    }
    if (body.action === 'delete-account') {
      const identity = await authenticate(req);
      return json(req, await deleteCompleteAccount(req, identity.userId, body.currentPassword));
    }
    throw new HttpError(400, 'UNKNOWN_ACTION', 'La acción de seguridad solicitada no existe.');
  } catch (error) {
    return handleError(req, error);
  }
});
