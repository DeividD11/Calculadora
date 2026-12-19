import { createId } from '../utils/format.js';

const KINDS = new Set(['project', 'template']);
const MAX_PROJECTS = 100;
const MAX_SECTIONS = 20;
const MAX_ENTRIES = 100;
const MAX_SCENARIOS = 20;

function cleanText(value, max, fallback = '') {
  return String(value ?? fallback).trim().slice(0, max);
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }

export class ProjectModel {
  constructor(projects = []) {
    this.projects = [];
    this.selectedId = null;
    this.filter = 'projects';
    this.load(projects);
  }

  load(projects = []) {
    this.projects = (Array.isArray(projects) ? projects : []).slice(0, MAX_PROJECTS).map((item) => this.normalize(item)).filter(Boolean);
    if (!this.projects.some((item) => item.id === this.selectedId)) this.selectedId = this.projects.find((item) => item.kind === 'project')?.id || null;
    return this.projects;
  }

  normalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const kind = KINDS.has(raw.kind) ? raw.kind : 'project';
    const now = new Date().toISOString();
    let entryCount = 0;
    const sections = (Array.isArray(raw.sections) ? raw.sections : []).slice(0, MAX_SECTIONS).map((section) => {
      const remaining = Math.max(0, MAX_ENTRIES - entryCount);
      const entries = (Array.isArray(section?.entries) ? section.entries : []).slice(0, remaining).map((entry) => this.normalizeEntry(entry)).filter(Boolean);
      entryCount += entries.length;
      return {
        id: typeof section?.id === 'string' ? section.id : createId(),
        name: cleanText(section?.name, 60, 'General') || 'General',
        entries,
      };
    });
    if (!sections.length) sections.push({ id: createId(), name: 'General', entries: [] });
    const scenarios = (Array.isArray(raw.scenarios) ? raw.scenarios : []).slice(0, MAX_SCENARIOS).map((scenario) => this.normalizeScenario(scenario)).filter(Boolean);
    return {
      id: typeof raw.id === 'string' ? raw.id : createId(),
      kind,
      name: cleanText(raw.name, 80, kind === 'template' ? 'Plantilla de proyecto' : 'Nuevo proyecto') || (kind === 'template' ? 'Plantilla de proyecto' : 'Nuevo proyecto'),
      description: cleanText(raw.description, 500),
      sections,
      scenarios,
      createdAt: Number.isFinite(Date.parse(raw.createdAt)) ? raw.createdAt : now,
      updatedAt: Number.isFinite(Date.parse(raw.updatedAt)) ? raw.updatedAt : now,
      lastUsedAt: raw.lastUsedAt && Number.isFinite(Date.parse(raw.lastUsedAt)) ? raw.lastUsedAt : null,
      originTemplateId: typeof raw.originTemplateId === 'string' ? raw.originTemplateId : null,
    };
  }

  normalizeEntry(raw) {
    if (!raw || typeof raw !== 'object' || !['calculation', 'note'].includes(raw.kind)) return null;
    const snapshot = raw.sourceRecord && typeof raw.sourceRecord === 'object' ? clone(raw.sourceRecord) : null;
    if (raw.kind === 'calculation' && (!snapshot || typeof snapshot.id !== 'string' || typeof snapshot.expression !== 'string' || !snapshot.expression.trim() || typeof snapshot.result !== 'string' || !snapshot.result.trim() || !['standard', 'scientific'].includes(snapshot.mode))) return null;
    const amount = raw.amount === null || raw.amount === undefined || raw.amount === '' ? null : Number(raw.amount);
    return {
      id: typeof raw.id === 'string' ? raw.id : createId(),
      kind: raw.kind,
      title: cleanText(raw.title, 80, raw.kind === 'note' ? 'Nota' : 'Cálculo') || (raw.kind === 'note' ? 'Nota' : 'Cálculo'),
      description: cleanText(raw.description, 500),
      note: cleanText(raw.note, 2000),
      recordId: snapshot?.id || (typeof raw.recordId === 'string' ? raw.recordId : null),
      sourceRecord: snapshot,
      amount: amount !== null && Number.isFinite(amount) && Math.abs(amount) <= 1e12 ? amount : null,
      unit: cleanText(raw.unit, 16),
      includeInSummary: raw.includeInSummary === true,
      createdAt: Number.isFinite(Date.parse(raw.createdAt)) ? raw.createdAt : new Date().toISOString(),
    };
  }

  normalizeScenario(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const total = raw.total === null || raw.total === undefined || raw.total === '' ? null : Number(raw.total);
    return {
      id: typeof raw.id === 'string' ? raw.id : createId(),
      name: cleanText(raw.name, 60, 'Escenario') || 'Escenario',
      total: total !== null && Number.isFinite(total) && Math.abs(total) <= 1e12 ? total : null,
      unit: cleanText(raw.unit, 16),
      note: cleanText(raw.note, 500),
      createdAt: Number.isFinite(Date.parse(raw.createdAt)) ? raw.createdAt : new Date().toISOString(),
    };
  }

  get selected() { return this.projects.find((item) => item.id === this.selectedId) || null; }
  get collection() { return this.projects.filter((item) => item.kind === this.filter); }
  setFilter(filter) { if (['projects', 'templates'].includes(filter)) { this.filter = filter; if (this.selected?.kind !== filter) this.selectedId = this.projects.find((item) => item.kind === filter)?.id || null; } return this.collection; }
  select(id) { if (this.projects.some((item) => item.id === id)) this.selectedId = id; return this.selected; }

  create({ name, description = '' } = {}) {
    if (this.projects.length >= MAX_PROJECTS) throw new Error(`Has alcanzado el límite de ${MAX_PROJECTS} proyectos y plantillas.`);
    const timestamp = new Date().toISOString();
    const project = this.normalize({ id: createId(), kind: 'project', name, description, sections: [{ id: createId(), name: 'General', entries: [] }], scenarios: [], createdAt: timestamp, updatedAt: timestamp });
    this.projects.unshift(project); this.selectedId = project.id; this.filter = 'projects';
    return project;
  }

  update(id, patch = {}) {
    const item = this.projects.find((entry) => entry.id === id);
    if (!item) return null;
    if ('name' in patch) item.name = cleanText(patch.name, 80, item.name) || item.name;
    if ('description' in patch) item.description = cleanText(patch.description, 500);
    item.updatedAt = new Date().toISOString();
    return item;
  }

  duplicate(id) {
    const source = this.projects.find((item) => item.id === id && item.kind === 'project');
    if (!source) throw new Error('No se encontró el proyecto que deseas duplicar.');
    if (this.projects.length >= MAX_PROJECTS) throw new Error(`Has alcanzado el límite de ${MAX_PROJECTS} proyectos y plantillas.`);
    const copy = clone(source);
    const timestamp = new Date().toISOString();
    copy.id = createId(); copy.name = `${source.name} (copia)`.slice(0, 80); copy.createdAt = timestamp; copy.updatedAt = timestamp; copy.lastUsedAt = timestamp;
    copy.sections = copy.sections.map((section) => ({ ...section, id: createId(), entries: section.entries.map((entry) => ({ ...entry, id: createId(), recordId: entry.recordId || null })) }));
    copy.scenarios = copy.scenarios.map((scenario) => ({ ...scenario, id: createId() }));
    this.projects.unshift(copy); this.select(copy.id);
    return copy;
  }

  saveAsTemplate(id, name) {
    const source = this.projects.find((item) => item.id === id && item.kind === 'project');
    if (!source) throw new Error('No se encontró el proyecto que deseas convertir en plantilla.');
    if (this.projects.length >= MAX_PROJECTS) throw new Error(`Has alcanzado el límite de ${MAX_PROJECTS} proyectos y plantillas.`);
    const copy = clone(source); const timestamp = new Date().toISOString();
    copy.id = createId(); copy.kind = 'template'; copy.name = cleanText(name, 80, `${source.name} · Plantilla`); copy.createdAt = timestamp; copy.updatedAt = timestamp; copy.lastUsedAt = null;
    copy.sections = copy.sections.map((section) => ({ ...section, id: createId(), entries: section.entries.map((entry) => ({ ...entry, id: createId() })) }));
    copy.scenarios = [];
    this.projects.unshift(copy); this.filter = 'templates'; this.selectedId = copy.id;
    return copy;
  }

  instantiateTemplate(id) {
    const source = this.projects.find((item) => item.id === id && item.kind === 'template');
    if (!source) throw new Error('No se encontró la plantilla.');
    if (this.projects.length >= MAX_PROJECTS) throw new Error(`Has alcanzado el límite de ${MAX_PROJECTS} proyectos y plantillas.`);
    const copy = clone(source); const timestamp = new Date().toISOString();
    copy.id = createId(); copy.kind = 'project'; copy.name = `${source.name} (nuevo)`.slice(0, 80); copy.originTemplateId = source.id; copy.createdAt = timestamp; copy.updatedAt = timestamp; copy.lastUsedAt = timestamp;
    copy.sections = copy.sections.map((section) => ({ ...section, id: createId(), entries: section.entries.map((entry) => ({ ...entry, id: createId(), recordId: null })) }));
    copy.scenarios = [];
    this.projects.unshift(copy); this.select(copy.id); this.filter = 'projects';
    return copy;
  }

  remove(id) {
    const item = this.projects.find((entry) => entry.id === id);
    if (!item) return null;
    this.projects = this.projects.filter((entry) => entry.id !== id);
    if (this.selectedId === id) this.selectedId = this.projects.find((entry) => entry.kind === 'project')?.id || null;
    return item;
  }

  addSection(projectId, name) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    if (!project) throw new Error('Selecciona un proyecto.');
    if (project.sections.length >= MAX_SECTIONS) throw new Error(`Un proyecto admite hasta ${MAX_SECTIONS} secciones.`);
    const section = { id: createId(), name: cleanText(name, 60) || 'Nueva sección', entries: [] };
    project.sections.push(section); project.updatedAt = new Date().toISOString(); return section;
  }

  renameSection(projectId, sectionId, name) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    const section = project?.sections.find((item) => item.id === sectionId);
    if (!section) return null;
    const normalized = cleanText(name, 60);
    if (!normalized) throw new Error('El nombre de la sección no puede estar vacío.');
    section.name = normalized;
    project.updatedAt = new Date().toISOString();
    return section;
  }

  removeSection(projectId, sectionId) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    if (!project || project.sections.length <= 1) throw new Error('Un proyecto debe conservar al menos una sección.');
    const index = project.sections.findIndex((item) => item.id === sectionId);
    if (index < 0) return false;
    const [removed] = project.sections.splice(index, 1);
    const destination = project.sections[Math.max(0, index - 1)] || project.sections[0];
    destination.entries.push(...removed.entries);
    project.updatedAt = new Date().toISOString();
    return true;
  }

  addEntry(projectId, sectionId, raw) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    if (!project) throw new Error('Selecciona un proyecto.');
    const count = project.sections.reduce((sum, section) => sum + section.entries.length, 0);
    if (count >= MAX_ENTRIES) throw new Error(`Un proyecto admite hasta ${MAX_ENTRIES} elementos.`);
    const section = project.sections.find((entry) => entry.id === sectionId) || project.sections[0];
    const entry = this.normalizeEntry({ ...raw, id: raw.id || createId(), createdAt: raw.createdAt || new Date().toISOString() });
    if (!entry) throw new Error('El elemento que intentas añadir no es válido.');
    section.entries.push(entry); project.updatedAt = new Date().toISOString(); return entry;
  }

  moveEntry(projectId, entryId, sectionId) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    const destination = project?.sections.find((section) => section.id === sectionId);
    if (!project || !destination) return false;
    let found = null;
    for (const section of project.sections) {
      const index = section.entries.findIndex((entry) => entry.id === entryId);
      if (index >= 0) { [found] = section.entries.splice(index, 1); break; }
    }
    if (!found) return false;
    destination.entries.push(found); project.updatedAt = new Date().toISOString(); return true;
  }

  updateEntry(projectId, entryId, patch = {}) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    const entry = project?.sections.flatMap((section) => section.entries).find((item) => item.id === entryId);
    if (!entry) return null;
    if ('title' in patch) entry.title = cleanText(patch.title, 80, entry.title) || entry.title;
    if ('description' in patch) entry.description = cleanText(patch.description, 500);
    if ('note' in patch) entry.note = cleanText(patch.note, 2000);
    if ('amount' in patch) entry.amount = patch.amount === '' || patch.amount === null ? null : Number(patch.amount);
    if ('unit' in patch) entry.unit = cleanText(patch.unit, 16);
    if ('includeInSummary' in patch) entry.includeInSummary = patch.includeInSummary === true;
    project.updatedAt = new Date().toISOString(); return entry;
  }

  removeEntry(projectId, entryId) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    if (!project) return false;
    for (const section of project.sections) {
      const index = section.entries.findIndex((item) => item.id === entryId);
      if (index >= 0) { section.entries.splice(index, 1); project.updatedAt = new Date().toISOString(); return true; }
    }
    return false;
  }

  addScenario(projectId, raw) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    if (!project) throw new Error('Selecciona un proyecto.');
    if (project.scenarios.length >= MAX_SCENARIOS) throw new Error(`Un proyecto admite hasta ${MAX_SCENARIOS} escenarios.`);
    const scenario = this.normalizeScenario({ ...raw, id: createId(), createdAt: new Date().toISOString() });
    if (!scenario) throw new Error('El escenario no es válido.');
    project.scenarios.push(scenario); project.updatedAt = new Date().toISOString(); return scenario;
  }

  updateScenario(projectId, scenarioId, patch = {}) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    const scenario = project?.scenarios.find((item) => item.id === scenarioId);
    if (!scenario) return null;
    if ('name' in patch) scenario.name = cleanText(patch.name, 60, scenario.name) || scenario.name;
    if ('total' in patch) scenario.total = patch.total === '' ? null : Number(patch.total);
    if ('unit' in patch) scenario.unit = cleanText(patch.unit, 16);
    if ('note' in patch) scenario.note = cleanText(patch.note, 500);
    project.updatedAt = new Date().toISOString(); return scenario;
  }

  removeScenario(projectId, scenarioId) {
    const project = this.projects.find((item) => item.id === projectId && item.kind === 'project');
    if (!project) return false;
    const before = project.scenarios.length;
    project.scenarios = project.scenarios.filter((item) => item.id !== scenarioId);
    if (project.scenarios.length !== before) project.updatedAt = new Date().toISOString();
    return project.scenarios.length !== before;
  }

  summary(project) {
    if (!project) return { sections: 0, calculations: 0, notes: 0, entries: 0 };
    const entries = project.sections.flatMap((section) => section.entries);
    const groups = new Map();
    for (const entry of entries.filter((item) => item.includeInSummary && item.amount !== null)) {
      const unit = (entry.unit || '').trim();
      const key = unit.toLowerCase();
      const current = groups.get(key) || { unit, total: 0, count: 0 };
      current.total += entry.amount; current.count += 1; groups.set(key, current);
    }
    const referenceTotals = [...groups.values()].sort((a, b) => a.unit.localeCompare(b.unit));
    return { sections: project.sections.length, calculations: entries.filter((entry) => entry.kind === 'calculation').length, notes: entries.filter((entry) => entry.kind === 'note').length, entries: entries.length, referenceTotals };
  }

  compareScenarios(project) {
    const compatible = (project?.scenarios || []).filter((item) => item.total !== null);
    if (compatible.length < 2) return null;
    const first = compatible[0];
    const second = compatible.find((item) => item.id !== first.id && item.unit.toLowerCase() === first.unit.toLowerCase());
    if (!second) return { incompatible: true, first, second: compatible[1] };
    const difference = second.total - first.total;
    return { first, second, difference, percent: first.total === 0 ? null : (difference / Math.abs(first.total)) * 100 };
  }

  exportSnapshot(project) { return { schemaVersion: 1, exportedAt: new Date().toISOString(), project: clone(project) }; }
}

export const PROJECT_LIMITS = Object.freeze({ MAX_PROJECTS, MAX_SECTIONS, MAX_ENTRIES, MAX_SCENARIOS });
