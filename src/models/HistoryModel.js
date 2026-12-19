const MAX_TAGS = 12;
export function normalizeRecordTags(values = []) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map((value) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)).filter(Boolean))].slice(0, MAX_TAGS);
}

export class HistoryModel {
  constructor(entries = []) { this.entries = Array.isArray(entries) ? entries.map((item) => this.normalize(item)) : []; }
  normalize(record) {
    if (!record || typeof record !== 'object') return record;
    return { ...record, updatedAt: record.updatedAt || record.createdAt || new Date().toISOString(), tags: normalizeRecordTags(record.tags), usageCount: Math.max(0, Math.min(100000, Number.isInteger(record.usageCount) ? record.usageCount : 0)), lastUsedAt: record.lastUsedAt || null };
  }
  add(record) {
    this.entries = [this.normalize(record), ...this.entries.filter((item) => item.id !== record.id)].slice(0, 500);
    return this.entries;
  }
  remove(id) { this.entries = this.entries.filter((item) => item.id !== id); }
  toggleFavorite(id) { this.entries = this.entries.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item); }
  clear() { this.entries = []; }
  find(id) { return this.entries.find((item) => item.id === id); }
  filterRecords(entries, query = '', filter = 'all', options = {}) {
    const normalized = query.trim().toLocaleLowerCase();
    const today = new Date().toDateString();
    const dateFrom = options.dateFrom ? new Date(`${options.dateFrom}T00:00:00`).getTime() : null;
    const dateTo = options.dateTo ? new Date(`${options.dateTo}T23:59:59.999`).getTime() : null;
    const tag = String(options.tag || '').trim().toLocaleLowerCase();
    const filtered = (Array.isArray(entries) ? entries : []).filter((raw) => {
      const item = this.normalize(raw);
      const conversion = item.conversion ? `${item.conversion.categoryName || item.conversion.category} ${item.conversion.amount} ${item.conversion.fromUnit} ${item.conversion.toUnit}` : '';
      const finance = item.finance ? `${item.finance.title || ''} ${item.finance.toolId || ''} ${item.finance.currency || ''} ${item.finance.snapshot?.summary || ''}` : '';
      const template = item.template ? `${item.template.templateName || ''} ${item.template.category || ''} ${item.template.expression || ''} ${Object.entries(item.template.values || {}).map(([key, value]) => `${key} ${value}`).join(' ')}` : '';
      const solution = item.solution ? `${item.solution.solverType || ''} ${item.solution.input || ''} ${item.solution.secondInput || ''} ${(item.solution.steps || []).map((step) => `${step.title || ''} ${step.description || ''}`).join(' ')}` : '';
      const graph = item.graph ? `${(item.graph.functions || []).map((fn) => `${fn.label || ''} ${fn.expression || ''}`).join(' ')} ${item.graph.viewport?.xMin || ''} ${item.graph.viewport?.xMax || ''}` : '';
      const tags = (item.tags || []).join(' ');
      const matchesQuery = !normalized || `${item.name || ''} ${item.expression || ''} ${item.result || ''} ${item.description || ''} ${conversion} ${finance} ${template} ${solution} ${graph} ${tags}`.toLocaleLowerCase().includes(normalized);
      const timestamp = new Date(item.createdAt).getTime();
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const matchesLegacy = filter === 'all' || (filter === 'favorites' && item.favorite) || (filter === 'today' && new Date(item.createdAt).toDateString() === today) || (filter === 'week' && timestamp >= weekAgo);
      const matchesMode = !options.mode || options.mode === 'all' || item.mode === options.mode;
      const matchesTag = !tag || (item.tags || []).some((value) => value.toLocaleLowerCase() === tag);
      const matchesFavorite = !options.favoriteOnly || item.favorite === true;
      const matchesAccuracy = !options.accuracy || options.accuracy === 'all' || (options.accuracy === 'approximate' ? item.approximate === true : item.approximate !== true);
      const matchesFrom = dateFrom === null || (Number.isFinite(timestamp) && timestamp >= dateFrom);
      const matchesTo = dateTo === null || (Number.isFinite(timestamp) && timestamp <= dateTo);
      return matchesQuery && matchesLegacy && matchesMode && matchesTag && matchesFavorite && matchesAccuracy && matchesFrom && matchesTo;
    });
    const sort = options.sort || 'newest';
    filtered.sort((a, b) => {
      if (sort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
      if (sort === 'name') return String(a.name || a.expression || '').localeCompare(String(b.name || b.expression || ''), 'es', { sensitivity: 'base' });
      if (sort === 'usage') return (b.usageCount || 0) - (a.usageCount || 0) || new Date(b.lastUsedAt || b.createdAt) - new Date(a.lastUsedAt || a.createdAt);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    return filtered;
  }
  search(query = '', filter = 'all', options = {}) { return this.filterRecords(this.entries, query, filter, options); }
}
