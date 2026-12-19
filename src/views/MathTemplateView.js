import { escapeHTML, formatTimestamp } from '../utils/format.js';

export class MathTemplateView {
  renderList(templates, { query = '', category = 'all' } = {}) {
    const search = document.querySelector('#template-search');
    const filter = document.querySelector('#template-category-filter');
    if (search && document.activeElement !== search) search.value = query;
    if (filter) {
      const categories = [...new Set(templates.map((item) => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
      const currentOptions = [...filter.options].map((item) => item.value);
      const nextOptions = ['all', ...categories];
      if (currentOptions.length !== nextOptions.length || currentOptions.some((value, index) => value !== nextOptions[index])) {
        filter.innerHTML = `<option value="all">Todas las categorías</option>${categories.map((name) => `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('')}`;
      }
      filter.value = nextOptions.includes(category) ? category : 'all';
    }
    const container = document.querySelector('#templates-list');
    const visibleTemplates = templates.filter((item) => (category === 'all' || item.category === category) && (!query || `${item.name} ${item.description} ${item.category} ${item.expression}`.toLocaleLowerCase('es-CO').includes(query.trim().toLocaleLowerCase('es-CO'))));
    if (!visibleTemplates.length) {
      container.innerHTML = `<div class="empty-state template-empty"><span class="empty-icon">ƒ(x)</span><strong>${query || category !== 'all' ? 'No hay coincidencias' : 'Aún no hay plantillas'}</strong><p>${query || category !== 'all' ? 'Prueba otra búsqueda o categoría.' : 'Crea una fórmula con variables para reutilizar cálculos sin volver a escribirlos.'}</p>${query || category !== 'all' ? '' : '<button class="button button-primary" type="button" data-template-action="create">Crear primera plantilla</button>'}</div>`;
      return;
    }
    container.innerHTML = visibleTemplates.map((item) => `<article class="template-card">
      <div class="template-card-top"><span class="template-category">${escapeHTML(item.category || 'General')}</span><button class="template-favorite-button ${item.isFavorite ? 'is-active' : ''}" type="button" data-template-action="favorite" data-id="${escapeHTML(item.id)}" aria-label="${item.isFavorite ? 'Quitar de plantillas favoritas' : 'Marcar como plantilla favorita'}" aria-pressed="${item.isFavorite}">${item.isFavorite ? '★' : '☆'}</button></div>
      <h2>${escapeHTML(item.name)}</h2><p class="template-description">${escapeHTML(item.description || 'Plantilla reutilizable de cálculo.')}</p>
      <code class="template-formula">${escapeHTML(item.expression)}</code>
      <div class="template-card-meta"><span>${item.variables.length} ${item.variables.length === 1 ? 'variable' : 'variables'}</span><span>${escapeHTML(formatTimestamp(item.updatedAt || item.createdAt))}</span></div>
      <div class="template-card-actions"><button type="button" class="button button-primary" data-template-action="run" data-id="${escapeHTML(item.id)}">Usar plantilla</button><button type="button" class="small-icon-button" title="Editar" aria-label="Editar plantilla" data-template-action="edit" data-id="${escapeHTML(item.id)}">✎</button><button type="button" class="small-icon-button" title="Duplicar" aria-label="Duplicar plantilla" data-template-action="duplicate" data-id="${escapeHTML(item.id)}">▣</button><button type="button" class="small-icon-button" title="Historial de ejecuciones" aria-label="Historial de ejecuciones" data-template-action="history" data-id="${escapeHTML(item.id)}">◷</button><button type="button" class="small-icon-button" title="Compartir" aria-label="Compartir plantilla" data-template-action="share" data-id="${escapeHTML(item.id)}">↗</button><button type="button" class="small-icon-button template-delete-button" title="Eliminar" aria-label="Eliminar plantilla" data-template-action="delete" data-id="${escapeHTML(item.id)}">×</button></div>
    </article>`).join('');
  }

  renderEditor(template = null, variables = []) {
    document.querySelector('#template-editor-title').textContent = template ? 'Editar plantilla' : 'Crear plantilla';
    document.querySelector('#template-editor-description').textContent = template ? 'Actualiza la fórmula y los campos que se mostrarán al utilizarla.' : 'Escribe una fórmula. Los identificadores que utilices se convertirán en campos rellenables.';
    document.querySelector('#template-id').value = template?.id || '';
    document.querySelector('#template-name').value = template?.name || '';
    document.querySelector('#template-description').value = template?.description || '';
    document.querySelector('#template-category').value = template?.category || 'General';
    document.querySelector('#template-formula').value = template?.expression || '';
    document.querySelector('#template-result-unit').value = template?.resultUnit || '';
    this.renderVariableFields(variables.length ? variables : template?.variables || []);
  }

  renderVariableFields(variables) {
    const container = document.querySelector('#template-variable-fields');
    const count = document.querySelector('#template-variable-count');
    if (count) count.textContent = `${variables.length} ${variables.length === 1 ? 'variable' : 'variables'}`;
    if (!variables.length) {
      container.innerHTML = '<div class="template-variable-empty">Aún no se han detectado variables. Prueba con una fórmula como <code>precio_unitario * cantidad</code>.</div>';
      return;
    }
    container.innerHTML = variables.map((item) => `<fieldset class="template-variable-field" data-template-variable="${escapeHTML(item.id)}"><legend><code>${escapeHTML(item.id)}</code></legend>
      <div class="template-variable-grid">
        <label><span>Nombre del campo</span><input type="text" maxlength="64" required data-variable-field="label" value="${escapeHTML(item.label || item.id)}"></label>
        <label><span>Unidad (opcional)</span><input type="text" maxlength="24" data-variable-field="unit" value="${escapeHTML(item.unit || '')}" placeholder="Ej. COP, kg, m"></label>
        <label class="template-variable-description"><span>Descripción / ayuda</span><input type="text" maxlength="180" data-variable-field="description" value="${escapeHTML(item.description || '')}" placeholder="Qué debe introducir el usuario"></label>
        <label><span>Valor predeterminado</span><input type="text" maxlength="80" inputmode="decimal" data-variable-field="defaultValue" value="${escapeHTML(item.defaultValue || '')}" placeholder="Sin valor"></label>
        <label class="template-variable-required"><input type="checkbox" data-variable-field="required" ${item.required !== false ? 'checked' : ''}><span>Campo obligatorio</span></label>
      </div></fieldset>`).join('');
  }

  readVariables() {
    return [...document.querySelectorAll('#template-variable-fields [data-template-variable]')].map((fieldset) => {
      const value = (field) => fieldset.querySelector(`[data-variable-field="${field}"]`);
      return {
        id: fieldset.dataset.templateVariable,
        label: value('label')?.value || fieldset.dataset.templateVariable,
        description: value('description')?.value || '',
        unit: value('unit')?.value || '',
        defaultValue: value('defaultValue')?.value || '',
        required: value('required')?.checked !== false,
      };
    });
  }

  renderRunner(template, values = {}) {
    document.querySelector('#template-runner-title').textContent = template.name;
    document.querySelector('#template-runner-description').textContent = template.description || `Fórmula: ${template.expression}`;
    document.querySelector('#template-runner-id').value = template.id;
    const form = document.querySelector('#template-runner-fields');
    form.innerHTML = template.variables.map((item) => `<label class="template-runner-field"><span>${escapeHTML(item.label)}${item.required ? ' *' : ''}${item.unit ? ` · ${escapeHTML(item.unit)}` : ''}</span><input type="text" inputmode="decimal" autocomplete="off" maxlength="80" data-template-input="${escapeHTML(item.id)}" value="${escapeHTML(values[item.id] ?? item.defaultValue ?? '')}" ${item.required ? 'required' : ''} placeholder="${escapeHTML(item.description || item.defaultValue || 'Introduce un valor')}"><small>${escapeHTML(item.description || (item.required ? 'Campo obligatorio.' : `Opcional; si se deja vacío se utilizará ${item.defaultValue || '0'}.`))}</small></label>`).join('');
    document.querySelector('#template-runner-formula').textContent = template.expression;
    document.querySelector('#template-runner-result').innerHTML = '<div class="template-runner-result-empty">Introduce los valores y calcula para guardar una ejecución en el historial.</div>';
    document.querySelector('#template-runner-submit').textContent = 'Calcular y guardar';
  }

  readRunnerValues() {
    return Object.fromEntries([...document.querySelectorAll('[data-template-input]')].map((input) => [input.dataset.templateInput, input.value]));
  }

  renderRunResult(template, calculation) {
    const output = calculation.result.result;
    const unit = template.resultUnit ? ` ${template.resultUnit}` : '';
    const rows = calculation.variables.map((variable) => `<div><span>${escapeHTML(variable.label)}</span><strong>${escapeHTML(variable.value)}${variable.unit ? ` ${escapeHTML(variable.unit)}` : ''}</strong></div>`).join('');
    document.querySelector('#template-runner-result').innerHTML = `<div class="template-runner-result-card"><span class="section-kicker">RESULTADO</span><strong class="template-runner-result-value">${escapeHTML(output)}${escapeHTML(unit)}</strong><div class="template-runner-value-list">${rows}</div><p>La ejecución se guardó en tu historial. Puedes modificar los valores y volver a calcular.</p></div>`;
    document.querySelector('#template-runner-submit').textContent = 'Volver a calcular y guardar';
  }

  showImportPreview(template) {
    const preview = document.querySelector('#template-import-preview');
    preview.innerHTML = `<strong>${escapeHTML(template.name)}</strong><span>${escapeHTML(template.category)} · ${template.variables.length} variables</span><code>${escapeHTML(template.expression)}</code><p>${escapeHTML(template.description || 'Plantilla compartida.')}</p>`;
    preview.hidden = false;
  }
}
