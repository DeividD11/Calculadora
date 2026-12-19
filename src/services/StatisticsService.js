const MAX_VALUES = 5000;
const MAX_ABS_VALUE = 1e12;
const DEFAULT_PERCENTILES = [10, 25, 50, 75, 90, 95, 99];

function compensatedSum(values) {
  let sum = 0;
  let correction = 0;
  for (const value of values) {
    const next = sum + value;
    correction += Math.abs(sum) >= Math.abs(value) ? (sum - next) + value : (value - next) + sum;
    sum = next;
  }
  return sum + correction;
}

function interpolate(sorted, probability) {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const position = (sorted.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  const fraction = position - lower;
  return sorted[lower] + (sorted[upper] - sorted[lower]) * fraction;
}

function assertValues(values, label = 'El conjunto') {
  if (!Array.isArray(values) || values.length < 1 || values.length > MAX_VALUES) {
    throw new Error(`${label} debe contener entre 1 y ${MAX_VALUES.toLocaleString('es-CO')} valores.`);
  }
  for (const value of values) {
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > MAX_ABS_VALUE) {
      throw new Error(`${label} contiene un número no válido o fuera del límite ±1.000.000.000.000.`);
    }
  }
}

export class StatisticsService {
  parseValues(raw, label = 'El conjunto') {
    const source = String(raw ?? '').normalize('NFKC').replace(/[−–—]/g, '-').trim();
    if (!source) throw new Error(`Introduce los valores de ${label.toLowerCase()}.`);
    const tokens = source.split(/[;\s]+|,\s+/u).map((token) => token.trim()).filter(Boolean);
    if (!tokens.length) throw new Error(`No se encontraron valores numéricos en ${label.toLowerCase()}.`);
    if (tokens.length > MAX_VALUES) throw new Error(`${label} supera el límite de ${MAX_VALUES.toLocaleString('es-CO')} datos.`);
    const values = tokens.map((token, index) => {
      if (token.length > 64 || !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(token)) {
        throw new Error(`El dato ${index + 1} («${token.slice(0, 18)}») no es un número válido. Usa punto o coma decimal y separa valores con espacios, punto y coma o saltos de línea.`);
      }
      const value = Number(token.replace(',', '.'));
      if (!Number.isFinite(value) || Math.abs(value) > MAX_ABS_VALUE) {
        throw new Error(`El dato ${index + 1} está fuera del rango permitido ±1.000.000.000.000.`);
      }
      return value;
    });
    assertValues(values, label);
    return values;
  }

  describe(values, varianceMode = 'sample') {
    assertValues(values);
    if (!['sample', 'population'].includes(varianceMode)) throw new Error('Selecciona una definición de varianza válida.');
    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;
    const sum = compensatedSum(values);
    const mean = sum / count;
    const median = interpolate(sorted, 0.5);
    const frequencies = new Map();
    for (const value of sorted) frequencies.set(value, (frequencies.get(value) || 0) + 1);
    const maxFrequency = Math.max(...frequencies.values());
    const modes = maxFrequency > 1
      ? [...frequencies.entries()].filter(([, frequency]) => frequency === maxFrequency).map(([value]) => value).sort((a, b) => a - b)
      : [];
    const squaredDeviations = sorted.map((value) => (value - mean) ** 2);
    const degreesOfFreedom = varianceMode === 'sample' ? count - 1 : count;
    const variance = degreesOfFreedom > 0 ? compensatedSum(squaredDeviations) / degreesOfFreedom : null;
    const standardDeviation = variance === null ? null : Math.sqrt(Math.max(0, variance));
    const percentiles = DEFAULT_PERCENTILES.map((percentile) => ({ percentile, value: interpolate(sorted, percentile / 100) }));
    const quartiles = { q1: interpolate(sorted, 0.25), q2: median, q3: interpolate(sorted, 0.75) };
    return {
      count, sum, mean, median, modes, modeFrequency: modes.length ? maxFrequency : 0,
      minimum: sorted[0], maximum: sorted[count - 1], range: sorted[count - 1] - sorted[0],
      variance, standardDeviation, varianceMode, quartiles,
      interquartileRange: quartiles.q3 - quartiles.q1,
      percentiles, sorted,
    };
  }

