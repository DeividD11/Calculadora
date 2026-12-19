import { authenticate } from '../_shared/auth.ts';
import { database } from '../_shared/database.ts';
import { validUuid } from '../_shared/crypto.ts';
import { enforceRateLimit } from '../_shared/security.ts';
import { handleError, HttpError, json, method, readJson } from '../_shared/http.ts';

function boundedString(value: unknown, max: number, min = 0): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max;
}
const FINANCE_TOOL_IDS = new Set(['final-price','reverse-tax','compare-prices','unit-price','margin','percent-change','loan-payment','loan-compare','simple-interest','compound-savings','savings-goal','savings-compare']);

function normalizeFinanceMetadata(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_HISTORY', 'Los metadatos financieros no son válidos.');
  const finance = value as Record<string, unknown>;
  if (finance.schemaVersion !== 1 || typeof finance.toolId !== 'string' || !FINANCE_TOOL_IDS.has(finance.toolId)
    || !boundedString(finance.title, 80, 1) || typeof finance.currency !== 'string' || !/^[A-Z]{3}$/.test(finance.currency)
    || !finance.inputs || typeof finance.inputs !== 'object' || Array.isArray(finance.inputs)) {
    throw new HttpError(400, 'INVALID_HISTORY', 'Los datos del cálculo financiero no cumplen los requisitos.');
  }
  const rawInputs = finance.inputs as Record<string, unknown>;
  const inputEntries = Object.entries(rawInputs);
  if (inputEntries.length > 40) throw new HttpError(400, 'INVALID_HISTORY', 'El cálculo financiero contiene demasiados campos.');
  const inputs: Record<string, string | boolean> = {};
  for (const [key, input] of inputEntries) {
    if (!/^[A-Za-z0-9_.]+$/.test(key) || key.length > 48
      || !(typeof input === 'boolean' || boundedString(input, 128))) {
      throw new HttpError(400, 'INVALID_HISTORY', 'Uno de los campos del cálculo financiero no es válido.');
    }
    inputs[key] = input as string | boolean;
  }
  const rawSnapshot = finance.snapshot && typeof finance.snapshot === 'object' && !Array.isArray(finance.snapshot)
    ? finance.snapshot as Record<string, unknown> : {};
  const summary = boundedString(rawSnapshot.summary, 256, 1) ? rawSnapshot.summary : 'Resultado financiero guardado';
  const rawMetrics = Array.isArray(rawSnapshot.metrics) ? rawSnapshot.metrics.slice(0, 6) : [];
  const metrics = rawMetrics.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const metric = item as Record<string, unknown>;
    if (!boundedString(metric.label, 80, 1) || !boundedString(metric.value, 256, 1)) return [];
    return [{ label: metric.label, value: metric.value }];
  });
  return { schemaVersion: 1, toolId: finance.toolId, title: finance.title, currency: finance.currency, inputs, snapshot: { summary, metrics } };
}

const TEMPLATE_RESERVED = new Set(['sin','cos','tan','asin','acos','atan','sqrt','cbrt','root','log','ln','abs','inv','exp','fact','factorial','mod','pi','e']);

function normalizeTemplateVariables(value: unknown) {
  if (!Array.isArray(value) || value.length > 20) throw new HttpError(400, 'INVALID_TEMPLATES', 'Una plantilla admite hasta 20 variables.');
  const seen = new Set<string>();
  return value.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new HttpError(400, 'INVALID_TEMPLATES', 'Una variable no es válida.');
    const variable = item as Record<string, unknown>;
    const key = typeof variable.key === 'string' ? variable.key.toLowerCase() : typeof variable.id === 'string' ? variable.id.toLowerCase() : '';
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(key) || TEMPLATE_RESERVED.has(key) || seen.has(key)
      || !boundedString(variable.label, 64, 1) || !boundedString(variable.description ?? '', 180)
      || !boundedString(variable.unit ?? '', 24) || typeof variable.required !== 'boolean'
      || !boundedString(variable.defaultValue ?? '', 80)) {
      throw new HttpError(400, 'INVALID_TEMPLATES', 'La definición de una variable no cumple los requisitos.');
    }
    const defaultValue = String(variable.defaultValue ?? '');
    if (defaultValue && !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(defaultValue)) {
      throw new HttpError(400, 'INVALID_TEMPLATES', 'El valor predeterminado de una variable no es numérico.');
    }
    seen.add(key);
    return { key, label: variable.label, description: String(variable.description ?? ''), unit: String(variable.unit ?? ''), required: variable.required, defaultValue };
  });
}

function normalizeTemplateSnapshot(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_HISTORY', 'La instantánea de plantilla no es válida.');
  const row = value as Record<string, unknown>;
  const formula = row.formula ?? row.expression;
  const category = row.category ?? 'General';
  const description = row.description ?? '';
  const resultUnit = row.resultUnit ?? row.result_unit ?? '';
  const angleMode = row.angleMode ?? row.angle_mode ?? 'DEG';
  const favorite = row.favorite ?? row.isFavorite ?? row.is_favorite ?? false;
  if (!validUuid(row.id) || !boundedString(row.name, 80, 1) || !boundedString(category, 60, 1)
    || !boundedString(description, 500) || !boundedString(formula, 512, 1)
    || !boundedString(resultUnit, 24) || (angleMode !== 'DEG' && angleMode !== 'RAD') || typeof favorite !== 'boolean') {
    throw new HttpError(400, 'INVALID_HISTORY', 'La instantánea de plantilla no cumple los requisitos.');
  }
  const createdAt = new Date(String(row.createdAt ?? new Date().toISOString()));
  const updatedAt = new Date(String(row.updatedAt ?? createdAt.toISOString()));
  const lastUsedAt = row.lastUsedAt == null ? null : new Date(String(row.lastUsedAt));
  if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime()) || (lastUsedAt && Number.isNaN(lastUsedAt.getTime()))) {
    throw new HttpError(400, 'INVALID_HISTORY', 'Una fecha de la instantánea no es válida.');
  }
  return {
    id: row.id, name: row.name, category, description, formula,
    resultUnit, variables: normalizeTemplateVariables(row.variables),
    angleMode, favorite,
    createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString(),
    lastUsedAt: lastUsedAt ? lastUsedAt.toISOString() : null,
  };
}

