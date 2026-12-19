import { escapeHTML, formatTimestamp } from '../utils/format.js';

const number = (value, digits = 8) => value === null || value === undefined || !Number.isFinite(value)
  ? '—'
  : new Intl.NumberFormat('es-CO', { maximumSignificantDigits: digits, useGrouping: true }).format(value);

export class StatisticsView {
  constructor() {
    this.result = document.querySelector('#statistics-result');
    this.histogramCanvas = null;
    this.regressionCanvas = null;
    this.frequencyData = null;
    this.regressionData = null;
    window.addEventListener('resize', () => {
      if (this.histogramCanvas?.clientWidth > 1 && this.frequencyData) this.drawHistogram(this.frequencyData);
      if (this.regressionCanvas?.clientWidth > 1 && this.regressionData) this.drawRegression(this.regressionData);
    });
  }

  setTab(tab) {
    document.querySelectorAll('[data-statistics-tab]').forEach((button) => {
      const selected = button.dataset.statisticsTab === tab;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('[data-statistics-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.statisticsPanel !== tab;
    });
  }

  showError(message) {
    this.result.innerHTML = `<div class="statistics-error"><strong>No se pudo completar el análisis.</strong><p>${escapeHTML(message)}</p></div>`;
  }

  clearResult() {
    this.result.innerHTML = '<div class="view-empty-state"><span aria-hidden="true">σ</span><strong>Aún no hay resultados</strong><p>Introduce un conjunto de datos y ejecuta un análisis para mostrar los indicadores, gráficos o comparaciones aquí.</p></div>';
    this.histogramCanvas = null; this.regressionCanvas = null;
    this.frequencyData = null; this.regressionData = null;
  }

  renderDescriptive(result) {
    this.histogramCanvas = null; this.regressionCanvas = null;
    this.frequencyData = null; this.regressionData = null;
    const metrics = [
      ['Cantidad', result.count], ['Suma', number(result.sum)], ['Media', number(result.mean)],
      ['Mediana', number(result.median)], ['Moda', result.modes.length ? result.modes.map((value) => number(value)).join(', ') : 'Sin moda'],
      ['Mínimo', number(result.minimum)], ['Máximo', number(result.maximum)], ['Rango', number(result.range)],
      [result.varianceMode === 'sample' ? 'Varianza muestral' : 'Varianza poblacional', number(result.variance)],
      ['Desviación estándar', number(result.standardDeviation)], ['Rango intercuartílico', number(result.interquartileRange)],
    ];
    const percentiles = result.percentiles.map((item) => `<tr><th scope="row">P${item.percentile}</th><td>${number(item.value)}</td></tr>`).join('');
    this.result.innerHTML = `
      <section class="statistics-result-card">
        <div class="statistics-result-heading"><div><span class="section-kicker">RESUMEN DESCRIPTIVO</span><h2>${result.count.toLocaleString('es-CO')} observaciones</h2></div><span class="statistics-result-tag">${result.varianceMode === 'sample' ? 'Muestra' : 'Población'}</span></div>
        <div class="statistics-metric-grid">${metrics.map(([label, value]) => `<div class="statistics-metric"><span>${escapeHTML(label)}</span><strong>${escapeHTML(String(value))}</strong></div>`).join('')}</div>
        <div class="statistics-detail-grid">
          <section><h3>Cuartiles</h3><div class="statistics-quartiles"><div><span>Q1</span><strong>${number(result.quartiles.q1)}</strong></div><div><span>Q2</span><strong>${number(result.quartiles.q2)}</strong></div><div><span>Q3</span><strong>${number(result.quartiles.q3)}</strong></div></div></section>
          <section><h3>Percentiles</h3><div class="statistics-table-scroll"><table class="statistics-table"><thead><tr><th>Percentil</th><th>Valor</th></tr></thead><tbody>${percentiles}</tbody></table></div></section>
        </div>
        <p class="statistics-method-note">Cuartiles y percentiles calculados mediante interpolación lineal tipo 7. La desviación estándar utiliza ${result.varianceMode === 'sample' ? 'n − 1 (muestra)' : 'n (población)'}.</p>
      </section>`;
  }

  renderFrequency(result) {
    this.regressionCanvas = null; this.regressionData = null;
    const rows = result.rows.map((row) => `<tr><th scope="row">${escapeHTML(row.label ?? number(row.center))}</th><td>${row.frequency}</td><td>${number(row.relative * 100, 6)}%</td><td>${row.cumulative}</td></tr>`).join('');
    this.result.innerHTML = `
      <section class="statistics-result-card">
        <div class="statistics-result-heading"><div><span class="section-kicker">DISTRIBUCIÓN DE FRECUENCIAS</span><h2>${result.count.toLocaleString('es-CO')} datos · ${result.rows.length} ${result.kind === 'histogram' ? 'intervalos' : 'valores distintos'}</h2></div><span class="statistics-result-tag">${result.kind === 'histogram' ? 'Histograma' : 'Discreta'}</span></div>
        <div class="statistics-chart-wrap"><canvas id="statistics-histogram" role="img" aria-label="Histograma de frecuencias del conjunto de datos"></canvas></div>
        <div class="statistics-table-scroll"><table class="statistics-table"><thead><tr><th>${result.kind === 'histogram' ? 'Intervalo' : 'Valor'}</th><th>Frecuencia</th><th>Relativa</th><th>Acumulada</th></tr></thead><tbody>${rows}</tbody></table></div>
      </section>`;
    this.histogramCanvas = document.querySelector('#statistics-histogram');
    this.frequencyData = result;
    this.drawHistogram(result);
  }

  renderRegression(result) {
    this.histogramCanvas = null; this.frequencyData = null;
    const metrics = [
      ['Pendiente (m)', number(result.slope)], ['Intercepto (b)', number(result.intercept)],
      ['Correlación (r)', number(result.correlation)], ['Coeficiente R²', number(result.rSquared)],
      ['Error estándar', number(result.standardError)], ['Pares', result.count],
    ];
    const rows = result.points.slice(0, 80).map((point, index) => `<tr><th scope="row">${index + 1}</th><td>${number(point.x)}</td><td>${number(point.y)}</td><td>${number(point.predicted)}</td><td>${number(point.residual)}</td></tr>`).join('');
    this.result.innerHTML = `
      <section class="statistics-result-card">
        <div class="statistics-result-heading"><div><span class="section-kicker">REGRESIÓN LINEAL SIMPLE</span><h2>ŷ = ${number(result.intercept)} ${result.slope < 0 ? '−' : '+'} ${number(Math.abs(result.slope))}x</h2></div><span class="statistics-result-tag">Mínimos cuadrados</span></div>
        <div class="statistics-chart-wrap"><canvas id="statistics-regression" role="img" aria-label="Diagrama de dispersión y recta de regresión"></canvas></div>
        <div class="statistics-metric-grid statistics-metric-grid-compact">${metrics.map(([label, value]) => `<div class="statistics-metric"><span>${escapeHTML(label)}</span><strong>${escapeHTML(String(value))}</strong></div>`).join('')}</div>
        <details class="statistics-details"><summary>Tabla de datos, predicciones y residuos (${result.count})</summary><div class="statistics-table-scroll"><table class="statistics-table"><thead><tr><th>#</th><th>X</th><th>Y</th><th>Ŷ</th><th>Residuo</th></tr></thead><tbody>${rows}</tbody></table>${result.count > 80 ? '<p class="statistics-method-note">Se muestran los primeros 80 pares. El cálculo utiliza todos los datos.</p>' : ''}</div></details>
        <p class="statistics-method-note">Recta estimada por mínimos cuadrados ordinarios. r mide la asociación lineal, no implica causalidad.</p>
      </section>`;
    this.regressionCanvas = document.querySelector('#statistics-regression');
    this.regressionData = result;
    this.drawRegression(result);
  }

  renderComparison(result) {
    this.histogramCanvas = null; this.regressionCanvas = null;
    this.frequencyData = null; this.regressionData = null;
    const metrics = [
      ['Cantidad', 'count', (value) => String(value)], ['Media', 'mean', number], ['Mediana', 'median', number],
      ['Desviación estándar', 'standardDeviation', number], ['Mínimo', 'minimum', number], ['Máximo', 'maximum', number], ['Rango', 'range', number],
    ];
    const rows = metrics.map(([label, key, formatter]) => `<tr><th scope="row">${escapeHTML(label)}</th><td>${escapeHTML(formatter(result.first[key]))}</td><td>${escapeHTML(formatter(result.second[key]))}</td><td>${escapeHTML(formatter(result.differences[key] ?? null))}</td></tr>`).join('');
    this.result.innerHTML = `<section class="statistics-result-card"><div class="statistics-result-heading"><div><span class="section-kicker">COMPARACIÓN DE CONJUNTOS</span><h2>Conjunto A frente a conjunto B</h2></div><span class="statistics-result-tag">${result.first.varianceMode === 'sample' ? 'Muestral' : 'Poblacional'}</span></div><div class="statistics-table-scroll"><table class="statistics-table statistics-comparison-table"><thead><tr><th>Indicador</th><th>Conjunto A</th><th>Conjunto B</th><th>B − A</th></tr></thead><tbody>${rows}</tbody></table></div><p class="statistics-method-note">La diferencia se calcula como conjunto B menos conjunto A. Para una comparación inferencial se requiere seleccionar y justificar una prueba estadística apropiada.</p></section>`;
  }

  renderSaved(items = []) {
    const container = document.querySelector('#saved-analyses-list');
    const count = document.querySelector('#statistics-saved-count');
    if (count) count.textContent = String(items.length);
    if (!container) return;
    if (!items.length) {
      container.innerHTML = '<div class="statistics-empty-saved"><strong>Aún no guardas conjuntos</strong><p>Conserva los datos y vuelve a ejecutar el análisis más adelante.</p></div>';
      return;
    }
    container.innerHTML = items.map((item) => `<article class="statistics-saved-item"><div class="statistics-saved-copy"><strong>${escapeHTML(item.name)}</strong><span>${escapeHTML(item.description || item.analysisTypeLabel || item.analysisType)} · ${escapeHTML(formatTimestamp(item.updatedAt || item.createdAt))}</span><small>${escapeHTML(item.analysisTypeLabel || item.analysisType)}</small></div><div class="statistics-saved-actions"><button class="small-icon-button" type="button" data-analysis-action="open" data-id="${escapeHTML(item.id)}" aria-label="Abrir ${escapeHTML(item.name)}" title="Abrir">↗</button><button class="small-icon-button" type="button" data-analysis-action="delete" data-id="${escapeHTML(item.id)}" aria-label="Eliminar ${escapeHTML(item.name)}" title="Eliminar">×</button></div></article>`).join('');
  }

  drawHistogram(result) {
    const canvas = this.histogramCanvas;
    if (!canvas) return;
    const { context, width, height } = this.prepareCanvas(canvas);
    if (!context) return;
    this.drawGrid(context, width, height, Math.max(...result.rows.map((row) => row.frequency), 1));
    const max = Math.max(...result.rows.map((row) => row.frequency), 1);
    const left = 42, right = width - 12, top = 16, bottom = height - 34;
    const plotWidth = right - left, plotHeight = bottom - top;
    const gap = result.kind === 'discrete' ? Math.min(12, plotWidth / (result.rows.length * 4)) : 2;
    const barWidth = plotWidth / result.rows.length;
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#3859b7';
    result.rows.forEach((row, index) => {
      const barHeight = row.frequency / max * plotHeight;
      const x = left + index * barWidth + gap / 2;
      context.fillRect(x, bottom - barHeight, Math.max(1, barWidth - gap), barHeight);
    });
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#8791a2';
    context.font = '10px system-ui, sans-serif';
    context.textAlign = 'center';
    const labels = result.rows.length <= 10 ? result.rows.map((row) => row.label ?? number(row.center, 4)) : [result.rows[0].label ?? number(result.rows[0].from, 4), result.rows[Math.floor(result.rows.length / 2)].label ?? number(result.rows[Math.floor(result.rows.length / 2)].center, 4), result.rows.at(-1).label ?? number(result.rows.at(-1).to, 4)];
    if (result.rows.length <= 10) result.rows.forEach((row, index) => context.fillText(String(row.label ?? number(row.center, 4)).slice(0, 14), left + index * barWidth + barWidth / 2, height - 17));
    else labels.forEach((label, index) => context.fillText(String(label).slice(0, 20), left + index * plotWidth / 2, height - 17));
    context.textAlign = 'left';
    context.fillText('Frecuencia', 8, 12);
  }

  drawRegression(result) {
    const canvas = this.regressionCanvas;
    if (!canvas) return;
    const { context, width, height } = this.prepareCanvas(canvas);
    if (!context) return;
    const xs = result.points.map((point) => point.x);
    const ys = result.points.map((point) => point.y);
    const xMin = Math.min(...xs, result.line[0].x), xMax = Math.max(...xs, result.line[1].x);
    const yMin = Math.min(...ys, result.line[0].y), yMax = Math.max(...ys, result.line[1].y);
    const xPad = (xMax - xMin || 1) * 0.08, yPad = (yMax - yMin || 1) * 0.12;
    const bounds = { xMin: xMin - xPad, xMax: xMax + xPad, yMin: yMin - yPad, yMax: yMax + yPad };
    this.drawGrid(context, width, height, null);
    const left = 46, right = width - 15, top = 16, bottom = height - 32;
    const px = (x) => left + (x - bounds.xMin) / (bounds.xMax - bounds.xMin) * (right - left);
    const py = (y) => bottom - (y - bounds.yMin) / (bounds.yMax - bounds.yMin) * (bottom - top);
    context.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--success').trim() || '#21845f';
    context.lineWidth = 2.4;
    context.beginPath(); context.moveTo(px(result.line[0].x), py(result.line[0].y)); context.lineTo(px(result.line[1].x), py(result.line[1].y)); context.stroke();
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#3859b7';
    for (const point of result.points) {
      context.beginPath(); context.arc(px(point.x), py(point.y), 3.4, 0, Math.PI * 2); context.fill();
    }
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#8791a2';
    context.font = '10px system-ui, sans-serif'; context.fillText('Y', 8, 12); context.fillText('X', width - 18, height - 8);
  }

  prepareCanvas(canvas) {
    if (!canvas) return {};
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(220, canvas.clientHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const surface = getComputedStyle(document.documentElement).getPropertyValue('--surface-raised').trim() || '#f7f8fb';
    context.fillStyle = surface; context.fillRect(0, 0, width, height);
    return { context, width, height };
  }

  drawGrid(context, width, height, maxValue) {
    const line = getComputedStyle(document.documentElement).getPropertyValue('--line').trim() || '#e7eaf0';
    const muted = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#8791a2';
    const left = 42, right = width - 12, top = 16, bottom = height - 34;
    context.strokeStyle = line; context.lineWidth = 1; context.fillStyle = muted;
    context.font = '9px system-ui, sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = top + (bottom - top) * i / 4;
      context.beginPath(); context.moveTo(left, y); context.lineTo(right, y); context.stroke();
      if (maxValue !== null) context.fillText(String(Math.round(maxValue * (4 - i) / 4)), 5, y + 3);
    }
  }
}
