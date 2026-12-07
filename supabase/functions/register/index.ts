import { database } from '../_shared/database.ts';
import { hashPassword, validEmail, validPassword } from '../_shared/crypto.ts';
import { createSession } from '../_shared/sessions.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = body.password;
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 80) : '';
    if (!validEmail(email) || !validPassword(password)) throw new HttpError(400, 'INVALID_INPUT', 'Introduce un correo válido y una contraseña de al menos 10 caracteres.');
    const limited = await enforceRateLimit(req, 'register', email, 5, 3600);
    if (limited) return limited;

    const passwordHash = await hashPassword(password);
    const { data: user, error } = await database().from('app_users').insert({ email, password_hash: passwordHash, display_name: displayName })
      .select('id,email,display_name,created_at').single();
    if (error) {
      if (error.code === '23505') throw new HttpError(409, 'ACCOUNT_NOT_CREATED', 'No se pudo crear una cuenta con esos datos.');
      throw new Error(`Account creation failed: ${error.message}`);
    }
    const session = await createSession(user.id, req);
    return json(req, { user: { id: user.id, email: user.email, displayName: user.display_name }, session }, 201);
  } catch (error) { return handleError(req, error); }
});
