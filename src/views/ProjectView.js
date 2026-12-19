import { escapeHTML, formatTimestamp } from '../utils/format.js';

const KIND_LABELS = { calculation: 'Cálculo', note: 'Nota' };
const RECORD_LABELS = { calculation: 'Aritmética', conversion: 'Conversión', finance: 'Finanzas', template: 'Plantilla', solution: 'Procedimiento', graph: 'Gráfica', statistics: 'Estadística' };

export class ProjectView {
  renderCollection(projects, selectedId, filter) {
    const list = document.querySelector('#projects-collection');
    const count = document.querySelector('#projects-collection-count');
    const filtered = projects.filter((item) => item.kind === filter);
    count.textContent = String(filtered.length);
    document.querySelectorAll('[data-project-filter]').forEach((button) => {
      const selected = button.dataset.projectFilter === filter;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    if (!filtered.length) {
      list.innerHTML = filter === 'projects'
        ? '<div class="projects-empty-collection"><span>▤</span><strong>Aún no tienes proyectos</strong><p>Crea un cuaderno para organizar cálculos, notas y escenarios.</p></div>'
        : '<div class="projects-empty-collection"><span>▧</span><strong>Aún no tienes plantillas</strong><p>Convierte un proyecto terminado en plantilla para reutilizar su estructura.</p></div>';
      return;
    }
    list.innerHTML = filtered.map((project) => {
      const selected = project.id === selectedId;
      const entries = project.sections.reduce((sum, section) => sum + section.entries.length, 0);
      const sections = project.sections.length;
      return `<button type="button" class="project-collection-item${selected ? ' is-selected' : ''}" data-project-select="${escapeHTML(project.id)}" aria-pressed="${selected}">
        <span class="project-collection-icon">${project.kind === 'template' ? '▧' : '▤'}</span>
        <span class="project-collection-copy"><strong>${escapeHTML(project.name)}</strong><small>${escapeHTML(project.description || (project.kind === 'template' ? 'Plantilla reutilizable' : 'Sin descripción'))}</small><span>${sections} ${sections === 1 ? 'sección' : 'secciones'} · ${entries} ${entries === 1 ? 'elemento' : 'elementos'}</span></span>
        <span class="project-collection-date">${escapeHTML(formatTimestamp(project.updatedAt))}</span>
      </button>`;
    }).join('');
  }

  renderWorkspace(project, model) {
    const container = document.querySelector('#project-workspace');
    if (!project) {
      container.innerHTML = '<div class="projects-empty-workspace"><span class="projects-empty-illustration">▤</span><span class="section-kicker">CUADERNOS DE CÁLCULO</span><h2>Todo el trabajo, en un mismo lugar</h2><p>Crea un proyecto para reunir resultados de la calculadora, conversiones, procedimientos, finanzas y notas. Los elementos conservan una copia del cálculo, aunque después limpies el historial.</p><button class="button button-primary" type="button" data-project-action="create">Crear mi primer proyecto</button></div>';
      return;
    }
    const summary = model.summary(project);
    const compare = model.compareScenarios(project);
    const referenceTotals = model.summary(project).referenceTotals || [];
    const referenceMarkup = referenceTotals.length ? `<div class="project-reference-totals"><span>Valores de referencia</span>${referenceTotals.map((item) => `<strong>${escapeHTML(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(item.total))} ${escapeHTML(item.unit || 'sin unidad')}</strong>`).join('')}</div>` : '';
    const scenarioMarkup = project.scenarios.length ? project.scenarios.map((scenario) => `<article class="project-scenario-row">
      <div class="project-scenario-copy"><strong>${escapeHTML(scenario.name)}</strong><span>${scenario.total === null ? 'Sin total definido' : `${escapeHTML(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(scenario.total))} ${escapeHTML(scenario.unit)}`}</span>${scenario.note ? `<small>${escapeHTML(scenario.note)}</small>` : ''}</div>
      <div class="project-scenario-actions"><button type="button" class="small-icon-button" data-project-scenario-action="edit" data-project-scenario-id="${escapeHTML(scenario.id)}" aria-label="Editar escenario ${escapeHTML(scenario.name)}" title="Editar">✎</button><button type="button" class="small-icon-button" data-project-scenario-action="delete" data-project-scenario-id="${escapeHTML(scenario.id)}" aria-label="Eliminar escenario ${escapeHTML(scenario.name)}" title="Eliminar">×</button></div>
    </article>`).join('') : '<div class="project-inline-empty">Añade dos escenarios con el mismo tipo de unidad para comparar sus totales.</div>';
    const compareMarkup = !compare
      ? '<p class="project-comparison-empty">Añade al menos dos escenarios con importe y unidad coincidente para calcular su diferencia.</p>'
      : compare.incompatible
        ? `<p class="project-comparison-empty">No se pueden comparar «${escapeHTML(compare.first.unit || 'sin unidad')}» y «${escapeHTML(compare.second.unit || 'sin unidad')}». Usa la misma unidad en ambos escenarios.</p>`
        : `<div class="project-comparison-result"><div><span>${escapeHTML(compare.first.name)}</span><strong>${escapeHTML(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(compare.first.total))} ${escapeHTML(compare.first.unit)}</strong></div><i aria-hidden="true">→</i><div><span>${escapeHTML(compare.second.name)}</span><strong>${escapeHTML(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(compare.second.total))} ${escapeHTML(compare.second.unit)}</strong></div><div class="project-comparison-delta"><span>Diferencia</span><strong>${compare.difference > 0 ? '+' : ''}${escapeHTML(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(compare.difference))} ${escapeHTML(compare.first.unit)}</strong><small>${compare.percent === null ? 'Porcentaje no disponible cuando el escenario base es cero.' : `${compare.percent > 0 ? '+' : ''}${compare.percent.toFixed(2)} % respecto al primer escenario`}</small></div></div>`;
    const sections = project.sections.map((section) => `<section class="project-section" data-project-section="${escapeHTML(section.id)}">
      <header class="project-section-heading"><div><span class="project-section-symbol">▤</span><div><h3>${escapeHTML(section.name)}</h3><p>${section.entries.length} ${section.entries.length === 1 ? 'elemento' : 'elementos'}</p></div></div>${project.kind === 'project' ? `<div class="project-section-actions"><button class="small-icon-button" type="button" data-project-section-action="add" data-project-section-id="${escapeHTML(section.id)}" aria-label="Añadir elemento a ${escapeHTML(section.name)}" title="Añadir elemento">＋</button><button class="small-icon-button" type="button" data-project-section-action="rename" data-project-section-id="${escapeHTML(section.id)}" aria-label="Renombrar sección ${escapeHTML(section.name)}" title="Renombrar sección">✎</button><button class="small-icon-button" type="button" data-project-section-action="remove" data-project-section-id="${escapeHTML(section.id)}" aria-label="Eliminar sección ${escapeHTML(section.name)}" title="Eliminar sección">×</button></div>` : ''}</header>
      ${section.entries.length ? `<div class="project-entry-list">${section.entries.map((entry) => this.renderEntry(entry, project)).join('')}</div>` : '<div class="project-section-empty">Esta sección está vacía. Añade un cálculo o una nota.</div>'}
    </section>`).join('');
    container.innerHTML = `<div class="project-workspace-heading"><div><span class="section-kicker">${project.kind === 'template' ? 'PLANTILLA' : 'PROYECTO ACTIVO'}</span><h2>${escapeHTML(project.name)}</h2><p>${escapeHTML(project.description || 'Añade contexto, resultados y notas a este cuaderno.')}</p><small>Actualizado ${escapeHTML(formatTimestamp(project.updatedAt))}</small></div><div class="project-workspace-actions">
      <button class="button button-secondary" type="button" data-project-action="edit">Editar</button>
      <button class="button button-secondary" type="button" data-project-action="export-advanced">Exportar…</button>
      <button class="button button-secondary" type="button" data-project-action="export-json">JSON rápido</button>
      <button class="button button-secondary" type="button" data-project-action="export-csv">CSV rápido</button>
      <button class="button button-primary" type="button" data-project-action="${project.kind === 'template' ? 'use-template' : 'add-entry'}">${project.kind === 'template' ? 'Usar plantilla' : 'Añadir cálculo'}</button>
    </div></div>
    <div class="project-summary-grid"><div><strong>${summary.sections}</strong><span>Secciones</span></div><div><strong>${summary.calculations}</strong><span>Cálculos</span></div><div><strong>${summary.notes}</strong><span>Notas</span></div><div><strong>${summary.entries}</strong><span>Elementos</span></div></div>${referenceMarkup}
    ${project.kind === 'project' ? `<div class="project-action-strip"><button class="button button-secondary" type="button" data-project-action="add-note">＋ Añadir nota</button><button class="button button-secondary" type="button" data-project-action="add-section">＋ Nueva sección</button><button class="button button-secondary" type="button" data-project-action="duplicate">Duplicar proyecto</button><button class="button button-secondary" type="button" data-project-action="save-template">Guardar como plantilla</button><button class="button button-danger-soft" type="button" data-project-action="delete">Eliminar</button></div>
      <div class="project-section-stack">${sections}</div>
      <section class="project-scenarios-card"><div class="project-card-heading"><div><span class="section-kicker">PLANIFICACIÓN</span><h3>Escenarios y comparación</h3><p>Registra importes comparables, por ejemplo presupuesto inicial y alternativa.</p></div><button class="button button-secondary" type="button" data-project-action="add-scenario">＋ Añadir escenario</button></div><div class="project-scenario-list">${scenarioMarkup}</div><div class="project-comparison-panel">${compareMarkup}</div></section>` : `<div class="project-template-note"><strong>Plantilla reutilizable</strong><p>Esta plantilla conserva la estructura, los elementos y las notas de origen. Al utilizarla se crea un proyecto independiente que puedes editar.</p><div class="project-template-actions"><button class="button button-secondary" type="button" data-project-action="delete-template">Eliminar plantilla</button></div></div><div class="project-section-stack">${sections}</div>`}`;
  }

  renderEntry(entry, project) {
    const snapshot = entry.sourceRecord;
    const recordLabel = RECORD_LABELS[snapshot?.recordType || 'calculation'] || 'Cálculo';
    const moveOptions = project.sections.map((section) => `<option value="${escapeHTML(section.id)}">${escapeHTML(section.name)}</option>`).join('');
    return `<article class="project-entry-row" data-project-entry="${escapeHTML(entry.id)}">
      <div class="project-entry-main"><span class="project-entry-type ${entry.kind === 'note' ? 'is-note' : ''}">${entry.kind === 'note' ? 'Nota' : escapeHTML(recordLabel)}</span><h4>${escapeHTML(entry.title)}</h4>${entry.description ? `<p class="project-entry-description">${escapeHTML(entry.description)}</p>` : ''}
      ${snapshot ? `<div class="project-entry-calculation"><code>${escapeHTML(snapshot.expression || 'Operación')}</code><strong>${escapeHTML(snapshot.result || 'Resultado guardado')}</strong></div>` : ''}${entry.note ? `<blockquote>${escapeHTML(entry.note)}</blockquote>` : ''}
      ${entry.amount !== null && entry.amount !== undefined ? `<small class="project-entry-amount">Valor de referencia: ${escapeHTML(new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 }).format(entry.amount))} ${escapeHTML(entry.unit)}</small>` : ''}<small class="project-entry-date">Añadido ${escapeHTML(formatTimestamp(entry.createdAt))}</small></div>
      ${project.kind === 'project' ? `<div class="project-entry-actions">${entry.kind === 'calculation' ? `<button class="small-icon-button" type="button" data-project-entry-action="open" data-project-entry-id="${escapeHTML(entry.id)}" aria-label="Recuperar ${escapeHTML(entry.title)}" title="Recuperar cálculo">↗</button>` : `<button class="small-icon-button" type="button" data-project-entry-action="edit-note" data-project-entry-id="${escapeHTML(entry.id)}" aria-label="Editar ${escapeHTML(entry.title)}" title="Editar nota">✎</button>`}<button class="small-icon-button" type="button" data-project-entry-action="edit" data-project-entry-id="${escapeHTML(entry.id)}" aria-label="Editar descripción y nota" title="Editar elemento">⚙</button><button class="small-icon-button" type="button" data-project-entry-action="remove" data-project-entry-id="${escapeHTML(entry.id)}" aria-label="Quitar ${escapeHTML(entry.title)}" title="Quitar del proyecto">×</button>
      <label class="project-entry-move"><span class="sr-only">Mover a sección</span><select data-project-entry-move="${escapeHTML(entry.id)}" aria-label="Mover ${escapeHTML(entry.title)} a otra sección">${moveOptions}</select></label></div>` : ''}
    </article>`;
  }

