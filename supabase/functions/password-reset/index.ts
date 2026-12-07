import { database } from '../_shared/database.ts';
import { hashPassword, sha256Hex, validPassword } from '../_shared/crypto.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    if (typeof body.token !== 'string' || body.token.length < 32 || body.token.length > 256 || !validPassword(body.password)) {
      throw new HttpError(400, 'INVALID_INPUT', 'El enlace o la contraseña no son válidos.');
    }
    const limited = await enforceRateLimit(req, 'password-reset', '', 8, 900);
    if (limited) return limited;
    const passwordHash = await hashPassword(body.password);
    const { data, error } = await database().rpc('complete_password_reset', {
      p_token_hash: await sha256Hex(body.token),
      p_password_hash: passwordHash,
    });
    if (error) throw new Error(`Password reset operation failed: ${error.message}`);
    if (data !== true) throw new HttpError(400, 'RESET_TOKEN_INVALID', 'El enlace ha caducado o ya fue utilizado. Solicita uno nuevo.');
    return json(req, { ok: true, message: 'Contraseña actualizada. Inicia sesión con tu nueva contraseña.' });
  } catch (error) { return handleError(req, error); }
});