  frequencyDistribution(values, requestedBins = null) {
    assertValues(values);
    const unique = new Map();
    for (const value of values) unique.set(value, (unique.get(value) || 0) + 1);
    const sorted = [...values].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const explicit = requestedBins !== null && requestedBins !== '' && Number(requestedBins) > 0;
    const binCount = explicit ? Number(requestedBins) : Math.min(30, Math.max(5, Math.ceil(Math.log2(values.length) + 1)));
    if (explicit && (!Number.isInteger(binCount) || binCount < 2 || binCount > 40)) throw new Error('El número de intervalos debe ser un entero entre 2 y 40.');
    if (!explicit && unique.size <= 20) {
      const rows = [...unique.entries()].sort((a, b) => a[0] - b[0]).map(([value, frequency], index, all) => ({
        label: String(value), value, from: value, to: value, center: value, frequency,
        relative: frequency / values.length,
        cumulative: all.slice(0, index + 1).reduce((sum, item) => sum + item[1], 0),
      }));
      return { kind: 'discrete', count: values.length, rows, bins: rows, minimum: min, maximum: max };
    }
    const actualMin = min === max ? min - 0.5 : min;
    const actualMax = min === max ? max + 0.5 : max;
    const width = (actualMax - actualMin) / binCount;
    const bins = Array.from({ length: binCount }, (_, index) => {
      const from = actualMin + index * width;
      const to = index === binCount - 1 ? actualMax : actualMin + (index + 1) * width;
      return { from, to, center: (from + to) / 2, frequency: 0, relative: 0, cumulative: 0 };
    });
    for (const value of values) {
      const index = value === actualMax ? binCount - 1 : Math.max(0, Math.min(binCount - 1, Math.floor((value - actualMin) / width)));
      bins[index].frequency += 1;
    }
    let cumulative = 0;
    for (const bin of bins) {
      cumulative += bin.frequency;
      bin.relative = bin.frequency / values.length;
      bin.cumulative = cumulative;
      bin.label = `${bin.from} – ${bin.to}`;
    }
    return { kind: 'histogram', count: values.length, bins, rows: bins, binCount, width, minimum: min, maximum: max };
  }

  linearRegression(xValues, yValues) {
    assertValues(xValues, 'Los valores X');
    assertValues(yValues, 'Los valores Y');
    if (xValues.length !== yValues.length) throw new Error('Los conjuntos X e Y deben tener exactamente la misma cantidad de valores.');
    if (xValues.length < 2) throw new Error('La regresión lineal necesita al menos dos pares de datos.');
    const count = xValues.length;
    const meanX = compensatedSum(xValues) / count;
    const meanY = compensatedSum(yValues) / count;
    const centeredX = xValues.map((value) => value - meanX);
    const centeredY = yValues.map((value) => value - meanY);
    const sxx = compensatedSum(centeredX.map((value) => value * value));
    const syy = compensatedSum(centeredY.map((value) => value * value));
    const sxy = compensatedSum(centeredX.map((value, index) => value * centeredY[index]));
    if (!(sxx > 0) || !Number.isFinite(sxx)) throw new Error('No se puede ajustar una recta: todos los valores X son iguales.');
    const slope = sxy / sxx;
    const intercept = meanY - slope * meanX;
    const correlation = !(syy > 0) || !Number.isFinite(syy) ? null : Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))); 
    const predicted = xValues.map((x) => intercept + slope * x);
    const residuals = yValues.map((y, index) => y - predicted[index]);
    const residualSumSquares = compensatedSum(residuals.map((value) => value * value));
    const rSquared = correlation === null ? null : correlation * correlation;
    const standardError = count > 2 ? Math.sqrt(residualSumSquares / (count - 2)) : null;
    const points = xValues.map((x, index) => ({ x, y: yValues[index], predicted: predicted[index], residual: residuals[index] }));
    return {
      count, slope, intercept, correlation, rSquared, standardError,
      xMinimum: Math.min(...xValues), xMaximum: Math.max(...xValues),
      yMinimum: Math.min(...yValues), yMaximum: Math.max(...yValues),
      line: [
        { x: Math.min(...xValues), y: intercept + slope * Math.min(...xValues) },
        { x: Math.max(...xValues), y: intercept + slope * Math.max(...xValues) },
      ], points, residualSumSquares,
    };
  }

  compare(first, second, varianceMode = 'sample') {
    const a = this.describe(first, varianceMode);
    const b = this.describe(second, varianceMode);
    return {
      first: a,
      second: b,
      differences: {
        count: b.count - a.count,
        mean: b.mean - a.mean,
        median: b.median - a.median,
        minimum: b.minimum - a.minimum,
        maximum: b.maximum - a.maximum,
        standardDeviation: a.standardDeviation === null || b.standardDeviation === null ? null : b.standardDeviation - a.standardDeviation,
        range: b.range - a.range,
      },
    };
  }
}

export const statisticsLimits = Object.freeze({ maxValues: MAX_VALUES, maxAbsoluteValue: MAX_ABS_VALUE, defaultPercentiles: DEFAULT_PERCENTILES });
