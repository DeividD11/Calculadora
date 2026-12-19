import { escapeHTML } from '../utils/format.js';

const field = (name, label, value, options = {}) => {
  const { help = '', type = 'text', inputMode = 'decimal', placeholder = '', required = false, maxLength = 80, step = 'any', autoCapitalize = 'off' } = options;
  const requiredText = required ? ' required aria-required="true"' : '';
  return `<label class="finance-field"><span>${escapeHTML(label)}</span><input type="${type}" inputmode="${escapeHTML(inputMode)}" autocapitalize="${escapeHTML(autoCapitalize)}" spellcheck="false" data-finance-input="${escapeHTML(name)}" value="${escapeHTML(value ?? '')}" placeholder="${escapeHTML(placeholder)}" maxlength="${maxLength}" step="${step}" autocomplete="off"${requiredText}><small>${escapeHTML(help)}</small></label>`;
};

const selectField = (name, label, value, options, help = '') => `<label class="finance-field"><span>${escapeHTML(label)}</span><select data-finance-input="${escapeHTML(name)}">${options.map(([optionValue, optionLabel]) => `<option value="${escapeHTML(optionValue)}" ${String(value) === optionValue ? 'selected' : ''}>${escapeHTML(optionLabel)}</option>`).join('')}</select>${help ? `<small>${escapeHTML(help)}</small>` : ''}</label>`;
const checkboxField = (name, label, checked, help = '') => `<label class="finance-checkbox"><input type="checkbox" data-finance-input="${escapeHTML(name)}" ${checked ? 'checked' : ''}><span><strong>${escapeHTML(label)}</strong>${help ? `<small>${escapeHTML(help)}</small>` : ''}</span></label>`;
const section = (title, content, description = '') => `<section class="finance-form-section"><div class="finance-form-section-heading"><h3>${escapeHTML(title)}</h3>${description ? `<p>${escapeHTML(description)}</p>` : ''}</div><div class="finance-field-grid">${content}</div></section>`;
const currency = (value) => field('currency', 'Moneda (código ISO)', value, { inputMode: 'text', autoCapitalize: 'characters', maxLength: 3, placeholder: 'COP', help: 'Código de tres letras. No se realiza conversión de divisas.' });
const optionCard = (index, values, kind) => {
  const prefix = `alt${index}.`;
  const name = field(`${prefix}name`, `Nombre de la opción ${index}`, values[`${prefix}name`], { inputMode: 'text', maxLength: 32, placeholder: `Opción ${index}` });
  if (kind === 'product') return `<section class="finance-option-card"><h4>Alternativa ${index}</h4>${name}${field(`${prefix}price`, 'Precio del paquete', values[`${prefix}price`], { required: true, placeholder: 'Ej. 25000' })}${field(`${prefix}contents`, 'Contenido del paquete', values[`${prefix}contents`], { required: true, placeholder: 'Ej. 500' })}${field(`${prefix}contentsUnit`, 'Unidad de contenido', values[`${prefix}contentsUnit`], { required: true, inputMode: 'text', maxLength: 18, placeholder: 'g, mL, piezas' })}${field(`${prefix}discount1`, 'Primer descuento (%)', values[`${prefix}discount1`])}${field(`${prefix}discount2`, 'Segundo descuento (%)', values[`${prefix}discount2`])}${field(`${prefix}taxRate`, 'Impuesto (%)', values[`${prefix}taxRate`])}${checkboxField(`${prefix}taxIncluded`, 'El precio ya incluye el impuesto', values[`${prefix}taxIncluded`])}</section>`;
  if (kind === 'loan') return `<section class="finance-option-card"><h4>Escenario ${index}</h4>${name}${field(`${prefix}rate`, 'Tasa anual nominal (%)', values[`${prefix}rate`], { required: true })}${field(`${prefix}months`, 'Plazo (meses)', values[`${prefix}months`], { required: true })}${field(`${prefix}extra`, 'Abono adicional mensual', values[`${prefix}extra`])}</section>`;
  return `<section class="finance-option-card"><h4>Escenario ${index}</h4>${name}${field(`${prefix}rate`, 'Tasa nominal anual (%)', values[`${prefix}rate`], { required: true })}${field(`${prefix}contribution`, 'Aporte mensual', values[`${prefix}contribution`], { required: true })}</section>`;
};