function normalizeTemplateMetadata(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_HISTORY', 'Los datos de la ejecución de plantilla no son válidos.');
  const run = value as Record<string, unknown>;
  if (run.schemaVersion !== 1 || !validUuid(run.templateId) || !boundedString(run.templateName, 80, 1)
    || !boundedString(run.formula, 512, 1) || !boundedString(run.category ?? 'General', 60, 1)
    || !boundedString(run.description ?? '', 500) || !['DEG','RAD'].includes(String(run.angleMode))
    || !boundedString(run.resultCanonical, 256, 1) || !boundedString(run.resultDisplay, 256, 1)
    || !boundedString(run.resultUnit ?? '', 24) || !run.inputValues || typeof run.inputValues !== 'object' || Array.isArray(run.inputValues)) {
    throw new HttpError(400, 'INVALID_HISTORY', 'Los datos de la ejecución no cumplen los requisitos.');
  }
  const inputValues = run.inputValues as Record<string, unknown>;
  const entries = Object.entries(inputValues);
  if (entries.length > 20) throw new HttpError(400, 'INVALID_HISTORY', 'La ejecución contiene demasiados valores.');
  const normalizedInputs: Record<string, string> = {};
  for (const [key, raw] of entries) {
    if (!/^[a-z_][a-z0-9_]{0,31}$/i.test(key) || !boundedString(raw, 80, 1)
      || !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(raw)) {
      throw new HttpError(400, 'INVALID_HISTORY', 'Uno de los valores de la ejecución no es válido.');
    }
    normalizedInputs[key.toLowerCase()] = raw;
  }
  const variables = Array.isArray(run.variables) && run.variables.length <= 20 ? run.variables.flatMap((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
    const variable = raw as Record<string, unknown>;
    const key = typeof variable.key === 'string' ? variable.key.toLowerCase() : '';
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(key) || !boundedString(variable.label, 64, 1)
      || !boundedString(variable.value, 80, 1) || !boundedString(variable.unit ?? '', 24)) return [];
    return [{ key, label: variable.label, value: variable.value, unit: String(variable.unit ?? '') }];
  }) : [];
  if (variables.length !== entries.length || variables.some((variable) => normalizedInputs[variable.key] !== variable.value)) {
    throw new HttpError(400, 'INVALID_HISTORY', 'Los valores y las etiquetas de la ejecución no coinciden.');
  }
  const templateSnapshot = run.templateSnapshot && typeof run.templateSnapshot === 'object' && !Array.isArray(run.templateSnapshot)
    ? normalizeTemplateSnapshot(run.templateSnapshot) : null;
  return {
    schemaVersion: 1,
    templateId: run.templateId,
    templateName: run.templateName,
    formula: run.formula,
    category: String(run.category ?? 'General'),
    description: String(run.description ?? ''),
    angleMode: run.angleMode,
    inputValues: normalizedInputs,
    variables,
    resultCanonical: run.resultCanonical,
    resultDisplay: run.resultDisplay,
    resultUnit: String(run.resultUnit ?? ''),
    templateSnapshot,
  };
}

function normalizeTemplates(items: unknown) {
  if (!Array.isArray(items) || items.length > 200) throw new HttpError(400, 'INVALID_TEMPLATES', 'Una cuenta puede sincronizar hasta 200 plantillas.');
  return items.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new HttpError(400, 'INVALID_TEMPLATES', 'Una plantilla no es válida.');
    const row = item as Record<string, unknown>;
    const formula = row.formula ?? row.expression;
    const category = row.category ?? 'General';
    const description = row.description ?? '';
    const resultUnit = row.resultUnit ?? row.result_unit ?? '';
    const angleMode = row.angleMode ?? row.angle_mode ?? 'DEG';
    const favorite = row.favorite ?? row.isFavorite ?? row.is_favorite ?? false;
    if (!validUuid(row.id) || !boundedString(row.name, 80, 1) || !boundedString(description, 500)
      || !boundedString(category, 60, 1) || !boundedString(formula, 512, 1)
      || !boundedString(resultUnit, 24) || (angleMode !== 'DEG' && angleMode !== 'RAD') || typeof favorite !== 'boolean') {
      throw new HttpError(400, 'INVALID_TEMPLATES', 'Una plantilla no cumple los requisitos.');
    }
    const createdAt = new Date(String(row.createdAt));
    const updatedAt = new Date(String(row.updatedAt));
    const lastUsedAt = row.lastUsedAt == null ? null : new Date(String(row.lastUsedAt));
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime()) || (lastUsedAt && Number.isNaN(lastUsedAt.getTime()))) {
      throw new HttpError(400, 'INVALID_TEMPLATES', 'Una fecha de plantilla no es válida.');
    }
    return {
      client_id: row.id, name: row.name, description, category, expression: formula,
      result_unit: resultUnit, variables: normalizeTemplateVariables(row.variables), angle_mode: angleMode,
      is_favorite: favorite, created_at: createdAt.toISOString(), updated_at: updatedAt.toISOString(),
      last_used_at: lastUsedAt ? lastUsedAt.toISOString() : null,
    };
  });
}

function normalizeSolutionMetadata(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_HISTORY', 'Los datos del procedimiento no son válidos.');
  const solution = value as Record<string, unknown>;
  const solverTypes = new Set(['arithmetic', 'linear', 'quadratic', 'linear-system']);
  if (solution.schemaVersion !== 1 || typeof solution.solverType !== 'string' || !solverTypes.has(solution.solverType)
    || !boundedString(solution.input, 512, 1) || !boundedString(solution.secondInput, 256)
    || !boundedString(solution.result, 256, 1) || typeof solution.approximate !== 'boolean'
    || !(solution.angleMode === null || solution.angleMode === 'DEG' || solution.angleMode === 'RAD')
    || !Array.isArray(solution.steps) || solution.steps.length > 64
    || !Array.isArray(solution.solutions) || solution.solutions.length > 2) {
    throw new HttpError(400, 'INVALID_HISTORY', 'El procedimiento no cumple los requisitos.');
  }
  if (solution.solverType === 'arithmetic' && solution.angleMode !== 'DEG' && solution.angleMode !== 'RAD') {
    throw new HttpError(400, 'INVALID_HISTORY', 'La unidad angular del procedimiento no es válida.');
  }
  const solutions = solution.solutions.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new HttpError(400, 'INVALID_HISTORY', 'Una solución no es válida.');
    const entry = item as Record<string, unknown>;
    if (!boundedString(entry.variable, 8, 1) || !boundedString(entry.value, 64, 1)) throw new HttpError(400, 'INVALID_HISTORY', 'Una solución no cumple los requisitos.');
    return { variable: entry.variable, value: entry.value };
  });
  const steps = solution.steps.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new HttpError(400, 'INVALID_HISTORY', 'Un paso no es válido.');
    const step = item as Record<string, unknown>;
    if (step.number !== index + 1 || !boundedString(step.title, 64, 1)
      || !boundedString(step.description, 240) || !boundedString(step.before, 512)
      || !boundedString(step.after, 512) || !boundedString(step.value, 64)) {
      throw new HttpError(400, 'INVALID_HISTORY', 'Un paso del procedimiento no cumple los requisitos.');
    }
    return { number: index + 1, title: step.title, description: step.description, before: step.before, after: step.after, value: step.value };
  });
  return {
    schemaVersion: 1,
    solverType: solution.solverType,
    input: solution.input,
    secondInput: solution.secondInput,
    result: solution.result,
    approximate: solution.approximate,
    angleMode: solution.angleMode,
    solutions,
    steps,
    explanation: boundedString(solution.explanation, 240) ? solution.explanation : '',
  };
}

