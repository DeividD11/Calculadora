import { database } from '../_shared/database.ts';
import { hashPassword, validEmail, verifyPassword } from '../_shared/crypto.ts';
import { createSession } from '../_shared/sessions.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!validEmail(email) || password.length > 128 || !password) throw new HttpError(400, 'INVALID_INPUT', 'Las credenciales no son válidas.');
    const limited = await enforceRateLimit(req, 'login', email, 10, 900);
    if (limited) return limited;

    const { data: user, error } = await database().from('app_users').select('id,email,password_hash,display_name,status').eq('email', email).maybeSingle();
    if (error) throw new Error(`Login lookup failed: ${error.message}`);
    if (!user || user.status !== 'active') {
      // Trabajo Argon2 equivalente para reducir diferencias temporales por existencia de correo.
      await hashPassword(crypto.randomUUID());
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
    }
    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
    const session = await createSession(user.id, req);
    return json(req, { user: { id: user.id, email: user.email, displayName: user.display_name }, session });
  } catch (error) { return handleError(req, error); }
});
