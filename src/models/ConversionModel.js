import { Rational } from '../services/CalculatorEngine.js';

const DEFAULT_UNITS = Object.freeze({
  length: ['m', 'cm'], mass: ['kg', 'g'], temperature: ['C', 'F'], area: ['m2', 'cm2'],
  volume: ['L', 'mL'], speed: ['km_h', 'm_s'], time: ['h', 'min'], pressure: ['bar', 'psi'],
  energy: ['kWh', 'J'], digital: ['GB', 'GiB'],
});

export class ConversionModel {
  constructor(service) {
    this.service = service;
    this.categoryId = 'length';
    this.amount = '';
    this.fromUnit = 'm';
    this.toUnit = 'cm';
    this.result = null;
    this.error = null;
  }

  get category() { return this.service.getCategory(this.categoryId); }
  get categories() { return this.service.getCategories(); }

  setCategory(categoryId, precision = 12) {
    const category = this.service.getCategory(categoryId);
    this.categoryId = category.id;
    this.amountExact = null;
    const defaults = DEFAULT_UNITS[category.id] || [category.units[0].id, category.units[1]?.id || category.units[0].id];
    this.fromUnit = this.service.getUnit(category.id, defaults[0]).id;
    this.toUnit = this.service.getUnit(category.id, defaults[1]).id;
    this.calculate(precision);
  }

  setAmount(amount, precision) {
    this.amount = String(amount ?? '');
    this.amountExact = null;
    this.calculate(precision);
  }

  setUnit(direction, unitId, precision) {
    if (direction !== 'from' && direction !== 'to') return;
    this.service.getUnit(this.categoryId, unitId);
    if (direction === 'from') { this.fromUnit = unitId; this.amountExact = null; }
    else this.toUnit = unitId;
    this.calculate(precision);
  }

  swap(precision) {
    if (this.result) {
      this.amount = this.result.result;
      this.amountExact = this.result.exactValue;
    }
    [this.fromUnit, this.toUnit] = [this.toUnit, this.fromUnit];
    this.calculate(precision);
  }

  calculate(precision = 12) {
    if (!this.amount.trim()) {
      this.result = null;
      this.error = null;
      return null;
    }
    try {
      this.result = this.service.convert({
        amount: this.amountExact || this.amount,
        amountLabel: this.amount,
        categoryId: this.categoryId,
        fromUnit: this.fromUnit,
        toUnit: this.toUnit,
        precision,
      });
      this.error = null;
      return this.result;
    } catch (error) {
      this.result = null;
      this.error = error;
      return null;
    }
  }

  loadConversion(record, precision = 12) {
    const conversion = record?.conversion;
    if (!conversion) return false;
    try {
      const category = this.service.getCategory(conversion.category);
      this.categoryId = category.id;
      this.amount = String(conversion.amount ?? '');
      this.amountExact = conversion.amountNumerator && conversion.amountDenominator
        ? new Rational(BigInt(conversion.amountNumerator), BigInt(conversion.amountDenominator))
        : null;
      this.fromUnit = this.service.getUnit(category.id, conversion.fromUnit).id;
      this.toUnit = this.service.getUnit(category.id, conversion.toUnit).id;
      this.calculate(precision);
      return Boolean(this.result);
    } catch {
      return false;
    }
  }
}
