const MAX_EXPRESSION_LENGTH = 512;
const MAX_TOKENS = 256;
const MAX_POWER = 1000n;
const ROOT_PRECISION = 42;
const MAX_DECIMAL_DIGITS = 10_000;

function absBigInt(value) { return value < 0n ? -value : value; }
function gcd(a, b) {
  a = absBigInt(a); b = absBigInt(b);
  while (b !== 0n) [a, b] = [b, a % b];
  return a || 1n;
}
function integerSqrt(n) {
  if (n < 0n) throw new CalculatorError('No existe una raíz real para ese valor.', 'DOMAIN');
  if (n < 2n) return n;
  let x = 1n << (BigInt(n.toString(2).length) + 1n >> 1n);
  while (true) {
    const next = (x + n / x) >> 1n;
    if (next >= x) return x;
    x = next;
  }
}
function integerNthRoot(value, degree) {
  if (degree === 1n) return value;
  if (value < 0n) {
    if (degree % 2n === 0n) throw new CalculatorError('La raíz par de un número negativo no es real.', 'DOMAIN');
    return -integerNthRoot(-value, degree);
  }
  if (value < 2n) return value;
  const d = Number(degree);
  if (!Number.isSafeInteger(d) || d < 1 || d > 128) {
    throw new CalculatorError('El índice de la raíz debe estar entre 1 y 128.', 'LIMIT');
  }
  let x = 1n << (BigInt(value.toString(2).length) / degree + 1n);
  while (true) {
    let power = 1n;
    for (let i = 0; i < d - 1; i++) power *= x;
    const next = ((BigInt(d - 1) * x) + value / power) / degree;
    if (next >= x) return x;
    x = next;
  }
}

export class CalculatorError extends Error {
  constructor(message, code = 'INVALID_EXPRESSION') {
    super(message);
    this.name = 'CalculatorError';
    this.code = code;
  }
}

/** Exact rational arithmetic for finite decimal inputs and +, -, *, /, integer powers and modulo. */
export class Rational {
  constructor(numerator, denominator = 1n) {
    if (absBigInt(numerator).toString().length > MAX_DECIMAL_DIGITS || absBigInt(denominator).toString().length > MAX_DECIMAL_DIGITS) {
      throw new CalculatorError('El resultado supera el tamaño máximo de cálculo admitido.', 'LIMIT');
    }
    if (denominator === 0n) throw new CalculatorError('No se puede dividir entre cero.', 'DIVISION_BY_ZERO');
    if (denominator < 0n) { numerator = -numerator; denominator = -denominator; }
    const divisor = gcd(numerator, denominator);
    this.n = numerator / divisor;
    this.d = denominator / divisor;
  }

