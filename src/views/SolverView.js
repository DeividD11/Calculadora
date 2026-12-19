import { escapeHTML } from '../utils/format.js';

const RESULT_CONTAINERS = {
  steps: '#solver-step-output',
  equation: '#solver-equation-output',
  system: '#solver-system-output',
};

export class SolverView {
  setMode(mode) {
    document.querySelectorAll('[data-solver-mode]').forEach((button) => {
      const selected = button.dataset.solverMode === mode;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('[data-solver-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.solverPanel !== mode;
    });
  }

  renderResult(mode, result, { historical = false } = {}) {
    const selector = RESULT_CONTAINERS[mode];
    const container = selector ? document.querySelector(selector) : null;
    if (!container) return;
    if (!result) {
      container.hidden = true;
      container.replaceChildren();
      return;
    }
    const steps = Array.isArray(result.steps) ? result.steps : [];
    const stepMarkup = steps.map((step) => `
      <li class="solver-step">
        <div class="solver-step-number">${Number(step.number) || 0}</div>
        <div class="solver-step-content">
          <h3>${escapeHTML(step.title)}</h3>
          <p>${escapeHTML(step.description)}</p>
          <div class="solver-step-work">
            <div><span>Antes</span><code>${escapeHTML(step.before)}</code></div>
            <span class="solver-step-arrow" aria-hidden="true">↓</span>
            <div><span>Después</span><code>${escapeHTML(step.after)}</code></div>
          </div>
        </div>
      </li>`).join('');
    const solutions = Array.isArray(result.solutions) ? result.solutions : [];
    const solutionsMarkup = solutions.length ? `<div class="solver-solution-values">${solutions.map((item) => `<div><span>${escapeHTML(item.variable)}</span><strong>${escapeHTML(item.value)}</strong></div>`).join('')}</div>` : '';
    container.innerHTML = `
      <section class="solver-result-card">
        <div class="solver-result-heading">
          <div><span class="section-kicker">${historical ? 'PROCEDIMIENTO RECUPERADO' : 'RESULTADO'}</span><h2>${escapeHTML(result.result || 'Resultado disponible')}</h2></div>
          <button type="button" class="small-icon-button" data-solver-action="copy" title="Copiar resultado" aria-label="Copiar resultado">⧉</button>
        </div>
        ${result.approximate ? '<p class="solver-approximation-note">Una parte del resultado es aproximada por la naturaleza de la operación numérica.</p>' : ''}
        ${solutionsMarkup}
        <div class="solver-steps-heading"><div><h3>Procedimiento paso a paso</h3><p>${steps.length ? `${steps.length} ${steps.length === 1 ? 'paso' : 'pasos'} explicados` : 'No se requieren operaciones intermedias.'}</p></div></div>
        ${steps.length ? `<ol class="solver-step-list">${stepMarkup}</ol>` : `<div class="solver-no-steps">${escapeHTML(result.explanation || 'La expresión ya está simplificada.')}</div>`}
        ${historical ? '<p class="solver-history-note">Este procedimiento se conserva tal como se calculó originalmente.</p>' : '<p class="solver-history-note">El procedimiento se guardó en tu historial para que puedas consultarlo después.</p>'}
      </section>`;
    container.hidden = false;
  }

  renderError(mode, message) {
    const selector = RESULT_CONTAINERS[mode];
    const container = selector ? document.querySelector(selector) : null;
    if (!container) return;
    container.innerHTML = `<div class="solver-error" role="alert"><strong>No se pudo resolver</strong><p>${escapeHTML(message)}</p></div>`;
    container.hidden = false;
  }

  readValue(id) { return document.querySelector(id)?.value || ''; }
  setValue(id, value) { const input = document.querySelector(id); if (input) input.value = value ?? ''; }
}
