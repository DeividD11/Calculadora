import { CalculatorEngine, CalculatorError, Rational } from './CalculatorEngine.js';

const MAX_EQUATION_LENGTH = 256;
const MAX_EQUATION_TOKENS = 128;
const MONOMIALS = [[0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2]];

function isZero(value) { return value.n === 0n; }
function r(value) { return Rational.from(value); }
function display(value, precision = 12) {
  const exact = value.toExactDecimal();
  return exact ?? value.toDecimal(precision, true);
}
function integerSqrt(value) {
  if (value < 0n) throw new CalculatorError('No existe raíz real para un número negativo.', 'SOLVER_DOMAIN');
  if (value < 2n) return value;
  let current = 1n << (BigInt(value.toString(2).length) + 1n >> 1n);
  while (true) {
    const next = (current + value / current) >> 1n;
    if (next >= current) return current;
    current = next;
  }
}
function sqrtRational(value) {
  const numeratorRoot = integerSqrt(value.n);
  const denominatorRoot = integerSqrt(value.d);
  if (numeratorRoot * numeratorRoot === value.n && denominatorRoot * denominatorRoot === value.d) {
    return { value: new Rational(numeratorRoot, denominatorRoot), approximate: false };
  }
  const numeric = value.toNumber();
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new CalculatorError('El discriminante es demasiado grande o pequeño para aproximar sus raíces con seguridad.', 'SOLVER_RANGE');
  }
  const root = Math.sqrt(numeric);
  if (!Number.isFinite(root) || root === 0) throw new CalculatorError('No fue posible representar la raíz con la precisión disponible.', 'SOLVER_RANGE');
  return { value: Rational.from(root.toPrecision(15)), approximate: true };
}

function zeroPolynomial() { return Array.from({ length: 6 }, () => new Rational(0n)); }
function constantPolynomial(value) { const out = zeroPolynomial(); out[0] = r(value); return out; }
function variablePolynomial(name) {
  const out = zeroPolynomial();
  out[name === 'x' ? 1 : 2] = new Rational(1n);
  return out;
}
function polynomialAdd(a, b) { return a.map((value, index) => value.add(b[index])); }
function polynomialSub(a, b) { return a.map((value, index) => value.sub(b[index])); }
function polynomialNeg(a) { return a.map((value) => value.neg()); }
function polynomialMultiply(a, b) {
  const result = zeroPolynomial();
  a.forEach((left, leftIndex) => {
    if (isZero(left)) return;
    b.forEach((right, rightIndex) => {
      if (isZero(right)) return;
      const [lx, ly] = MONOMIALS[leftIndex];
      const [rx, ry] = MONOMIALS[rightIndex];
      const x = lx + rx;
      const y = ly + ry;
      if (x + y > 2) throw new CalculatorError('Esta versión resuelve ecuaciones de hasta segundo grado; no admite términos de grado superior.', 'SOLVER_DEGREE');
      const index = MONOMIALS.findIndex(([mx, my]) => mx === x && my === y);
      result[index] = result[index].add(left.mul(right));
    });
  });
  return result;
}
function polynomialDivide(a, b) {
  if (b.slice(1).some((value) => !isZero(value))) throw new CalculatorError('En una ecuación, el divisor debe ser una constante sin variables.', 'SOLVER_NONLINEAR_DIVISION');
  if (isZero(b[0])) throw new CalculatorError('No se puede dividir entre cero.', 'DIVISION_BY_ZERO');
  return a.map((value) => value.div(b[0]));
}
function polynomialPower(base, exponent) {
  if (!Number.isInteger(exponent) || exponent < 0 || exponent > 12) throw new CalculatorError('Los exponentes deben ser enteros entre 0 y 12.', 'SOLVER_POWER');
  let result = constantPolynomial(1);
  for (let index = 0; index < exponent; index++) result = polynomialMultiply(result, base);
  return result;
}

class PolynomialParser {
  constructor(source, allowedVariables) {
    this.source = String(source ?? '').replace(/×|·/g, '*').replace(/÷/g, '/').replace(/(\d),(\d)/g, '$1.$2');
    if (!this.source.trim() || this.source.length > MAX_EQUATION_LENGTH) {
      throw new CalculatorError(`Cada lado de la ecuación debe tener entre 1 y ${MAX_EQUATION_LENGTH} caracteres.`, 'SOLVER_INPUT');
    }
    this.allowedVariables = new Set(allowedVariables);
    this.tokens = this.tokenize(this.source);
    this.index = 0;
  }

