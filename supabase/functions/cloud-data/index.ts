import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { validUuid } from '../_shared/crypto.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

function boundedString(value: unknown, max: number, min = 0): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max;
}
function normalizeHistory(items: unknown) {
  if (!Array.isArray(items) || items.length > 500) throw new HttpError(400, 'INVALID_HISTORY', 'El historial supera el límite permitido.');
  return items.map((item) => {
    if (!item || typeof item !== 'object') throw new HttpError(400, 'INVALID_HISTORY', 'Un registro del historial no es válido.');
    const row = item as Record<string, unknown>;
    if (!validUuid(row.id) || !boundedString(row.expression, 512, 1) || !boundedString(row.result, 256, 1)) throw new HttpError(400, 'INVALID_HISTORY', 'Un registro del historial no cumple los requisitos.');
    if (row.mode !== 'standard' && row.mode !== 'scientific') throw new HttpError(400, 'INVALID_HISTORY', 'El modo de cálculo no es válido.');
    const angle = row.mode === 'scientific' ? row.angleMode : null;
    if (row.mode === 'scientific' && angle !== 'DEG' && angle !== 'RAD') throw new HttpError(400, 'INVALID_HISTORY', 'La unidad angular no es válida.');
    const date = new Date(String(row.createdAt));
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'INVALID_HISTORY', 'La fecha de una operación no es válida.');
    return {
      client_id: row.id,
      expression: row.expression,
      result: row.result,
      mode: row.mode,
      angle_mode: angle,
      is_approximate: row.approximate === true,
      created_at: date.toISOString(),
    };
  });
}
function normalizeFavorites(items: unknown) {
  if (!Array.isArray(items) || items.length > 500) throw new HttpError(400, 'INVALID_FAVORITES', 'La cantidad de favoritos supera el límite permitido.');
  return items.map((item) => {
    if (!item || typeof item !== 'object') throw new HttpError(400, 'INVALID_FAVORITES', 'Un favorito no es válido.');
    const row = item as Record<string, unknown>;
    if (!validUuid(row.id) || !boundedString(row.name, 80, 1) || !boundedString(row.expression, 512, 1) || !boundedString(row.result || '', 256)) throw new HttpError(400, 'INVALID_FAVORITES', 'Un favorito no cumple los requisitos.');
    if (row.mode !== 'standard' && row.mode !== 'scientific') throw new HttpError(400, 'INVALID_FAVORITES', 'El modo del favorito no es válido.');
    const angle = row.mode === 'scientific' ? row.angleMode : null;
    if (row.mode === 'scientific' && angle !== 'DEG' && angle !== 'RAD') throw new HttpError(400, 'INVALID_FAVORITES', 'La unidad angular del favorito no es válida.');
    const date = new Date(String(row.createdAt));
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'INVALID_FAVORITES', 'La fecha de un favorito no es válida.');
    const lastUsedAt = row.lastUsedAt == null ? null : new Date(String(row.lastUsedAt));
    if (lastUsedAt && Number.isNaN(lastUsedAt.getTime())) throw new HttpError(400, 'INVALID_FAVORITES', 'La fecha de utilización de un favorito no es válida.');
    return {
      client_id: row.id,
      name: row.name,
      expression: row.expression,
      last_result: String(row.result || ''),
      description: boundedString(row.description, 500) ? row.description : '',
      mode: row.mode,
      angle_mode: angle,
      created_at: date.toISOString(),
      updated_at: new Date().toISOString(),
      last_used_at: lastUsedAt ? lastUsedAt.toISOString() : null,
    };
  });
}
function normalizeDeleted(items: unknown) {
  if (!Array.isArray(items) || items.length > 1000 || items.some((id) => !validUuid(id))) throw new HttpError(400, 'INVALID_DELETIONS', 'La lista de eliminaciones no es válida.');
  return [...new Set(items as string[])];
}
function normalizePreferences(value: unknown) {
  if (!value || typeof value !== 'object') throw new HttpError(400, 'INVALID_PREFERENCES', 'Las preferencias no son válidas.');
  const item = value as Record<string, unknown>;
  if (!['system', 'light', 'dark'].includes(String(item.theme)) || !['standard', 'scientific'].includes(String(item.defaultMode)) || !['DEG', 'RAD'].includes(String(item.angleMode))) throw new HttpError(400, 'INVALID_PREFERENCES', 'Una preferencia contiene un valor no permitido.');
  const precision = Number(item.precision);
  if (!Number.isInteger(precision) || precision < 6 || precision > 24 || typeof item.syncEnabled !== 'boolean') throw new HttpError(400, 'INVALID_PREFERENCES', 'La precisión o la sincronización no son válidas.');
  return { theme: item.theme, default_mode: item.defaultMode, angle_mode: item.angleMode, precision, number_format: 'auto', history_enabled: true, sync_enabled: item.syncEnabled, updated_at: new Date().toISOString() };
}

