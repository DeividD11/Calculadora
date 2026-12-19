import { FinanceService } from '../services/FinanceService.js';

export const FINANCE_AREAS = Object.freeze([
  { id: 'purchases', name: 'Compras y precios', description: 'Descuentos, impuestos, costos y comparación de productos.', tools: [
    { id: 'final-price', name: 'Precio final', description: 'Descuentos consecutivos, impuesto, cantidad y total.', icon: '％' },
    { id: 'reverse-tax', name: 'Precio antes de impuestos', description: 'Separa la base y el impuesto incluido.', icon: '−' },
    { id: 'compare-prices', name: 'Comparar precios', description: 'Compara hasta tres opciones por paquete y por unidad.', icon: '⇄' },
    { id: 'unit-price', name: 'Precio por unidad', description: 'Calcula cuánto cuesta cada gramo, litro o pieza.', icon: '÷' },
    { id: 'margin', name: 'Margen de ganancia', description: 'Distingue margen bruto y recargo sobre costo.', icon: '↗' },
    { id: 'percent-change', name: 'Incremento o reducción', description: 'Proyecta un cambio porcentual sobre un valor.', icon: '±' },
  ] },
  { id: 'loans', name: 'Préstamos y financiación', description: 'Cuotas, costo total y escenarios de amortización.', tools: [
    { id: 'loan-payment', name: 'Cuota y amortización', description: 'Estima cuota, intereses, abonos y tabla mensual.', icon: '▤' },
    { id: 'loan-compare', name: 'Comparar financiación', description: 'Compara hasta tres tasas, plazos y abonos.', icon: '⇄' },
  ] },
  { id: 'savings', name: 'Ahorro y crecimiento', description: 'Intereses, aportes periódicos y metas de ahorro.', tools: [
    { id: 'simple-interest', name: 'Interés simple', description: 'Calcula rendimiento sin capitalización.', icon: '＋' },
    { id: 'compound-savings', name: 'Interés compuesto', description: 'Proyecta capital y aportes mensuales.', icon: '∿' },
    { id: 'savings-goal', name: 'Meta de ahorro', description: 'Estima cuánto tiempo tomaría alcanzar una meta.', icon: '◎' },
    { id: 'savings-compare', name: 'Comparar escenarios', description: 'Compara tres combinaciones de tasa y aporte.', icon: '▥' },
  ] },
]);

const DEFAULTS = Object.freeze({
  'final-price': { currency: 'COP', price: '', discount1: '0', discount2: '0', taxRate: '0', quantity: '1', taxIncluded: false },
  'reverse-tax': { currency: 'COP', total: '', taxRate: '', quantity: '1' },
  'compare-prices': { currency: 'COP', 'alt1.name': 'Opción A', 'alt1.price': '', 'alt1.contents': '1', 'alt1.contentsUnit': 'unidad', 'alt1.discount1': '0', 'alt1.discount2': '0', 'alt1.taxRate': '0', 'alt1.taxIncluded': false, 'alt2.name': 'Opción B', 'alt2.price': '', 'alt2.contents': '1', 'alt2.contentsUnit': 'unidad', 'alt2.discount1': '0', 'alt2.discount2': '0', 'alt2.taxRate': '0', 'alt2.taxIncluded': false, 'alt3.name': 'Opción C', 'alt3.price': '', 'alt3.contents': '1', 'alt3.contentsUnit': 'unidad', 'alt3.discount1': '0', 'alt3.discount2': '0', 'alt3.taxRate': '0', 'alt3.taxIncluded': false },
  'unit-price': { currency: 'COP', price: '', contents: '', contentUnit: 'unidad', packages: '1', discount1: '0', discount2: '0', taxRate: '0', taxIncluded: false },
  margin: { currency: 'COP', cost: '', sale: '', quantity: '1', targetMargin: '' },
  'percent-change': { currency: 'COP', initial: '', rate: '', direction: 'increase' },
  'loan-payment': { currency: 'COP', principal: '', annualRate: '', months: '', extraPayment: '0' },
  'loan-compare': { currency: 'COP', principal: '', 'alt1.name': 'Plazo corto', 'alt1.rate': '', 'alt1.months': '', 'alt1.extra': '0', 'alt2.name': 'Plazo medio', 'alt2.rate': '', 'alt2.months': '', 'alt2.extra': '0', 'alt3.name': 'Plazo largo', 'alt3.rate': '', 'alt3.months': '', 'alt3.extra': '0' },
  'simple-interest': { currency: 'COP', principal: '', annualRate: '', years: '' },
  'compound-savings': { currency: 'COP', principal: '', annualRate: '', months: '', contribution: '0', timing: 'end' },
  'savings-goal': { currency: 'COP', goal: '', principal: '0', annualRate: '0', contribution: '' },
  'savings-compare': { currency: 'COP', principal: '', months: '', 'alt1.name': 'Conservador', 'alt1.rate': '', 'alt1.contribution': '', 'alt2.name': 'Intermedio', 'alt2.rate': '', 'alt2.contribution': '', 'alt3.name': 'Mayor aporte', 'alt3.rate': '', 'alt3.contribution': '' },
});

