import test from 'node:test';
import assert from 'node:assert/strict';
import { GraphService } from '../../src/services/GraphService.js';

const service = new GraphService();
const emptySlots = (first, second = '', third = '') => [
  { id: 'f', expression: first, visible: true },
  { id: 'g', expression: second, visible: true },
  { id: 'h', expression: third, visible: true },
];
const viewport = { xMin: -4, xMax: 4, yMin: -10, yMax: 10, autoY: false };

function closeTo(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Esperado ${expected}, recibido ${actual}`);
}

test('graph mode samples y=f(x), creates a value table and estimates ordinary roots', () => {
  const graph = service.graph(emptySlots('x^2 - 4'), viewport);
  assert.equal(graph.functions.length, 1);
  assert.equal(graph.functions[0].samples.length, 801);
  closeTo(graph.functions[0].samples[400].y, -4);
  assert.deepEqual(graph.zeros[0].roots, [-2, 2]);
  assert.equal(graph.table.length, 9);
  closeTo(graph.table[4].values[0], -4);
});

test('graph mode detects tangential roots that do not cross the X axis', () => {
  const graph = service.graph(emptySlots('(x - 0.123)^2'), { ...viewport, xMin: -1, xMax: 1 });
  assert.equal(graph.zeros[0].roots.length, 1);
  closeTo(graph.zeros[0].roots[0], 0.123, 1e-7);
});

test('graph mode compares functions and estimates crossing and tangential intersections', () => {
  const crossing = service.graph(emptySlots('x^2 - 4', '2*x'), viewport);
  const positive = 1 + Math.sqrt(5);
  const negative = 1 - Math.sqrt(5);
  assert.equal(crossing.intersections.length, 2);
  closeTo(crossing.intersections[0].x, negative);
  closeTo(crossing.intersections[1].x, positive);
  closeTo(crossing.intersections[0].y, 2 * negative);

  const touching = service.graph(emptySlots('(x - 0.123)^2', '0'), { ...viewport, xMin: -1, xMax: 1 });
  assert.equal(touching.intersections.length, 1);
  closeTo(touching.intersections[0].x, 0.123, 1e-7);
});

test('graph mode identifies a function that coincides with the X axis', () => {
  const graph = service.graph(emptySlots('0'), viewport);
  assert.deepEqual(graph.zeros[0].roots, []);
  assert.equal(graph.zeros[0].identicallyZero, true);
});

test('graph mode respects radians/degrees and the automatic Y range', () => {
  const radians = service.graph(emptySlots('sin(x)'), { ...viewport, xMin: -4, xMax: 4, autoY: true }, { angleMode: 'RAD' });
  assert.ok(radians.zeros[0].roots.some((root) => Math.abs(root - Math.PI) < 1e-6));
  assert.ok(radians.viewport.yMin < -0.9 && radians.viewport.yMax > 0.9);
  const degrees = service.graph(emptySlots('sin(x)'), { xMin: -180, xMax: 180, yMin: -2, yMax: 2, autoY: false }, { angleMode: 'DEG' });
  assert.ok(degrees.zeros[0].roots.some((root) => Math.abs(root - 180) < 1e-6));
});

test('graph mode rejects unsupported input, invalid ranges and functions with no real points', () => {
  assert.throws(() => service.graph(emptySlots('x = 4'), viewport), /debe ser una función/);
  assert.throws(() => service.graph(emptySlots('ln(x)'), { xMin: -10, xMax: -1, yMin: -5, yMax: 5, autoY: false }), /No se encontraron valores reales/);
  assert.throws(() => service.graph(emptySlots('x'), { xMin: 2, xMax: 2, yMin: -1, yMax: 1, autoY: false }), /intervalos válidos/);
  assert.throws(() => service.graph(emptySlots('', '', ''), viewport), /al menos una función visible/);
});

test('graph service keeps functions and intervals bounded', () => {
  assert.throws(() => service.graph(emptySlots('x'), { xMin: -10001, xMax: 10001, yMin: -1, yMax: 1, autoY: false }), /rango no puede superar/);
  assert.throws(() => service.graph(emptySlots('x'.repeat(257)), viewport), /256 caracteres/);
});
