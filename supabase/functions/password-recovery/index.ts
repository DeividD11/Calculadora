import { database } from '../_shared/database.ts';
import { clientAddressHash, randomToken, sha256Hex, validEmail } from '../_shared/crypto.ts';
import { sendPasswordResetEmail } from '../_shared/email.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, json, method, readJson } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const limited = await enforceRateLimit(req, 'password-recovery', email, 5, 1800);
    if (limited) return limited;
    // Respuesta genérica independientemente de que exista o no la cuenta.
    if (validEmail(email)) {
      const { data: user } = await database().from('app_users').select('id,email').eq('email', email).eq('status', 'active').maybeSingle();
      if (user) {
        const token = randomToken();
        const tokenHash = await sha256Hex(token);
        const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
        const { error } = await database().from('password_reset_tokens').insert({ user_id: user.id, token_hash: tokenHash, expires_at: expiresAt });
        if (error) throw new Error(`Password recovery token could not be stored: ${error.message}`);
        const sent = await sendPasswordResetEmail(user.email, token);
        if (!sent) {
          await database().from('password_reset_tokens').delete().eq('token_hash', tokenHash);
          console.warn('Password recovery email is not configured or provider delivery failed.');
        }
      }
    }
    return json(req, { ok: true, message: 'Si la cuenta existe, recibirás instrucciones en el correo indicado.' }, 202);
  } catch (error) { return handleError(req, error); }
});
