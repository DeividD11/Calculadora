import { CalculatorEngine, CalculatorError } from './CalculatorEngine.js';

const MAX_FUNCTIONS = 3;
const MAX_SAMPLES = 801;
const ROOT_ITERATIONS = 52;
const COLORS = ['#4367c7', '#24946d', '#bd8737'];

function finite(value) { return Number.isFinite(value) && Math.abs(value) <= 1e14; }
function numericText(value) {
  if (!Number.isFinite(value)) throw new CalculatorError('El valor de x no es un número finito.', 'GRAPH_DOMAIN');
  return Number(value.toPrecision(15)).toString();
}
function validateViewport(viewport = {}) {
  const xMin = Number(viewport.xMin ?? -10);
  const xMax = Number(viewport.xMax ?? 10);
  const yMin = Number(viewport.yMin ?? -10);
  const yMax = Number(viewport.yMax ?? 10);
  if (![xMin, xMax, yMin, yMax].every(Number.isFinite) || Math.max(Math.abs(xMin), Math.abs(xMax), Math.abs(yMin), Math.abs(yMax)) > 1_000_000) {
    throw new CalculatorError('Los límites de la gráfica deben ser números finitos entre −1.000.000 y 1.000.000.', 'GRAPH_RANGE');
  }
  if (!(xMax > xMin) || !(yMax > yMin) || xMax - xMin > 20_000 || yMax - yMin > 20_000) {
    throw new CalculatorError('Introduce intervalos válidos. El máximo debe ser mayor que el mínimo y el rango no puede superar 20.000 unidades.', 'GRAPH_RANGE');
  }
  return { xMin, xMax, yMin, yMax, autoY: viewport.autoY === true };
}

export class GraphService {
  constructor(engine = new CalculatorEngine()) { this.engine = engine; }

  evaluateAt(expression, x, angleMode = 'RAD') {
    const source = String(expression || '').trim();
    if (!source || source.length > 256) throw new CalculatorError('Cada función debe contener entre 1 y 256 caracteres.', 'GRAPH_EXPRESSION');
    if (!/\bx\b/i.test(source)) {
      // Las funciones constantes son válidas: y = 5, y = pi, etc.
    }
    const replaced = source.replace(/\bx\b/gi, `(${numericText(x)})`);
    const result = this.engine.evaluate(replaced, { angleMode: angleMode === 'DEG' ? 'DEG' : 'RAD', precision: 15 });
    const value = Number(result.canonical);
    return finite(value) ? value : null;
  }

  normalizeFunctions(functions) {
    if (!Array.isArray(functions) || functions.length !== MAX_FUNCTIONS) throw new CalculatorError('La gráfica admite hasta tres funciones.', 'GRAPH_FUNCTIONS');
    const normalized = functions.map((item, index) => ({
      id: ['f', 'g', 'h'][index],
      label: ['f(x)', 'g(x)', 'h(x)'][index],
      expression: String(item?.expression || '').trim(),
      visible: item?.visible !== false,
      color: COLORS[index],
    }));
    if (!normalized.some((item) => item.expression && item.visible)) throw new CalculatorError('Escribe al menos una función visible para generar la gráfica.', 'GRAPH_EMPTY');
    for (const fn of normalized) {
      if (!fn.expression) continue;
      if (fn.expression.length > 256) throw new CalculatorError(`La expresión de ${fn.label} supera el máximo de 256 caracteres.`, 'GRAPH_EXPRESSION');
      if (/[=;]/.test(fn.expression)) throw new CalculatorError(`La expresión de ${fn.label} debe ser una función, por ejemplo x^2 − 4.`, 'GRAPH_EXPRESSION');
      // La validez numérica depende del dominio y del intervalo elegido; se comprueba al muestrear.
    }
    return normalized;
  }

  sampleFunction(fn, viewport, angleMode) {
    const points = [];
    const step = (viewport.xMax - viewport.xMin) / (MAX_SAMPLES - 1);
    for (let index = 0; index < MAX_SAMPLES; index++) {
      const x = viewport.xMin + step * index;
      let y = null;
      try { y = this.evaluateAt(fn.expression, x, angleMode); } catch { y = null; }
      points.push({ x, y });
    }
    return { ...fn, samples: points };
  }

  refineRoot(expression, low, high, angleMode, lowValue, highValue) {
    let a = low, b = high, fa = lowValue;
    if (fa === 0) return a;
    if (highValue === 0) return b;
    if (Math.sign(fa) === Math.sign(highValue)) return null;
    for (let iteration = 0; iteration < ROOT_ITERATIONS; iteration++) {
      const mid = (a + b) / 2;
      let fm;
      try { fm = this.evaluateAt(expression, mid, angleMode); } catch { return null; }
      if (fm === null) return null;
      if (fm === 0) return mid;
      if (Math.abs(b - a) <= 1e-11 * Math.max(1, Math.abs(mid))) return Math.abs(fm) <= 1e-7 ? mid : null;
      if (Math.sign(fa) === Math.sign(fm)) { a = mid; fa = fm; } else b = mid;
    }
    const root = (a + b) / 2;
    try {
      const residual = this.evaluateAt(expression, root, angleMode);
      return residual !== null && Math.abs(residual) <= 1e-7 ? root : null;
    } catch { return null; }
  }