  tokenize(source) {
    const tokens = [];
    let index = 0;
    const numberPattern = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;
    while (index < source.length) {
      const rest = source.slice(index);
      if (/^\s/.test(rest)) { index++; continue; }
      const number = numberPattern.exec(rest);
      if (number) { tokens.push({ type: 'number', value: number[0] }); index += number[0].length; continue; }
      const variable = /^[A-Za-z]/.exec(rest);
      if (variable) {
        const name = variable[0].toLowerCase();
        if (!this.allowedVariables.has(name)) throw new CalculatorError(`La variable «${name}» no está permitida en este tipo de ecuación.`, 'SOLVER_VARIABLE');
        tokens.push({ type: 'variable', value: name }); index++; continue;
      }
      const char = source[index];
      if ('+-*/^()'.includes(char)) {
        tokens.push({ type: char === '(' ? 'left' : char === ')' ? 'right' : 'operator', value: char });
        index++;
        continue;
      }
      throw new CalculatorError(`Carácter no permitido en la ecuación: ${char}`, 'SOLVER_CHARACTER');
    }
    if (tokens.length > MAX_EQUATION_TOKENS) throw new CalculatorError('La ecuación contiene demasiados elementos.', 'SOLVER_LIMIT');
    const expanded = [];
    const canEnd = (token) => ['number', 'variable', 'right'].includes(token?.type);
    const canStart = (token) => ['number', 'variable', 'left'].includes(token?.type);
    for (const token of tokens) {
      const previous = expanded.at(-1);
      if (canEnd(previous) && canStart(token)) expanded.push({ type: 'operator', value: '*' });
      expanded.push(token);
    }
    return expanded;
  }

  peek() { return this.tokens[this.index]; }
  take() { return this.tokens[this.index++]; }

  parse() {
    const result = this.parseExpression();
    if (this.peek()) throw new CalculatorError('Hay contenido adicional o una operación incompleta en la ecuación.', 'SOLVER_SYNTAX');
    return result;
  }

  parseExpression() {
    let result = this.parseTerm();
    while (this.peek()?.type === 'operator' && ['+', '-'].includes(this.peek().value)) {
      const operator = this.take().value;
      const right = this.parseTerm();
      result = operator === '+' ? polynomialAdd(result, right) : polynomialSub(result, right);
    }
    return result;
  }

  parseTerm() {
    let result = this.parseUnary();
    while (this.peek()?.type === 'operator' && ['*', '/'].includes(this.peek().value)) {
      const operator = this.take().value;
      const right = this.parseUnary();
      result = operator === '*' ? polynomialMultiply(result, right) : polynomialDivide(result, right);
    }
    return result;
  }

  parseUnary() {
    if (this.peek()?.type === 'operator' && ['+', '-'].includes(this.peek().value)) {
      const operator = this.take().value;
      const value = this.parseUnary();
      return operator === '-' ? polynomialNeg(value) : value;
    }
    return this.parsePower();
  }

  parsePower() {
    const base = this.parsePrimary();
    if (this.peek()?.type !== 'operator' || this.peek().value !== '^') return base;
    this.take();
    let sign = 1;
    if (this.peek()?.type === 'operator' && ['+', '-'].includes(this.peek().value)) sign = this.take().value === '-' ? -1 : 1;
    const exponentToken = this.take();
    if (exponentToken?.type !== 'number') throw new CalculatorError('El exponente debe ser un número entero.', 'SOLVER_POWER');
    const exponentValue = Rational.from(exponentToken.value);
    if (!exponentValue.isInteger()) throw new CalculatorError('El exponente debe ser un número entero.', 'SOLVER_POWER');
    const exponent = sign * Number(exponentValue.n);
    return polynomialPower(base, exponent);
  }