  static from(value) {
    if (value instanceof Rational) return value;
    const text = String(value).trim();
    const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text);
    if (!match || (!match[2] && !match[3])) throw new CalculatorError('Número no válido.', 'INVALID_NUMBER');
    const sign = match[1] === '-' ? -1n : 1n;
    const whole = match[2] || '0';
    const fraction = match[3] || '';
    const exponent = Number(match[4] || 0);
    if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 1000) {
      throw new CalculatorError('El exponente numérico excede el límite permitido.', 'LIMIT');
    }
    const digits = `${whole}${fraction}`.replace(/^0+(?=\d)/, '') || '0';
    let numerator = sign * BigInt(digits);
    let scale = fraction.length - exponent;
    if (scale < 0) { numerator *= 10n ** BigInt(-scale); scale = 0; }
    if (scale > 1000) throw new CalculatorError('El número tiene demasiadas posiciones decimales.', 'LIMIT');
    return new Rational(numerator, 10n ** BigInt(scale));
  }

  add(other) { other = Rational.from(other); return new Rational(this.n * other.d + other.n * this.d, this.d * other.d); }
  sub(other) { other = Rational.from(other); return new Rational(this.n * other.d - other.n * this.d, this.d * other.d); }
  mul(other) { other = Rational.from(other); return new Rational(this.n * other.n, this.d * other.d); }
  div(other) {
    other = Rational.from(other);
    if (other.n === 0n) throw new CalculatorError('No se puede dividir entre cero.', 'DIVISION_BY_ZERO');
    return new Rational(this.n * other.d, this.d * other.n);
  }
  neg() { return new Rational(-this.n, this.d); }
  abs() { return new Rational(absBigInt(this.n), this.d); }
  isInteger() { return this.d === 1n; }
  toNumber() { return Number(this.toScientific(17)); }
  toCanonical(precision = 24) { return this.toExactDecimal() ?? this.toScientific(Math.max(precision, 16)); }

  decimalExponent() {
    if (this.n === 0n) return 0;
    const numerator = absBigInt(this.n);
    const numeratorDigits = numerator.toString().length;
    const denominatorDigits = this.d.toString().length;
    let exponent = numeratorDigits - denominatorDigits;
    if (exponent >= 0) {
      if (numerator < this.d * (10n ** BigInt(exponent))) exponent--;
    } else if (numerator * (10n ** BigInt(-exponent)) < this.d) exponent--;
    return exponent;
  }

  toScientific(significantDigits = 13) {
    if (this.n === 0n) return '0';
    const digitsCount = Math.max(2, Math.min(30, Math.floor(significantDigits)));
    const negative = this.n < 0n;
    const numerator = absBigInt(this.n);
    let exponent = this.decimalExponent();
    const scale = 10n ** BigInt(digitsCount - 1);
    let scaledNumerator = numerator * scale;
    let scaledDenominator = this.d;
    if (exponent >= 0) scaledDenominator *= 10n ** BigInt(exponent);
    else scaledNumerator *= 10n ** BigInt(-exponent);
    let rounded = (scaledNumerator * 2n + scaledDenominator) / (2n * scaledDenominator);
    if (rounded >= scale * 10n) { rounded /= 10n; exponent++; }
    const digits = rounded.toString().padStart(digitsCount, '0');
    const fraction = digits.slice(1).replace(/0+$/, '');
    const mantissa = `${digits[0]}${fraction ? `.${fraction}` : ''}`;
    return `${negative ? '-' : ''}${mantissa}e${exponent >= 0 ? '+' : ''}${exponent}`;
  }

  isTerminatingDecimal() {
    let denominator = this.d;
    while (denominator % 2n === 0n) denominator /= 2n;
    while (denominator % 5n === 0n) denominator /= 5n;
    return denominator === 1n;
  }

  toExactDecimal() {
    let denominator = this.d;
    let twos = 0, fives = 0;
    while (denominator % 2n === 0n) { denominator /= 2n; twos++; }
    while (denominator % 5n === 0n) { denominator /= 5n; fives++; }
    if (denominator !== 1n) return null;
    const scale = Math.max(twos, fives);
    let numerator = absBigInt(this.n);
    if (this.numeratorIsZero()) return '0';
    if (scale > twos) numerator *= 2n ** BigInt(scale - twos);
    if (scale > fives) numerator *= 5n ** BigInt(scale - fives);
    let digits = numerator.toString();
    if (scale) {
      digits = digits.padStart(scale + 1, '0');
      const split = digits.length - scale;
      let whole = digits.slice(0, split);
      let fraction = digits.slice(split).replace(/0+$/, '');
      digits = fraction ? `${whole}.${fraction}` : whole;
    }
    return `${this.n < 0n ? '-' : ''}${digits}`;
  }

  numeratorIsZero() { return this.n === 0n; }

  mod(other) {
    other = Rational.from(other);
    if (other.n === 0n) throw new CalculatorError('No se puede calcular el módulo entre cero.', 'DIVISION_BY_ZERO');
    const quotient = (this.n * other.d) / (this.d * other.n);
    return this.sub(other.mul(new Rational(quotient)));
  }

  pow(exponent) {
    exponent = Rational.from(exponent);
    if (!exponent.isInteger()) return Rational.from(finiteMath(Math.pow(this.toNumber(), exponent.toNumber())));
    const exp = exponent.n;
    if (absBigInt(exp) > MAX_POWER) throw new CalculatorError('La potencia supera el límite de cálculo.', 'LIMIT');
    const estimatedDigits = Math.max(absBigInt(this.n).toString().length, this.d.toString().length) * Number(absBigInt(exp));
    if (estimatedDigits > MAX_DECIMAL_DIGITS) throw new CalculatorError('La potencia produciría un número demasiado grande para calcularse con seguridad.', 'LIMIT');
    if (this.n === 0n && exp < 0n) throw new CalculatorError('Cero no puede elevarse a un exponente negativo.', 'DIVISION_BY_ZERO');
    if (exp === 0n) return new Rational(1n);
    const positive = absBigInt(exp);
    const n = this.n ** positive;
    const d = this.d ** positive;
    return exp < 0n ? new Rational(d, n) : new Rational(n, d);
  }

  toDecimal(precision = 12, trim = true) {
    precision = Math.max(0, Math.min(precision, 100));
    const negative = this.n < 0n;
    const numerator = absBigInt(this.n);
    const integer = numerator / this.d;
    const scale = 10n ** BigInt(precision);
    const remainder = numerator % this.d;
    let fractional = (remainder * scale * 2n + this.d) / (2n * this.d); // half-up
    let whole = integer;
    if (fractional >= scale) { whole += 1n; fractional -= scale; }
    let decimals = precision ? fractional.toString().padStart(precision, '0') : '';
    if (trim) decimals = decimals.replace(/0+$/, '');
    return `${negative && (whole !== 0n || fractional !== 0n) ? '-' : ''}${whole}${decimals ? `.${decimals}` : ''}`;
  }

  static root(value, degree) {
    value = Rational.from(value);
    degree = Rational.from(degree);
    if (!degree.isInteger() || degree.n < 1n || degree.n > 128n) {
      throw new CalculatorError('El índice de la raíz debe ser un entero entre 1 y 128.', 'DOMAIN');
    }
    const d = Number(degree.n);
    if (Math.max(absBigInt(value.n).toString().length, value.d.toString().length) + ROOT_PRECISION * d > MAX_DECIMAL_DIGITS * 2) {
      throw new CalculatorError('El valor o el índice de la raíz supera el límite de procesamiento.', 'LIMIT');
    }
    if (value.n < 0n && d % 2 === 0) throw new CalculatorError('La raíz par de un número negativo no es real.', 'DOMAIN');
    if (value.n === 0n) return new Rational(0n);

    // Escala relativa a la magnitud para conservar 42 cifras significativas
    // también en números como 1e-1000 (una escala decimal fija los convertiría en cero).
    const valueExponent = value.decimalExponent();
    const rootExponent = Math.floor(valueExponent / d);
    const scalePower = ROOT_PRECISION - 1 - rootExponent;
    const totalPower = scalePower * d;
    let scaledNumerator = absBigInt(value.n);
    let scaledDenominator = value.d;
    if (totalPower >= 0) scaledNumerator *= 10n ** BigInt(totalPower);
    else scaledDenominator *= 10n ** BigInt(-totalPower);
    const scaledValue = scaledNumerator / scaledDenominator;
    const root = integerNthRoot(scaledValue, BigInt(d));
    const signedRoot = value.n < 0n ? -root : root;
    return scalePower >= 0
      ? new Rational(signedRoot, 10n ** BigInt(scalePower))
      : new Rational(signedRoot * (10n ** BigInt(-scalePower)));
  }
}

