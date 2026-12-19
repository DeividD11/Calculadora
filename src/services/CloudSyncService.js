function toCloudTemplate(template, angleMode = 'DEG') {
  return {
    id: template.id,
    name: String(template.name || '').slice(0, 80),
    description: String(template.description || '').slice(0, 500),
    category: String(template.category || 'General').slice(0, 60),
    formula: template.expression,
    resultUnit: template.resultUnit || '',
    variables: (Array.isArray(template.variables) ? template.variables : []).map((variable) => ({
      key: variable.id,
      label: variable.label,
      description: variable.description || '',
      unit: variable.unit || '',
      required: variable.required !== false,
      defaultValue: variable.defaultValue || '',
    })),
    angleMode: angleMode === 'RAD' ? 'RAD' : 'DEG',
    favorite: template.isFavorite === true,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
    lastUsedAt: template.lastUsedAt || null,
  };
}

function fromCloudTemplate(template) {
  if (!template || typeof template !== 'object') return null;
  return {
    id: template.id,
    name: template.name,
    description: template.description || '',
    category: template.category || 'General',
    expression: template.formula ?? template.expression ?? '',
    resultUnit: template.resultUnit || '',
    variables: (Array.isArray(template.variables) ? template.variables : []).map((variable) => ({
      id: variable.id ?? variable.key,
      label: variable.label,
      description: variable.description || '',
      unit: variable.unit || '',
      required: variable.required !== false,
      defaultValue: variable.defaultValue || '',
    })),
    angleMode: template.angleMode === 'RAD' ? 'RAD' : 'DEG',
    isFavorite: template.favorite === true || template.isFavorite === true,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
    lastUsedAt: template.lastUsedAt || null,
  };
}

function toCloudTemplateRun(record) {
  const metadata = record.template || {};
  const values = metadata.values && typeof metadata.values === 'object' ? metadata.values : {};
  const variables = (Array.isArray(metadata.variables) ? metadata.variables : []).map((variable) => ({
    key: variable.id,
    label: variable.label,
    value: String(values[variable.id] ?? variable.defaultValue ?? '0'),
    unit: variable.unit || '',
  }));
  const snapshot = metadata.templateSnapshot || null;
  const angleMode = metadata.angleMode === 'RAD' ? 'RAD' : 'DEG';
  return {
    schemaVersion: 1,
    templateId: metadata.templateId,
    templateName: metadata.templateName,
    formula: metadata.expression,
    category: metadata.category || 'General',
    description: metadata.description || '',
    angleMode,
    inputValues: values,
    variables,
    resultCanonical: metadata.resultCanonical || String(record.result || '').split(/\s+/)[0],
    resultDisplay: metadata.resultDisplay || String(record.result || '').split(/\s+/)[0],
    resultUnit: metadata.resultUnit || '',
    templateSnapshot: snapshot ? toCloudTemplate(snapshot, angleMode) : null,
  };
}

function fromCloudTemplateRun(run) {
  if (!run || typeof run !== 'object') return null;
  const snapshot = fromCloudTemplate(run.templateSnapshot);
  const variables = snapshot?.variables?.length
    ? snapshot.variables
    : (Array.isArray(run.variables) ? run.variables : []).map((variable) => ({
      id: variable.key ?? variable.id,
      label: variable.label,
      description: variable.description || '',
      unit: variable.unit || '',
      required: true,
      defaultValue: '',
    }));
  return {
    schemaVersion: 1,
    templateId: run.templateId,
    templateName: run.templateName,
    category: run.category || snapshot?.category || 'General',
    description: run.description || snapshot?.description || '',
    expression: run.formula || snapshot?.expression || '',
    resultUnit: run.resultUnit || snapshot?.resultUnit || '',
    values: run.inputValues || {},
    variables,
    angleMode: run.angleMode === 'RAD' ? 'RAD' : 'DEG',
    resultCanonical: run.resultCanonical || '',
    resultDisplay: run.resultDisplay || '',
    templateSnapshot: snapshot,
  };
}

function fromCloudHistory(record) {
  if (!record) return record;
  const normalized = { ...record, updatedAt: record.updatedAt || record.createdAt, tags: Array.isArray(record.tags) ? record.tags : [], usageCount: Number.isInteger(record.usageCount) ? record.usageCount : 0, lastUsedAt: record.lastUsedAt || null };
  if (normalized.recordType !== 'template') return normalized;
  const templateRun = normalized.templateRun || normalized.template;
  if (!templateRun) return normalized;
  return { ...normalized, template: fromCloudTemplateRun(templateRun), templateRun: undefined };
}