function normalizeGraphViewport(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_GRAPH', 'El intervalo de la gráfica no es válido.');
  const viewport = value as Record<string, unknown>;
  const xMin = Number(viewport.xMin); const xMax = Number(viewport.xMax);
  const yMin = Number(viewport.yMin); const yMax = Number(viewport.yMax);
  if (![xMin, xMax, yMin, yMax].every(Number.isFinite) || Math.max(Math.abs(xMin), Math.abs(xMax), Math.abs(yMin), Math.abs(yMax)) > 1_000_000
    || !(xMax > xMin) || !(yMax > yMin) || xMax - xMin > 20_000 || yMax - yMin > 20_000 || typeof viewport.autoY !== 'boolean') {
    throw new HttpError(400, 'INVALID_GRAPH', 'Los límites de la gráfica no cumplen los requisitos.');
  }
  return { xMin, xMax, yMin, yMax, autoY: viewport.autoY };
}

function normalizeGraphFunctions(value: unknown) {
  if (!Array.isArray(value) || value.length !== 3) throw new HttpError(400, 'INVALID_GRAPH', 'Una gráfica debe contener tres espacios de función.');
  const expected = ['f', 'g', 'h'];
  const functions = value.map((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'INVALID_GRAPH', 'Una función no es válida.');
    const fn = raw as Record<string, unknown>;
    if (fn.id !== expected[index] || !boundedString(fn.label, 8, 1) || !boundedString(fn.expression, 256) || typeof fn.visible !== 'boolean') throw new HttpError(400, 'INVALID_GRAPH', 'La definición de una función no cumple los requisitos.');
    return { id: expected[index], label: fn.label, expression: fn.expression, visible: fn.visible };
  });
  if (!functions.some((fn) => fn.visible && fn.expression.trim())) throw new HttpError(400, 'INVALID_GRAPH', 'La gráfica necesita al menos una función visible.');
  return functions;
}

function normalizeGraphMetadata(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_HISTORY', 'Los datos de la gráfica no son válidos.');
  const graph = value as Record<string, unknown>;
  if (graph.schemaVersion !== 1 || (graph.angleMode !== 'DEG' && graph.angleMode !== 'RAD')) throw new HttpError(400, 'INVALID_HISTORY', 'La versión o unidad angular de la gráfica no es válida.');
  return { schemaVersion: 1, functions: normalizeGraphFunctions(graph.functions), viewport: normalizeGraphViewport(graph.viewport), angleMode: graph.angleMode };
}

function normalizeSavedGraphs(items: unknown) {
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'INVALID_GRAPHS', 'Puedes sincronizar hasta 100 gráficas guardadas.');
  const seen = new Set<string>();
  return items.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'INVALID_GRAPHS', 'Una gráfica guardada no es válida.');
    const graph = raw as Record<string, unknown>;
    const angleMode = graph.angleMode ?? graph.angle_mode ?? 'DEG';
    if (!validUuid(graph.id) || !boundedString(graph.name, 80, 1) || !boundedString(graph.description ?? '', 500)
      || (angleMode !== 'DEG' && angleMode !== 'RAD')) throw new HttpError(400, 'INVALID_GRAPHS', 'Los datos generales de una gráfica no son válidos.');
    if (seen.has(graph.id)) throw new HttpError(400, 'INVALID_GRAPHS', 'La lista contiene identificadores duplicados.');
    seen.add(graph.id);
    const functions = normalizeGraphFunctions(graph.functions);
    const viewport = normalizeGraphViewport(graph.viewport);
    const createdAt = new Date(String(graph.createdAt));
    const updatedAt = new Date(String(graph.updatedAt ?? graph.createdAt));
    const lastUsedAt = graph.lastUsedAt == null ? null : new Date(String(graph.lastUsedAt));
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime()) || (lastUsedAt && Number.isNaN(lastUsedAt.getTime()))) throw new HttpError(400, 'INVALID_GRAPHS', 'Una fecha de gráfica no es válida.');
    return { client_id: graph.id, name: graph.name, description: String(graph.description ?? ''), functions, viewport, angle_mode: angleMode, created_at: createdAt.toISOString(), updated_at: updatedAt.toISOString(), last_used_at: lastUsedAt ? lastUsedAt.toISOString() : null };
  });
}

function normalizeNumericDataset(value: unknown, label: string) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 5000) {
    throw new HttpError(400, 'INVALID_ANALYSES', `${label} debe contener entre 1 y 5.000 valores.`);
  }
  return value.map((item) => {
    if (typeof item !== 'number' || !Number.isFinite(item) || Math.abs(item) > 1e12) {
      throw new HttpError(400, 'INVALID_ANALYSES', `${label} contiene un dato numérico no válido.`);
    }
    return item;
  });
}

function normalizeSavedAnalyses(items: unknown) {
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'INVALID_ANALYSES', 'Puedes sincronizar hasta 100 análisis guardados.');
  const seen = new Set<string>();
  let totalValues = 0;
  return items.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'INVALID_ANALYSES', 'Un análisis guardado no es válido.');
    const analysis = raw as Record<string, unknown>;
    if (!validUuid(analysis.id) || !boundedString(analysis.name, 80, 1) || !boundedString(analysis.description ?? '', 500)
      || !['descriptive', 'frequency', 'regression', 'comparison'].includes(String(analysis.analysisType))) {
      throw new HttpError(400, 'INVALID_ANALYSES', 'Los datos generales de un análisis no son válidos.');
    }
    if (seen.has(analysis.id)) throw new HttpError(400, 'INVALID_ANALYSES', 'La lista contiene identificadores duplicados.');
    seen.add(analysis.id);
    if (!analysis.datasets || typeof analysis.datasets !== 'object' || Array.isArray(analysis.datasets)) throw new HttpError(400, 'INVALID_ANALYSES', 'Los conjuntos de datos no son válidos.');
    const source = analysis.datasets as Record<string, unknown>;
    const datasets: Record<string, number[]> = {};
    if (analysis.analysisType === 'descriptive' || analysis.analysisType === 'frequency') {
      datasets.values = normalizeNumericDataset(source.values, 'El conjunto A');
    } else if (analysis.analysisType === 'comparison') {
      datasets.values = normalizeNumericDataset(source.values, 'El conjunto A');
      datasets.compareValues = normalizeNumericDataset(source.compareValues, 'El conjunto B');
    } else {
      datasets.xValues = normalizeNumericDataset(source.xValues, 'Los valores X');
      datasets.yValues = normalizeNumericDataset(source.yValues, 'Los valores Y');
      if (datasets.xValues.length !== datasets.yValues.length || datasets.xValues.length < 2) {
        throw new HttpError(400, 'INVALID_ANALYSES', 'Los conjuntos X e Y deben tener igual cantidad de al menos dos valores.');
      }
    }
    totalValues += Object.values(datasets).reduce((sum, values) => sum + values.length, 0);
    if (totalValues > 30_000) throw new HttpError(413, 'ANALYSES_LIMIT', 'Los análisis superan el límite agregado de datos sincronizables.');
    const rawOptions = analysis.options && typeof analysis.options === 'object' && !Array.isArray(analysis.options)
      ? analysis.options as Record<string, unknown> : {};
    const varianceMode = rawOptions.varianceMode ?? 'sample';
    const rawBinCount = rawOptions.binCount ?? '';
    const binCount = rawBinCount === '' ? '' : Number(rawBinCount);
    if (!['sample', 'population'].includes(String(varianceMode))
      || (binCount !== '' && (!Number.isInteger(binCount) || binCount < 2 || binCount > 40))) {
      throw new HttpError(400, 'INVALID_ANALYSES', 'Las opciones del análisis no son válidas.');
    }
    const createdAt = new Date(String(analysis.createdAt));
    const updatedAt = new Date(String(analysis.updatedAt ?? analysis.createdAt));
    const lastUsedAt = analysis.lastUsedAt == null ? null : new Date(String(analysis.lastUsedAt));
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime()) || (lastUsedAt && Number.isNaN(lastUsedAt.getTime()))) {
      throw new HttpError(400, 'INVALID_ANALYSES', 'Una fecha de análisis no es válida.');
    }
    return {
      client_id: analysis.id,
      name: analysis.name,
      description: String(analysis.description ?? ''),
      analysis_type: analysis.analysisType,
      datasets,
      options: { varianceMode, binCount },
      created_at: createdAt.toISOString(),
      updated_at: updatedAt.toISOString(),
      last_used_at: lastUsedAt ? lastUsedAt.toISOString() : null,
    };
  });
}