function finiteMath(value) {
  if (!Number.isFinite(value)) throw new CalculatorError('El resultado no es un número real finito.', 'DOMAIN');
  if (Object.is(value, -0)) return 0;
  return value;
}
function fromMath(value) { return Rational.from(finiteMath(value).toString()); }

function tokenize(input) {
  if (typeof input !== 'string' || input.length > MAX_EXPRESSION_LENGTH) {
    throw new CalculatorError('La expresión está vacía o supera el límite de longitud.', 'LIMIT');
  }
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const rest = input.slice(i);
    if (/^\s/.test(rest)) { i++; continue; }
    const number = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);
    if (number) { tokens.push({ type: 'number', value: number[0] }); i += number[0].length; continue; }
    const identifier = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest);
    if (identifier) { tokens.push({ type: 'identifier', value: identifier[0].toLowerCase() }); i += identifier[0].length; continue; }
    const char = input[i];
    const types = { '+': 'operator', '-': 'operator', '*': 'operator', '×': 'operator', '/': 'operator', '÷': 'operator', '^': 'operator', '%': 'percent', '!': 'factorial', '(': 'left', ')': 'right', ',': 'comma' };
    if (types[char]) { tokens.push({ type: types[char], value: char === '×' ? '*' : char === '÷' ? '/' : char }); i++; continue; }
    throw new CalculatorError(`Carácter no permitido: ${char}`, 'INVALID_CHARACTER');
  }
  if (tokens.length > MAX_TOKENS) throw new CalculatorError('La expresión contiene demasiados elementos.', 'LIMIT');
  return addImplicitMultiplication(tokens);
}

