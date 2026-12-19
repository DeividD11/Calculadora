import test from 'node:test';
import assert from 'node:assert/strict';
import { CalculatorEngine } from '../../src/services/CalculatorEngine.js';
import { MathSolverService } from '../../src/services/MathSolverService.js';

const solver = new MathSolverService();

test('arithmetic explainer follows parentheses and operator precedence', () => {
  const result = solver.explainArithmetic('(5 + 3) * 2');
  assert.equal(result.result, '16');
  assert.equal(result.steps.length, 2);
  assert.equal(result.steps[0].after, '8 × 2');
  assert.equal(result.steps[1].after, '16');
});

test('arithmetic explainer preserves the calculator contextual percent semantics', () => {
  const result = solver.explainArithmetic('200 + 10%');
  assert.equal(result.result, '220');
  assert.match(result.steps[0].description, /divide entre 100/);
  assert.equal(result.steps[0].after, '200 + 20');
  assert.equal(result.steps[1].after, '220');
});

test('arithmetic explainer rounds displayed intermediate steps to chosen precision', () => {
  const result = solver.explainArithmetic('sin(30) + 4', { angleMode: 'DEG', precision: 8 });
  assert.equal(result.result, '4.5');
  assert.equal(result.steps[0].after, '0.5 + 4');
  assert.match(result.steps[0].description, /grados/);
});

test('arithmetic explainer uses radians when requested', () => {
  const result = solver.explainArithmetic('sin(1) + 2', { angleMode: 'RAD', precision: 8 });
  assert.match(result.steps[0].description, /radianes/);
});

test('arithmetic explainer includes factorial and scientific functions', () => {
  const factorial = solver.explainArithmetic('4! + sqrt(16)');
  assert.equal(factorial.result, '28');
  assert.ok(factorial.steps.some((step) => step.title === 'Calcular factorial'));
  assert.ok(factorial.steps.some((step) => step.title === 'Raíz cuadrada'));
});

test('linear equation solver explains and verifies a simple equation', () => {
  const result = solver.solveEquation('2x + 6 = 14');
  assert.equal(result.solverType, 'linear');
  assert.equal(result.result, 'x = 4');
  assert.equal(result.solutions[0].value, '4');
  assert.ok(result.steps.some((step) => step.title === 'Comprobar la solución' && step.after === '0 = 0'));
});

test('quadratic equation solver returns two exact real roots', () => {
  const result = solver.solveEquation('x^2 - 5x + 6 = 0');
  assert.equal(result.solverType, 'quadratic');
  assert.deepEqual(result.solutions.map((solution) => solution.value), ['3', '2']);
  assert.equal(result.approximate, false);
  assert.ok(result.steps.some((step) => step.title === 'Calcular el discriminante'));
});

test('quadratic equation solver flags approximate irrational roots', () => {
  const result = solver.solveEquation('x^2 - 2 = 0');
  assert.equal(result.approximate, true);
  assert.equal(result.solutions.length, 2);
});

test('quadratic equation solver reports no real roots honestly', () => {
  const result = solver.solveEquation('x^2 + 1 = 0');
  assert.equal(result.result, 'No existen soluciones reales.');
  assert.equal(result.solutions.length, 0);
  assert.match(result.steps.at(-1).after, /No hay soluciones reales/);
});

test('linear equation solver detects identities and contradictions', () => {
  assert.match(solver.solveEquation('x + 1 = x + 1').result, /cualquier valor/);
  assert.match(solver.solveEquation('x + 1 = x + 2').result, /no tiene solución/);
});

test('system solver returns and verifies the unique solution', () => {
  const result = solver.solveSystem('x + y = 7', '2x - y = 2');
  assert.equal(result.result, 'x = 3, y = 4');
  assert.deepEqual(result.solutions.map((solution) => solution.value), ['3', '4']);
  assert.match(result.steps.at(-1).after, /0 = 0; 0 = 0/);
});

test('system solver distinguishes infinitely many solutions from no solution', () => {
  assert.match(solver.solveSystem('x + y = 2', '2x + 2y = 4').result, /infinitas/);
  assert.match(solver.solveSystem('x + y = 2', 'x + y = 3').result, /no tiene solución/);
});

test('equation solver rejects cubic or nonlinear systems outside its declared scope', () => {
  assert.throws(() => solver.solveEquation('x^3 = 8'), /segundo grado/);
  assert.throws(() => solver.solveSystem('xy = 4', 'x + y = 5'), /grado|lineales/);
});

test('equation solver rejects division by zero and unsupported variables', () => {
  assert.throws(() => solver.solveEquation('x / 0 = 2'), /cero/);
  assert.throws(() => solver.solveEquation('z + 1 = 4'), /no está permitida/);
});

test('arithmetic explainer rejects empty or excessively long expressions', () => {
  assert.throws(() => solver.explainArithmetic('  '), /Introduce una operación/);
  assert.throws(() => solver.explainArithmetic('1'.repeat(513)), /512 caracteres/);
});

test('calculator engine explanation shares the exact normal calculator result', () => {
  const engine = new CalculatorEngine();
  const plain = engine.evaluate('(8 + 4) / 3');
  const explained = engine.explain('(8 + 4) / 3');
  assert.equal(explained.result, plain.result);
  assert.equal(explained.canonical, plain.canonical);
  assert.equal(explained.steps.at(-1).after, plain.result);
});