  openProjectDialog(project = null) {
    document.querySelector('#project-edit-id').value = project?.id || '';
    document.querySelector('#project-edit-name').value = project?.name || '';
    document.querySelector('#project-edit-description').value = project?.description || '';
    document.querySelector('#project-editor-title').textContent = project ? (project.kind === 'template' ? 'Editar plantilla' : 'Editar proyecto') : 'Crear proyecto';
    document.querySelector('#project-editor-modal').showModal();
    document.querySelector('#project-edit-name').focus();
  }

  openEntryDialog({ projects, selectedId, history, sectionId = '', recordId = '', kind = 'calculation', entry = null }) {
    const projectSelect = document.querySelector('#project-entry-project');
    projectSelect.innerHTML = projects.filter((item) => item.kind === 'project').map((item) => `<option value="${escapeHTML(item.id)}" ${item.id === selectedId ? 'selected' : ''}>${escapeHTML(item.name)}</option>`).join('');
    projectSelect.disabled = Boolean(entry);
    this.renderSectionOptions(projects.find((item) => item.id === projectSelect.value), sectionId);
    const recordSelect = document.querySelector('#project-entry-record');
    const available = [...history].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    recordSelect.innerHTML = available.map((record) => `<option value="${escapeHTML(record.id)}">${escapeHTML(`${(RECORD_LABELS[record.recordType || 'calculation'] || 'Cálculo')} · ${record.expression || 'Operación'} = ${record.result || ''}`.slice(0, 170))}</option>`).join('');
    if (entry?.sourceRecord && !available.some((record) => record.id === entry.sourceRecord.id)) {
      const option = document.createElement('option'); option.value = entry.sourceRecord.id; option.textContent = `${entry.sourceRecord.recordType || 'Cálculo'} · ${entry.sourceRecord.expression || ''} = ${entry.sourceRecord.result || ''}`.slice(0, 170); recordSelect.append(option);
    }
    const selectedRecordId = entry?.recordId || entry?.sourceRecord?.id || recordId;
    if (selectedRecordId && [...recordSelect.options].some((option) => option.value === selectedRecordId)) recordSelect.value = selectedRecordId;
    const kindSelect = document.querySelector('#project-entry-kind');
    kindSelect.value = entry?.kind || kind;
    kindSelect.disabled = Boolean(entry);
    document.querySelector('#project-entry-id').value = entry?.id || '';
    document.querySelector('#project-entry-title').value = entry?.title || '';
    document.querySelector('#project-entry-description').value = entry?.description || '';
    document.querySelector('#project-entry-note').value = entry?.note || '';
    document.querySelector('#project-entry-amount').value = entry?.amount ?? '';
    document.querySelector('#project-entry-unit').value = entry?.unit || '';
    document.querySelector('#project-entry-include-total').checked = entry?.includeInSummary === true;
    this.setEntryKind(entry?.kind || kind);
    document.querySelector('#project-entry-modal').showModal();
  }