function formMarkup(toolId, values) {
  switch (toolId) {
    case 'final-price': return `${section('Datos de la compra', `${field('price', 'Precio por unidad', values.price, { required: true, placeholder: 'Ej. 150000' })}${field('quantity', 'Cantidad de unidades', values.quantity, { required: true })}${field('discount1', 'Primer descuento (%)', values.discount1)}${field('discount2', 'Segundo descuento (%)', values.discount2)}${field('taxRate', 'Impuesto aplicable (%)', values.taxRate, { help: 'Introduce la tasa que corresponda; no se presupone un impuesto legal.' })}${currency(values.currency)}`, 'Los descuentos se aplican consecutivamente y el impuesto se calcula después de los descuentos.')}${checkboxField('taxIncluded', 'El precio inicial ya incluye el impuesto', values.taxIncluded, 'Si está marcado, el impuesto se separa del precio en lugar de añadirse.')}`;
    case 'reverse-tax': return section('Precio con impuesto incluido', `${field('total', 'Precio final cobrado', values.total, { required: true, placeholder: 'Ej. 119000' })}${field('taxRate', 'Tasa de impuesto (%)', values.taxRate, { required: true, help: 'Tasa que ya está incluida en el total.' })}${field('quantity', 'Cantidad de unidades', values.quantity, { required: true })}${currency(values.currency)}`, 'Obtén la base antes de impuestos y la parte del impuesto incluida en el precio final.');
    case 'compare-prices': return `${section('Moneda de comparación', currency(values.currency), 'Completa dos o tres alternativas con la misma moneda y la misma unidad de contenido.')}<div class="finance-options-grid">${[1, 2, 3].map((index) => optionCard(index, values, 'product')).join('')}</div>`;
    case 'unit-price': return `${section('Precio y contenido', `${field('price', 'Precio por paquete', values.price, { required: true })}${field('packages', 'Cantidad de paquetes', values.packages, { required: true })}${field('contents', 'Contenido por paquete', values.contents, { required: true })}${field('contentUnit', 'Unidad de contenido', values.contentUnit, { inputMode: 'text', maxLength: 24, placeholder: 'g, kg, mL, L, piezas…' })}${currency(values.currency)}`, 'Indica la unidad de contenido para comparar productos de la misma magnitud.')}${section('Ajustes del precio', `${field('discount1', 'Primer descuento (%)', values.discount1)}${field('discount2', 'Segundo descuento (%)', values.discount2)}${field('taxRate', 'Impuesto aplicable (%)', values.taxRate)}`)}${checkboxField('taxIncluded', 'El precio inicial ya incluye el impuesto', values.taxIncluded)}`;
    case 'margin': return `${section('Costo y venta', `${field('cost', 'Costo por unidad', values.cost, { required: true })}${field('sale', 'Precio de venta por unidad', values.sale, { required: true })}${field('quantity', 'Unidades vendidas', values.quantity, { required: true })}${field('targetMargin', 'Margen objetivo (%) — opcional', values.targetMargin, { help: 'Calcula el precio sugerido para alcanzar ese margen. Debe ser menor de 100 %.' })}${currency(values.currency)}`, 'Margen y recargo sobre costo son porcentajes distintos; se mostrarán por separado.')}`;
    case 'percent-change': return section('Cambio porcentual', `${field('initial', 'Valor inicial', values.initial, { required: true })}${field('rate', 'Porcentaje de cambio (%)', values.rate, { required: true })}${selectField('direction', 'Tipo de cambio', values.direction, [['increase', 'Incremento'], ['decrease', 'Reducción']])}${currency(values.currency)}`);
    case 'loan-payment': return `${section('Condiciones del préstamo', `${field('principal', 'Capital solicitado', values.principal, { required: true })}${field('annualRate', 'Tasa anual nominal fija (%)', values.annualRate, { required: true })}${field('months', 'Plazo (meses)', values.months, { required: true, help: 'Entre 1 y 600 meses (50 años).' })}${field('extraPayment', 'Abono adicional mensual al capital', values.extraPayment, { help: 'Opcional. Se aplica después de la cuota regular.' })}${currency(values.currency)}`, 'La tasa se divide entre 12 y se calcula una cuota mensual constante.')}`;
    case 'loan-compare': return `${section('Capital común', currency(values.currency) + field('principal', 'Capital del préstamo', values.principal, { required: true }))}<div class="finance-options-grid">${[1, 2, 3].map((index) => optionCard(index, values, 'loan')).join('')}</div>`;
    case 'simple-interest': return section('Capital e interés simple', `${field('principal', 'Capital inicial', values.principal, { required: true })}${field('annualRate', 'Tasa anual simple (%)', values.annualRate, { required: true })}${field('years', 'Tiempo (años)', values.years, { required: true })}${currency(values.currency)}`, 'El interés se calcula siempre sobre el capital inicial; no se capitaliza.');
    case 'compound-savings': return section('Proyección de ahorro', `${field('principal', 'Capital inicial', values.principal, { required: true })}${field('annualRate', 'Tasa nominal anual fija (%)', values.annualRate, { required: true })}${field('months', 'Plazo (meses)', values.months, { required: true })}${field('contribution', 'Aporte mensual', values.contribution)}${selectField('timing', 'Momento del aporte mensual', values.timing, [['end', 'Al final del mes'], ['beginning', 'Al inicio del mes']])}${currency(values.currency)}`, 'Se asume capitalización mensual. Los aportes periódicos son constantes.');
    case 'savings-goal': return section('Meta y capacidad de ahorro', `${field('goal', 'Meta de ahorro', values.goal, { required: true })}${field('principal', 'Capital inicial', values.principal)}${field('annualRate', 'Tasa nominal anual (%)', values.annualRate)}${field('contribution', 'Aporte mensual', values.contribution, { required: true })}${currency(values.currency)}`, 'Calcula el primer mes en que el saldo proyectado alcanza o supera la meta.');
    case 'savings-compare': return `${section('Condiciones comunes', `${field('principal', 'Capital inicial', values.principal, { required: true })}${field('months', 'Plazo (meses)', values.months, { required: true })}${currency(values.currency)}`, 'Las tres alternativas utilizan el mismo capital inicial y plazo.') }<div class="finance-options-grid">${[1, 2, 3].map((index) => optionCard(index, values, 'savings')).join('')}</div>`;
    default: return '<p class="finance-empty-state">Selecciona una herramienta para comenzar.</p>';
  }
}