const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'root', 'log', 'ln', 'abs', 'inv', 'exp', 'fact', 'factorial', 'mod']);
const CONSTANTS = new Set(['pi', 'e']);
function addImplicitMultiplication(tokens) {
  const result = [];
  const canEnd = (t) => ['number', 'right', 'percent', 'factorial'].includes(t.type) || (t.type === 'identifier' && CONSTANTS.has(t.value));
  const canStart = (t) => ['number', 'left'].includes(t.type) || (t.type === 'identifier' && (CONSTANTS.has(t.value) || (FUNCTIONS.has(t.value) && t.value !== 'mod')));
  for (const token of tokens) {
    const previous = result[result.length - 1];
    const previousIsFunction = previous?.type === 'identifier' && FUNCTIONS.has(previous.value);
    if (previous && canEnd(previous) && canStart(token)) result.push({ type: 'operator', value: '*' });
    if (previousIsFunction && token.type === 'left') { /* function call, not multiplication */ }
    result.push(token);
  }
  return result;
}

class Parser {
  constructor(tokens, angleMode) { this.tokens = tokens; this.index = 0; this.angleMode = angleMode; }
  peek() { return this.tokens[this.index]; }
  take() { return this.tokens[this.index++]; }

  parse() {
    if (!this.tokens.length) throw new CalculatorError('Introduce una expresión para calcular.', 'EMPTY');
    const result = this.expression(0);
    if (this.peek()) throw new CalculatorError('Hay elementos adicionales o una operación incompleta.', 'SYNTAX');
    return result;
  }

  expression(minBindingPower) {
    let token = this.take();
    if (!token) throw new CalculatorError('La expresión está incompleta.', 'SYNTAX');
    let left;
    if (token.type === 'number') left = { type: 'number', value: Rational.from(token.value) };
    else if (token.type === 'identifier') {
      if (CONSTANTS.has(token.value)) left = { type: 'number', value: token.value === 'pi' ? fromMath(Math.PI) : fromMath(Math.E) };
      else if (FUNCTIONS.has(token.value)) {
        if (this.peek()?.type !== 'left') throw new CalculatorError(`La función ${token.value} necesita paréntesis.`, 'SYNTAX');
        this.take();
        const args = [];
        if (this.peek()?.type !== 'right') {
          do {
            args.push(this.expression(0));
            if (this.peek()?.type !== 'comma') break;
            this.take();
          } while (true);
        }
        if (this.peek()?.type !== 'right') throw new CalculatorError('Falta un paréntesis de cierre.', 'SYNTAX');
        this.take();
        left = { type: 'call', name: token.value, args };
      } else throw new CalculatorError(`Función o constante desconocida: ${token.value}`, 'UNKNOWN_FUNCTION');
    } else if (token.type === 'left') {
      left = { type: 'group', argument: this.expression(0) };
      if (this.peek()?.type !== 'right') throw new CalculatorError('Falta un paréntesis de cierre.', 'SYNTAX');
      this.take();
    } else if (token.type === 'operator' && (token.value === '+' || token.value === '-')) {
      left = { type: 'unary', operator: token.value, argument: this.expression(25) };
    } else {
      throw new CalculatorError('Se esperaba un número, una función o un paréntesis.', 'SYNTAX');
    }

    while (this.peek()) {
      const next = this.peek();
      if (next.type === 'factorial' || next.type === 'percent') {
        const bp = 40;
        if (bp < minBindingPower) break;
        this.take();
        left = { type: next.type === 'factorial' ? 'factorial' : 'percent', argument: left };
        continue;
      }
      const isModulo = next.type === 'identifier' && next.value === 'mod';
      if (next.type !== 'operator' && !isModulo) break;
      const op = isModulo ? 'mod' : next.value;
      const binding = op === '+' || op === '-' ? 10 : op === '*' || op === '/' || op === 'mod' ? 20 : op === '^' ? 30 : -1;
      if (binding < minBindingPower) break;
      this.take();
      const right = this.expression(op === '^' ? binding : binding + 1);
      left = { type: 'binary', operator: op, left, right };
    }
    return left;
  }
}

