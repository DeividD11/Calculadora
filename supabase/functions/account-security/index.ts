import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { hashPassword, randomToken, sha256Hex, validEmail, validPassword, verifyPassword } from '../_shared/crypto.ts';
import { sendEmailChangeVerificationEmail } from '../_shared/email.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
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
    throw new HttpError(400, 'UNKNOWN_ACTION', 'La acción de seguridad solicitada no existe.');
  } catch (error) {
    return handleError(req, error);
  }
});
