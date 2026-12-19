import { createId } from '../utils/format.js';

const MAX_COLLECTIONS = 100;
const MAX_FAVORITES = 500;
const COLOR = /^#[0-9a-f]{6}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function cleanText(value, max, fallback = '') { return String(value ?? fallback).trim().slice(0, max); }
function uniqueIds(values) { return [...new Set((Array.isArray(values) ? values : []).filter((id) => typeof id === 'string' && UUID.test(id)))].slice(0, MAX_FAVORITES); }

export class FavoriteCollectionModel {
  constructor(collections = []) { this.collections = []; this.load(collections); }
  load(collections = []) {
    this.collections = (Array.isArray(collections) ? collections : []).slice(0, MAX_COLLECTIONS).map((item) => this.normalize(item)).filter(Boolean);
    return this.collections;
  }
  normalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const name = cleanText(raw.name, 64);
    if (!name) return null;
    const now = new Date().toISOString();
    return {
      id: typeof raw.id === 'string' && UUID.test(raw.id) ? raw.id : createId(),
      name,
      description: cleanText(raw.description, 240),
      color: COLOR.test(raw.color || '') ? raw.color : '#64748b',
      favoriteIds: uniqueIds(raw.favoriteIds),
      createdAt: Number.isFinite(Date.parse(raw.createdAt)) ? raw.createdAt : now,
      updatedAt: Number.isFinite(Date.parse(raw.updatedAt)) ? raw.updatedAt : now,
    };
  }
  create({ name, description = '', color = '#64748b' } = {}) {
    if (this.collections.length >= MAX_COLLECTIONS) throw new Error(`Puedes crear hasta ${MAX_COLLECTIONS} colecciones.`);
    const normalized = this.normalize({ id: createId(), name, description, color, favoriteIds: [], createdAt: new Date().toISOString() });
    if (!normalized) throw new Error('Indica un nombre válido para la colección.');
    if (this.collections.some((item) => item.name.toLocaleLowerCase() === normalized.name.toLocaleLowerCase())) throw new Error('Ya existe una colección con ese nombre.');
    this.collections.unshift(normalized);
    return normalized;
  }
  update(id, patch = {}) {
    const item = this.collections.find((entry) => entry.id === id);
    if (!item) return null;
    if ('name' in patch) {
      const name = cleanText(patch.name, 64);
      if (!name) throw new Error('El nombre de la colección no puede estar vacío.');
      if (this.collections.some((entry) => entry.id !== id && entry.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error('Ya existe una colección con ese nombre.');
      item.name = name;
    }
    if ('description' in patch) item.description = cleanText(patch.description, 240);
    if ('color' in patch && COLOR.test(patch.color)) item.color = patch.color;
    item.updatedAt = new Date().toISOString();
    return item;
  }
  addFavorites(collectionId, favoriteIds = []) {
    const collection = this.collections.find((item) => item.id === collectionId);
    if (!collection) throw new Error('Selecciona una colección válida.');
    collection.favoriteIds = uniqueIds([...collection.favoriteIds, ...favoriteIds]);
    collection.updatedAt = new Date().toISOString();
    return collection;
  }
  removeFavorites(collectionId, favoriteIds = []) {
    const collection = this.collections.find((item) => item.id === collectionId);
    if (!collection) return null;
    const remove = new Set(favoriteIds);
    collection.favoriteIds = collection.favoriteIds.filter((id) => !remove.has(id));
    collection.updatedAt = new Date().toISOString();
    return collection;
  }
  remove(id) {
    const collection = this.collections.find((item) => item.id === id) || null;
    this.collections = this.collections.filter((item) => item.id !== id);
    return collection;
  }
  removeFavoriteReferences(favoriteIds = []) {
    const remove = new Set(favoriteIds);
    for (const collection of this.collections) {
      const next = collection.favoriteIds.filter((id) => !remove.has(id));
      if (next.length !== collection.favoriteIds.length) { collection.favoriteIds = next; collection.updatedAt = new Date().toISOString(); }
    }
  }
  duplicate(id) {
    const source = this.collections.find((item) => item.id === id);
    if (!source) throw new Error('No se encontró la colección.');
    const duplicate = this.create({ name: `${source.name} (copia)`.slice(0, 64), description: source.description, color: source.color });
    duplicate.favoriteIds = [...source.favoriteIds];
    duplicate.updatedAt = new Date().toISOString();
    return duplicate;
  }
}
