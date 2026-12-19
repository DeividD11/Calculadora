import { CalculatorError, Rational } from './CalculatorEngine.js';

const MAX_DECIMAL_LENGTH = 80;
const MAX_TERM_MONTHS = 600;
const MAX_GOAL_MONTHS = 1200;
const roundMoney = (value) => Rational.from(value.toDecimal(2, false));
const asPercent = (value) => Rational.from(value).div(Rational.from(100));

function normalizeFinancialNumber(value) {
  let raw = String(value ?? '').trim().replace(/[\s\u00a0]/g, '');
  if (!raw) return raw;
  const sign = /^[+-]/.test(raw) ? raw[0] : '';
  let body = sign ? raw.slice(1) : raw;
  if (/[eE]/.test(body)) return raw.replace(',', '.');

  // Formato de entrada español: punto para miles y coma para decimales.
  if (body.includes(',') && body.includes('.')) {
    const parts = body.split(',');
    if (parts.length !== 2 || !/^\d{1,3}(?:\.\d{3})+$/.test(parts[0]) || (parts[1] && !/^\d+$/.test(parts[1]))) {
      return raw;
    }
    body = `${parts[0].replace(/\./g, '')}.${parts[1]}`;
    return `${sign}${body}`;
  }

  if (body.includes(',')) {
    if ((body.match(/,/g) || []).length > 1) {
      const groups = body.split(',');
      if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some((group) => !/^\d{3}$/.test(group))) return raw;
      return `${sign}${groups.join('')}`;
    }
    return `${sign}${body.replace(',', '.')}`;
  }

  if (body.includes('.')) {
    const parts = body.split('.');
    if (parts.length > 2) {
      if (!/^\d{1,3}$/.test(parts[0]) || parts.slice(1).some((part) => !/^\d{3}$/.test(part))) return raw;
      return `${sign}${parts.join('')}`;
    }
    if (parts.length === 2 && parts[0] !== '0' && /^\d{1,3}$/.test(parts[0]) && /^\d{3}$/.test(parts[1])) {
      return `${sign}${parts.join('')}`;
    }
  }
  return raw;
}

function parseRational(value, label, { min = null, max = null, allowZero = true } = {}) {
  const raw = normalizeFinancialNumber(value);
  if (!raw || raw.length > MAX_DECIMAL_LENGTH || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) {
    throw new CalculatorError(`Introduce un valor numérico válido para «${label}».`, 'FINANCE_INVALID_NUMBER');
  }
  const parsed = Rational.from(raw);
  if (!allowZero && parsed.n === 0n) throw new CalculatorError(`«${label}» debe ser mayor que cero.`, 'FINANCE_POSITIVE_REQUIRED');
  if (min !== null && parsed.n * Rational.from(min).d < Rational.from(min).n * parsed.d) throw new CalculatorError(`«${label}» no puede ser inferior a ${min}.`, 'FINANCE_RANGE');
  if (max !== null && parsed.n * Rational.from(max).d > Rational.from(max).n * parsed.d) throw new CalculatorError(`«${label}» no puede superar ${max}.`, 'FINANCE_RANGE');
  return parsed;
}

function parsePositiveInteger(value, label, { min = 1, max = 1_000_000 } = {}) {
  const text = normalizeFinancialNumber(value);
  if (!/^\d+$/.test(text)) throw new CalculatorError(`«${label}» debe ser un número entero.`, 'FINANCE_INTEGER');
  const number = Number(text);
  if (!Number.isSafeInteger(number) || number < min || number > max) throw new CalculatorError(`«${label}» debe estar entre ${min} y ${max}.`, 'FINANCE_RANGE');
  return number;
}

function parseNumber(value, label, { min = 0, max = 1_000_000_000_000, integer = false } = {}) {
  const text = normalizeFinancialNumber(value);
  if (!text || text.length > MAX_DECIMAL_LENGTH || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
    throw new CalculatorError(`Introduce un valor numérico válido para «${label}».`, 'FINANCE_INVALID_NUMBER');
  }
  const number = Number(text);
  if (!Number.isFinite(number) || number < min || number > max || (integer && !Number.isInteger(number))) {
    throw new CalculatorError(`«${label}» debe estar entre ${min} y ${max}${integer ? ' y ser entero' : ''}.`, 'FINANCE_RANGE');
  }
  return number;
}

function validateCurrency(value) {
  const currency = String(value || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) throw new CalculatorError('Indica un código de moneda ISO de tres letras, por ejemplo COP, USD o EUR.', 'FINANCE_CURRENCY');
  return currency;
}