function toCloudHistory(record) {
  if (!record || record.recordType !== 'template' || !record.template) return record;
  const { template, ...rest } = record;
  return { ...rest, templateRun: toCloudTemplateRun(record) };
}


function toCloudGraph(graph) {
  return {
    id: graph.id,
    name: String(graph.name || '').slice(0, 80),
    description: String(graph.description || '').slice(0, 500),
    functions: (Array.isArray(graph.functions) ? graph.functions : []).map((fn) => ({ id: fn.id, label: fn.label, expression: fn.expression || '', visible: fn.visible !== false })),
    viewport: { ...(graph.viewport || {}) },
    angleMode: graph.angleMode === 'RAD' ? 'RAD' : 'DEG',
    createdAt: graph.createdAt,
    updatedAt: graph.updatedAt || graph.createdAt,
    lastUsedAt: graph.lastUsedAt || null,
  };
}

function fromCloudGraph(graph) {
  if (!graph || typeof graph !== 'object') return null;
  return {
    id: graph.id,
    name: graph.name,
    description: graph.description || '',
    functions: (Array.isArray(graph.functions) ? graph.functions : []).map((fn) => ({ id: fn.id, label: fn.label, expression: fn.expression || '', visible: fn.visible !== false })),
    viewport: { ...(graph.viewport || {}) },
    angleMode: graph.angleMode === 'RAD' ? 'RAD' : 'DEG',
    createdAt: graph.createdAt,
    updatedAt: graph.updatedAt || graph.createdAt,
    lastUsedAt: graph.lastUsedAt || null,
  };
}


function toCloudSavedAnalysis(item) {
  return {
    id: item.id,
    name: String(item.name || '').slice(0, 80),
    description: String(item.description || '').slice(0, 500),
    analysisType: item.analysisType,
    datasets: item.datasets || {},
    options: item.options || {},
    createdAt: item.createdAt,
    updatedAt: item.updatedAt || item.createdAt,
    lastUsedAt: item.lastUsedAt || null,
  };
}

function fromCloudSavedAnalysis(item) {
  if (!item || typeof item !== 'object') return null;
  const labels = { descriptive: 'Estadística descriptiva', frequency: 'Distribución de frecuencias', regression: 'Regresión lineal', comparison: 'Comparación de conjuntos' };
  return {
    id: item.id,
    name: item.name,
    description: item.description || '',
    analysisType: item.analysisType,
    analysisTypeLabel: labels[item.analysisType] || item.analysisType,
    datasets: item.datasets || {},
    options: item.options || {},
    createdAt: item.createdAt,
    updatedAt: item.updatedAt || item.createdAt,
    lastUsedAt: item.lastUsedAt || null,
  };
}

function toCloudProject(project) {
  return {
    id: project.id,
    kind: project.kind === 'template' ? 'template' : 'project',
    name: String(project.name || '').slice(0, 80),
    description: String(project.description || '').slice(0, 500),
    sections: (Array.isArray(project.sections) ? project.sections : []).map((section) => ({
      id: section.id,
      name: String(section.name || 'General').slice(0, 60),
      entries: (Array.isArray(section.entries) ? section.entries : []).map((entry) => ({
        id: entry.id,
        kind: entry.kind === 'note' ? 'note' : 'calculation',
        title: String(entry.title || (entry.kind === 'note' ? 'Nota' : 'Cálculo')).slice(0, 80),
        description: String(entry.description || '').slice(0, 500),
        note: String(entry.note || '').slice(0, 2000),
        recordId: entry.recordId || null,
        sourceRecord: entry.sourceRecord || null,
        amount: entry.amount === null || entry.amount === undefined ? null : Number(entry.amount),
        unit: String(entry.unit || '').slice(0, 16),
        includeInSummary: entry.includeInSummary === true,
        createdAt: entry.createdAt,
      })),
    })),
    scenarios: (Array.isArray(project.scenarios) ? project.scenarios : []).map((scenario) => ({
      id: scenario.id,
      name: String(scenario.name || 'Escenario').slice(0, 60),
      total: scenario.total === null || scenario.total === undefined ? null : Number(scenario.total),
      unit: String(scenario.unit || '').slice(0, 16),
      note: String(scenario.note || '').slice(0, 500),
      createdAt: scenario.createdAt,
    })),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt || project.createdAt,
    lastUsedAt: project.lastUsedAt || null,
    originTemplateId: project.originTemplateId || null,
  };
}

function fromCloudProject(project) {
  if (!project || typeof project !== 'object') return null;
  return toCloudProject(project);
}