function factorial(value) {
  value = Rational.from(value);
  if (!value.isInteger() || value.n < 0n) throw new CalculatorError('El factorial requiere un entero no negativo.', 'DOMAIN');
  if (value.n > 1000n) throw new CalculatorError('El factorial está limitado a 1.000 para proteger el rendimiento.', 'LIMIT');
  let result = 1n;
  for (let n = 2n; n <= value.n; n++) result *= n;
  return new Rational(result);
}
function ensureArgs(name, args, expected) {
  if (args.length !== expected) throw new CalculatorError(`${name} necesita ${expected} argumento(s).`, 'ARGUMENT_COUNT');
  return args.map((value) => Rational.from(value));
}
function evaluateFunction(name, rawArgs, angleMode) {
  const one = () => ensureArgs(name, rawArgs, 1)[0];
  const trigInput = (v) => angleMode === 'DEG' ? v * Math.PI / 180 : v;
  const trigOutput = (v) => angleMode === 'DEG' ? v * 180 / Math.PI : v;
  switch (name) {
    case 'sqrt': return Rational.root(one(), new Rational(2n));
    case 'cbrt': return Rational.root(one(), new Rational(3n));
    case 'root': { const [value, degree] = ensureArgs(name, rawArgs, 2); return Rational.root(value, degree); }
    case 'sin': {
      const angle = one();
      if (angleMode === 'DEG' && angle.isInteger() && angle.n % 90n === 0n) {
        const quadrant = Number(((angle.n / 90n) % 4n + 4n) % 4n);
        return new Rational([0n, 1n, 0n, -1n][quadrant]);
      }
      return fromMath(Math.sin(trigInput(angle.toNumber())));
    }
    case 'cos': {
      const angle = one();
      if (angleMode === 'DEG' && angle.isInteger() && angle.n % 90n === 0n) {
        const quadrant = Number(((angle.n / 90n) % 4n + 4n) % 4n);
        return new Rational([1n, 0n, -1n, 0n][quadrant]);
      }
      return fromMath(Math.cos(trigInput(angle.toNumber())));
    }
    case 'tan': {
      const angle = one();
      if (angleMode === 'DEG' && angle.isInteger() && angle.n % 180n === 0n) return new Rational(0n);
      const x = trigInput(angle.toNumber());
      if (Math.abs(Math.cos(x)) < 1e-14) throw new CalculatorError('La tangente no está definida en ese ángulo.', 'DOMAIN');
      return fromMath(Math.tan(x));
    }
    case 'asin': return fromMath(trigOutput(Math.asin(one().toNumber())));
    case 'acos': return fromMath(trigOutput(Math.acos(one().toNumber())));
    case 'atan': return fromMath(trigOutput(Math.atan(one().toNumber())));
    case 'log': { const value = one().toNumber(); if (value <= 0) throw new CalculatorError('El logaritmo requiere un valor mayor que cero.', 'DOMAIN'); return fromMath(Math.log10(value)); }
    case 'ln': { const value = one().toNumber(); if (value <= 0) throw new CalculatorError('El logaritmo requiere un valor mayor que cero.', 'DOMAIN'); return fromMath(Math.log(value)); }
    case 'abs': return one().abs();
    case 'inv': return new Rational(1n).div(one());
    case 'exp': return fromMath(Math.exp(one().toNumber()));
    case 'fact': case 'factorial': return factorial(one());
    case 'mod': { const [a, b] = ensureArgs(name, rawArgs, 2); return a.mod(b); }
    default: throw new CalculatorError(`Función no implementada: ${name}`, 'UNKNOWN_FUNCTION');
  }
}