const TOOL_AREA = new Map(FINANCE_AREAS.flatMap((area) => area.tools.map((tool) => [tool.id, area.id])));

export class FinanceModel {
  constructor(service = new FinanceService()) {
    this.service = service;
    this.activeArea = 'purchases';
    this.activeTool = 'final-price';
    this.valuesByTool = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, { ...value }]));
    this.result = null;
    this.error = null;
    this.calculate();
  }

  get areas() { return FINANCE_AREAS; }
  get area() { return FINANCE_AREAS.find((item) => item.id === this.activeArea); }
  get tool() { return this.area?.tools.find((item) => item.id === this.activeTool) || null; }
  get values() { return this.valuesByTool[this.activeTool]; }

  setArea(areaId) {
    const area = FINANCE_AREAS.find((item) => item.id === areaId);
    if (!area) return false;
    this.activeArea = area.id;
    if (!area.tools.some((item) => item.id === this.activeTool)) this.activeTool = area.tools[0].id;
    this.calculate();
    return true;
  }

  setTool(toolId) {
    if (!TOOL_AREA.has(toolId)) return false;
    this.activeTool = toolId;
    this.activeArea = TOOL_AREA.get(toolId);
    this.calculate();
    return true;
  }

  setInput(name, value) {
    if (!this.values || !Object.prototype.hasOwnProperty.call(this.values, name)) return false;
    const input = this.values[name];
    this.values[name] = typeof input === 'boolean' ? Boolean(value) : String(value ?? '');
    this.calculate();
    return true;
  }

  calculate() {
    try {
      this.result = this.service.calculate(this.activeTool, this.values);
      this.error = null;
      return this.result;
    } catch (error) {
      this.result = null;
      this.error = error;
      return null;
    }
  }

  loadRecord(record) {
    const finance = record?.finance;
    if (!finance?.toolId || !TOOL_AREA.has(finance.toolId) || !finance.inputs || typeof finance.inputs !== 'object') return false;
    this.setTool(finance.toolId);
    const defaults = this.valuesByTool[finance.toolId];
    this.valuesByTool[finance.toolId] = { ...defaults };
    for (const [key, value] of Object.entries(finance.inputs)) {
      if (Object.prototype.hasOwnProperty.call(defaults, key)) this.valuesByTool[finance.toolId][key] = typeof defaults[key] === 'boolean' ? Boolean(value) : String(value ?? '');
    }
    this.calculate();
    return Boolean(this.result);
  }

  toHistoryMetadata() {
    if (!this.result) return null;
    return {
      schemaVersion: 1,
      toolId: this.activeTool,
      title: this.result.title,
      currency: this.result.currency,
      inputs: { ...this.values },
      snapshot: this.result.history,
    };
  }
}