export class FinanceView {
  render(model) {
    this.renderAreas(model);
    this.renderTools(model);
    this.renderForm(model);
    this.renderResult(model);
  }

  renderAreas(model) {
    const container = document.querySelector('#finance-area-tabs');
    container.innerHTML = model.areas.map((area) => `<button type="button" class="finance-area-tab ${area.id === model.activeArea ? 'is-active' : ''}" data-finance-area="${escapeHTML(area.id)}" aria-pressed="${area.id === model.activeArea}"><strong>${escapeHTML(area.name)}</strong><small>${escapeHTML(area.description)}</small></button>`).join('');
  }

  renderTools(model) {
    const container = document.querySelector('#finance-tool-list');
    container.innerHTML = model.area.tools.map((tool) => `<button type="button" class="finance-tool-button ${tool.id === model.activeTool ? 'is-active' : ''}" data-finance-tool="${escapeHTML(tool.id)}" aria-pressed="${tool.id === model.activeTool}"><span class="finance-tool-icon" aria-hidden="true">${escapeHTML(tool.icon)}</span><span><strong>${escapeHTML(tool.name)}</strong><small>${escapeHTML(tool.description)}</small></span><span class="finance-tool-arrow" aria-hidden="true">›</span></button>`).join('');
  }

  renderForm(model) {
    const container = document.querySelector('#finance-form-container');
    container.innerHTML = `<div class="finance-workspace-heading"><div><span class="section-kicker">${escapeHTML(model.area.name.toLocaleUpperCase('es-CO'))}</span><h2>${escapeHTML(model.tool.name)}</h2><p>${escapeHTML(model.tool.description)}</p></div><span class="finance-local-label"><span class="status-dot"></span> Cálculo local</span></div><div class="finance-form-content">${formMarkup(model.activeTool, model.values)}</div><p class="finance-form-note">Los datos se calculan en este dispositivo. No se consultan tasas, impuestos ni cotizaciones externas.</p>`;
  }

  renderResult(model) {
    const container = document.querySelector('#finance-result');
    if (!model.result) {
      const message = model.error?.code === 'FINANCE_INVALID_NUMBER' || model.error?.code === 'FINANCE_INTEGER'
        ? 'Completa los campos obligatorios. Usa punto para miles (150.000) y coma para decimales (150.000,50).'
        : model.error?.message || 'Completa los campos para obtener el resultado.';
      container.innerHTML = `<div class="finance-result-empty"><span aria-hidden="true">∑</span><strong>Resultado de la herramienta</strong><p>${escapeHTML(message)}</p></div>`;
      return;
    }
    const data = model.result;
    const metrics = data.metrics.map((item) => `<article class="finance-metric ${item.emphasis ? 'is-emphasis' : ''}"><span>${escapeHTML(item.label)}</span><strong>${escapeHTML(item.value)}</strong>${item.note ? `<small>${escapeHTML(item.note)}</small>` : ''}</article>`).join('');
    const steps = data.steps.length ? `<section class="finance-explanation"><h3>Cómo se obtuvo el resultado</h3><ol>${data.steps.map((step) => `<li>${escapeHTML(step)}</li>`).join('')}</ol></section>` : '';
    const assumptions = data.assumptions.length ? `<section class="finance-assumptions"><h3>Supuestos y límites</h3><ul>${data.assumptions.map((item) => `<li>${escapeHTML(item)}</li>`).join('')}</ul></section>` : '';
    let table = '';
    if (data.table) {
      const tableRows = data.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHTML(cell)}</td>`).join('')}</tr>`).join('');
      table = `<details class="finance-table-details"><summary>Ver desglose completo (${data.table.rows.length} filas)</summary><div class="finance-table-scroll"><table><thead><tr>${data.table.headers.map((header) => `<th>${escapeHTML(header)}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table></div></details>`;
    }
    container.innerHTML = `<section class="finance-result-card"><div class="finance-result-heading"><div><span class="section-kicker">RESULTADO CALCULADO</span><h3>${escapeHTML(data.title)}</h3><p>${escapeHTML(data.summary)}</p></div><span class="finance-result-mark" aria-hidden="true">✓</span></div><div class="finance-metrics-grid">${metrics}</div>${steps}${table}${assumptions}<div class="finance-result-actions"><button type="button" class="button button-primary" data-finance-action="save">Guardar en historial</button></div></section>`;
  }
}
