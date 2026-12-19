import { CalculatorError, Rational } from './CalculatorEngine.js';

const unit = (id, name, symbol, factor = null) => Object.freeze({ id, name, symbol, factor });
const category = (id, name, description, icon, baseUnit, units) => Object.freeze({
  id, name, description, icon, baseUnit, units: Object.freeze(units),
});

/**
 * Catálogo de conversiones independientes de la interfaz.
 * Los factores representan la cantidad de unidades base por cada unidad indicada.
 * Se expresan como decimales o fracciones exactas para aprovechar Rational (BigInt), sin Number.
 */
export const CONVERSION_CATEGORIES = Object.freeze([
  category('length', 'Longitud', 'Distancias y dimensiones', '↔', 'm', [
    unit('mm', 'Milímetro', 'mm', '0.001'), unit('cm', 'Centímetro', 'cm', '0.01'),
    unit('m', 'Metro', 'm', '1'), unit('km', 'Kilómetro', 'km', '1000'),
    unit('in', 'Pulgada', 'in', '0.0254'), unit('ft', 'Pie', 'ft', '0.3048'),
    unit('yd', 'Yarda', 'yd', '0.9144'), unit('mi', 'Milla', 'mi', '1609.344'),
  ]),
  category('mass', 'Masa', 'Peso y masa', '⚖', 'kg', [
    unit('mg', 'Miligramo', 'mg', '0.000001'), unit('g', 'Gramo', 'g', '0.001'),
    unit('kg', 'Kilogramo', 'kg', '1'), unit('t', 'Tonelada métrica', 't', '1000'),
    unit('oz', 'Onza avoirdupois', 'oz', '0.028349523125'), unit('lb', 'Libra', 'lb', '0.45359237'),
  ]),
  category('temperature', 'Temperatura', 'Escalas térmicas', '温', 'C', [
    unit('C', 'Celsius', '°C'), unit('F', 'Fahrenheit', '°F'), unit('K', 'Kelvin', 'K'),
  ]),
  category('area', 'Superficie', 'Áreas y terrenos', '▧', 'm2', [
    unit('cm2', 'Centímetro cuadrado', 'cm²', '0.0001'), unit('m2', 'Metro cuadrado', 'm²', '1'),
    unit('km2', 'Kilómetro cuadrado', 'km²', '1000000'), unit('ha', 'Hectárea', 'ha', '10000'),
    unit('acre', 'Acre', 'ac', '4046.8564224'), unit('ft2', 'Pie cuadrado', 'ft²', '0.09290304'),
  ]),
  category('volume', 'Volumen', 'Capacidad y líquidos', '◒', 'L', [
    unit('mL', 'Mililitro', 'mL', '0.001'), unit('L', 'Litro', 'L', '1'),
    unit('m3', 'Metro cúbico', 'm³', '1000'), unit('us_gal', 'Galón estadounidense', 'US gal', '3.785411784'),
  ]),
  category('speed', 'Velocidad', 'Rapidez y movimiento', '↗', 'm_s', [
    unit('m_s', 'Metro por segundo', 'm/s', '1'), unit('km_h', 'Kilómetro por hora', 'km/h', '5/18'),
    unit('mph', 'Milla por hora', 'mph', '0.44704'),
  ]),
  category('time', 'Tiempo', 'Duraciones', '◷', 's', [
    unit('ms', 'Milisegundo', 'ms', '0.001'), unit('s', 'Segundo', 's', '1'),
    unit('min', 'Minuto', 'min', '60'), unit('h', 'Hora', 'h', '3600'), unit('d', 'Día', 'd', '86400'),
  ]),
  category('pressure', 'Presión', 'Presión y fuerza por área', '◉', 'Pa', [
    unit('Pa', 'Pascal', 'Pa', '1'), unit('kPa', 'Kilopascal', 'kPa', '1000'),
    unit('bar', 'Bar', 'bar', '100000'), unit('atm', 'Atmósfera estándar', 'atm', '101325'),
    unit('psi', 'Libra por pulgada cuadrada', 'psi', '6894.757293168'),
  ]),
  category('energy', 'Energía', 'Trabajo, calor y consumo', 'ϟ', 'J', [
    unit('J', 'Julio', 'J', '1'), unit('kJ', 'Kilojulio', 'kJ', '1000'),
    unit('cal', 'Caloría termoquímica', 'cal', '4.184'), unit('kcal', 'Kilocaloría', 'kcal', '4184'),
    unit('Wh', 'Vatio-hora', 'Wh', '3600'), unit('kWh', 'Kilovatio-hora', 'kWh', '3600000'),
  ]),
  category('digital', 'Almacenamiento digital', 'Sistema decimal y binario', '▤', 'B', [
    unit('bit', 'Bit', 'bit', '0.125'), unit('B', 'Byte', 'B', '1'),
    unit('kB', 'Kilobyte decimal', 'kB', '1000'), unit('MB', 'Megabyte decimal', 'MB', '1000000'),
    unit('GB', 'Gigabyte decimal', 'GB', '1000000000'), unit('TB', 'Terabyte decimal', 'TB', '1000000000000'),
    unit('KiB', 'Kibibyte', 'KiB', '1024'), unit('MiB', 'Mebibyte', 'MiB', '1048576'),
    unit('GiB', 'Gibibyte', 'GiB', '1073741824'), unit('TiB', 'Tebibyte', 'TiB', '1099511627776'),
  ]),
]);

const CATEGORY_MAP = new Map(CONVERSION_CATEGORIES.map((item) => [item.id, item]));
const MAX_INPUT_LENGTH = 80;
const ABSOLUTE_ZERO_C = Rational.from('-273.15');

