import test from 'node:test';
import assert from 'node:assert/strict';
import { StatisticsService, statisticsLimits } from '../../src/services/StatisticsService.js';
import { StatisticsModel } from '../../src/models/StatisticsModel.js';

const stats = new StatisticsService();

test('parseValues accepts decimal comma, decimal point and documented delimiters', () => {
  assert.deepEqual(stats.parseValues('1,5; 2.25\n-3,75 4e1'), [1.5, 2.25, -3.75, 40]);
});

test('parseValues rejects empty, malformed, oversized and non-finite input', () => {
  assert.throws(() => stats.parseValues('  '), /Introduce los valores/);
  assert.throws(() => stats.parseValues('1; dos; 3'), /no es un número válido/);
  assert.throws(() => stats.parseValues('1e999'), /fuera del rango/);
  assert.throws(() => stats.parseValues(Array.from({ length: 5001 }, (_, i) => i).join(';')), /supera el límite/);
  assert.throws(() => stats.describe([1, Number.NaN]), /no válido/);
});

test('descriptive analysis computes central tendency, dispersion, ties and percentiles', () => {
  const result = stats.describe([1, 2, 2, 3, 4, 5], 'sample');
  assert.equal(result.count, 6);
  assert.equal(result.sum, 17);
  assert.equal(result.mean, 17 / 6);
  assert.equal(result.median, 2.5);
  assert.deepEqual(result.modes, [2]);
  assert.equal(result.minimum, 1);
  assert.equal(result.maximum, 5);
  assert.equal(result.range, 4);
  assert.ok(Math.abs(result.variance - 2.1666666666666665) < 1e-12);
  assert.ok(Math.abs(result.standardDeviation ** 2 - result.variance) < 1e-12);
  assert.equal(result.quartiles.q1, 2);
  assert.equal(result.quartiles.q3, 3.75);
  assert.equal(result.percentiles.find((item) => item.percentile === 50).value, result.median);
});

test('variance uses sample n−1 or population n and handles a singleton', () => {
  assert.equal(stats.describe([2, 4, 6], 'population').variance, 8 / 3);
  assert.equal(stats.describe([2, 4, 6], 'sample').variance, 4);
  assert.equal(stats.describe([9], 'sample').variance, null);
  assert.equal(stats.describe([9], 'population').variance, 0);
  assert.throws(() => stats.describe([1, 2], 'other'), /varianza válida/);
});

test('quartiles use R-7 linear interpolation and all tied modes are returned', () => {
  const quartiles = stats.describe([1, 2, 3, 4]);
  assert.equal(quartiles.quartiles.q1, 1.75);
  assert.equal(quartiles.quartiles.q2, 2.5);
  assert.equal(quartiles.quartiles.q3, 3.25);
  assert.deepEqual(stats.describe([1, 1, 2, 2, 3, 3]).modes, [1, 2, 3]);
  assert.deepEqual(stats.describe([1, 2, 3]).modes, []);
});

test('frequency table supports discrete values and bins with correct cumulative totals', () => {
  const discrete = stats.frequencyDistribution([2, 1, 2, 3, 1]);
  assert.equal(discrete.kind, 'discrete');
  assert.deepEqual(discrete.rows.map((row) => [row.label, row.frequency]), [['1', 2], ['2', 2], ['3', 1]]);
  assert.equal(discrete.rows.at(-1).cumulative, 5);
  const histogram = stats.frequencyDistribution([1, 2, 3, 4, 5], 4);
  assert.equal(histogram.kind, 'histogram');
  assert.equal(histogram.binCount, 4);
  assert.equal(histogram.bins.reduce((sum, bin) => sum + bin.frequency, 0), 5);
  assert.equal(histogram.bins.at(-1).cumulative, 5);
  assert.equal(histogram.bins.at(-1).frequency, 2);
  assert.throws(() => stats.frequencyDistribution([1, 2], 41), /entre 2 y 40/);
});

test('constant datasets produce valid finite histogram intervals', () => {
  const result = stats.frequencyDistribution([7, 7, 7, 7], 5);
  assert.equal(result.kind, 'histogram');
  assert.equal(result.bins.reduce((sum, bin) => sum + bin.frequency, 0), 4);
  assert.ok(result.bins.every((bin) => Number.isFinite(bin.from) && Number.isFinite(bin.to)));
});

test('ordinary least squares returns slope, intercept, correlation, R² and residuals', () => {
  const result = stats.linearRegression([1, 2, 3, 4], [3, 5, 7, 9]);
  assert.equal(result.slope, 2);
  assert.equal(result.intercept, 1);
  assert.ok(Math.abs(result.correlation - 1) < 1e-12);
  assert.ok(Math.abs(result.rSquared - 1) < 1e-12);
  assert.equal(result.standardError, 0);
  assert.deepEqual(result.points.map((point) => point.predicted), [3, 5, 7, 9]);
  assert.equal(result.residualSumSquares, 0);
});

test('regression validates paired data and handles constant Y without NaN', () => {
  assert.throws(() => stats.linearRegression([1, 2], [1]), /misma cantidad/);
  assert.throws(() => stats.linearRegression([1], [2]), /al menos dos/);
  assert.throws(() => stats.linearRegression([2, 2, 2], [1, 2, 3]), /valores X/);
  const result = stats.linearRegression([1, 2, 3], [4, 4, 4]);
  assert.equal(result.correlation, null);
  assert.equal(result.rSquared, null);
  assert.ok(result.points.every((point) => Number.isFinite(point.predicted)));
  const shifted = stats.linearRegression([1e11, 1e11 + 1, 1e11 + 2], [1e11, 1e11 + 2, 1e11 + 4]);
  assert.ok(Math.abs(shifted.slope - 2) < 1e-9);
  assert.ok(Math.abs(shifted.correlation - 1) < 1e-9);
  const tiny = stats.linearRegression([0, 1e-10, 2e-10], [1, 2, 3]);
  assert.ok(Math.abs(tiny.slope - 1e10) < 1);
});

test('comparison reports differences as B minus A for every comparable metric', () => {
  const result = stats.compare([1, 2, 3], [2, 4, 6], 'population');
  assert.equal(result.differences.count, 0);
  assert.equal(result.differences.mean, 2);
  assert.equal(result.differences.minimum, 1);
  assert.equal(result.differences.maximum, 3);
  assert.equal(result.differences.range, 2);
  assert.equal(result.differences.standardDeviation, 2 * Math.sqrt(2 / 3) - Math.sqrt(2 / 3));
});

test('analysis limits are explicit and stable', () => {
  assert.deepEqual(statisticsLimits, { maxValues: 5000, maxAbsoluteValue: 1e12, defaultPercentiles: [10, 25, 50, 75, 90, 95, 99] });
});


test('statistics model persists drafts and restores analysis options independently', () => {
  const model = new StatisticsModel();
  model.update({ values: '1; 2; 3', compareValues: '4; 5', xValues: '1; 2', yValues: '3; 5', varianceMode: 'population', binCount: '8' });
  assert.equal(model.setTab('regression'), true);
  const restored = new StatisticsModel();
  restored.load(model.config());
  assert.equal(restored.activeTab, 'regression');
  assert.equal(restored.values, '1; 2; 3');
  assert.equal(restored.compareValues, '4; 5');
  assert.equal(restored.xValues, '1; 2');
  assert.equal(restored.yValues, '3; 5');
  assert.equal(restored.varianceMode, 'population');
  assert.equal(restored.binCount, '8');
  assert.equal(restored.setTab('unknown'), false);
});
