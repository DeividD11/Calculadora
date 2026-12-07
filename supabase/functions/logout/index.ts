import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { handleError, json, method } from '../_shared/http.ts';

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const identity = await authenticate(req);
    const { error } = await database().from('user_sessions').update({ revoked_at: new Date().toISOString() })
      .eq('id', identity.sessionId).eq('user_id', identity.userId).is('revoked_at', null);
    if (error) throw new Error(`Logout failed: ${error.message}`);
    return json(req, { ok: true });
  } catch (error) { return handleError(req, error); }
});