function normalizeSavedProjects(items: unknown) {
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'INVALID_PROJECTS', 'Puedes sincronizar hasta 100 proyectos y plantillas.');
  const seen = new Set<string>();
  let totalEntries = 0;
  const projects = items.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'INVALID_PROJECTS', 'Un proyecto guardado no es válido.');
    const project = raw as Record<string, unknown>;
    if (!validUuid(project.id) || !boundedString(project.name, 80, 1) || !boundedString(project.description ?? '', 500)
      || !['project', 'template'].includes(String(project.kind)) || !Array.isArray(project.sections)
      || project.sections.length < 1 || project.sections.length > 20 || !Array.isArray(project.scenarios)
      || project.scenarios.length > 20) {
      throw new HttpError(400, 'INVALID_PROJECTS', 'Los datos generales del proyecto no cumplen los requisitos.');
    }
    if (seen.has(project.id)) throw new HttpError(400, 'INVALID_PROJECTS', 'La lista contiene proyectos duplicados.');
    seen.add(project.id);
    const sectionIds = new Set<string>();
    const entryIds = new Set<string>();
    let projectEntryCount = 0;
    const sections = project.sections.map((rawSection) => {
      if (!rawSection || typeof rawSection !== 'object' || Array.isArray(rawSection)) throw new HttpError(400, 'INVALID_PROJECTS', 'Una sección no es válida.');
      const section = rawSection as Record<string, unknown>;
      if (!validUuid(section.id) || !boundedString(section.name, 60, 1) || !Array.isArray(section.entries) || section.entries.length > 100
        || sectionIds.has(section.id)) throw new HttpError(400, 'INVALID_PROJECTS', 'Una sección no cumple los requisitos o está duplicada.');
      sectionIds.add(section.id);
      const entries = section.entries.map((rawEntry) => {
        if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) throw new HttpError(400, 'INVALID_PROJECTS', 'Un elemento del proyecto no es válido.');
        const entry = rawEntry as Record<string, unknown>;
        if (!validUuid(entry.id) || entryIds.has(entry.id) || !['calculation', 'note'].includes(String(entry.kind))
          || !boundedString(entry.title, 80, 1) || !boundedString(entry.description ?? '', 500)
          || !boundedString(entry.note ?? '', 2000) || !(entry.recordId == null || validUuid(entry.recordId))
          || !(entry.amount == null || (typeof entry.amount === 'number' && Number.isFinite(entry.amount) && Math.abs(entry.amount) <= 1e12))
          || !boundedString(entry.unit ?? '', 16) || typeof entry.includeInSummary !== 'boolean') {
          throw new HttpError(400, 'INVALID_PROJECTS', 'Los datos de un elemento del proyecto no cumplen los requisitos.');
        }
        entryIds.add(entry.id);
        const createdAt = new Date(String(entry.createdAt));
        if (Number.isNaN(createdAt.getTime())) throw new HttpError(400, 'INVALID_PROJECTS', 'La fecha de un elemento no es válida.');
        let sourceRecord: Record<string, unknown> | null = null;
        if (entry.sourceRecord != null) {
          if (entry.kind !== 'calculation' || typeof entry.sourceRecord !== 'object' || Array.isArray(entry.sourceRecord)) {
            throw new HttpError(400, 'INVALID_PROJECTS', 'La instantánea de cálculo no es válida.');
          }
          const snapshot = entry.sourceRecord as Record<string, unknown>;
          if (!validUuid(snapshot.id) || !boundedString(snapshot.expression, 512, 1) || !boundedString(snapshot.result, 256, 1)
            || !['standard', 'scientific'].includes(String(snapshot.mode))
            || (snapshot.mode === 'scientific' && !['DEG', 'RAD'].includes(String(snapshot.angleMode)))) {
            throw new HttpError(400, 'INVALID_PROJECTS', 'La instantánea del cálculo no contiene una operación recuperable.');
          }
          const encodedSnapshot = JSON.stringify(snapshot);
          if (new TextEncoder().encode(encodedSnapshot).byteLength > 20_000) throw new HttpError(413, 'PROJECT_SNAPSHOT_LIMIT', 'Una instantánea supera el tamaño máximo permitido.');
          sourceRecord = snapshot;
        }
        if (entry.kind === 'calculation' && !sourceRecord) throw new HttpError(400, 'INVALID_PROJECTS', 'Cada cálculo debe conservar una instantánea independiente del historial.');
        if (entry.recordId && sourceRecord && entry.recordId !== sourceRecord.id) throw new HttpError(400, 'INVALID_PROJECTS', 'La referencia y la instantánea del cálculo no coinciden.');
        return {
          id: entry.id,
          kind: entry.kind,
          title: entry.title,
          description: String(entry.description ?? ''),
          note: String(entry.note ?? ''),
          recordId: entry.recordId ?? sourceRecord?.id ?? null,
          sourceRecord,
          amount: entry.amount ?? null,
          unit: String(entry.unit ?? ''),
          includeInSummary: entry.includeInSummary,
          createdAt: createdAt.toISOString(),
        };
      });
      projectEntryCount += entries.length;
      totalEntries += entries.length;
      if (projectEntryCount > 100) throw new HttpError(413, 'PROJECT_ENTRY_LIMIT', 'Cada proyecto admite hasta 100 elementos en total.');
      if (totalEntries > 10000) throw new HttpError(413, 'PROJECTS_LIMIT', 'Los proyectos superan el límite agregado de elementos sincronizables.');
      return { id: section.id, name: section.name, entries };
    });
    const scenarioIds = new Set<string>();
    const scenarios = project.scenarios.map((rawScenario) => {
      if (!rawScenario || typeof rawScenario !== 'object' || Array.isArray(rawScenario)) throw new HttpError(400, 'INVALID_PROJECTS', 'Un escenario no es válido.');
      const scenario = rawScenario as Record<string, unknown>;
      if (!validUuid(scenario.id) || scenarioIds.has(scenario.id) || !boundedString(scenario.name, 60, 1)
        || !(scenario.total == null || (typeof scenario.total === 'number' && Number.isFinite(scenario.total) && Math.abs(scenario.total) <= 1e12))
        || !boundedString(scenario.unit ?? '', 16) || !boundedString(scenario.note ?? '', 500)) {
        throw new HttpError(400, 'INVALID_PROJECTS', 'Los datos de un escenario no cumplen los requisitos.');
      }
      scenarioIds.add(scenario.id);
      const createdAt = new Date(String(scenario.createdAt));
      if (Number.isNaN(createdAt.getTime())) throw new HttpError(400, 'INVALID_PROJECTS', 'La fecha de un escenario no es válida.');
      return { id: scenario.id, name: scenario.name, total: scenario.total ?? null, unit: String(scenario.unit ?? ''), note: String(scenario.note ?? ''), createdAt: createdAt.toISOString() };
    });
    const createdAt = new Date(String(project.createdAt));
    const updatedAt = new Date(String(project.updatedAt ?? project.createdAt));
    const lastUsedAt = project.lastUsedAt == null ? null : new Date(String(project.lastUsedAt));
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime()) || (lastUsedAt && Number.isNaN(lastUsedAt.getTime()))) {
      throw new HttpError(400, 'INVALID_PROJECTS', 'Una fecha general del proyecto no es válida.');
    }
    const originTemplateId = project.originTemplateId == null ? null : project.originTemplateId;
    if (originTemplateId !== null && !validUuid(originTemplateId)) throw new HttpError(400, 'INVALID_PROJECTS', 'La plantilla de origen no es válida.');
    return {
      client_id: project.id,
      name: project.name,
      description: String(project.description ?? ''),
      kind: project.kind,
      sections,
      scenarios,
      origin_template_id: originTemplateId,
      created_at: createdAt.toISOString(),
      updated_at: updatedAt.toISOString(),
      last_used_at: lastUsedAt ? lastUsedAt.toISOString() : null,
    };
  });
  const payloadSize = new TextEncoder().encode(JSON.stringify(projects)).byteLength;
  if (payloadSize > 1_200_000) throw new HttpError(413, 'PROJECTS_PAYLOAD_LIMIT', 'Los cuadernos superan el tamaño máximo de sincronización. Exporta o divide algún proyecto e inténtalo de nuevo.');
  return projects;
}

