import { createId } from '../utils/format.js';

export const SYNC_MODULES = Object.freeze(['history', 'favorites', 'projects', 'tools', 'preferences']);
export const SYNC_MODULE_LABELS = Object.freeze({
  history: 'Historial',
  favorites: 'Favoritos y colecciones',
  projects: 'Proyectos y cuadernos',
  tools: 'Plantillas, gráficas y análisis',
  preferences: 'Preferencias',
});
export const DEFAULT_SYNC_SELECTION = Object.freeze({ history: true, favorites: true, projects: true, tools: true, preferences: true });
const MODULE_FIELDS = Object.freeze({
  history: ['history'],
  favorites: ['favorites', 'favoriteCollections'],
  projects: ['projects'],
  tools: ['templates', 'graphs', 'savedAnalyses'],
  preferences: ['preferences'],
});

function normalizeSelection(value = {}) {
  return Object.fromEntries(SYNC_MODULES.map((module) => [module, value[module] !== false]));
}
function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (!value || typeof value !== 'object') return value;
  const output = {};
  for (const key of Object.keys(value).sort()) {
    // `favorite` is a view-derived flag calculated from the favorites table, not a separate edit.
    if (key === 'favorite' || key === 'analysisTypeLabel') continue;
    const child = value[key];
    if (child !== undefined) output[key] = stableValue(child);
  }
  return output;
}
export function syncFingerprint(value) { return JSON.stringify(stableValue(value ?? null)); }
function entityId(collection, item) {
  if (collection === 'preferences') return 'preferences';
  return String(item?.id || '');
}
function stamp(value) {
  return value?.updatedAt || value?.lastUsedAt || value?.createdAt || null;
}
function labelFor(collection, value) {
  if (collection === 'preferences') return 'Preferencias de la aplicación';
  if (collection === 'favoriteCollections') return value?.name || 'Colección de favoritos';
  if (collection === 'projects') return value?.name || 'Proyecto';
  if (collection === 'templates' || collection === 'graphs' || collection === 'savedAnalyses') return value?.name || 'Elemento guardado';
  return value?.name || value?.expression || value?.title || 'Operación';
}

export function buildSyncFingerprints(data = {}) {
  const result = Object.fromEntries(SYNC_MODULES.map((module) => [module, {}]));
  for (const module of SYNC_MODULES) {
    for (const collection of MODULE_FIELDS[module]) {
      const raw = data[collection];
      const items = collection === 'preferences' ? (raw && typeof raw === 'object' ? [raw] : []) : (Array.isArray(raw) ? raw : []);
      for (const item of items) {
        const id = entityId(collection, item);
        if (!id) continue;
        result[module][`${collection}:${id}`] = syncFingerprint(item);
      }
    }
  }
  return result;
}