function toCloudFavorite(item) {
  const metadata = item.recordType === 'template' && item.template ? toCloudTemplateRun(item) : (item.conversion || item.finance || item.templateRun || item.template || item.solution || item.graph || {});
  return {
    id: item.id, name: String(item.name || item.expression || 'Favorito').slice(0, 80),
    expression: String(item.expression || item.name || 'Registro guardado').slice(0, 512),
    result: String(item.result || '').slice(0, 256), description: String(item.description || '').slice(0, 500),
    mode: item.mode === 'scientific' ? 'scientific' : 'standard', angleMode: item.mode === 'scientific' && item.angleMode === 'RAD' ? 'RAD' : 'DEG',
    approximate: item.approximate === true, recordType: item.recordType || 'calculation', metadata,
    tags: Array.isArray(item.tags) ? item.tags : [], usageCount: Number.isInteger(item.usageCount) ? item.usageCount : 0,
    createdAt: item.createdAt, updatedAt: item.updatedAt || item.createdAt, lastUsedAt: item.lastUsedAt || null,
  };
}
function fromCloudFavorite(item) {
  if (!item || typeof item !== 'object') return null;
  const favorite = { ...item, tags: Array.isArray(item.tags) ? item.tags : [], usageCount: Number.isInteger(item.usageCount) ? item.usageCount : 0, updatedAt: item.updatedAt || item.createdAt };
  if (favorite.recordType === 'template') {
    const restored = fromCloudHistory({ ...favorite, templateRun: favorite.metadata });
    delete restored.metadata;
    return restored;
  }
  if (favorite.recordType === 'conversion') favorite.conversion = favorite.metadata;
  if (favorite.recordType === 'finance') favorite.finance = favorite.metadata;
  if (favorite.recordType === 'solution') favorite.solution = favorite.metadata;
  if (favorite.recordType === 'graph') favorite.graph = favorite.metadata;
  delete favorite.metadata;
  return favorite;
}

function normalizeFetchResponse(data) {
  if (!data || typeof data !== 'object') return data;
  return {
    ...data,
    history: (Array.isArray(data.history) ? data.history : []).map(fromCloudHistory),
    favorites: (Array.isArray(data.favorites) ? data.favorites : []).map(fromCloudFavorite).filter(Boolean),
    favoriteCollections: Array.isArray(data.favoriteCollections) ? data.favoriteCollections : [],
    syncEvents: Array.isArray(data.syncEvents) ? data.syncEvents : [],
    templates: (Array.isArray(data.templates) ? data.templates : []).map(fromCloudTemplate).filter(Boolean),
    graphs: (Array.isArray(data.graphs) ? data.graphs : []).map(fromCloudGraph).filter(Boolean),
    savedAnalyses: (Array.isArray(data.savedAnalyses) ? data.savedAnalyses : []).map(fromCloudSavedAnalysis).filter(Boolean),
    projects: (Array.isArray(data.projects) ? data.projects : []).map(fromCloudProject).filter(Boolean),
    preferences: data.preferences ? { ...data.preferences, updatedAt: data.preferences.updatedAt || null } : null,
  };
}

export class CloudSyncService {
  constructor(api) { this.api = api; }
  async fetchAll() {
    return normalizeFetchResponse(await this.api.request('cloud-data', { action: 'fetch' }));
  }
  async syncAll({ history, favorites, favoriteCollections = [], templates = [], graphs = [], savedAnalyses = [], projects = [], preferences, syncEvent = null, syncSelection = null, mode = 'merge', bootstrap = false, deletedHistoryIds = [], deletedFavoriteIds = [], deletedFavoriteCollectionIds = [], deletedTemplateIds = [], deletedGraphIds = [], deletedAnalysisIds = [], deletedProjectIds = [] }) {
    const payload = {
      action: 'sync',
      history: (Array.isArray(history) ? history : []).map(toCloudHistory),
      favorites: (Array.isArray(favorites) ? favorites : []).map(toCloudFavorite),
      favoriteCollections,
      templates: templates.map((template) => toCloudTemplate(template, preferences?.angleMode || 'DEG')),
      graphs: graphs.map(toCloudGraph),
      savedAnalyses: savedAnalyses.map(toCloudSavedAnalysis),
      projects: projects.map(toCloudProject),
      preferences,
      syncEvent,
      syncSelection,
      mode,
      bootstrap: bootstrap === true,
      deletedHistoryIds,
      deletedFavoriteIds,
      deletedFavoriteCollectionIds,
      deletedTemplateIds,
      deletedGraphIds,
      deletedAnalysisIds,
      deletedProjectIds,
    };
    return normalizeFetchResponse(await this.api.request('cloud-data', payload));
  }
  async updatePreferences(preferences) { return this.api.request('cloud-data', { action: 'preferences', preferences }); }
}