function normalizeRecordTags(value: unknown) {
  if (value === undefined || value === null) return [] as string[];
  if (!Array.isArray(value) || value.length > 12) throw new HttpError(400, 'INVALID_TAGS', 'Un registro admite hasta 12 etiquetas.');
  const tags = [...new Set(value.map((item) => typeof item === 'string' ? item.trim().replace(/\s+/g, ' ').slice(0, 32) : '').filter(Boolean))];
  if (tags.length !== value.length) throw new HttpError(400, 'INVALID_TAGS', 'Las etiquetas deben ser textos únicos y válidos.');
  return tags;
}
function normalizeUsageCount(value: unknown) {
  const count = value === undefined || value === null ? 0 : Number(value);
  if (!Number.isInteger(count) || count < 0 || count > 100000) throw new HttpError(400, 'INVALID_USAGE_COUNT', 'El contador de uso no es válido.');
  return count;
}
function normalizeFavoriteCollections(items: unknown) {
  if (!Array.isArray(items) || items.length > 100) throw new HttpError(400, 'INVALID_FAVORITE_COLLECTIONS', 'Puedes sincronizar hasta 100 colecciones.');
  const seen = new Set<string>();
  return items.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'INVALID_FAVORITE_COLLECTIONS', 'Una colección no es válida.');
    const item = raw as Record<string, unknown>;
    if (!validUuid(item.id) || !boundedString(item.name, 64, 1) || !boundedString(item.description ?? '', 240)
      || !boundedString(item.color, 7, 7) || !/^#[0-9a-f]{6}$/i.test(String(item.color))
      || !Array.isArray(item.favoriteIds) || item.favoriteIds.length > 500 || item.favoriteIds.some((id) => !validUuid(id))) {
      throw new HttpError(400, 'INVALID_FAVORITE_COLLECTIONS', 'Los datos de una colección no cumplen los requisitos.');
    }
    if (seen.has(item.id)) throw new HttpError(400, 'INVALID_FAVORITE_COLLECTIONS', 'La lista contiene colecciones duplicadas.');
    seen.add(item.id);
    const favoriteIds = [...new Set(item.favoriteIds as string[])];
    const createdAt = new Date(String(item.createdAt));
    const updatedAt = new Date(String(item.updatedAt ?? item.createdAt));
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime())) throw new HttpError(400, 'INVALID_FAVORITE_COLLECTIONS', 'Una fecha de colección no es válida.');
    return { client_id: item.id, name: item.name, description: String(item.description ?? ''), color: item.color,
      favorite_ids: favoriteIds, created_at: createdAt.toISOString(), updated_at: updatedAt.toISOString() };
  });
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
    const recordType = row.recordType ?? 'calculation';
    if (recordType !== 'calculation' && recordType !== 'conversion' && recordType !== 'finance' && recordType !== 'template' && recordType !== 'solution' && recordType !== 'graph') throw new HttpError(400, 'INVALID_HISTORY', 'El tipo de registro no es válido.');
    // El navegador mantiene los datos enriquecidos bajo `conversion`; `metadata`
    // también se acepta para clientes futuros sin cambiar el contrato de almacenamiento.
    const metadataSource = row.metadata ?? row.conversion ?? row.finance ?? row.templateRun ?? row.template ?? row.solution ?? row.graph;
    const metadata = metadataSource && typeof metadataSource === 'object' && !Array.isArray(metadataSource)
      ? metadataSource as Record<string, unknown>
      : {};
    if (recordType === 'finance') {
      Object.assign(metadata, normalizeFinanceMetadata(metadataSource));
    }
    if (recordType === 'template') {
      Object.assign(metadata, normalizeTemplateMetadata(metadataSource));
    }
    if (recordType === 'solution') {
      Object.assign(metadata, normalizeSolutionMetadata(metadataSource));
    }
    if (recordType === 'graph') {
      Object.assign(metadata, normalizeGraphMetadata(metadataSource));
    }
    if (recordType === 'conversion') {
      const validCode = (value: unknown) => boundedString(value, 24, 1) && /^[A-Za-z0-9_]+$/.test(value);
      const validIntegerString = (value: unknown) => boundedString(value, 1024, 1) && /^-?\d+$/.test(value);
      const validPositiveIntegerString = (value: unknown) => boundedString(value, 1024, 1) && /^[1-9]\d*$/.test(value);
      const validAmount = boundedString(metadata.amount, 80, 1)
        && /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(metadata.amount);
      if (row.mode !== 'standard'
        || !validCode(metadata.category)
        || !validAmount
        || !validIntegerString(metadata.amountNumerator)
        || !validPositiveIntegerString(metadata.amountDenominator)
        || !validCode(metadata.fromUnit)
        || !validCode(metadata.toUnit)
        || !boundedString(metadata.fromSymbol, 12, 1)
        || !boundedString(metadata.toSymbol, 12, 1)
        || !boundedString(metadata.resultCanonical, 256, 1)
        || !boundedString(metadata.resultDisplay, 80, 1)) {
        throw new HttpError(400, 'INVALID_HISTORY', 'Los datos de una conversión no cumplen los requisitos.');
      }
    }
    const date = new Date(String(row.createdAt));
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'INVALID_HISTORY', 'La fecha de una operación no es válida.');
    return {
      client_id: row.id,
      expression: row.expression,
      result: row.result,
      mode: row.mode,
      angle_mode: angle,
      is_approximate: row.approximate === true,
      record_type: recordType,
      metadata: recordType === 'graph' ? normalizeGraphMetadata(metadata) : recordType === 'finance' ? normalizeFinanceMetadata(metadata) : recordType === 'conversion' ? {
        category: metadata.category,
        categoryName: boundedString(metadata.categoryName, 60, 1) ? metadata.categoryName : metadata.category,
        amount: metadata.amount,
        amountCanonical: boundedString(metadata.amountCanonical, 256, 1) ? metadata.amountCanonical : metadata.amount,
        amountNumerator: metadata.amountNumerator,
        amountDenominator: metadata.amountDenominator,
        fromUnit: metadata.fromUnit,
        toUnit: metadata.toUnit,
        fromSymbol: metadata.fromSymbol,
        toSymbol: metadata.toSymbol,
        resultCanonical: metadata.resultCanonical,
        resultDisplay: metadata.resultDisplay,
      } : recordType === 'template' ? normalizeTemplateMetadata(metadata) : recordType === 'solution' ? normalizeSolutionMetadata(metadata) : {},
      tags: normalizeRecordTags(row.tags),
      usage_count: normalizeUsageCount(row.usageCount ?? row.usage_count),
      last_used_at: row.lastUsedAt == null ? null : (() => { const used = new Date(String(row.lastUsedAt)); if (Number.isNaN(used.getTime())) throw new HttpError(400, 'INVALID_HISTORY', 'La fecha del último uso no es válida.'); return used.toISOString(); })(),
      created_at: date.toISOString(),
      updated_at: (() => { const updated = new Date(String(row.updatedAt ?? row.createdAt)); if (Number.isNaN(updated.getTime())) throw new HttpError(400, 'INVALID_HISTORY', 'La fecha de actualización no es válida.'); return updated.toISOString(); })(),
    };
  });
}
function normalizeFavorites(items: unknown) {
  if (!Array.isArray(items) || items.length > 500) throw new HttpError(400, 'INVALID_FAVORITES', 'La cantidad de favoritos supera el límite permitido.');
  return items.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new HttpError(400, 'INVALID_FAVORITES', 'Un favorito no es válido.');
    const row = item as Record<string, unknown>;
    if (!validUuid(row.id) || !boundedString(row.name, 80, 1) || !boundedString(row.expression, 512, 1) || !boundedString(row.result || '', 256)) throw new HttpError(400, 'INVALID_FAVORITES', 'Un favorito no cumple los requisitos.');
    const recordType = row.recordType ?? 'calculation';
    if (!['calculation', 'conversion', 'finance', 'template', 'solution', 'graph'].includes(String(recordType))) throw new HttpError(400, 'INVALID_FAVORITES', 'El tipo de favorito no es válido.');
    const metadataSource = row.metadata ?? row.conversion ?? row.finance ?? row.templateRun ?? row.template ?? row.solution ?? row.graph ?? {};
    const snapshot = normalizeHistory([{ ...row, recordType, metadata: metadataSource }])[0];
    const date = new Date(String(row.createdAt));
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'INVALID_FAVORITES', 'La fecha de un favorito no es válida.');
    const lastUsedAt = row.lastUsedAt == null ? null : new Date(String(row.lastUsedAt));
    if (lastUsedAt && Number.isNaN(lastUsedAt.getTime())) throw new HttpError(400, 'INVALID_FAVORITES', 'La fecha de utilización de un favorito no es válida.');
    return {
      client_id: row.id, name: row.name, expression: row.expression, last_result: String(row.result || ''),
      description: boundedString(row.description, 500) ? row.description : '', mode: row.mode,
      angle_mode: snapshot.angle_mode, tags: normalizeRecordTags(row.tags), usage_count: normalizeUsageCount(row.usageCount ?? row.usage_count),
      record_type: recordType, metadata: snapshot.metadata, is_approximate: row.approximate === true,
      created_at: date.toISOString(), updated_at: (() => { const updated = new Date(String(row.updatedAt ?? row.createdAt)); if (Number.isNaN(updated.getTime())) throw new HttpError(400, 'INVALID_FAVORITES', 'La fecha de actualización no es válida.'); return updated.toISOString(); })(), last_used_at: lastUsedAt ? lastUsedAt.toISOString() : null,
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

function fromCloudFavoriteRow(item: Record<string, any>) {
  const recordType = item.record_type || 'calculation';
  const favorite: Record<string, unknown> = { id: item.client_id, name: item.name, expression: item.expression, result: item.last_result,
    description: item.description, mode: item.mode, angleMode: item.angle_mode, approximate: item.is_approximate === true,
    recordType, tags: item.tags || [], usageCount: item.usage_count || 0, createdAt: item.created_at, updatedAt: item.updated_at || item.created_at, lastUsedAt: item.last_used_at || null };
  if (recordType === 'conversion') favorite.conversion = item.metadata;
  if (recordType === 'finance') favorite.finance = item.metadata;
  if (recordType === 'template') favorite.templateRun = item.metadata;
  if (recordType === 'solution') favorite.solution = item.metadata;
  if (recordType === 'graph') favorite.graph = item.metadata;
  return recordType === 'template' ? fromCloudHistory(favorite) : favorite;
}

function normalizeSyncSelection(value: unknown) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const keys = ['history', 'favorites', 'projects', 'tools', 'preferences'] as const;
  const selection = Object.fromEntries(keys.map((key) => [key, input[key] === undefined ? true : input[key] === true])) as Record<typeof keys[number], boolean>;
  if (!keys.some((key) => selection[key])) throw new HttpError(400, 'EMPTY_SYNC_SELECTION', 'Selecciona al menos un tipo de información para sincronizar.');
  return selection;
}