function formatLocalized(value, decimals = 2, trim = false) {
  const rational = value instanceof Rational ? value : Rational.from(value);
  const raw = rational.toDecimal(decimals, trim);
  const [whole, fraction] = raw.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${grouped}${fraction === undefined ? '' : `,${fraction}`}`;
}

function money(value, currency, decimals = 2) {
  const safe = value instanceof Rational ? value : Rational.from(value);
  return `${currency} ${formatLocalized(safe, decimals, false)}`;
}

function moneyUnit(value, currency) {
  const safe = value instanceof Rational ? value : Rational.from(value);
  return `${currency} ${formatLocalized(safe, 6, true)}`;
}

function percent(value, decimals = 2) {
  return `${formatLocalized(value, decimals, true)} %`;
}

function metric(label, value, emphasis = false, note = '') {
  return { label, value: String(value), emphasis, note };
}

function result(toolId, title, currency, summary, metrics, steps = [], table = null, assumptions = []) {
  return {
    toolId,
    title,
    currency,
    summary,
    metrics,
    steps,
    table,
    assumptions,
    history: {
      summary,
      metrics: metrics.slice(0, 6).map(({ label, value }) => ({ label, value })),
    },
  };
}

function discountAmount(base, rate) {
  return roundMoney(base.mul(asPercent(rate)));
}

function taxBreakdown(amountAfterDiscount, rate, included) {
  if (included) {
    const totalFactor = Rational.from(1).add(asPercent(rate));
    const beforeTax = roundMoney(amountAfterDiscount.div(totalFactor));
    return { taxBase: beforeTax, tax: roundMoney(amountAfterDiscount.sub(beforeTax)), final: amountAfterDiscount };
  }
  const tax = discountAmount(amountAfterDiscount, rate);
  return { taxBase: amountAfterDiscount, tax, final: roundMoney(amountAfterDiscount.add(tax)) };
}

function calculatePrice({ price, discount1, discount2, taxRate, quantity, taxIncluded }, currency) {
  const unitPrice = parseRational(price, 'precio inicial', { min: '0', allowZero: false });
  const qty = parsePositiveInteger(quantity, 'cantidad');
  const firstRate = parseRational(discount1 || '0', 'primer descuento', { min: '0', max: '100' });
  const secondRate = parseRational(discount2 || '0', 'segundo descuento', { min: '0', max: '100' });
  const tax = parseRational(taxRate || '0', 'impuesto', { min: '0', max: '1000' });
  const originalSubtotal = roundMoney(unitPrice.mul(Rational.from(qty)));
  const firstDiscount = discountAmount(originalSubtotal, firstRate);
  const afterFirst = roundMoney(originalSubtotal.sub(firstDiscount));
  const secondDiscount = discountAmount(afterFirst, secondRate);
  const afterDiscounts = roundMoney(afterFirst.sub(secondDiscount));
  const taxResult = taxBreakdown(afterDiscounts, tax, Boolean(taxIncluded));
  const totalDiscount = roundMoney(firstDiscount.add(secondDiscount));
  const unitFinal = roundMoney(taxResult.final.div(Rational.from(qty)));
  const totalDiscountPercent = originalSubtotal.n === 0n ? Rational.from(0) : totalDiscount.mul(Rational.from(100)).div(originalSubtotal);
  return {
    originalSubtotal, firstDiscount, afterFirst, secondDiscount, afterDiscounts,
    taxBase: taxResult.taxBase, taxAmount: taxResult.tax, finalTotal: taxResult.final,
    unitFinal, totalDiscount, totalDiscountPercent, quantity: qty,
  };
}

function calculateLoan(principal, annualRate, months, extraPayment, currency, includeSchedule = true) {
  const monthlyRate = annualRate / 100 / 12;
  const basePayment = monthlyRate === 0
    ? principal / months
    : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
  if (!Number.isFinite(basePayment) || basePayment <= 0) throw new CalculatorError('No se pudo calcular una cuota válida con esos datos.', 'FINANCE_LOAN_PAYMENT');
  const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
  let balance = round(principal);
  let totalInterest = 0;
  let totalPaid = 0;
  let firstPayment = 0;
  let monthsElapsed = 0;
  const schedule = [];
  for (let month = 1; month <= months && balance > 0.005; month += 1) {
    const opening = balance;
    const interest = round(opening * monthlyRate);
    const scheduledPrincipal = Math.max(0, round(basePayment - interest));
    let extraPrincipal = Math.min(round(extraPayment), Math.max(0, round(opening - scheduledPrincipal)));
    // Ajusta los centavos residuales del último período para cerrar el saldo.
    if (month === months && round(scheduledPrincipal + extraPrincipal) < opening) {
      extraPrincipal = round(opening - scheduledPrincipal);
    }
    const principalPaid = Math.min(opening, round(scheduledPrincipal + extraPrincipal));
    const actualPayment = round(Math.min(opening + interest, interest + principalPaid));
    balance = round(Math.max(0, opening - principalPaid));
    totalInterest = round(totalInterest + interest);
    totalPaid = round(totalPaid + actualPayment);
    monthsElapsed = month;
    if (month === 1) firstPayment = actualPayment;
    if (includeSchedule) {
      schedule.push({
        month,
        opening: money(Rational.from(opening.toFixed(2)), currency),
        payment: money(Rational.from(actualPayment.toFixed(2)), currency),
        principal: money(Rational.from(principalPaid.toFixed(2)), currency),
        interest: money(Rational.from(interest.toFixed(2)), currency),
        extra: money(Rational.from(extraPrincipal.toFixed(2)), currency),
        balance: money(Rational.from(balance.toFixed(2)), currency),
      });
    }
  }
  if (balance > 0.005) throw new CalculatorError('El plazo no alcanza a amortizar el préstamo con los parámetros indicados.', 'FINANCE_NEGATIVE_AMORTIZATION');
  return {
    basePayment: round(basePayment),
    firstPayment,
    totalInterest,
    totalPaid,
    actualMonths: monthsElapsed,
    scheduledMonths: months,
    schedule,
  };
}

function futureValue(principal, monthlyContribution, monthlyRate, months, atBeginning = false) {
  if (months === 0) return principal;
  if (monthlyRate === 0) return principal + monthlyContribution * months;
  const growth = Math.pow(1 + monthlyRate, months);
  const contributionFactor = ((growth - 1) / monthlyRate) * (atBeginning ? (1 + monthlyRate) : 1);
  return principal * growth + monthlyContribution * contributionFactor;
}

export class FinanceService {
  calculate(toolId, values) {
    switch (toolId) {
      case 'final-price': return this.finalPrice(values);
      case 'reverse-tax': return this.reverseTax(values);
      case 'compare-prices': return this.comparePrices(values);
      case 'unit-price': return this.unitPrice(values);
      case 'margin': return this.margin(values);
      case 'percent-change': return this.percentChange(values);
      case 'loan-payment': return this.loanPayment(values);
      case 'loan-compare': return this.loanCompare(values);
      case 'simple-interest': return this.simpleInterest(values);
      case 'compound-savings': return this.compoundSavings(values);
      case 'savings-goal': return this.savingsGoal(values);
      case 'savings-compare': return this.savingsCompare(values);
      default: throw new CalculatorError('Selecciona una herramienta financiera válida.', 'FINANCE_TOOL');
    }
  }

  finalPrice(values) {
    const currency = validateCurrency(values.currency);
    const data = calculatePrice(values, currency);
    const metrics = [
      metric('Precio original', money(data.originalSubtotal, currency)),
      metric('Descuentos acumulados', money(data.totalDiscount, currency)),
      metric('Precio tras descuentos', money(data.afterDiscounts, currency)),
      ...(values.taxIncluded ? [metric('Base antes de impuestos', money(data.taxBase, currency))] : []),
      metric(values.taxIncluded ? 'Impuesto incluido' : 'Impuesto', money(data.taxAmount, currency)),
      metric('Total final', money(data.finalTotal, currency), true),
      metric('Precio final por unidad', money(data.unitFinal, currency)),
    ];
    const steps = [
      `Subtotal original: ${money(data.originalSubtotal, currency)} (${data.quantity} unidad(es)).`,
      `Primer descuento: ${money(data.firstDiscount, currency)}. Se aplica sobre el subtotal original.`,
      `Segundo descuento: ${money(data.secondDiscount, currency)}. Se aplica sobre el importe ya descontado, no sobre el precio inicial.`,
      values.taxIncluded ? `El precio indicado incluye el impuesto: la base antes de impuesto es ${money(data.taxBase, currency)}.` : `El impuesto configurable se calcula sobre ${money(data.taxBase, currency)}.`,
      `Total final: ${money(data.finalTotal, currency)}. Descuento efectivo acumulado: ${percent(data.totalDiscountPercent)}.`,
    ];
    return result('final-price', 'Precio final', currency, `Total final: ${money(data.finalTotal, currency)}`, metrics, steps, null, ['El impuesto solo refleja la tasa que introduzcas; no se presupone una tasa legal.', 'Los descuentos consecutivos se aplican uno después del otro.']);
  }

  reverseTax(values) {
    const currency = validateCurrency(values.currency);
    const total = parseRational(values.total, 'precio final con impuesto', { min: '0', allowZero: false });
    const rate = parseRational(values.taxRate, 'tasa de impuesto', { min: '0', max: '1000' });
    const quantity = parsePositiveInteger(values.quantity || '1', 'cantidad');
    const fullBeforeTax = roundMoney(total.div(Rational.from(1).add(asPercent(rate))));
    const tax = roundMoney(total.sub(fullBeforeTax));
    const metrics = [
      metric('Precio final con impuesto', money(total, currency)),
      metric('Precio antes de impuestos', money(fullBeforeTax, currency), true),
      metric('Impuesto incluido', money(tax, currency)),
      metric('Precio antes de impuestos por unidad', money(fullBeforeTax.div(Rational.from(quantity)), currency)),
    ];
    return result('reverse-tax', 'Precio antes de impuestos', currency, `Base antes de impuestos: ${money(fullBeforeTax, currency)}`, metrics, [
      `Precio final recibido: ${money(total, currency)}.`,
      `Base imponible = precio final ÷ (1 + ${percent(rate)}).`,
      `Impuesto incluido = precio final − base imponible = ${money(tax, currency)}.`,
    ], null, ['Se supone que el precio final ya incluye una única tasa porcentual indicada por ti.']);
  }

  comparePrices(values) {
    const currency = validateCurrency(values.currency);
    const selectedAlternatives = [1, 2, 3].filter((index) => String(values[`alt${index}.price`] ?? '').trim());
    if (selectedAlternatives.length < 2) throw new CalculatorError('Completa al menos dos alternativas para compararlas.', 'FINANCE_COMPARISON');
    const alternatives = selectedAlternatives.map((index) => {
      const prefix = `alt${index}.`;
      const label = String(values[`${prefix}name`] || `Opción ${index}`).trim().slice(0, 40) || `Opción ${index}`;
      const contents = parseRational(values[`${prefix}contents`], `contenido de ${label}`, { min: '0', allowZero: false });
      const contentsUnit = String(values[`${prefix}contentsUnit`] || '').trim().toLowerCase();
      if (!contentsUnit || contentsUnit.length > 18) throw new CalculatorError(`Indica la unidad de contenido de ${label}.`, 'FINANCE_CONTENT_UNIT');
      const calc = calculatePrice({
        price: values[`${prefix}price`], discount1: values[`${prefix}discount1`],
        discount2: values[`${prefix}discount2`], taxRate: values[`${prefix}taxRate`], quantity: '1',
        taxIncluded: values[`${prefix}taxIncluded`],
      }, currency);
      return { label, finalPrice: calc.finalTotal, unitPrice: calc.finalTotal.div(contents), contents, contentsUnit, quantity: calc.quantity };
    });
    if (new Set(alternatives.map((item) => item.contentsUnit)).size !== 1) throw new CalculatorError('Las alternativas deben utilizar la misma unidad de contenido (por ejemplo, g con g o mL con mL).', 'FINANCE_CONTENT_UNIT_MISMATCH');
    const lowestTotal = alternatives.reduce((best, current) => current.finalPrice.n * best.finalPrice.d < best.finalPrice.n * current.finalPrice.d ? current : best);
    const lowestUnit = alternatives.reduce((best, current) => current.unitPrice.n * best.unitPrice.d < best.unitPrice.n * current.unitPrice.d ? current : best);
    const metrics = [
      metric('Menor precio por paquete', `${lowestTotal.label}: ${money(lowestTotal.finalPrice, currency)}`, true),
      metric('Menor precio por unidad de contenido', `${lowestUnit.label}: ${moneyUnit(lowestUnit.unitPrice, currency)}`, true),
    ];
    const table = {
      headers: ['Alternativa', 'Precio final', 'Contenido', 'Precio por unidad'],
      rows: alternatives.map((item) => [item.label, money(item.finalPrice, currency), `${item.contents.toCanonical(8)} ${item.contentsUnit}`, moneyUnit(item.unitPrice, currency)]),
    };
    return result('compare-prices', 'Comparación de precios', currency, `Mejor precio unitario: ${lowestUnit.label} (${moneyUnit(lowestUnit.unitPrice, currency)})`, metrics, [
      `Se calcula el precio final de cada alternativa aplicando sus descuentos e impuesto configurado.`,
      `Después se divide el precio final de cada paquete entre su contenido para comparar el mismo tipo de unidad.`,
    ], table, ['Las tres alternativas deben utilizar la misma moneda y unidades de contenido comparables.', 'No se convierten monedas ni unidades de contenido automáticamente.']);
  }

  unitPrice(values) {
    const currency = validateCurrency(values.currency);
    const contents = parseRational(values.contents, 'contenido del paquete', { min: '0', allowZero: false });
    const calc = calculatePrice({
      price: values.price, discount1: values.discount1, discount2: values.discount2,
      taxRate: values.taxRate, quantity: values.packages || '1', taxIncluded: values.taxIncluded,
    }, currency);
    const perUnit = calc.finalTotal.div(contents.mul(Rational.from(calc.quantity)));
    const unitName = String(values.contentUnit || 'unidad').trim().slice(0, 24) || 'unidad';
    return result('unit-price', 'Precio por unidad', currency, `Precio por ${unitName}: ${moneyUnit(perUnit, currency)}`, [
      metric('Precio final de los paquetes', money(calc.finalTotal, currency)),
      metric('Contenido total', `${formatLocalized(contents.mul(Rational.from(calc.quantity)), 4, true)} ${unitName}`),
      metric(`Precio por ${unitName}`, moneyUnit(perUnit, currency), true),
    ], [
      `Se calcula el precio final de ${calc.quantity} paquete(s), incluidos los descuentos y el impuesto que configuraste.`,
      `Se divide el total entre el contenido total (${unitName}).`,
    ], null, ['Compara productos solo cuando la unidad de contenido sea equivalente (por ejemplo, gramos con gramos).']);
  }

  margin(values) {
    const currency = validateCurrency(values.currency);
    const cost = parseRational(values.cost, 'costo unitario', { min: '0', allowZero: false });
    const sale = parseRational(values.sale, 'precio de venta unitario', { min: '0', allowZero: false });
    const quantity = parsePositiveInteger(values.quantity || '1', 'cantidad');
    const targetText = String(values.targetMargin ?? '').trim();
    const profitUnit = roundMoney(sale.sub(cost));
    const totalProfit = roundMoney(profitUnit.mul(Rational.from(quantity)));
    const marginPercent = sale.n === 0n ? Rational.from(0) : profitUnit.mul(Rational.from(100)).div(sale);
    const markupPercent = cost.n === 0n ? null : profitUnit.mul(Rational.from(100)).div(cost);
    const metrics = [
      metric('Ganancia bruta por unidad', money(profitUnit, currency), true),
      metric('Ganancia bruta total', money(totalProfit, currency), true),
      metric('Margen sobre venta', percent(marginPercent)),
      metric('Recargo sobre costo (markup)', markupPercent === null ? 'No definido con costo cero' : percent(markupPercent)),
    ];
    const steps = [
      `Ganancia unitaria = precio de venta − costo = ${money(profitUnit, currency)}.`,
      `Margen = ganancia ÷ precio de venta = ${percent(marginPercent)}.`,
      markupPercent === null ? 'El recargo sobre costo no se define cuando el costo es cero.' : `Markup = ganancia ÷ costo = ${percent(markupPercent)}.`,
    ];
    if (targetText) {
      const target = parseRational(targetText, 'margen objetivo', { min: '0', max: '99.99' });
      const targetSale = cost.div(Rational.from(1).sub(asPercent(target)));
      metrics.push(metric('Precio de venta para el margen objetivo', money(targetSale, currency), true));
      steps.push(`Para obtener un margen del ${percent(target)}, el precio sería costo ÷ (1 − margen objetivo).`);
    }
    return result('margin', 'Margen de ganancia', currency, `Margen bruto sobre venta: ${percent(marginPercent)}`, metrics, steps, null, ['El margen calculado es bruto y no descuenta gastos indirectos, comisiones ni impuestos no introducidos.']);
  }

  percentChange(values) {
    const currency = validateCurrency(values.currency);
    const initial = parseRational(values.initial, 'valor inicial', { min: '0' });
    const rate = parseRational(values.rate, 'porcentaje', { min: '0', max: '1000000' });
    const direction = values.direction === 'decrease' ? 'decrease' : 'increase';
    if (direction === 'decrease' && rate.n * 1n > rate.d * 100n) throw new CalculatorError('Una reducción porcentual no puede superar el 100 %.', 'FINANCE_RANGE');
    const change = roundMoney(initial.mul(asPercent(rate)));
    const finalValue = roundMoney(direction === 'decrease' ? initial.sub(change) : initial.add(change));
    return result('percent-change', direction === 'decrease' ? 'Reducción porcentual' : 'Incremento porcentual', currency, `Nuevo valor: ${money(finalValue, currency)}`, [
      metric('Valor inicial', money(initial, currency)),
      metric(direction === 'decrease' ? 'Reducción' : 'Incremento', money(change, currency)),
      metric('Porcentaje aplicado', percent(rate)),
      metric('Nuevo valor', money(finalValue, currency), true),
    ], [
      `Cambio = valor inicial × porcentaje = ${money(change, currency)}.`,
      `Nuevo valor = valor inicial ${direction === 'decrease' ? '−' : '+'} cambio.`,
    ]);
  }

  loanPayment(values) {
    const currency = validateCurrency(values.currency);
    const principal = parseNumber(values.principal, 'capital del préstamo', { min: 0.01, max: 1e12 });
    const rate = parseNumber(values.annualRate, 'tasa anual nominal', { min: 0, max: 1000 });
    const months = parsePositiveInteger(values.months, 'plazo en meses', { min: 1, max: MAX_TERM_MONTHS });
    const extra = parseNumber(values.extraPayment || '0', 'abono adicional mensual', { min: 0, max: 1e12 });
    const baseline = calculateLoan(principal, rate, months, 0, currency, false);
    const plan = calculateLoan(principal, rate, months, extra, currency, true);
    const savedInterest = Math.max(0, Math.round((baseline.totalInterest - plan.totalInterest + Number.EPSILON) * 100) / 100);
    const metrics = [
      metric('Cuota mensual programada', money(Rational.from(baseline.basePayment.toFixed(2)), currency), true),
      metric('Primer pago estimado con extra', money(Rational.from(plan.firstPayment.toFixed(2)), currency)),
      metric('Interés total estimado', money(Rational.from(plan.totalInterest.toFixed(2)), currency)),
      metric('Total pagado', money(Rational.from(plan.totalPaid.toFixed(2)), currency), true),
      metric('Plazo efectivo', `${plan.actualMonths} meses${plan.actualMonths !== months ? ` (antes ${months})` : ''}`),
      metric('Interés ahorrado por abonos', money(Rational.from(savedInterest.toFixed(2)), currency)),
    ];
    const table = { headers: ['Mes', 'Saldo inicial', 'Cuota', 'Capital', 'Interés', 'Abono extra / ajuste', 'Saldo final'], rows: plan.schedule.map((row) => [String(row.month), row.opening, row.payment, row.principal, row.interest, row.extra, row.balance]) };
    return result('loan-payment', 'Cuota y amortización', currency, `Cuota base: ${money(Rational.from(baseline.basePayment.toFixed(2)), currency)} · ${plan.actualMonths} meses efectivos`, metrics, [
      `La cuota se estima con una tasa nominal anual fija de ${percent(Rational.from(rate))}, dividida entre 12.`,
      'La cuota base se calcula con el sistema de cuota constante (francés), con pagos mensuales vencidos.',
      extra > 0 ? `Se simula un abono adicional de ${money(Rational.from(extra.toFixed(2)), currency)} al capital en cada mes.` : 'No se han añadido pagos extraordinarios.',
      `La tabla redondea cada flujo mensual a dos decimales. El último pago se ajusta para cancelar el saldo exacto pendiente.`,
    ], table, ['Estimación matemática, no oferta de crédito. No incluye seguros, comisiones, cargos, mora, variaciones de tasa ni condiciones contractuales.', 'La tasa que se introduce es una tasa nominal anual fija, no una tasa legal ni una cotización vigente.']);
  }

  loanCompare(values) {
    const currency = validateCurrency(values.currency);
    const principal = parseNumber(values.principal, 'capital del préstamo', { min: 0.01, max: 1e12 });
    const selectedAlternatives = [1, 2, 3].filter((index) => String(values[`alt${index}.rate`] ?? '').trim() || String(values[`alt${index}.months`] ?? '').trim());
    if (selectedAlternatives.length < 2) throw new CalculatorError('Completa al menos dos escenarios de financiación.', 'FINANCE_COMPARISON');
    const rows = selectedAlternatives.map((index) => {
      const rate = parseNumber(values[`alt${index}.rate`], `tasa de la alternativa ${index}`, { min: 0, max: 1000 });
      const months = parsePositiveInteger(values[`alt${index}.months`], `plazo de la alternativa ${index}`, { min: 1, max: MAX_TERM_MONTHS });
      const extra = parseNumber(values[`alt${index}.extra`] || '0', `abono adicional de la alternativa ${index}`, { min: 0, max: 1e12 });
      const plan = calculateLoan(principal, rate, months, extra, currency, false);
      return { name: String(values[`alt${index}.name`] || `Opción ${index}`).trim().slice(0, 32) || `Opción ${index}`, rate, months, extra, plan };
    });
    const lowestInterest = rows.reduce((best, current) => current.plan.totalInterest < best.plan.totalInterest ? current : best);
    const table = { headers: ['Alternativa', 'Tasa anual', 'Plazo solicitado', 'Cuota base', 'Interés total', 'Total pagado', 'Plazo efectivo'], rows: rows.map((item) => [item.name, `${formatLocalized(Rational.from(item.rate), 2, true)} %`, `${item.months} meses`, money(Rational.from(item.plan.basePayment.toFixed(2)), currency), money(Rational.from(item.plan.totalInterest.toFixed(2)), currency), money(Rational.from(item.plan.totalPaid.toFixed(2)), currency), `${item.plan.actualMonths} meses`]) };
    return result('loan-compare', 'Comparación de financiación', currency, `Menor interés total: ${lowestInterest.name}`, [
      metric('Alternativa con menor interés', lowestInterest.name, true),
      metric('Interés total más bajo', money(Rational.from(lowestInterest.plan.totalInterest.toFixed(2)), currency), true),
      metric('Total pagado en esa alternativa', money(Rational.from(lowestInterest.plan.totalPaid.toFixed(2)), currency)),
    ], ['Las tres alternativas utilizan el mismo capital. Cada una puede tener su propia tasa, plazo y abono adicional mensual.', 'Compara el costo total y el plazo efectivo, no solo el valor de la cuota.'], table, ['Tasas fijas introducidas manualmente; no se consultan ofertas ni tasas vigentes de entidades financieras.']);
  }

  simpleInterest(values) {
    const currency = validateCurrency(values.currency);
    const principal = parseNumber(values.principal, 'capital inicial', { min: 0, max: 1e12 });
    const rate = parseNumber(values.annualRate, 'tasa anual simple', { min: 0, max: 1000 });
    const years = parseNumber(values.years, 'tiempo en años', { min: 0, max: 100 });
    const interest = principal * (rate / 100) * years;
    const final = principal + interest;
    return result('simple-interest', 'Interés simple', currency, `Capital final: ${money(Rational.from(final.toFixed(2)), currency)}`, [
      metric('Capital inicial', money(Rational.from(principal.toFixed(2)), currency)),
      metric('Interés generado', money(Rational.from(interest.toFixed(2)), currency)),
      metric('Capital final', money(Rational.from(final.toFixed(2)), currency), true),
    ], [`Interés = capital inicial × tasa anual × tiempo = ${money(Rational.from(interest.toFixed(2)), currency)}.`, 'El interés se calcula siempre sobre el capital inicial; no se capitaliza.'], null, ['La tasa se considera anual y constante durante todo el plazo.']);
  }

  compoundSavings(values) {
    const currency = validateCurrency(values.currency);
    const principal = parseNumber(values.principal, 'capital inicial', { min: 0, max: 1e12 });
    const rate = parseNumber(values.annualRate, 'tasa nominal anual', { min: 0, max: 1000 });
    const months = parsePositiveInteger(values.months, 'plazo en meses', { min: 1, max: MAX_GOAL_MONTHS });
    const contribution = parseNumber(values.contribution || '0', 'aporte mensual', { min: 0, max: 1e12 });
    const timing = values.timing === 'beginning';
    const monthlyRate = rate / 100 / 12;
    const final = futureValue(principal, contribution, monthlyRate, months, timing);
    if (!Number.isFinite(final)) throw new CalculatorError('La proyección supera el rango numérico admitido. Reduce la tasa o el plazo.', 'FINANCE_OVERFLOW');
    const deposits = principal + contribution * months;
    const interest = final - deposits;
    return result('compound-savings', 'Interés compuesto y aportes', currency, `Valor futuro estimado: ${money(Rational.from(final.toFixed(2)), currency)}`, [
      metric('Capital inicial', money(Rational.from(principal.toFixed(2)), currency)),
      metric('Aportes acumulados', money(Rational.from((contribution * months).toFixed(2)), currency)),
      metric('Intereses estimados', money(Rational.from(interest.toFixed(2)), currency)),
      metric('Valor futuro', money(Rational.from(final.toFixed(2)), currency), true),
    ], [
      `Tasa mensual utilizada: ${formatLocalized(Rational.from(monthlyRate.toFixed(10)), 6, true)} %.`,
      `Los aportes se consideran al ${timing ? 'inicio' : 'final'} de cada mes.`,
      'El interés se capitaliza mensualmente sobre el saldo acumulado.',
    ], null, ['Se asume tasa nominal anual fija, capitalización mensual y aportes periódicos constantes. No se descuentan comisiones, retenciones ni inflación.']);
  }

  savingsGoal(values) {
    const currency = validateCurrency(values.currency);
    const goal = parseNumber(values.goal, 'meta de ahorro', { min: 0.01, max: 1e12 });
    const principal = parseNumber(values.principal || '0', 'capital inicial', { min: 0, max: 1e12 });
    const contribution = parseNumber(values.contribution, 'aporte mensual', { min: 0, max: 1e12 });
    const rate = parseNumber(values.annualRate || '0', 'tasa nominal anual', { min: 0, max: 1000 });
    const monthlyRate = rate / 100 / 12;
    if (principal >= goal) return result('savings-goal', 'Tiempo para alcanzar una meta', currency, 'La meta ya se ha alcanzado.', [metric('Tiempo estimado', '0 meses', true), metric('Capital actual', money(Rational.from(principal.toFixed(2)), currency)), metric('Meta', money(Rational.from(goal.toFixed(2)), currency))], ['El capital inicial ya es igual o superior a la meta.']);
    if (contribution === 0 && monthlyRate === 0) throw new CalculatorError('Necesitas un aporte mensual o una tasa positiva para alcanzar la meta.', 'FINANCE_GOAL_UNREACHABLE');
    let balance = principal;
    let elapsed = 0;
    while (balance < goal && elapsed < MAX_GOAL_MONTHS) {
      balance = balance * (1 + monthlyRate) + contribution;
      if (!Number.isFinite(balance)) throw new CalculatorError('La proyección supera el rango numérico admitido. Reduce la tasa o la meta.', 'FINANCE_OVERFLOW');
      elapsed += 1;
    }
    if (balance < goal) throw new CalculatorError('La meta no se alcanza dentro del horizonte máximo de 1.200 meses con estos parámetros.', 'FINANCE_GOAL_HORIZON');
    const years = Math.floor(elapsed / 12);
    const months = elapsed % 12;
    const duration = years ? `${years} año(s)${months ? ` y ${months} mes(es)` : ''}` : `${months} mes(es)`;
    return result('savings-goal', 'Tiempo para alcanzar una meta', currency, `Tiempo estimado: ${duration}`, [
      metric('Tiempo estimado', duration, true),
      metric('Saldo al alcanzar la meta', money(Rational.from(balance.toFixed(2)), currency)),
      metric('Meta de ahorro', money(Rational.from(goal.toFixed(2)), currency)),
      metric('Aportes realizados', money(Rational.from((contribution * elapsed).toFixed(2)), currency)),
    ], [`Se proyecta mes a mes con una tasa nominal anual de ${formatLocalized(Rational.from(rate), 2, true)} %, dividida entre 12.`, 'El aporte mensual se realiza al final de cada mes.', `El primer mes en el que el saldo alcanza o supera la meta es el mes ${elapsed}.`], null, ['Es una proyección matemática. La rentabilidad no está garantizada y no considera impuestos, comisiones ni inflación.']);
  }

  savingsCompare(values) {
    const currency = validateCurrency(values.currency);
    const principal = parseNumber(values.principal, 'capital inicial', { min: 0, max: 1e12 });
    const months = parsePositiveInteger(values.months, 'plazo en meses', { min: 1, max: MAX_GOAL_MONTHS });
    const selectedAlternatives = [1, 2, 3].filter((index) => String(values[`alt${index}.rate`] ?? '').trim() || String(values[`alt${index}.contribution`] ?? '').trim());
    if (selectedAlternatives.length < 2) throw new CalculatorError('Completa al menos dos escenarios de ahorro.', 'FINANCE_COMPARISON');
    const rows = selectedAlternatives.map((index) => {
      const rate = parseNumber(values[`alt${index}.rate`], `tasa de la alternativa ${index}`, { min: 0, max: 1000 });
      const contribution = parseNumber(values[`alt${index}.contribution`], `aporte de la alternativa ${index}`, { min: 0, max: 1e12 });
      const monthlyRate = rate / 100 / 12;
      const final = futureValue(principal, contribution, monthlyRate, months, false);
      if (!Number.isFinite(final)) throw new CalculatorError('La proyección supera el rango numérico admitido. Reduce la tasa o el plazo.', 'FINANCE_OVERFLOW');
      const deposits = principal + contribution * months;
      return { name: String(values[`alt${index}.name`] || `Escenario ${index}`).trim().slice(0, 32) || `Escenario ${index}`, rate, contribution, final, interest: final - deposits, deposits };
    });
    const best = rows.reduce((winner, item) => item.final > winner.final ? item : winner);
    const table = { headers: ['Escenario', 'Tasa anual', 'Aporte mensual', 'Aportes + capital', 'Intereses', 'Valor futuro'], rows: rows.map((item) => [item.name, `${formatLocalized(Rational.from(item.rate), 2, true)} %`, money(Rational.from(item.contribution.toFixed(2)), currency), money(Rational.from(item.deposits.toFixed(2)), currency), money(Rational.from(item.interest.toFixed(2)), currency), money(Rational.from(item.final.toFixed(2)), currency)]) };
    return result('savings-compare', 'Comparación de escenarios de ahorro', currency, `Mayor valor futuro proyectado: ${best.name}`, [
      metric('Mayor valor futuro', best.name, true),
      metric('Monto proyectado', money(Rational.from(best.final.toFixed(2)), currency), true),
      metric('Plazo', `${months} meses`),
    ], ['Los tres escenarios parten del mismo capital y tienen el mismo plazo.', 'Cada escenario permite modificar la tasa nominal anual y el aporte mensual.', 'Los aportes se realizan al final de cada mes y se capitalizan mensualmente.'], table, ['Son proyecciones hipotéticas, no rendimientos garantizados ni recomendaciones de inversión.']);
  }
}

export const financeLimits = Object.freeze({ maxLoanMonths: MAX_TERM_MONTHS, maxGoalMonths: MAX_GOAL_MONTHS, maxDecimalLength: MAX_DECIMAL_LENGTH });