  refineTouchingRoot(evaluate, low, high, scale = 1) {
    // Golden-section minimization of |f(x)| catches tangential roots that do not change sign.
    const ratio = (Math.sqrt(5) - 1) / 2;
    let a = low, b = high;
    let c = b - ratio * (b - a);
    let d = a + ratio * (b - a);
    const valueAt = (x) => {
      try {
        const value = evaluate(x);
        return value === null || !Number.isFinite(value) ? Infinity : Math.abs(value);
      } catch { return Infinity; }
    };
    let fc = valueAt(c), fd = valueAt(d);
    for (let iteration = 0; iteration < ROOT_ITERATIONS; iteration++) {
      if (fc <= fd) {
        b = d; d = c; fd = fc; c = b - ratio * (b - a); fc = valueAt(c);
      } else {
        a = c; c = d; fc = fd; d = a + ratio * (b - a); fd = valueAt(d);
      }
    }
    const x = (a + b) / 2;
    const residual = valueAt(x);
    const tolerance = Math.max(1e-11, Math.min(1e-6, Math.max(1, scale) * 1e-10));
    return residual <= tolerance ? x : null;
  }

  findZeros(fn, angleMode, viewport) {
    const roots = [];
    const samples = fn.samples;
    const identicallyZero = samples.length > 0 && samples.every((point) => point.y !== null && Math.abs(point.y) <= 1e-14);
    if (identicallyZero) return { roots: [], identicallyZero: true };
    const append = (x) => {
      if (!Number.isFinite(x) || roots.some((value) => Math.abs(value - x) <= 1e-6 * Math.max(1, viewport.xMax - viewport.xMin))) return;
      roots.push(x);
    };
    for (let index = 0; index < samples.length; index++) {
      const current = samples[index];
      if (current.y !== null && Math.abs(current.y) < 1e-12) append(current.x);
      const next = samples[index + 1];
      if (!next || current.y === null || next.y === null || current.y === 0 || next.y === 0) continue;
      if (Math.sign(current.y) !== Math.sign(next.y)) {
        const root = this.refineRoot(fn.expression, current.x, next.x, angleMode, current.y, next.y);
        if (root !== null) append(root);
      }
      if (index > 0) {
        const previous = samples[index - 1];
        if (previous.y !== null && current.y !== null && next.y !== null
          && Math.abs(current.y) <= Math.abs(previous.y) && Math.abs(current.y) <= Math.abs(next.y)
          && Math.abs(current.y) > 1e-12) {
          const candidate = this.refineTouchingRoot((x) => this.evaluateAt(fn.expression, x, angleMode), previous.x, next.x,
            Math.max(Math.abs(previous.y), Math.abs(current.y), Math.abs(next.y)));
          if (candidate !== null) append(candidate);
        }
      }
    }
    return { roots: roots.sort((a, b) => a - b).slice(0, 50), identicallyZero: false };
  }