function normalizeSyncEvent(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'INVALID_SYNC_EVENT', 'El registro de sincronización no es válido.');
  const event = value as Record<string, unknown>;
  if (!validUuid(event.id) || !validUuid(event.deviceId) || !['success', 'partial'].includes(String(event.status))
    || !Array.isArray(event.modules) || event.modules.length < 1 || event.modules.length > 5
    || event.modules.some((module) => !['history', 'favorites', 'projects', 'tools', 'preferences'].includes(String(module)))
    || !event.summary || typeof event.summary !== 'object' || Array.isArray(event.summary)) {
    throw new HttpError(400, 'INVALID_SYNC_EVENT', 'Los campos del registro de sincronización no cumplen los requisitos.');
  }
  const summary = event.summary as Record<string, unknown>;
  const normalizedSummary: Record<string, number> = {};
  for (const [key, amount] of Object.entries(summary)) {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(key) || !Number.isInteger(amount) || Number(amount) < 0 || Number(amount) > 100000) {
      throw new HttpError(400, 'INVALID_SYNC_EVENT', 'El resumen de sincronización no es válido.');
    }
    normalizedSummary[key] = Number(amount);
  }
  const startedAt = new Date(String(event.startedAt));
  const finishedAt = new Date(String(event.finishedAt));
  if (Number.isNaN(startedAt.getTime()) || Number.isNaN(finishedAt.getTime()) || finishedAt < startedAt
    || !boundedString(event.message ?? '', 240)) {
    throw new HttpError(400, 'INVALID_SYNC_EVENT', 'Las fechas o el mensaje del registro no son válidos.');
  }
  return { client_id: event.id, device_id: event.deviceId, status: event.status,
    modules: [...new Set(event.modules as string[])], summary: normalizedSummary,
    started_at: startedAt.toISOString(), finished_at: finishedAt.toISOString(), message: String(event.message ?? '') };
}

