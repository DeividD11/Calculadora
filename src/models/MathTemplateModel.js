import { createId } from '../utils/format.js';

export class MathTemplateModel {
  constructor(service, templates = []) {
    this.service = service;
    this.templates = Array.isArray(templates) ? templates.slice(0, 200) : [];
  }

  list({ query = '', category = 'all' } = {}) {
    const normalized = String(query).trim().toLocaleLowerCase('es-CO');
    return this.templates
      .filter((item) => category === 'all' || item.category === category)
      .filter((item) => !normalized || `${item.name} ${item.description} ${item.category} ${item.expression}`.toLocaleLowerCase('es-CO').includes(normalized))
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }

  get(id) { return this.templates.find((item) => item.id === id) || null; }

  save(input) {
    const existing = input.id ? this.get(input.id) : null;
    if (!existing && this.templates.length >= 200) throw new Error('Has alcanzado el límite de 200 plantillas. Elimina alguna antes de crear otra.');
    const normalized = this.service.validateTemplate({
      ...input,
      id: existing?.id || createId(),
      createdAt: existing?.createdAt || input.createdAt || new Date().toISOString(),
      isFavorite: existing ? existing.isFavorite : input.isFavorite === true,
      lastUsedAt: existing?.lastUsedAt || input.lastUsedAt || null,
    }, { preserveTimestamps: true });
    if (existing) this.templates = this.templates.map((item) => item.id === existing.id ? normalized : item);
    else this.templates = [normalized, ...this.templates];
    return normalized;
  }

  remove(id) { this.templates = this.templates.filter((item) => item.id !== id); }

  duplicate(id) {
    const source = this.get(id);
    if (!source) throw new Error('No se encontró la plantilla que deseas duplicar.');
    return this.save({ ...source, id: '', name: `${source.name} (copia)`, isFavorite: false, createdAt: undefined, updatedAt: undefined, lastUsedAt: null });
  }

  toggleFavorite(id) {
    const template = this.get(id);
    if (!template) return null;
    template.isFavorite = !template.isFavorite;
    template.updatedAt = new Date().toISOString();
    return template;
  }

  markUsed(id) {
    const template = this.get(id);
    if (!template) return null;
    template.lastUsedAt = new Date().toISOString();
    template.updatedAt = template.lastUsedAt;
    return template;
  }

  merge(items, deletedIds = []) {
    const blocked = new Set(deletedIds);
    const merged = new Map();
    for (const item of [...(Array.isArray(items) ? items : []), ...this.templates]) {
      if (!item?.id || blocked.has(item.id)) continue;
      const current = merged.get(item.id);
      if (!current || new Date(item.updatedAt || item.createdAt).getTime() >= new Date(current.updatedAt || current.createdAt).getTime()) merged.set(item.id, item);
    }
    this.templates = [...merged.values()].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)).slice(0, 200);
    return this.templates;
  }
}