function evaluateNode(node, angleMode) {
  switch (node.type) {
    case 'number': return { value: node.value, percent: node.percent === true };
    case 'group': return evaluateNode(node.argument, angleMode);
    case 'unary': {
      const result = evaluateNode(node.argument, angleMode);
      return { value: node.operator === '-' ? result.value.neg() : result.value, percent: result.percent };
    }
    case 'percent': {
      const result = evaluateNode(node.argument, angleMode);
      return { value: result.value.div(new Rational(100n)), percent: true };
    }
    case 'factorial': return { value: factorial(evaluateNode(node.argument, angleMode).value), percent: false };
    case 'call': {
      const args = node.args.map((arg) => evaluateNode(arg, angleMode).value);
      return { value: evaluateFunction(node.name, args, angleMode), percent: false };
    }
    case 'binary': {
      const left = evaluateNode(node.left, angleMode);
      const right = evaluateNode(node.right, angleMode);
      let rhs = right.value;
      if ((node.operator === '+' || node.operator === '-') && right.percent) rhs = left.value.mul(rhs);
      let value;
      switch (node.operator) {
        case '+': value = left.value.add(rhs); break;
        case '-': value = left.value.sub(rhs); break;
        case '*': value = left.value.mul(rhs); break;
        case '/': value = left.value.div(rhs); break;
        case 'mod': value = left.value.mod(rhs); break;
        case '^': value = left.value.pow(rhs); break;
        default: throw new CalculatorError('Operador no reconocido.', 'SYNTAX');
      }
      return { value, percent: false };
    }
    default: throw new CalculatorError('No fue posible interpretar la expresión.', 'SYNTAX');
  }
}


function cloneAst(node) {
  if (!node || typeof node !== 'object') return node;
  if (node.type === 'number') return { ...node, value: node.value };
  if (node.type === 'unary' || node.type === 'group' || node.type === 'percent' || node.type === 'factorial') return { ...node, argument: cloneAst(node.argument) };
  if (node.type === 'call') return { ...node, args: node.args.map(cloneAst) };
  if (node.type === 'binary') return { ...node, left: cloneAst(node.left), right: cloneAst(node.right) };
  return { ...node };
}

function rationalStepText(value, precision = 14) {
  const exponent = value.decimalExponent();
  if (value.n !== 0n && (exponent >= 16 || exponent < -6)) return value.toScientific(Math.min(24, precision + 1));
  return value.toDecimal(precision, true);
}