  renderSectionOptions(project, selectedId = '') {
    const select = document.querySelector('#project-entry-section');
    select.innerHTML = (project?.sections || []).map((section) => `<option value="${escapeHTML(section.id)}" ${section.id === selectedId ? 'selected' : ''}>${escapeHTML(section.name)}</option>`).join('');
  }

  setEntryKind(kind) {
    const note = kind === 'note';
    document.querySelector('#project-entry-record-field').hidden = note;
    document.querySelector('#project-entry-amount-fields').hidden = note;
    const record = document.querySelector('#project-entry-record');
    record.required = !note;
    record.disabled = note || record.options.length === 0;
    document.querySelector('#project-entry-title-caption').textContent = note ? 'Título de la nota' : 'Título del cálculo en el cuaderno';
  }

  openSectionDialog() {
    document.querySelector('#project-section-name').value = '';
    document.querySelector('#project-section-modal').showModal();
    document.querySelector('#project-section-name').focus();
  }

  openScenarioDialog(scenario = null) {
    document.querySelector('#project-scenario-id').value = scenario?.id || '';
    document.querySelector('#project-scenario-name').value = scenario?.name || '';
    document.querySelector('#project-scenario-total').value = scenario?.total ?? '';
    document.querySelector('#project-scenario-unit').value = scenario?.unit || '';
    document.querySelector('#project-scenario-note').value = scenario?.note || '';
    document.querySelector('#project-scenario-modal').showModal();
    document.querySelector('#project-scenario-name').focus();
  }
}
