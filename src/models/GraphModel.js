const DEFAULT_FUNCTIONS = [
  { id: 'f', label: 'f(x)', expression: 'x^2 - 4', visible: true },
  { id: 'g', label: 'g(x)', expression: '', visible: true },
  { id: 'h', label: 'h(x)', expression: '', visible: true },
];

export class GraphModel {
  constructor(angleMode = 'DEG') {
    this.functions = DEFAULT_FUNCTIONS.map((item) => ({ ...item }));
    this.angleMode = angleMode === 'RAD' ? 'RAD' : 'DEG';
    this.viewport = { xMin: -10, xMax: 10, yMin: -10, yMax: 10, autoY: true };
    this.result = null;
    this.error = null;
  }

  setFunction(id, patch = {}) {
    const target = this.functions.find((item) => item.id === id);
    if (!target) return false;
    Object.assign(target, patch);
    this.result = null;
    this.error = null;
    return true;
  }

  setViewport(viewport = {}) {
    const next = { ...this.viewport, ...viewport };
    const fields = ['xMin', 'xMax', 'yMin', 'yMax'];
    for (const field of fields) {
      const value = Number(next[field]);
      if (!Number.isFinite(value) || Math.abs(value) > 1_000_000) throw new Error(`El límite ${field} no es válido.`);
      next[field] = value;
    }
    if (!(next.xMax > next.xMin) || !(next.yMax > next.yMin)) throw new Error('Los límites máximo y mínimo deben formar intervalos válidos.');
    if (next.xMax - next.xMin > 20_000 || next.yMax - next.yMin > 20_000) throw new Error('El intervalo es demasiado amplio. Reduce el rango para graficar con precisión.');
    next.autoY = next.autoY === true;
    this.viewport = next;
    this.result = null;
    this.error = null;
    return this.viewport;
  }

  setResult(result) { this.result = result; this.error = null; return result; }
  setError(error) { this.result = null; this.error = error; }

  config() {
    return {
      functions: this.functions.map((item) => ({ ...item })),
      viewport: { ...this.viewport },
      angleMode: this.angleMode,
    };
  }

  load(config = {}) {
    if (config.angleMode === 'DEG' || config.angleMode === 'RAD') this.angleMode = config.angleMode;
    const series = Array.isArray(config.functions) ? config.functions : DEFAULT_FUNCTIONS;
    this.functions = DEFAULT_FUNCTIONS.map((fallback) => {
      const source = series.find((item) => item?.id === fallback.id) || {};
      return { ...fallback, ...source, id: fallback.id, label: fallback.label, expression: String(source.expression || '').slice(0, 256), visible: source.visible !== false };
    });
    this.viewport = { ...this.viewport, ...(config.viewport || {}) };
    this.result = null;
    this.error = null;
    return this.config();
  }

  clear() { this.result = null; this.error = null; }
}