function renderAst(node, parentBindingPower = 0, side = '', precision = 12) {
  if (node.type === 'number') return rationalStepText(node.value, precision);
  if (node.type === 'group') {
    const rendered = renderAst(node.argument, 0, '', precision);
    return node.argument.type === 'number' ? rendered : `(${rendered})`;
  }
  if (node.type === 'unary') {
    const argument = renderAst(node.argument, 25, 'right', precision);
    const text = `${node.operator}${node.argument.type === 'binary' ? `(${renderAst(node.argument, 0, '', precision)})` : argument}`;
    return 25 < parentBindingPower ? `(${text})` : text;
  }
  if (node.type === 'percent') return `${renderAst(node.argument, 40, '', precision)}%`;
  if (node.type === 'factorial') return `${renderAst(node.argument, 40, '', precision)}!`;
  if (node.type === 'call') return `${node.name}(${node.args.map((arg) => renderAst(arg, 0, '', precision)).join(', ')})`;
  if (node.type === 'binary') {
    const precedence = node.operator === '+' || node.operator === '-' ? 10 : ['*', '/', 'mod'].includes(node.operator) ? 20 : 30;
    const leftText = renderAst(node.left, precedence, 'left', precision);
    const rightText = renderAst(node.right, precedence + (node.operator === '^' ? 0 : 1), 'right', precision);
    let text = `${leftText} ${node.operator === '*' ? '×' : node.operator === '/' ? '÷' : node.operator === 'mod' ? 'mod' : node.operator} ${rightText}`;
    if (precedence < parentBindingPower || (side === 'right' && precedence === parentBindingPower && node.operator !== '^')) text = `(${text})`;
    return text;
  }
  return '';
}

function reductionExplanation(node, insideGroup, angleMode) {
  if (node.type === 'binary') {
    const labels = { '+': 'Suma', '-': 'Resta', '*': 'Multiplicación', '/': 'División', '^': 'Potencia', mod: 'Módulo' };
    const descriptions = {
      '+': 'Suma los dos valores de esta operación.',
      '-': 'Resta el segundo valor al primero.',
      '*': 'Multiplica los dos valores.',
      '/': 'Divide el primer valor entre el segundo.',
      '^': 'Calcula la potencia indicada.',
      mod: 'Calcula el residuo de la división.'
    };
    return {
      title: insideGroup ? 'Resolver el paréntesis' : (labels[node.operator] || 'Resolver operación'),
      description: insideGroup ? 'Se resuelve primero la operación que está dentro del paréntesis.' : descriptions[node.operator] || 'Aplica la operación indicada.'
    };
  }
  if (node.type === 'call') {
    const names = { sin: 'Seno', cos: 'Coseno', tan: 'Tangente', asin: 'Arcoseno', acos: 'Arcocoseno', atan: 'Arcotangente', sqrt: 'Raíz cuadrada', cbrt: 'Raíz cúbica', root: 'Raíz', log: 'Logaritmo decimal', ln: 'Logaritmo natural', abs: 'Valor absoluto', inv: 'Inverso', exp: 'Exponencial', fact: 'Factorial', factorial: 'Factorial', mod: 'Módulo' };
    const angleSensitive = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'].includes(node.name);
    const detail = angleSensitive ? `La función trigonométrica utiliza ${angleMode === 'DEG' ? 'grados' : 'radianes'} según la configuración seleccionada.` : 'Evalúa la función aplicada a su argumento y conserva la precisión disponible.';
    return { title: names[node.name] || 'Evaluar función', description: detail };
  }
  if (node.type === 'factorial') return { title: 'Calcular factorial', description: 'Multiplica todos los enteros positivos desde 1 hasta el número indicado.' };
  if (node.type === 'percent') return { title: 'Convertir porcentaje', description: 'Un porcentaje se expresa como una cantidad dividida entre 100.' };
  if (node.type === 'unary') return { title: node.operator === '-' ? 'Aplicar signo negativo' : 'Conservar el signo', description: node.operator === '-' ? 'Cambia el signo del valor.' : 'El signo positivo no modifica el valor.' };
  return { title: 'Resolver operación', description: 'Evalúa esta parte de la expresión.' };
}