  parsePrimary() {
    const token = this.take();
    if (!token) throw new CalculatorError('La ecuación está incompleta.', 'SOLVER_SYNTAX');
    if (token.type === 'number') return constantPolynomial(Rational.from(token.value));
    if (token.type === 'variable') return variablePolynomial(token.value);
    if (token.type === 'left') {
      const value = this.parseExpression();
      if (this.peek()?.type !== 'right') throw new CalculatorError('Falta un paréntesis de cierre.', 'SOLVER_SYNTAX');
      this.take();
      return value;
    }
    throw new CalculatorError('Se esperaba un número, una variable o un paréntesis.', 'SOLVER_SYNTAX');
  }
}

function parseEquation(equation, variables) {
  const raw = String(equation ?? '').trim();
  const parts = raw.split('=');
  if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
    throw new CalculatorError('Escribe una ecuación con un solo signo igual, por ejemplo: 2x + 6 = 14.', 'SOLVER_EQUATION_FORMAT');
  }
  const left = new PolynomialParser(parts[0], variables).parse();
  const right = new PolynomialParser(parts[1], variables).parse();
  return { raw, left, right, normalized: polynomialSub(left, right) };
}

function formatPolynomial(coefficients, variableNames = ['x', 'y']) {
  const terms = [];
  const displayCoefficient = (value, hasVariable) => {
    const abs = value.abs();
    return hasVariable && abs.n === 1n && abs.d === 1n ? '' : display(abs);
  };
  const order = [3, 4, 5, 1, 2, 0];
  for (const index of order) {
    const coefficient = coefficients[index];
    if (isZero(coefficient)) continue;
    const [xPower, yPower] = MONOMIALS[index];
    const hasVariable = xPower + yPower > 0;
    const variables = [];
    if (xPower) variables.push(`${variableNames[0]}${xPower > 1 ? `^${xPower}` : ''}`);
    if (yPower) variables.push(`${variableNames[1]}${yPower > 1 ? `^${yPower}` : ''}`);
    const magnitude = displayCoefficient(coefficient, hasVariable);
    const term = `${magnitude}${variables.join('')}` || '0';
    const negative = coefficient.n < 0n;
    if (!terms.length) terms.push(`${negative ? '-' : ''}${term}`);
    else terms.push(`${negative ? '−' : '+'} ${term}`);
  }
  return terms.join(' ') || '0';
}

function evaluateQuadratic(coefficients, x) {
  return coefficients[0].add(coefficients[1].mul(x)).add(coefficients[3].mul(x).mul(x));
}

export class MathSolverService {
  constructor(engine = new CalculatorEngine()) { this.engine = engine; }

  explainArithmetic(expression, { angleMode = 'DEG', precision = 12 } = {}) {
    const text = String(expression ?? '').trim();
    if (!text) throw new CalculatorError('Introduce una operación para desarrollar sus pasos.', 'SOLVER_EMPTY');
    if (text.length > 512) throw new CalculatorError('La expresión supera los 512 caracteres permitidos.', 'SOLVER_LIMIT');
    const calculation = this.engine.explain(text, { angleMode, precision });
    return {
      type: 'arithmetic',
      input: text,
      result: calculation.result,
      canonical: calculation.canonical,
      approximate: calculation.isApproximate,
      steps: calculation.steps,
      summary: `${text} = ${calculation.result}`,
      explanation: calculation.hasIntermediateSteps ? 'La expresión se redujo respetando los paréntesis y la prioridad de operaciones.' : 'La expresión no contiene operaciones intermedias que necesiten desglosarse.'
    };
  }

