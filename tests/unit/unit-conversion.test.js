import test from 'node:test';
import assert from 'node:assert/strict';
import { UnitConversionService, CONVERSION_CATEGORIES } from '../../src/services/UnitConversionService.js';
import { ConversionModel } from '../../src/models/ConversionModel.js';

const service = new UnitConversionService();
const convert = (amount, categoryId, fromUnit, toUnit, precision = 12) => service.convert({ amount, categoryId, fromUnit, toUnit, precision });

test('the conversion catalogue exposes the ten planned categories and has unique unit ids per category', () => {
  assert.equal(CONVERSION_CATEGORIES.length, 10);
  assert.deepEqual(CONVERSION_CATEGORIES.map((item) => item.id), [
    'length', 'mass', 'temperature', 'area', 'volume', 'speed', 'time', 'pressure', 'energy', 'digital',
  ]);
  for (const category of CONVERSION_CATEGORIES) {
    assert.ok(category.units.length >= 3, `${category.name} should have a useful unit catalogue`);
    assert.equal(new Set(category.units.map((item) => item.id)).size, category.units.length);
  }
});

test('length and mass conversions use exact factors before display rounding', () => {
  assert.equal(convert('2.5', 'length', 'm', 'cm').result, '250');
  assert.equal(convert('1', 'length', 'in', 'cm').result, '2.54');
  assert.equal(convert('1', 'mass', 'kg', 'lb').result, '2.204622621849');
  assert.equal(convert('1000', 'mass', 'mg', 'g').result, '1');
});

test('temperature conversions use affine equations and enforce absolute zero', () => {
  assert.equal(convert('0', 'temperature', 'C', 'F').result, '32');
  assert.equal(convert('100', 'temperature', 'C', 'K').result, '373.15');
  assert.equal(convert('32', 'temperature', 'F', 'C').result, '0');
  assert.equal(convert('-273.15', 'temperature', 'C', 'K').result, '0');
  assert.throws(() => convert('-273.15001', 'temperature', 'C', 'K'), /cero absoluto/i);
  assert.throws(() => convert('-1', 'temperature', 'K', 'C'), /cero absoluto/i);
});

test('area, volume, speed, time, pressure and energy conversion references', () => {
  assert.equal(convert('1', 'area', 'ha', 'm2').result, '10000');
  assert.equal(convert('1', 'volume', 'us_gal', 'L').result, '3.785411784');
  assert.equal(convert('36', 'speed', 'km_h', 'm_s').result, '10');
  assert.equal(convert('1', 'time', 'd', 's').result, '86400');
  assert.equal(convert('1', 'pressure', 'bar', 'kPa').result, '100');
  assert.equal(convert('1', 'energy', 'kWh', 'J').result, '3600000');
});

test('digital storage distinguishes decimal prefixes from binary prefixes and bits from bytes', () => {
  assert.equal(convert('1', 'digital', 'MB', 'kB').result, '1000');
  assert.equal(convert('1', 'digital', 'MiB', 'KiB').result, '1024');
  assert.equal(convert('1', 'digital', 'B', 'bit').result, '8');
  assert.equal(convert('1', 'digital', 'GB', 'GiB').result, '0.931322574615');
  const extreme = convert('1e1000', 'length', 'm', 'cm');
  assert.match(extreme.result, /^1e\+1002$/);
  assert.ok(extreme.canonical.length < 256, 'cloud-safe canonical values should remain bounded');
});

test('decimal comma, negative values and unit identity are handled', () => {
  assert.equal(convert('2,5', 'length', 'm', 'cm').result, '250');
  assert.equal(convert('-2.5', 'length', 'm', 'cm').result, '-250');
  assert.equal(convert('123.456', 'length', 'km', 'km').result, '123.456');
});

test('invalid, incomplete, excessive and incompatible input is rejected safely', () => {
  for (const value of ['', '-', '.', '1,2.3', 'abc', '1e', ' '.repeat(81)]) {
    assert.throws(() => convert(value, 'length', 'm', 'cm'));
  }
  assert.throws(() => convert('1', 'unknown', 'm', 'cm'));
  assert.throws(() => convert('1', 'length', 'kg', 'cm'));
});

test('conversion model updates category, units, swaps and restores saved conversions', () => {
  const model = new ConversionModel(service);
  model.setAmount('2.5', 12);
  assert.equal(model.result.result, '250');
  model.swap(12);
  assert.equal(model.fromUnit, 'cm');
  assert.equal(model.toUnit, 'm');
  assert.equal(model.amount, '250');
  assert.equal(model.result.result, '2.5');
  model.setCategory('temperature', 12);
  model.setAmount('0', 12);
  model.setUnit('from', 'C', 12);
  model.setUnit('to', 'F', 12);
  const record = { conversion: { category: 'temperature', amount: '0', fromUnit: 'C', toUnit: 'F' } };
  assert.equal(model.loadConversion(record, 12), true);
  assert.equal(model.result.result, '32');

  model.setCategory('mass', 12);
  model.setAmount('1', 12);
  model.setUnit('from', 'kg', 12);
  model.setUnit('to', 'lb', 12);
  model.swap(12);
  assert.equal(model.fromUnit, 'lb');
  assert.equal(model.toUnit, 'kg');
  assert.equal(model.result.result, '1', 'swapping a rounded display must preserve the exact rational value');
});