  findIntersections(first, second, angleMode, viewport) {
    const roots = [];
    const add = (x) => {
      if (!Number.isFinite(x) || roots.some((value) => Math.abs(value - x) <= 1e-6 * Math.max(1, viewport.xMax - viewport.xMin))) return;
      roots.push(x);
    };
    const differenceAt = (x) => {
      const left = this.evaluateAt(first.expression, x, angleMode);
      const right = this.evaluateAt(second.expression, x, angleMode);
      return left === null || right === null ? null : left - right;
    };
    for (let index = 0; index < first.samples.length - 1; index++) {
      const a = first.samples[index];
      const b = first.samples[index + 1];
      const c = second.samples[index];
      const d = second.samples[index + 1];
      if ([a.y, b.y, c.y, d.y].some((value) => value === null)) continue;
      const fa = a.y - c.y;
      const fb = b.y - d.y;
      if (Math.abs(fa) < 1e-10) add(a.x);
      if (fa !== 0 && fb !== 0 && Math.sign(fa) !== Math.sign(fb)) {
        let low = a.x, high = b.x, flow = fa, candidate = null;
        for (let iteration = 0; iteration < ROOT_ITERATIONS; iteration++) {
          const mid = (low + high) / 2;
          let fmid;
          try {
            const left = this.evaluateAt(first.expression, mid, angleMode);
            const right = this.evaluateAt(second.expression, mid, angleMode);
            if (left === null || right === null) { candidate = null; break; }
            fmid = left - right;
          } catch { candidate = null; break; }
          if (Math.abs(fmid) < 1e-10 || high - low < 1e-10 * Math.max(1, Math.abs(mid))) { candidate = mid; break; }
          if (Math.sign(flow) === Math.sign(fmid)) { low = mid; flow = fmid; } else high = mid;
        }
        if (candidate !== null) {
          try {
            const y1 = this.evaluateAt(first.expression, candidate, angleMode);
            const y2 = this.evaluateAt(second.expression, candidate, angleMode);
            if (y1 !== null && y2 !== null && Math.abs(y1 - y2) <= 1e-6 * Math.max(1, Math.abs(y1), Math.abs(y2)) && Math.abs(y1) < 1e12) add(candidate);
          } catch { /* a discontinuity is not an intersection */ }
        }
      }
      if (index > 0 && a.y !== null && b.y !== null && c.y !== null && d.y !== null) {
        const previousFirst = first.samples[index - 1];
        const previousSecond = second.samples[index - 1];
        if (previousFirst.y !== null && previousSecond.y !== null) {
          const previousDifference = previousFirst.y - previousSecond.y;
          const currentDifference = fa;
          const nextDifference = fb;
          if (Math.abs(currentDifference) <= Math.abs(previousDifference) && Math.abs(currentDifference) <= Math.abs(nextDifference) && Math.abs(currentDifference) > 1e-12) {
            const touching = this.refineTouchingRoot(differenceAt, previousFirst.x, b.x,
              Math.max(Math.abs(previousDifference), Math.abs(currentDifference), Math.abs(nextDifference)));
            if (touching !== null) add(touching);
          }
        }
      }
    }
    return roots.sort((a, b) => a - b).slice(0, 30).flatMap((x) => {
      try {
        const y1 = this.evaluateAt(first.expression, x, angleMode);
        const y2 = this.evaluateAt(second.expression, x, angleMode);
        return y1 !== null && y2 !== null && Math.abs(y1 - y2) <= 1e-6 * Math.max(1, Math.abs(y1), Math.abs(y2))
          ? [{ x, y: (y1 + y2) / 2, functions: [first.label, second.label] }] : [];
      } catch { return []; }
    });
  }

  automaticY(functions, requested) {
    if (!requested.autoY) return { yMin: requested.yMin, yMax: requested.yMax };
    const values = functions.flatMap((fn) => fn.samples.map((point) => point.y).filter((value) => value !== null && finite(value) && Math.abs(value) < 1e10)).sort((a, b) => a - b);
    if (!values.length) return { yMin: -10, yMax: 10 };
    const low = values[Math.floor((values.length - 1) * 0.03)];
    const high = values[Math.floor((values.length - 1) * 0.97)];
    if (Math.abs(high - low) < 1e-12) return { yMin: low - 1, yMax: high + 1 };
    const padding = (high - low) * 0.12;
    return { yMin: low - padding, yMax: high + padding };
  }

  createTable(functions, viewport, angleMode, rows = 9) {
    return Array.from({ length: rows }, (_, index) => {
      const x = viewport.xMin + (viewport.xMax - viewport.xMin) * index / (rows - 1);
      return { x, values: functions.map((fn) => {
        if (!fn.expression || !fn.visible) return null;
        try { return this.evaluateAt(fn.expression, x, angleMode); } catch { return null; }
      }) };
    });
  }

  graph(functionDefinitions, viewportInput, { angleMode = 'RAD' } = {}) {
    const viewport = validateViewport(viewportInput);
    const functions = this.normalizeFunctions(functionDefinitions).filter((fn) => fn.expression && fn.visible);
    const sampled = functions.map((fn) => this.sampleFunction(fn, viewport, angleMode));
    const withoutRealPoints = sampled.filter((fn) => !fn.samples.some((point) => point.y !== null));
    if (withoutRealPoints.length) throw new CalculatorError(`No se encontraron valores reales de ${withoutRealPoints.map((fn) => fn.label).join(', ')} dentro del intervalo X seleccionado. Revisa el dominio o cambia el rango.`, 'GRAPH_DOMAIN');
    const adjustedY = this.automaticY(sampled, viewport);
    const resolvedViewport = { ...viewport, ...adjustedY };
    const zeros = sampled.map((fn) => ({ function: fn.label, expression: fn.expression, ...this.findZeros(fn, angleMode, viewport) }));
    const intersections = [];
    for (let left = 0; left < sampled.length; left++) {
      for (let right = left + 1; right < sampled.length; right++) {
        intersections.push(...this.findIntersections(sampled[left], sampled[right], angleMode, viewport));
      }
    }
    const table = this.createTable(sampled, viewport, angleMode);
    return { functions: sampled, viewport: resolvedViewport, requestedViewport: viewport, zeros, intersections, table, angleMode };
  }
}

export const graphLimits = Object.freeze({ maxFunctions: MAX_FUNCTIONS, samplesPerFunction: MAX_SAMPLES, maxRange: 20_000 });