function collectArithmeticSteps(ast, angleMode, precision = 12, maxSteps = 64) {
  const holder = { node: cloneAst(ast) };
  const steps = [];
  function reduce(container, key, insideGroup = false) {
    const node = container[key];
    if (node.type === 'number') return;
    if (node.type === 'group') {
      reduce(node, 'argument', true);
      return;
    }
    if (node.type === 'binary') {
      reduce(node, 'left', insideGroup);
      const percentNode = (() => {
        let current = node.right;
        while (current?.type === 'group') current = current.argument;
        return current?.type === 'percent' ? current : null;
      })();
      if (percentNode && (node.operator === '+' || node.operator === '-')) {
        const before = renderAst(holder.node, 0, '', precision);
        const base = evaluateNode(node.left, angleMode).value;
        const percent = evaluateNode(percentNode.argument, angleMode).value;
        const effective = base.mul(percent).div(new Rational(100n));
        const percentageBefore = `${rationalStepText(percent, precision)}% de ${rationalStepText(base, precision)}`;
        let current = node.right;
        while (current?.type === 'group') current = current.argument;
        current.type = 'number';
        current.value = effective;
        delete current.argument;
        const after = renderAst(holder.node, 0, '', precision);
        if (before !== after && steps.length < maxSteps) {
          steps.push({
            number: steps.length + 1,
            title: 'Calcular el porcentaje sobre la cantidad base',
            description: `${percentageBefore}: multiplica la cantidad base por el porcentaje y divide entre 100.`,
            before,
            after,
            value: rationalStepText(effective, precision)
          });
        }
      } else {
        reduce(node, 'right', insideGroup);
      }
    } else if (node.type === 'call') {
      node.args.forEach((_, index) => reduce(node.args, index, insideGroup));
    } else if (['unary', 'percent', 'factorial'].includes(node.type)) {
      reduce(node, 'argument', insideGroup);
    }
    const before = renderAst(holder.node, 0, '', precision);
    const evaluated = evaluateNode(node, angleMode);
    const next = { type: 'number', value: evaluated.value, percent: evaluated.percent };
    container[key] = next;
    const after = renderAst(holder.node, 0, '', precision);
    if (before !== after && steps.length < maxSteps) {
      const explanation = reductionExplanation(node, insideGroup, angleMode);
      steps.push({
        number: steps.length + 1,
        title: explanation.title,
        description: explanation.description,
        before,
        after,
        value: rationalStepText(evaluated.value, precision)
      });
    }
  }
  reduce(holder, 'node');
  return { steps, finalExpression: renderAst(holder.node, 0, '', precision) };
}

export class CalculatorEngine {
  evaluate(expression, { angleMode = 'DEG', precision = 12 } = {}) {
    const ast = new Parser(tokenize(expression), angleMode).parse();
    const result = evaluateNode(ast, angleMode).value;
    if (!(result instanceof Rational)) throw new CalculatorError('El motor devolvió un resultado inválido.', 'INTERNAL');
    const exponent = result.decimalExponent();
    const useScientific = result.n !== 0n && (exponent >= 16 || exponent < -6);
    const display = useScientific ? result.toScientific(precision + 1) : result.toDecimal(precision, true);
    const canonical = result.toExactDecimal() ?? result.toScientific(Math.max(precision + 1, 16));
    return {
      value: result,
      result: display,
      canonical,
      exact: result,
      isApproximate: !result.isTerminatingDecimal() || /\b(?:sin|cos|tan|asin|acos|atan|log|ln|exp|root|sqrt|cbrt)\s*\(/i.test(expression) || /\b(?:pi|e)\b/i.test(expression)
    };
  }

  explain(expression, { angleMode = 'DEG', precision = 12, maxSteps = 64 } = {}) {
    const ast = new Parser(tokenize(expression), angleMode).parse();
    const result = this.evaluate(expression, { angleMode, precision });
    const trace = collectArithmeticSteps(ast, angleMode, precision, Math.max(1, Math.min(64, maxSteps)));
    return {
      ...result,
      originalExpression: String(expression),
      steps: trace.steps,
      finalExpression: trace.finalExpression,
      hasIntermediateSteps: trace.steps.length > 0
    };
  }
}

export const calculatorLimits = Object.freeze({ maxExpressionLength: MAX_EXPRESSION_LENGTH, maxTokens: MAX_TOKENS, maxFactorial: 1000, maxPower: Number(MAX_POWER), maxDecimalDigits: MAX_DECIMAL_DIGITS, rootPrecision: ROOT_PRECISION });