  solveEquation(equation, { precision = 12 } = {}) {
    const parsed = parseEquation(equation, ['x']);
    const coefficients = parsed.normalized;
    if ([2, 4, 5].some((index) => !isZero(coefficients[index]))) throw new CalculatorError('Esta ecuación solo puede contener la variable x.', 'SOLVER_VARIABLE');
    const a = coefficients[3];
    const b = coefficients[1];
    const c = coefficients[0];
    const standard = `${formatPolynomial([c, b, new Rational(0n), a, new Rational(0n), new Rational(0n)], ['x', ''])} = 0`;
    const baseSteps = [{ number: 1, title: 'Ordenar la ecuación', description: 'Pasa todos los términos al lado izquierdo y reúne los términos semejantes.', before: parsed.raw, after: standard }];

    if (isZero(a)) {
      if (isZero(b)) {
        const identity = isZero(c);
        return {
          type: 'equation', solverType: 'linear', input: parsed.raw,
          result: identity ? 'La igualdad se cumple para cualquier valor de x.' : 'La ecuación no tiene solución.',
          solutions: [], approximate: false,
          steps: [...baseSteps, { number: 2, title: identity ? 'Identidad' : 'Contradicción', description: identity ? 'Al simplificar, ambos lados son iguales para cualquier valor de x.' : 'Al simplificar, queda una igualdad imposible; no existe un valor de x que la cumpla.', before: standard, after: identity ? '0 = 0' : `${display(c)} = 0` }]
        };
      }
      const solution = c.neg().div(b);
      const value = display(solution, precision);
      const steps = [
        ...baseSteps,
        { number: 2, title: 'Aislar el término con x', description: 'Traslada el término independiente al otro lado de la igualdad para dejar el término con x solo.', before: `${formatPolynomial([c, b, new Rational(0n), new Rational(0n), new Rational(0n), new Rational(0n)], ['x', ''])} = 0`, after: `${display(b)}x = ${display(c.neg())}` },
        { number: 3, title: 'Despejar x', description: `Divide ambos lados entre ${display(b)}.`, before: `${display(b)}x = ${display(c.neg())}`, after: `x = ${display(solution)}` },
        { number: 4, title: 'Comprobar la solución', description: 'Sustituye el valor obtenido en la ecuación simplificada. El lado izquierdo debe dar cero.', before: `${formatPolynomial([c, b, new Rational(0n), new Rational(0n), new Rational(0n), new Rational(0n)], ['x', ''])} = 0; x = ${value}`, after: `${display(evaluateQuadratic([c, b, new Rational(0n), new Rational(0n), new Rational(0n), new Rational(0n)], solution))} = 0` }
      ];
      return { type: 'equation', solverType: 'linear', input: parsed.raw, result: `x = ${value}`, solutions: [{ variable: 'x', value }], approximate: false, steps };
    }

    const fourAC = r(4).mul(a).mul(c);
    const discriminant = b.mul(b).sub(fourAC);
    const discriminantText = display(discriminant, precision);
    const steps = [
      ...baseSteps,
      { number: 2, title: 'Identificar los coeficientes', description: 'Compara la ecuación con ax² + bx + c = 0.', before: standard, after: `a = ${display(a)}, b = ${display(b)}, c = ${display(c)}` },
      { number: 3, title: 'Calcular el discriminante', description: 'Usa Δ = b² − 4ac para determinar cuántas soluciones reales existen.', before: `Δ = (${display(b)})² − 4(${display(a)})(${display(c)})`, after: `Δ = ${discriminantText}` }
    ];
    if (discriminant.n < 0n) {
      steps.push({ number: 4, title: 'Analizar el discriminante', description: 'Como Δ es menor que cero, la ecuación no tiene raíces reales. Este solucionador trabaja en el conjunto de los números reales.', before: `Δ = ${discriminantText}`, after: 'No hay soluciones reales' });
      return { type: 'equation', solverType: 'quadratic', input: parsed.raw, result: 'No existen soluciones reales.', solutions: [], approximate: false, steps };
    }
    const squareRoot = sqrtRational(discriminant);
    const denominator = r(2).mul(a);
    const numeratorBase = b.neg();
    const first = numeratorBase.add(squareRoot.value).div(denominator);
    const second = numeratorBase.sub(squareRoot.value).div(denominator);
    const firstText = display(first, precision);
    const secondText = display(second, precision);
    steps.push({ number: 4, title: 'Aplicar la fórmula general', description: 'Sustituye los coeficientes en x = (−b ± √Δ) / 2a.', before: `x = (−(${display(b)}) ± √${discriminantText}) / (2 × ${display(a)})`, after: `x₁ = ${firstText}; x₂ = ${secondText}` });
    const solutions = [{ variable: 'x₁', value: firstText }];
    if (first.n !== second.n || first.d !== second.d) solutions.push({ variable: 'x₂', value: secondText });
    steps.push({ number: 5, title: 'Comprobar las raíces', description: 'Sustituye cada solución en ax² + bx + c. El resultado debe ser cero (o muy próximo a cero si la raíz se aproximó numéricamente).', before: `f(x) = ${formatPolynomial([c, b, new Rational(0n), a, new Rational(0n), new Rational(0n)], ['x', ''])}`, after: solutions.map((item) => `${item.variable}: ${display(evaluateQuadratic(coefficients, item.variable === 'x₁' ? first : second), precision)}`).join(' · ') });
    return { type: 'equation', solverType: 'quadratic', input: parsed.raw, result: solutions.map((item) => `${item.variable} = ${item.value}`).join(' · '), solutions, approximate: squareRoot.approximate, steps };
  }