export class SyncStateModel {
  constructor(state = {}) {
    this.value = this.normalize(state);
  }
  normalize(raw = {}) {
    const conflicts = Array.isArray(raw.conflicts) ? raw.conflicts.slice(0, 200) : [];
    const events = Array.isArray(raw.events) ? raw.events.slice(0, 50) : [];
    return {
      deviceId: typeof raw.deviceId === 'string' && raw.deviceId ? raw.deviceId : createId(),
      accountId: raw.accountId || null,
      selection: normalizeSelection(raw.selection),
      baseline: raw.baseline && typeof raw.baseline === 'object' ? clone(raw.baseline) : {},
      lastSyncedAt: raw.lastSyncedAt || null,
      status: ['local', 'offline', 'pending', 'syncing', 'synced', 'partial', 'error'].includes(raw.status) ? raw.status : 'local',
      pendingChanges: Array.isArray(raw.pendingChanges) ? raw.pendingChanges.slice(0, 500) : [],
      conflicts,
      events,
      remoteCounts: raw.remoteCounts && typeof raw.remoteCounts === 'object' ? clone(raw.remoteCounts) : {},
      lastError: typeof raw.lastError === 'string' ? raw.lastError.slice(0, 240) : '',
    };
  }
  load(state = {}) { this.value = this.normalize(state); return this.value; }
  snapshot() { return clone(this.value); }
  setSelection(selection) { this.value.selection = normalizeSelection(selection); return this.value.selection; }
  setStatus(status, error = '') {
    this.value.status = status;
    this.value.lastError = String(error || '').slice(0, 240);
  }
  setAccount(accountId) {
    if (this.value.accountId === accountId) return false;
    this.value.accountId = accountId || null;
    this.value.baseline = {};
    this.value.conflicts = [];
    this.value.pendingChanges = [];
    this.value.lastSyncedAt = null;
    this.value.remoteCounts = {};
    this.value.events = [];
    this.value.status = 'pending';
    return true;
  }
  setBaseline(data, modules = SYNC_MODULES) {
    const next = buildSyncFingerprints(data);
    const selected = new Set(modules);
    const baseline = { ...this.value.baseline };
    for (const module of selected) if (SYNC_MODULES.includes(module)) baseline[module] = next[module];
    this.value.baseline = baseline;
  }
  refreshPending(data = {}) {
    const current = buildSyncFingerprints(data);
    const pending = [];
    for (const module of SYNC_MODULES) {
      const baseline = this.value.baseline[module] || {};
      const keys = new Set([...Object.keys(baseline), ...Object.keys(current[module] || {})]);
      for (const key of keys) {
        if (baseline[key] === current[module]?.[key]) continue;
        const [collection, id] = key.split(':');
        const item = collection === 'preferences'
          ? data.preferences
          : (Array.isArray(data[collection]) ? data[collection].find((entry) => String(entry.id) === id) : null);
        const action = baseline[key] === undefined ? 'create' : current[module]?.[key] === undefined ? 'delete' : 'update';
        const conflict = this.value.conflicts.some((entry) => entry.module === module && entry.entityKey === key);
        pending.push({
          id: `${module}:${key}`,
          module,
          collection,
          entityId: id,
          label: labelFor(collection, item || {}),
          action,
          updatedAt: stamp(item),
          blockedByConflict: conflict,
          selected: this.value.selection[module] !== false,
        });
      }
    }
    this.value.pendingChanges = pending.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))).slice(0, 500);
    if (this.value.status !== 'syncing' && this.value.status !== 'error' && this.value.status !== 'offline') {
      this.value.status = this.value.conflicts.length ? 'partial' : pending.length ? 'pending' : (this.value.lastSyncedAt ? 'synced' : 'local');
    }
    return this.value.pendingChanges;
  }
  recordEvent(event) {
    const normalized = { ...event, id: event.id || createId(), deviceId: event.deviceId || this.value.deviceId };
    this.value.events = [normalized, ...this.value.events.filter((item) => item.id !== normalized.id)].slice(0, 50);
    return normalized;
  }
  mergeEvents(remoteEvents = []) {
    const map = new Map();
    for (const event of [...(Array.isArray(remoteEvents) ? remoteEvents : []), ...this.value.events]) {
      if (event?.id) map.set(event.id, { ...event, source: event.deviceId === this.value.deviceId ? 'Este dispositivo' : 'Cuenta' });
    }
    this.value.events = [...map.values()].sort((a, b) => new Date(b.finishedAt || b.startedAt) - new Date(a.finishedAt || a.startedAt)).slice(0, 50);
  }
  reconcileCollection(module, collection, localItems = [], remoteItems = []) {
    const local = new Map((Array.isArray(localItems) ? localItems : []).map((item) => [entityId(collection, item), item]).filter(([id]) => id));
    const remote = new Map((Array.isArray(remoteItems) ? remoteItems : []).map((item) => [entityId(collection, item), item]).filter(([id]) => id));
    const baseline = this.value.baseline[module] || {};
    const existing = new Map(this.value.conflicts.map((item) => [item.id, item]));
    const output = [];
    const conflicts = [];
    const keys = new Set([...local.keys(), ...remote.keys()]);
    for (const id of keys) {
      const localItem = local.get(id) ?? null;
      const remoteItem = remote.get(id) ?? null;
      const key = `${collection}:${id}`;
      const conflictId = `${module}:${key}`;
      const localFp = localItem ? syncFingerprint(localItem) : undefined;
      const remoteFp = remoteItem ? syncFingerprint(remoteItem) : undefined;
      const baseFp = baseline[key];
      const already = existing.get(conflictId);
      if (already) {
        conflicts.push({ ...already, local: clone(localItem), localUpdatedAt: stamp(localItem), remote: clone(remoteItem), remoteUpdatedAt: stamp(remoteItem) });
        if (remoteItem) output.push(remoteItem);
        continue;
      }
      const bothPresentDivergedWithoutBaseline = baseFp === undefined && localItem && remoteItem && localFp !== remoteFp;
      const localChanged = baseFp === undefined ? Boolean(localItem && !remoteItem) : localFp !== baseFp;
      const remoteChanged = baseFp === undefined ? Boolean(remoteItem && !localItem) : remoteFp !== baseFp;
      const conflict = (bothPresentDivergedWithoutBaseline || (localChanged && remoteChanged && localFp !== remoteFp))
        && (localItem || remoteItem);
      if (conflict) {
        const item = {
          id: conflictId, module, collection, entityKey: key, entityId: id,
          label: labelFor(collection, localItem || remoteItem),
          local: clone(localItem), remote: clone(remoteItem),
          localUpdatedAt: stamp(localItem), remoteUpdatedAt: stamp(remoteItem),
          detectedAt: new Date().toISOString(),
        };
        conflicts.push(item);
        if (remoteItem) output.push(remoteItem);
      } else if (localChanged) {
        if (localItem) output.push(localItem);
      } else if (remoteItem) {
        output.push(remoteItem);
      }
    }
    return { items: output, conflicts };
  }
  replaceConflicts(conflicts = []) { this.value.conflicts = conflicts.slice(0, 200); }
  resolveConflict(id) { this.value.conflicts = this.value.conflicts.filter((item) => item.id !== id); }
}

export function syncCollectionForConflict(data, conflict) {
  if (conflict.collection === 'preferences') return data.preferences || null;
  const list = Array.isArray(data[conflict.collection]) ? data[conflict.collection] : [];
  return list.find((item) => String(item.id) === conflict.entityId) || null;
}

export function replaceSyncCollectionItem(data, collection, id, item) {
  if (collection === 'preferences') { data.preferences = item ? clone(item) : {}; return; }
  const list = Array.isArray(data[collection]) ? data[collection] : [];
  const filtered = list.filter((entry) => String(entry.id) !== String(id));
  if (item) filtered.push(clone(item));
  data[collection] = filtered;
}
