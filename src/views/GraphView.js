import { escapeHTML } from '../utils/format.js';

const SERIES_COLORS = ['#4367c7', '#24946d', '#bd8737'];
const pretty = (value) => Number.isFinite(value) ? Number(value.toPrecision(6)).toString() : '—';

export class GraphView {
  constructor() {
    this.canvas = document.querySelector('#graph-canvas');
    this.context = this.canvas?.getContext('2d') || null;
    this.result = null;
    this.viewport = null;
    this.cursor = null;
    this.dragState = null;
    this.onViewportChange = null;
    this.resizeObserver = typeof ResizeObserver === 'function' && this.canvas
      ? new ResizeObserver(() => this.draw()) : null;
    this.resizeObserver?.observe(this.canvas);
  }

  bindInteractions({ onViewportChange }) {
    this.onViewportChange = onViewportChange;
    if (!this.canvas) return;
    this.canvas.addEventListener('pointerdown', (event) => {
      if (!this.result || !this.viewport) return;
      this.dragState = { pointerId: event.pointerId, x: event.offsetX, y: event.offsetY, viewport: { ...this.viewport } };
      this.canvas.setPointerCapture?.(event.pointerId);
      this.canvas.classList.add('is-dragging');
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (this.dragState && this.dragState.pointerId === event.pointerId) {
        const rect = this.canvas.getBoundingClientRect();
        const dx = event.offsetX - this.dragState.x;
        const dy = event.offsetY - this.dragState.y;
        const start = this.dragState.viewport;
        const xShift = -(dx / Math.max(1, rect.width)) * (start.xMax - start.xMin);
        const yShift = (dy / Math.max(1, rect.height)) * (start.yMax - start.yMin);
        this.viewport = {
          ...start,
          xMin: start.xMin + xShift,
          xMax: start.xMax + xShift,
          yMin: start.yMin + yShift,
          yMax: start.yMax + yShift,
          autoY: false,
        };
        this.renderAxisInputs();
        this.draw();
      } else {
        const rect = this.canvas.getBoundingClientRect();
        this.cursor = { x: event.offsetX, y: event.offsetY, width: rect.width, height: rect.height };
        this.renderCoordinateReadout();
        this.draw();
      }
    });
    const finish = (event) => {
      if (!this.dragState) return;
      const moved = this.dragState.pointerId === event.pointerId;
      this.dragState = null;
      this.canvas.classList.remove('is-dragging');
      if (moved) this.onViewportChange?.({ ...this.viewport }, { commit: true });
      if (this.cursor) this.draw();
    };
    this.canvas.addEventListener('pointerup', finish);
    this.canvas.addEventListener('pointercancel', finish);
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.dragState) { this.cursor = null; this.renderCoordinateReadout(); this.draw(); }
    });
    this.canvas.addEventListener('wheel', (event) => {
      if (!this.viewport || !this.canvas.clientWidth || !this.canvas.clientHeight) return;
      event.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const xAnchor = this.viewport.xMin + px * (this.viewport.xMax - this.viewport.xMin);
      const yAnchor = this.viewport.yMax - py * (this.viewport.yMax - this.viewport.yMin);
      const factor = event.deltaY < 0 ? 0.84 : 1.19;
      const next = {
        ...this.viewport,
        xMin: xAnchor + (this.viewport.xMin - xAnchor) * factor,
        xMax: xAnchor + (this.viewport.xMax - xAnchor) * factor,
        yMin: yAnchor + (this.viewport.yMin - yAnchor) * factor,
        yMax: yAnchor + (this.viewport.yMax - yAnchor) * factor,
        autoY: false,
      };
      this.onViewportChange?.(next, { live: false });
    }, { passive: false });
  }

  render(result, savedGraphs = []) {
    this.result = result || null;
    this.viewport = result?.viewport ? { ...result.viewport } : null;
    this.cursor = null;
    this.dragState = null;
    this.renderAxisInputs();
    this.renderAnalysis();
    this.renderTable();
    this.renderSaved(savedGraphs);
    document.querySelector('#graph-canvas-empty')?.toggleAttribute('hidden', Boolean(this.result));
    document.querySelector('#graph-chart-panel')?.classList.toggle('has-graph', Boolean(this.result));
    if (this.result) this.draw(); else this.clearCanvas();
    this.renderCoordinateReadout();
  }

  clearCanvas() {
    if (!this.canvas || !this.context) return;
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.context.clearRect(0, 0, width, height);
  }

  renderAxisInputs() {
    if (!this.viewport) return;
    const values = { 'graph-x-min': this.viewport.xMin, 'graph-x-max': this.viewport.xMax, 'graph-y-min': this.viewport.yMin, 'graph-y-max': this.viewport.yMax };
    for (const [id, value] of Object.entries(values)) {
      const input = document.getElementById(id);
      if (input && document.activeElement !== input) input.value = pretty(value);
    }
    const auto = document.getElementById('graph-auto-y');
    if (auto) auto.checked = this.viewport.autoY === true;
  }

  renderCoordinateReadout() {
    const output = document.querySelector('#graph-coordinate-readout');
    if (!output) return;
    if (!this.cursor || !this.viewport) { output.textContent = 'Mueve el cursor sobre la gráfica para consultar coordenadas.'; return; }
    const { x, y, width, height } = this.cursor;
    const coordinateX = this.viewport.xMin + x / width * (this.viewport.xMax - this.viewport.xMin);
    const coordinateY = this.viewport.yMax - y / height * (this.viewport.yMax - this.viewport.yMin);
    output.textContent = `x = ${pretty(coordinateX)} · y = ${pretty(coordinateY)}`;
  }

  draw() {
    if (!this.canvas || !this.context || !this.result?.functions || !this.viewport) return;
    const context = this.context;
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const styles = getComputedStyle(document.documentElement);
    const line = styles.getPropertyValue('--line').trim() || '#e6eaf0';
    const text = styles.getPropertyValue('--text-muted').trim() || '#8791a2';
    const surface = styles.getPropertyValue('--surface').trim() || '#fff';
    const accent = styles.getPropertyValue('--accent').trim() || SERIES_COLORS[0];
    const { xMin, xMax, yMin, yMax } = this.viewport;
    const xSpan = xMax - xMin;
    const ySpan = yMax - yMin;
    const toX = (x) => (x - xMin) / xSpan * width;
    const toY = (y) => height - (y - yMin) / ySpan * height;
    context.clearRect(0, 0, width, height);
    context.fillStyle = surface;
    context.fillRect(0, 0, width, height);

    context.lineWidth = 1;
    context.strokeStyle = line;
    context.fillStyle = text;
    context.font = '10px system-ui, sans-serif';
    context.textBaseline = 'top';
    const tickCount = width < 520 ? 6 : 10;
    for (let index = 0; index <= tickCount; index++) {
      const fraction = index / tickCount;
      const x = fraction * width;
      const value = xMin + fraction * xSpan;
      context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke();
      if (index < tickCount) context.fillText(pretty(value), x + 3, height - 15);
    }
    const yTicks = height < 300 ? 5 : 8;
    context.textBaseline = 'middle';
    for (let index = 0; index <= yTicks; index++) {
      const fraction = index / yTicks;
      const y = fraction * height;
      const value = yMax - fraction * ySpan;
      context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
      context.fillText(pretty(value), 5, y + (index === 0 ? 7 : 0));
    }

    context.strokeStyle = text;
    context.lineWidth = 1.35;
    if (xMin <= 0 && xMax >= 0) { const x = toX(0); context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke(); }
    if (yMin <= 0 && yMax >= 0) { const y = toY(0); context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }

    this.result.functions.forEach((fn, index) => {
      const color = fn.color || [accent, '#24946d', '#bd8737'][index] || accent;
      context.strokeStyle = color;
      context.lineWidth = 2.4;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      let drawing = false;
      let previousY = null;
      for (const point of fn.samples || []) {
        const visible = point.y !== null && point.y >= yMin - ySpan * 0.5 && point.y <= yMax + ySpan * 0.5;
        if (!visible || (drawing && previousY !== null && Math.abs(point.y - previousY) > ySpan * 8)) { drawing = false; previousY = point.y; continue; }
        const px = toX(point.x), py = toY(point.y);
        if (!Number.isFinite(px) || !Number.isFinite(py)) { drawing = false; continue; }
        if (!drawing) { context.moveTo(px, py); drawing = true; } else context.lineTo(px, py);
        previousY = point.y;
      }
      context.stroke();
    });

    context.fillStyle = '#d97706';
    (this.result.intersections || []).forEach((point) => {
      if (point.x < xMin || point.x > xMax || point.y < yMin || point.y > yMax) return;
      context.beginPath(); context.arc(toX(point.x), toY(point.y), 4, 0, Math.PI * 2); context.fill();
    });

    if (this.cursor && !this.dragState) {
      const crossX = Math.max(0, Math.min(width, this.cursor.x));
      const crossY = Math.max(0, Math.min(height, this.cursor.y));
      context.save();
      context.strokeStyle = accent;
      context.setLineDash([4, 4]);
      context.lineWidth = 1;
      context.beginPath(); context.moveTo(crossX, 0); context.lineTo(crossX, height); context.moveTo(0, crossY); context.lineTo(width, crossY); context.stroke();
      context.restore();
    }
  }

  renderAnalysis() {
    const rootContainer = document.querySelector('#graph-roots');
    const intersectionContainer = document.querySelector('#graph-intersections');
    if (!rootContainer || !intersectionContainer) return;
    if (!this.result) {
      rootContainer.innerHTML = '<p class="graph-empty-inline">Genera una gráfica para identificar raíces.</p>';
      intersectionContainer.innerHTML = '<p class="graph-empty-inline">Las intersecciones aparecerán aquí.</p>';
      return;
    }
    const roots = this.result.zeros.flatMap((item) => item.roots.map((x) => ({ label: item.function, x })));
    const identicallyZero = this.result.zeros.filter((item) => item.identicallyZero).map((item) => item.function);
    rootContainer.innerHTML = roots.length
      ? `<ul class="graph-result-list">${roots.map((item) => `<li><strong>${escapeHTML(item.label)}</strong><span>x ≈ ${escapeHTML(pretty(item.x))}</span></li>`).join('')}</ul>${identicallyZero.length ? `<p class="graph-empty-inline">${escapeHTML(identicallyZero.join(', '))} coincide con el eje X en todo el intervalo.</p>` : ''}`
      : identicallyZero.length
        ? `<p class="graph-empty-inline">${escapeHTML(identicallyZero.join(', '))} coincide con el eje X en todo el intervalo.</p>`
        : '<p class="graph-empty-inline">No se detectaron raíces dentro del intervalo actual.</p>';
    const intersections = this.result.intersections || [];
    intersectionContainer.innerHTML = intersections.length ? `<ul class="graph-result-list">${intersections.map((item) => `<li><strong>${escapeHTML(item.functions.join(' ∩ '))}</strong><span>(${escapeHTML(pretty(item.x))}, ${escapeHTML(pretty(item.y))})</span></li>`).join('')}</ul>` : '<p class="graph-empty-inline">No se detectaron intersecciones en el intervalo actual.</p>';
  }

  renderTable() {
    const container = document.querySelector('#graph-table-container');
    if (!container) return;
    if (!this.result) { container.innerHTML = '<p class="graph-empty-inline">La tabla de valores se generará al graficar.</p>'; return; }
    const functions = this.result.functions;
    const header = functions.map((fn) => `<th scope="col">${escapeHTML(fn.label)}</th>`).join('');
    const rows = this.result.table.map((row) => `<tr><th scope="row">${escapeHTML(pretty(row.x))}</th>${row.values.map((value) => `<td>${escapeHTML(value === null ? '—' : pretty(value))}</td>`).join('')}</tr>`).join('');
    container.innerHTML = `<div class="graph-table-scroll"><table class="graph-values-table"><thead><tr><th scope="col">x</th>${header}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  renderSaved(graphs = []) {
    const container = document.querySelector('#saved-graphs-list');
    const count = document.querySelector('#graph-saved-count');
    if (count) count.textContent = String(graphs.length);
    if (!container) return;
    if (!graphs.length) { container.innerHTML = '<div class="graph-empty-state"><strong>Aún no guardas gráficas</strong><p>Conserva funciones e intervalos para volver a abrirlos en cualquier momento.</p></div>'; return; }
    container.innerHTML = graphs.map((graph) => `<article class="saved-graph-row"><div class="saved-graph-copy"><strong>${escapeHTML(graph.name)}</strong><span>${escapeHTML(graph.description || graph.functions.map((item) => `${item.label}: ${item.expression}`).filter(Boolean).join(' · '))}</span></div><div class="saved-graph-actions"><button type="button" class="small-icon-button" data-graph-action="use" data-id="${escapeHTML(graph.id)}" aria-label="Abrir gráfica ${escapeHTML(graph.name)}" title="Abrir gráfica">↗</button><button type="button" class="small-icon-button" data-graph-action="delete" data-id="${escapeHTML(graph.id)}" aria-label="Eliminar gráfica ${escapeHTML(graph.name)}" title="Eliminar gráfica">×</button></div></article>`).join('');
  }

  renderError(message) {
    this.result = null;
    this.viewport = null;
    this.cursor = null;
    this.dragState = null;
    const output = document.querySelector('#graph-status');
    if (output) { output.textContent = message; output.classList.add('is-error'); }
    const panel = document.querySelector('#graph-chart-panel');
    if (panel) panel.classList.remove('has-graph');
    document.querySelector('#graph-canvas-empty')?.removeAttribute('hidden');
    this.renderAnalysis();
    this.renderTable();
    this.clearCanvas();
    this.renderCoordinateReadout();
  }

  setStatus(message, error = false) {
    const output = document.querySelector('#graph-status');
    if (!output) return;
    output.textContent = message;
    output.classList.toggle('is-error', error);
  }

  setFunctionInputs(functions) {
    for (const fn of functions) {
      const input = document.getElementById(`graph-function-${fn.id}`);
      if (input && document.activeElement !== input) input.value = fn.expression || '';
    }
  }
}
