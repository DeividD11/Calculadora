import { CalculatorEngine, CalculatorError, Rational } from './CalculatorEngine.js';

const MAX_FORMULA_LENGTH = 512;
const MAX_VARIABLES = 20;
const FUNCTION_NAMES = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'root', 'log', 'ln', 'abs', 'inv', 'exp', 'fact', 'factorial', 'mod']);
const CONSTANT_NAMES = new Set(['pi', 'e']);
const RESERVED_NAMES = new Set([...FUNCTION_NAMES, ...CONSTANT_NAMES]);
const ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const IDENTIFIER_PATTERN = /[A-Za-z_][A-Za-z0-9_]*/g;

function cleanText(value, maxLength, fallback = '') {
  return String(value ?? fallback).trim().slice(0, maxLength);
}

function normalizeNumericInput(value) {
  const raw = String(value ?? '').trim().replace(/\s+/g, '');
  if (!raw) return null;
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(raw)) {
    throw new CalculatorError('Introduce un valor numérico válido. Usa punto o coma como separador decimal, sin símbolos de moneda.', 'TEMPLATE_INVALID_VALUE');
  }
  const normalized = raw.replace(',', '.');
  try {
    Rational.from(normalized);
  } catch (error) {
    throw new CalculatorError(error.message || 'El valor numérico no es válido.', 'TEMPLATE_INVALID_VALUE');
  }
  return normalized;
}

function defaultVariable(id) {
  const label = id.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toLocaleUpperCase('es-CO'));
  return { id, label, description: '', unit: '', required: true, defaultValue: '' };
}

function encodeBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value) {
  const normalized = String(value ?? '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*$/.test(normalized) || normalized.length > 12000) {
    throw new CalculatorError('El enlace de la plantilla no es válido.', 'TEMPLATE_INVALID_SHARE');
  }
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4);
  let binary;
  try { binary = atob(padded); }
  catch { throw new CalculatorError('No se pudo leer el enlace de la plantilla.', 'TEMPLATE_INVALID_SHARE'); }
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new CalculatorError('El contenido compartido no utiliza un formato válido.', 'TEMPLATE_INVALID_SHARE'); }
}

export class MathTemplateService {
  constructor(engine = new CalculatorEngine()) {
    this.engine = engine;
  }

  extractVariableIds(expression) {
    const formula = String(expression ?? '').trim();
    if (!formula || formula.length > MAX_FORMULA_LENGTH) {
      throw new CalculatorError('Escribe una fórmula de entre 1 y 512 caracteres.', 'TEMPLATE_INVALID_FORMULA');
    }
    const ids = [];
    for (const match of formula.matchAll(IDENTIFIER_PATTERN)) {
      if (/^[eE]$/.test(match[0]) && /[0-9.]$/.test(formula.slice(0, match.index)) && /^[+-]?\d/.test(formula.slice(match.index + 1))) continue;
      const id = match[0].toLowerCase();
      if (RESERVED_NAMES.has(id)) continue;
      const after = formula.slice(match.index + match[0].length).match(/^\s*(.)/s)?.[1];
      if (after === '(') {
        throw new CalculatorError(`«${match[0]}» no es una función disponible. Comprueba su nombre o utiliza una variable sin paréntesis.`, 'TEMPLATE_UNKNOWN_FUNCTION');
      }
      if (!ids.includes(id)) ids.push(id);
    }
    if (ids.length > MAX_VARIABLES) {
      throw new CalculatorError(`Una plantilla admite como máximo ${MAX_VARIABLES} variables.`, 'TEMPLATE_TOO_MANY_VARIABLES');
    }
    return ids;
  }