async function fetchAll(userId: string) {
  const db = database();
  const [historyResult, favoritesResult, preferencesResult] = await Promise.all([
    db.from('calculation_history').select('client_id,expression,result,mode,angle_mode,is_approximate,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(500),
    db.from('favorite_calculations').select('client_id,name,expression,last_result,description,mode,angle_mode,created_at,last_used_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(500),
    db.from('user_preferences').select('theme,default_mode,angle_mode,precision,number_format,history_enabled,sync_enabled').eq('user_id', userId).maybeSingle(),
  ]);
  if (historyResult.error || favoritesResult.error || preferencesResult.error) throw new Error('Could not load account data from the database.');
  const favorites = (favoritesResult.data || []).map((item) => ({ id: item.client_id, name: item.name, expression: item.expression, result: item.last_result, description: item.description, mode: item.mode, angleMode: item.angle_mode, createdAt: item.created_at, lastUsedAt: item.last_used_at }));
  const favoriteIds = new Set(favorites.map((item) => item.id));
  return {
    history: (historyResult.data || []).map((item) => ({ id: item.client_id, expression: item.expression, result: item.result, mode: item.mode, angleMode: item.angle_mode, approximate: item.is_approximate, createdAt: item.created_at, favorite: favoriteIds.has(item.client_id) })),
    favorites,
    preferences: preferencesResult.data ? {
      theme: preferencesResult.data.theme,
      defaultMode: preferencesResult.data.default_mode,
      angleMode: preferencesResult.data.angle_mode,
      precision: preferencesResult.data.precision,
      numberFormat: preferencesResult.data.number_format,
      syncEnabled: preferencesResult.data.sync_enabled,
    } : null,
  };
}

Deno.serve(async (req: Request) => {
  const guard = method(req);
  if (guard) return guard;
  try {
    const body = await readJson(req);
    const identity = await authenticate(req);
    const limited = await enforceRateLimit(req, 'cloud-data', identity.userId, 120, 60);
    if (limited) return limited;
    const db = database();

    if (body.action === 'fetch') return json(req, await fetchAll(identity.userId));
    if (body.action === 'preferences') {
      const preferences = normalizePreferences(body.preferences);
      const { error } = await db.from('user_preferences').upsert({ user_id: identity.userId, ...preferences }, { onConflict: 'user_id' });
      if (error) throw new Error(`Preferences update failed: ${error.message}`);
      return json(req, { ok: true });
    }
    if (body.action !== 'sync') throw new HttpError(400, 'UNKNOWN_ACTION', 'La acción solicitada no existe.');

    const history = normalizeHistory(body.history);
    const favorites = normalizeFavorites(body.favorites);
    const deletedHistoryIds = normalizeDeleted(body.deletedHistoryIds ?? []);
    const deletedFavoriteIds = normalizeDeleted(body.deletedFavoriteIds ?? []);
    const preferences = normalizePreferences(body.preferences);

    if (deletedHistoryIds.length) {
      const { error } = await db.from('calculation_history').delete().eq('user_id', identity.userId).in('client_id', deletedHistoryIds);
      if (error) throw new Error(`History deletions failed: ${error.message}`);
    }
    if (deletedFavoriteIds.length) {
      const { error } = await db.from('favorite_calculations').delete().eq('user_id', identity.userId).in('client_id', deletedFavoriteIds);
      if (error) throw new Error(`Favorite deletions failed: ${error.message}`);
    }
    const liveHistory = history.filter((row) => !deletedHistoryIds.includes(row.client_id));
    const liveFavorites = favorites.filter((row) => !deletedFavoriteIds.includes(row.client_id));
    if (liveHistory.length) {
      const rows = liveHistory.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('calculation_history').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`History sync failed: ${error.message}`);
    }
    if (liveFavorites.length) {
      const rows = liveFavorites.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('favorite_calculations').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Favorites sync failed: ${error.message}`);
    }
    const { error: preferencesError } = await db.from('user_preferences').upsert({ user_id: identity.userId, ...preferences }, { onConflict: 'user_id' });
    if (preferencesError) throw new Error(`Preferences sync failed: ${preferencesError.message}`);

    const result = await fetchAll(identity.userId);
    return json(req, { ...result, ok: true });
  } catch (error) { return handleError(req, error); }
});