  solveSystem(firstEquation, secondEquation, { precision = 12 } = {}) {
    const first = parseEquation(firstEquation, ['x', 'y']);
    const second = parseEquation(secondEquation, ['x', 'y']);
    const invalidDegree = (poly) => [3, 4, 5].some((index) => !isZero(poly[index]));
    if (invalidDegree(first.normalized) || invalidDegree(second.normalized)) throw new CalculatorError('Los sistemas admiten únicamente ecuaciones lineales de dos variables.', 'SOLVER_SYSTEM_DEGREE');
    const [c1, a1, b1] = first.normalized.slice(0, 3);
    const [c2, a2, b2] = second.normalized.slice(0, 3);
    const determinant = a1.mul(b2).sub(a2.mul(b1));
    const detAC = a1.mul(c2).sub(a2.mul(c1));
    const detBC = b1.mul(c2).sub(b2.mul(c1));
    const steps = [
      { number: 1, title: 'Ordenar las ecuaciones', description: 'Pasa todos los términos al lado izquierdo y escribe cada ecuación como ax + by + c = 0.', before: `${first.raw}  |  ${second.raw}`, after: `${formatPolynomial(first.normalized.slice(0, 3).concat([new Rational(0n), new Rational(0n), new Rational(0n)]))} = 0  |  ${formatPolynomial(second.normalized.slice(0, 3).concat([new Rational(0n), new Rational(0n), new Rational(0n)]))} = 0` },
      { number: 2, title: 'Calcular el determinante', description: 'Usa D = a₁b₂ − a₂b₁. Si D = 0, el sistema no tiene una solución única.', before: `D = (${display(a1)})(${display(b2)}) − (${display(a2)})(${display(b1)})`, after: `D = ${display(determinant)}` }
    ];
    if (isZero(determinant)) {
      const dependent = isZero(detAC) && isZero(detBC);
      steps.push({ number: 3, title: 'Analizar el sistema', description: dependent ? 'Las ecuaciones representan la misma recta: hay infinitas soluciones.' : 'Las ecuaciones son incompatibles: no existe un par (x, y) que satisfaga ambas.', before: 'D = 0', after: dependent ? 'Infinitas soluciones' : 'Sin solución' });
      return { type: 'system', solverType: 'linear-system', input: `${first.raw}; ${second.raw}`, result: dependent ? 'El sistema tiene infinitas soluciones.' : 'El sistema no tiene solución.', solutions: [], approximate: false, steps };
    }
    const x = b1.mul(c2).sub(b2.mul(c1)).div(determinant);
    const y = a2.mul(c1).sub(a1.mul(c2)).div(determinant);
    const xText = display(x, precision);
    const yText = display(y, precision);
    const checkOne = a1.mul(x).add(b1.mul(y)).add(c1);
    const checkTwo = a2.mul(x).add(b2.mul(y)).add(c2);
    steps.push(
      { number: 3, title: 'Despejar x e y', description: 'Aplica la regla de Cramer con los determinantes correspondientes.', before: 'x = (b₁c₂ − b₂c₁) / D;  y = (a₂c₁ − a₁c₂) / D', after: `x = ${xText}; y = ${yText}` },
      { number: 4, title: 'Comprobar ambas ecuaciones', description: 'Sustituye los valores encontrados en cada ecuación normalizada. Ambos resultados deben ser cero.', before: `x = ${xText}; y = ${yText}`, after: `${display(checkOne, precision)} = 0; ${display(checkTwo, precision)} = 0` }
    );
    return { type: 'system', solverType: 'linear-system', input: `${first.raw}; ${second.raw}`, result: `x = ${xText}, y = ${yText}`, solutions: [{ variable: 'x', value: xText }, { variable: 'y', value: yText }], approximate: false, steps };
  }
}

export const mathSolverLimits = Object.freeze({ maxEquationLength: MAX_EQUATION_LENGTH, maxEquationTokens: MAX_EQUATION_TOKENS, maxSteps: 64 });
