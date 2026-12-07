import test from 'node:test';
import assert from 'node:assert/strict';
import { CalculatorEngine } from '../../src/services/CalculatorEngine.js';

const engine = new CalculatorEngine();
const evaluate = (expression, options) => engine.evaluate(expression, options).result;

test('basic arithmetic and operator precedence', () => {
  assert.equal(evaluate('25 + 15 * 3'), '70');
  assert.equal(evaluate('(5 + 3) * 2'), '16');
  assert.equal(evaluate('15 + 5 / 4'), '16.25');
  assert.equal(evaluate('2^3^2'), '512');
  assert.equal(evaluate('-2^2'), '-4');
  assert.equal(evaluate('2^-2'), '0.25');
});

test('decimal arithmetic is exact before formatting', () => {
  assert.equal(evaluate('0.1 + 0.2'), '0.3');
  assert.equal(evaluate('0.7 - 0.2'), '0.5');
  assert.equal(evaluate('1.25 * 8'), '10');
  assert.equal(evaluate('1 / 8'), '0.125');
});

test('percent semantics are contextual and consistent', () => {
  assert.equal(evaluate('200 + 10%'), '220');
  assert.equal(evaluate('200 - 10%'), '180');
  assert.equal(evaluate('200 * 10%'), '20');
  assert.equal(evaluate('200 / 10%'), '2000');
  assert.equal(evaluate('10%'), '0.1');
});

test('scientific functions and angles', () => {
  assert.equal(evaluate('sin(30)', { angleMode: 'DEG', precision: 8 }), '0.5');
  assert.equal(evaluate('cos(0)', { angleMode: 'RAD' }), '1');
  assert.equal(evaluate('sqrt(144)'), '12');
  assert.equal(evaluate('root(125,3)'), '5');
  assert.equal(evaluate('log(100)'), '2');
  assert.equal(evaluate('ln(e)', { precision: 8 }), '1');
  assert.equal(evaluate('2PI', { precision: 6 }), '6.283185');
  assert.equal(evaluate('2(3+4)'), '14');
  assert.equal(evaluate('2sin(30)'), '1');
});

test('factorial and modulo', () => {
  assert.equal(evaluate('5!'), '120');
  assert.equal(evaluate('mod(17,5)'), '2');
  assert.equal(evaluate('17 mod 5'), '2');
});

test('invalid mathematics is controlled', () => {
  assert.throws(() => evaluate('1 / 0'), /dividir entre cero/i);
  assert.throws(() => evaluate('sqrt(-4)'), /raíz par/i);
  assert.throws(() => evaluate('ln(0)'), /mayor que cero/i);
  assert.throws(() => evaluate('(-3)!'), /entero no negativo/i);
  assert.throws(() => evaluate('(2+3'), /paréntesis/i);
  assert.throws(() => evaluate('2+'), /incompleta/i);
});

test('very large and very small values use a readable scientific display', () => {
  const tiny = engine.evaluate('1e-100');
  assert.equal(tiny.result, '1e-100');
  assert.equal(tiny.canonical, `0.${'0'.repeat(99)}1`);
  const huge = engine.evaluate('2^1000');
  assert.match(huge.result, /^1\.0715\d*e\+301$/);
  assert.equal(huge.canonical.length, 302);
  assert.equal(evaluate('1e-6'), '0.000001');
});

test('scientific error boundaries and degree singularities are controlled', () => {
  assert.throws(() => evaluate('tan(90)', { angleMode: 'DEG' }), /tangente no está definida/i);
  assert.throws(() => evaluate('acos(2)'), /real finito|dominio/i);
  assert.throws(() => evaluate('2^1001'), /límite/i);
});


test('roots retain significant digits for extreme magnitudes', () => {
  assert.equal(evaluate('sqrt(1e-1000)'), '1e-500');
  assert.equal(evaluate('sqrt(1e1000)'), '1e+500');
  assert.equal(evaluate('sin(180)'), '0');
  assert.equal(evaluate('cos(90)'), '0');
  assert.equal(evaluate('tan(180)'), '0');
  assert.throws(() => evaluate(`${'9'.repeat(300)}^1000`), /demasiado grande/i);
  assert.throws(() => evaluate('1001!'), /limitado a 1.000/i);
});