async function fetchAll(userId: string) {
  const db = database();
  const [historyResult, favoritesResult, collectionsResult, templatesResult, graphsResult, analysesResult, projectsResult, preferencesResult, syncEventsResult] = await Promise.all([
    db.from('calculation_history').select('client_id,expression,result,mode,angle_mode,is_approximate,record_type,metadata,tags,usage_count,last_used_at,created_at,updated_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(500),
    db.from('favorite_calculations').select('client_id,name,expression,last_result,description,mode,angle_mode,tags,usage_count,record_type,metadata,is_approximate,created_at,updated_at,last_used_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(500),
    db.from('saved_favorite_collections').select('client_id,name,description,color,favorite_ids,created_at,updated_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(100),
    db.from('math_templates').select('client_id,name,description,category,expression,result_unit,variables,angle_mode,is_favorite,created_at,updated_at,last_used_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(200),
    db.from('saved_graphs').select('client_id,name,description,functions,viewport,angle_mode,created_at,updated_at,last_used_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(100),
    db.from('saved_analyses').select('client_id,name,description,analysis_type,datasets,options,created_at,updated_at,last_used_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(100),
    db.from('saved_projects').select('client_id,name,description,kind,sections,scenarios,origin_template_id,created_at,updated_at,last_used_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(100),
    db.from('user_preferences').select('theme,default_mode,angle_mode,precision,number_format,history_enabled,sync_enabled,updated_at').eq('user_id', userId).maybeSingle(),
    db.from('app_sync_events').select('client_id,device_id,status,modules,summary,started_at,finished_at,message').eq('user_id', userId).order('finished_at', { ascending: false }).limit(50),
  ]);
  if (historyResult.error || favoritesResult.error || collectionsResult.error || templatesResult.error || graphsResult.error || analysesResult.error || projectsResult.error || preferencesResult.error || syncEventsResult.error) throw new Error('Could not load account data from the database.');
  const favorites = (favoritesResult.data || []).map((item) => fromCloudFavoriteRow(item));
  const favoriteCollections = (collectionsResult.data || []).map((item) => ({ id: item.client_id, name: item.name, description: item.description, color: item.color, favoriteIds: item.favorite_ids || [], createdAt: item.created_at, updatedAt: item.updated_at }));
  const favoriteIds = new Set(favorites.map((item) => item.id));
  return {
    history: (historyResult.data || []).map((item) => ({ id: item.client_id, expression: item.expression, result: item.result, mode: item.mode, angleMode: item.angle_mode, approximate: item.is_approximate, recordType: item.record_type || 'calculation', conversion: item.record_type === 'conversion' ? item.metadata : null, finance: item.record_type === 'finance' ? item.metadata : null, templateRun: item.record_type === 'template' ? item.metadata : null, solution: item.record_type === 'solution' ? item.metadata : null, graph: item.record_type === 'graph' ? item.metadata : null, tags: item.tags || [], usageCount: item.usage_count || 0, lastUsedAt: item.last_used_at || null, createdAt: item.created_at, updatedAt: item.updated_at || item.created_at, favorite: favoriteIds.has(item.client_id) })),
    favorites,
    favoriteCollections,
    syncEvents: (syncEventsResult.data || []).map((item) => ({ id: item.client_id, deviceId: item.device_id, status: item.status, modules: item.modules || [], summary: item.summary || {}, startedAt: item.started_at, finishedAt: item.finished_at, message: item.message || '' })),
    templates: (templatesResult.data || []).map((item) => ({ id: item.client_id, name: item.name, description: item.description, category: item.category, formula: item.expression, resultUnit: item.result_unit, variables: item.variables, angleMode: item.angle_mode || 'DEG', favorite: item.is_favorite, createdAt: item.created_at, updatedAt: item.updated_at, lastUsedAt: item.last_used_at })),
    graphs: (graphsResult.data || []).map((item) => ({ id: item.client_id, name: item.name, description: item.description, functions: item.functions, viewport: item.viewport, angleMode: item.angle_mode || 'DEG', createdAt: item.created_at, updatedAt: item.updated_at, lastUsedAt: item.last_used_at })),
    savedAnalyses: (analysesResult.data || []).map((item) => ({ id: item.client_id, name: item.name, description: item.description, analysisType: item.analysis_type, datasets: item.datasets, options: item.options || {}, createdAt: item.created_at, updatedAt: item.updated_at, lastUsedAt: item.last_used_at })),
    projects: (projectsResult.data || []).map((item) => ({ id: item.client_id, name: item.name, description: item.description, kind: item.kind, sections: item.sections, scenarios: item.scenarios || [], originTemplateId: item.origin_template_id, createdAt: item.created_at, updatedAt: item.updated_at, lastUsedAt: item.last_used_at })),
    preferences: preferencesResult.data ? {
      theme: preferencesResult.data.theme,
      defaultMode: preferencesResult.data.default_mode,
      angleMode: preferencesResult.data.angle_mode,
      precision: preferencesResult.data.precision,
      numberFormat: preferencesResult.data.number_format,
      syncEnabled: preferencesResult.data.sync_enabled,
      updatedAt: preferencesResult.data.updated_at,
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

    // El indicador se valida en el servidor para que un dispositivo con estado
    // local antiguo no pueda seguir sincronizando tras desactivar la cuenta,
    // ni siquiera mediante el flujo de bootstrap.
    const { data: syncPreferences, error: syncPreferencesError } = await db.from('user_preferences')
      .select('sync_enabled').eq('user_id', identity.userId).maybeSingle();
    if (syncPreferencesError) throw new Error(`Could not verify account sync settings: ${syncPreferencesError.message}`);
    if (syncPreferences?.sync_enabled === false) {
      throw new HttpError(423, 'SYNC_DISABLED', 'La sincronización está desactivada para esta cuenta. Actívala desde «Mis datos» o Preferencias antes de sincronizar.');
    }

    const syncSelection = normalizeSyncSelection(body.syncSelection);
    const history = normalizeHistory(body.history);
    const favorites = normalizeFavorites(body.favorites);
    const favoriteCollections = normalizeFavoriteCollections(body.favoriteCollections ?? []);
    const deletedFavoriteCollectionIds = normalizeDeleted(body.deletedFavoriteCollectionIds ?? []);
    const templates = normalizeTemplates(body.templates ?? []);
    const graphs = normalizeSavedGraphs(body.graphs ?? []);
    const savedAnalyses = normalizeSavedAnalyses(body.savedAnalyses ?? []);
    const projects = normalizeSavedProjects(body.projects ?? []);
    const deletedProjectIds = normalizeDeleted(body.deletedProjectIds ?? []);
    const deletedAnalysisIds = normalizeDeleted(body.deletedAnalysisIds ?? []);
    const deletedGraphIds = normalizeDeleted(body.deletedGraphIds ?? []);
    const deletedTemplateIds = normalizeDeleted(body.deletedTemplateIds ?? []);
    const deletedHistoryIds = normalizeDeleted(body.deletedHistoryIds ?? []);
    const deletedFavoriteIds = normalizeDeleted(body.deletedFavoriteIds ?? []);
    const preferences = syncSelection.preferences ? normalizePreferences(body.preferences) : null;
    const syncEvent = body.syncEvent == null ? null : normalizeSyncEvent(body.syncEvent);

    if (syncSelection.history && deletedHistoryIds.length) {
      const { error } = await db.from('calculation_history').delete().eq('user_id', identity.userId).in('client_id', deletedHistoryIds);
      if (error) throw new Error(`History deletions failed: ${error.message}`);
    }
    if (syncSelection.favorites && deletedFavoriteIds.length) {
      const { error } = await db.from('favorite_calculations').delete().eq('user_id', identity.userId).in('client_id', deletedFavoriteIds);
      if (error) throw new Error(`Favorite deletions failed: ${error.message}`);
    }
    if (syncSelection.favorites && deletedFavoriteCollectionIds.length) {
      const { error } = await db.from('saved_favorite_collections').delete().eq('user_id', identity.userId).in('client_id', deletedFavoriteCollectionIds);
      if (error) throw new Error(`Favorite collection deletions failed: ${error.message}`);
    }
    if (syncSelection.tools && deletedTemplateIds.length) {
      const { error } = await db.from('math_templates').delete().eq('user_id', identity.userId).in('client_id', deletedTemplateIds);
      if (error) throw new Error(`Template deletions failed: ${error.message}`);
    }
    const liveHistory = history.filter((row) => !deletedHistoryIds.includes(row.client_id));
    const liveFavorites = favorites.filter((row) => !deletedFavoriteIds.includes(row.client_id));
    const liveFavoriteCollections = favoriteCollections.filter((row) => !deletedFavoriteCollectionIds.includes(row.client_id));
    const liveTemplates = templates.filter((row) => !deletedTemplateIds.includes(row.client_id));
    const liveGraphs = graphs.filter((row) => !deletedGraphIds.includes(row.client_id));
    const liveAnalyses = savedAnalyses.filter((row) => !deletedAnalysisIds.includes(row.client_id));
    const liveProjects = projects.filter((row) => !deletedProjectIds.includes(row.client_id));
    if (syncSelection.history && liveHistory.length) {
      const rows = liveHistory.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('calculation_history').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`History sync failed: ${error.message}`);
    }
    if (syncSelection.favorites && liveFavorites.length) {
      const rows = liveFavorites.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('favorite_calculations').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Favorites sync failed: ${error.message}`);
    }
    if (syncSelection.favorites && liveFavoriteCollections.length) {
      const rows = liveFavoriteCollections.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('saved_favorite_collections').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Favorite collections sync failed: ${error.message}`);
    }
    if (syncSelection.tools && liveTemplates.length) {
      const rows = liveTemplates.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('math_templates').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Templates sync failed: ${error.message}`);
    }
    if (syncSelection.tools && deletedGraphIds.length) {
      const { error } = await db.from('saved_graphs').delete().eq('user_id', identity.userId).in('client_id', deletedGraphIds);
      if (error) throw new Error(`Graph deletions failed: ${error.message}`);
    }
    if (syncSelection.tools && liveGraphs.length) {
      const rows = liveGraphs.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('saved_graphs').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Graphs sync failed: ${error.message}`);
    }
    if (syncSelection.tools && deletedAnalysisIds.length) {
      const { error } = await db.from('saved_analyses').delete().eq('user_id', identity.userId).in('client_id', deletedAnalysisIds);
      if (error) throw new Error(`Analysis deletions failed: ${error.message}`);
    }
    if (syncSelection.tools && liveAnalyses.length) {
      const rows = liveAnalyses.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('saved_analyses').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Analyses sync failed: ${error.message}`);
    }
    if (syncSelection.projects && deletedProjectIds.length) {
      const { error } = await db.from('saved_projects').delete().eq('user_id', identity.userId).in('client_id', deletedProjectIds);
      if (error) throw new Error(`Project deletions failed: ${error.message}`);
    }
    if (syncSelection.projects && liveProjects.length) {
      const rows = liveProjects.map((row) => ({ ...row, user_id: identity.userId }));
      const { error } = await db.from('saved_projects').upsert(rows, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Projects sync failed: ${error.message}`);
    }
    if (syncSelection.preferences && preferences) {
      const { error: preferencesError } = await db.from('user_preferences').upsert({ user_id: identity.userId, ...preferences }, { onConflict: 'user_id' });
      if (preferencesError) throw new Error(`Preferences sync failed: ${preferencesError.message}`);
    }
    if (syncEvent) {
      const { error } = await db.from('app_sync_events').upsert({ ...syncEvent, user_id: identity.userId }, { onConflict: 'user_id,client_id' });
      if (error) throw new Error(`Sync event log failed: ${error.message}`);
    }

    const result = await fetchAll(identity.userId);
    return json(req, { ...result, ok: true });
  } catch (error) { return handleError(req, error); }
});