function rationalFactor(factor) {
  if (typeof factor === 'string' && factor.includes('/')) {
    const [numerator, denominator, ...rest] = factor.split('/');
    if (rest.length || !/^\d+$/.test(numerator) || !/^\d+$/.test(denominator)) {
      throw new CalculatorError('El factor de conversión configurado no es válido.', 'INVALID_FACTOR');
    }
    return new Rational(BigInt(numerator), BigInt(denominator));
  }
  return Rational.from(factor);
}

function parseAmount(value, displayValue = undefined) {
  if (value instanceof Rational) {
    const normalized = value.toExactDecimal() ?? value.toScientific(24);
    return { normalized, display: String(displayValue ?? normalized), rational: value };
  }
  if (typeof value !== 'string') throw new CalculatorError('Introduce una cantidad válida.', 'INVALID_NUMBER');
  const original = value.trim();
  const normalized = original.replace(',', '.');
  if (!normalized || normalized.length > MAX_INPUT_LENGTH || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) {
    throw new CalculatorError('Introduce una cantidad numérica válida. Puedes utilizar punto o coma decimal.', 'INVALID_NUMBER');
  }
  return { normalized, display: String(displayValue ?? original), rational: Rational.from(normalized) };
}

function toBase(categoryId, value, unitId) {
  if (categoryId !== 'temperature') {
    const selected = CATEGORY_MAP.get(categoryId)?.units.find((item) => item.id === unitId);
    if (!selected?.factor) throw new CalculatorError('La unidad seleccionada no es válida para esta categoría.', 'INVALID_UNIT');
    return value.mul(rationalFactor(selected.factor));
  }

  if (unitId === 'C') return value;
  if (unitId === 'F') return value.sub(Rational.from('32')).mul(Rational.from('5')).div(Rational.from('9'));
  if (unitId === 'K') return value.sub(Rational.from('273.15'));
  throw new CalculatorError('La escala de temperatura seleccionada no es válida.', 'INVALID_UNIT');
}

function fromBase(categoryId, value, unitId) {
  if (categoryId !== 'temperature') {
    const selected = CATEGORY_MAP.get(categoryId)?.units.find((item) => item.id === unitId);
    if (!selected?.factor) throw new CalculatorError('La unidad seleccionada no es válida para esta categoría.', 'INVALID_UNIT');
    return value.div(rationalFactor(selected.factor));
  }

  if (unitId === 'C') return value;
  if (unitId === 'F') return value.mul(Rational.from('9')).div(Rational.from('5')).add(Rational.from('32'));
  if (unitId === 'K') return value.add(Rational.from('273.15'));
  throw new CalculatorError('La escala de temperatura seleccionada no es válida.', 'INVALID_UNIT');
}

function formatResult(value, precision) {
  const exponent = value.decimalExponent();
  const scientific = value.n !== 0n && (exponent >= 16 || exponent < -6);
  return scientific ? value.toScientific(precision + 1) : value.toDecimal(precision, true);
}

export class UnitConversionService {
  getCategories() { return CONVERSION_CATEGORIES; }

  getCategory(categoryId) {
    const selected = CATEGORY_MAP.get(categoryId);
    if (!selected) throw new CalculatorError('Selecciona una categoría de conversión válida.', 'INVALID_CATEGORY');
    return selected;
  }

  getUnit(categoryId, unitId) {
    const selected = this.getCategory(categoryId).units.find((item) => item.id === unitId);
    if (!selected) throw new CalculatorError('Selecciona una unidad válida para esta categoría.', 'INVALID_UNIT');
    return selected;
  }

  convert({ amount, amountLabel, categoryId, fromUnit, toUnit, precision = 12 }) {
    const selectedCategory = this.getCategory(categoryId);
    const source = this.getUnit(categoryId, fromUnit);
    const target = this.getUnit(categoryId, toUnit);
    const parsed = parseAmount(amount, amountLabel);
    const baseValue = toBase(categoryId, parsed.rational, source.id);

    if (categoryId === 'temperature' && baseValue.n * ABSOLUTE_ZERO_C.d < ABSOLUTE_ZERO_C.n * baseValue.d) {
      throw new CalculatorError('La temperatura no puede ser inferior al cero absoluto (0 K o −273,15 °C).', 'BELOW_ABSOLUTE_ZERO');
    }

    const exactValue = fromBase(categoryId, baseValue, target.id);
    const safePrecision = Math.max(6, Math.min(24, Number(precision) || 12));
    const exponent = exactValue.decimalExponent();
    const useScientific = exactValue.n !== 0n && (exponent >= 16 || exponent < -6);
    const result = formatResult(exactValue, safePrecision);
    const canonical = useScientific
      ? exactValue.toScientific(Math.max(safePrecision + 1, 16))
      : exactValue.toExactDecimal() ?? exactValue.toScientific(Math.max(safePrecision + 1, 16));

    return {
      categoryId,
      categoryName: selectedCategory.name,
      amount: parsed.display,
      amountCanonical: parsed.normalized,
      amountNumerator: parsed.rational.n.toString(),
      amountDenominator: parsed.rational.d.toString(),
      fromUnit: source.id,
      toUnit: target.id,
      fromName: source.name,
      toName: target.name,
      fromSymbol: source.symbol,
      toSymbol: target.symbol,
      exactValue,
      result,
      canonical,
      approximate: !exactValue.isTerminatingDecimal(),
      expression: `${parsed.display} ${source.symbol} → ${target.symbol}`,
      summary: `${parsed.display} ${source.symbol} equivalen a ${result} ${target.symbol}`, 
    };
  }
}

export const unitConversionLimits = Object.freeze({ maxInputLength: MAX_INPUT_LENGTH, categories: CONVERSION_CATEGORIES.length });