  normalizeVariables(expression, variables = []) {
    if (!Array.isArray(variables) || variables.length > MAX_VARIABLES) {
      throw new CalculatorError(`Una plantilla admite como máximo ${MAX_VARIABLES} variables.`, 'TEMPLATE_TOO_MANY_VARIABLES');
    }
    const detected = this.extractVariableIds(expression);
    const provided = new Map();
    for (const raw of variables) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new CalculatorError('La definición de una variable no es válida.', 'TEMPLATE_INVALID_VARIABLE');
      }
      const id = String(raw.id ?? '').trim().toLowerCase();
      if (!ID_PATTERN.test(id) || RESERVED_NAMES.has(id) || provided.has(id)) {
        throw new CalculatorError(`El identificador «${id || 'vacío'}» no es válido o está repetido.`, 'TEMPLATE_INVALID_VARIABLE');
      }
      provided.set(id, raw);
    }
    const normalized = detected.map((id) => {
      const raw = provided.get(id) || defaultVariable(id);
      const label = cleanText(raw.label, 64, defaultVariable(id).label) || defaultVariable(id).label;
      const required = raw.required !== false;
      let defaultValue = cleanText(raw.defaultValue, 80);
      if (!required && !defaultValue) defaultValue = '0';
      if (defaultValue) defaultValue = normalizeNumericInput(defaultValue);
      return {
        id,
        label,
        description: cleanText(raw.description, 180),
        unit: cleanText(raw.unit, 24),
        required,
        defaultValue: defaultValue || '',
      };
    });
    return normalized;
  }

  validateTemplate(input, { preserveTimestamps = false } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new CalculatorError('Los datos de la plantilla no son válidos.', 'TEMPLATE_INVALID');
    }
    const name = cleanText(input.name, 80);
    const description = cleanText(input.description, 500);
    const category = cleanText(input.category, 60, 'General') || 'General';
    const expression = String(input.expression ?? '').trim();
    const resultUnit = cleanText(input.resultUnit, 24);
    if (!name) throw new CalculatorError('Escribe un nombre para la plantilla.', 'TEMPLATE_NAME_REQUIRED');
    if (!expression || expression.length > MAX_FORMULA_LENGTH) {
      throw new CalculatorError('La fórmula debe tener entre 1 y 512 caracteres.', 'TEMPLATE_INVALID_FORMULA');
    }
    const variables = this.normalizeVariables(expression, input.variables || []);
    const placeholders = Object.fromEntries(variables.map((variable) => [variable.id, '1']));
    const compiled = this.compileFormula(expression, variables, placeholders);
    this.engine.evaluate(compiled, { angleMode: 'DEG', precision: 12 });
    const now = new Date().toISOString();
    return {
      id: cleanText(input.id, 64),
      name,
      description,
      category,
      expression,
      resultUnit,
      variables,
      isFavorite: input.isFavorite === true,
      createdAt: preserveTimestamps && input.createdAt ? new Date(input.createdAt).toISOString() : now,
      updatedAt: now,
      lastUsedAt: input.lastUsedAt ? new Date(input.lastUsedAt).toISOString() : null,
    };
  }

  compileFormula(expression, variables, values) {
    const allowed = new Map(variables.map((variable) => [variable.id, values[variable.id]]));
    return String(expression).replace(IDENTIFIER_PATTERN, (token) => {
      const id = token.toLowerCase();
      if (RESERVED_NAMES.has(id)) return id;
      if (!allowed.has(id)) throw new CalculatorError(`La variable «${token}» no está definida en esta plantilla.`, 'TEMPLATE_UNDEFINED_VARIABLE');
      const value = normalizeNumericInput(allowed.get(id));
      if (value === null) throw new CalculatorError(`Completa el campo «${id}».`, 'TEMPLATE_REQUIRED_VALUE');
      return `(${value})`;
    });
  }

  calculate(template, rawValues, { angleMode = 'DEG', precision = 12 } = {}) {
    const normalizedTemplate = this.validateTemplate(template, { preserveTimestamps: true });
    const values = {};
    for (const variable of normalizedTemplate.variables) {
      const rawValue = rawValues?.[variable.id];
      if (rawValue === undefined || String(rawValue).trim() === '') {
        if (variable.required) throw new CalculatorError(`Completa el campo «${variable.label}».`, 'TEMPLATE_REQUIRED_VALUE');
        values[variable.id] = variable.defaultValue || '0';
      } else values[variable.id] = normalizeNumericInput(rawValue);
    }
    const compiledExpression = this.compileFormula(normalizedTemplate.expression, normalizedTemplate.variables, values);
    const result = this.engine.evaluate(compiledExpression, { angleMode, precision });
    return {
      result,
      compiledExpression,
      values,
      summary: `${normalizedTemplate.name}: ${result.result}${normalizedTemplate.resultUnit ? ` ${normalizedTemplate.resultUnit}` : ''}`,
      variables: normalizedTemplate.variables.map((variable) => ({ ...variable, value: values[variable.id] })),
    };
  }

  encodeShare(template) {
    const normalized = this.validateTemplate(template, { preserveTimestamps: true });
    return encodeBase64Url(JSON.stringify({ schemaVersion: 1, template: {
      name: normalized.name,
      description: normalized.description,
      category: normalized.category,
      expression: normalized.expression,
      resultUnit: normalized.resultUnit,
      variables: normalized.variables,
    } }));
  }

  decodeShare(token) {
    let parsed;
    try { parsed = JSON.parse(decodeBase64Url(token)); }
    catch (error) {
      if (error instanceof CalculatorError) throw error;
      throw new CalculatorError('El contenido compartido no es un JSON válido.', 'TEMPLATE_INVALID_SHARE');
    }
    if (!parsed || parsed.schemaVersion !== 1 || !parsed.template) {
      throw new CalculatorError('La versión del enlace compartido no es compatible.', 'TEMPLATE_INVALID_SHARE');
    }
    return this.validateTemplate({ ...parsed.template, isFavorite: false });
  }
}

export const mathTemplateLimits = Object.freeze({ maxFormulaLength: MAX_FORMULA_LENGTH, maxVariables: MAX_VARIABLES, maxNameLength: 80 });
