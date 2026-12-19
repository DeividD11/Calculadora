import { escapeHTML, formatTimestamp, formatDisplay, formatExpression } from '../utils/format.js';

export class CalculatorView {
  constructor() {
    this.expression = document.querySelector('#expression-input');
    this.result = document.querySelector('#result-output');
    this.status = document.querySelector('#result-status');
    this.copyButton = document.querySelector('#copy-result');
    this.modeLabel = document.querySelector('#display-mode');
    this.memoryIndicator = document.querySelector('#memory-indicator');
  }
  renderCalculator(model) {
    const formattedExpression = formatExpression(model.expression.value);
    if (this.expression.value !== formattedExpression) this.expression.value = formattedExpression;
    this.expression.scrollLeft = this.expression.scrollWidth;
    this.result.textContent = model.result?.result ? formatDisplay(model.result.result) : '0';
    this.status.textContent = model.error ? model.error.message : model.hasResult ? 'Cálculo completado' : model.expression.value ? 'Vista previa' : 'Resultado listo';
    this.status.classList.toggle('is-error', Boolean(model.error));
    this.copyButton.disabled = !model.result || Boolean(model.error);
    const share = document.querySelector('#share-result');
    if (share) share.disabled = !model.result || Boolean(model.error) || !model.expression.value.trim();
    this.modeLabel.textContent = model.mode === 'scientific' ? `CIENTÍFICA · ${model.angleMode}` : 'ESTÁNDAR';
    this.memoryIndicator.hidden = model.memory === null;
  }
  renderRecent(entries) {
    const container = document.querySelector('#recent-history');
    if (!entries.length) { container.innerHTML = '<div class="empty-inline">Todavía no hay operaciones guardadas.</div>'; return; }
    container.innerHTML = entries.slice(0, 5).map((item) => `
      <button type="button" class="recent-item recent-item-button" data-history-action="use" data-id="${escapeHTML(item.id)}">
        <span class="recent-copy"><span class="recent-expression">${escapeHTML(item.expression)}</span><strong class="recent-result">${escapeHTML(item.result)}</strong></span>
        <span class="recent-time">${escapeHTML(new Date(item.createdAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }))}</span>
      </button>`).join('');
  }
  renderHistory(entries, selectedIds = []) {
    this.selectedRecordIds = new Set(selectedIds);
    const container = document.querySelector('#history-list');
    if (!entries.length) { container.innerHTML = '<div class="empty-state"><span class="empty-icon">◷</span><strong>No hay registros para mostrar</strong><p>Prueba otra búsqueda o realiza un cálculo o conversión.</p></div>'; return; }
    container.innerHTML = entries.map((item) => this.recordMarkup(item)).join('');
  }
  renderFavorites(entries, selectedIds = []) {
    this.selectedRecordIds = new Set(selectedIds);
    const container = document.querySelector('#favorites-list');
    if (!entries.length) { container.innerHTML = '<div class="empty-state"><span class="empty-icon">☆</span><strong>Aún no tienes favoritos</strong><p>Guarda cualquier expresión desde la calculadora para encontrarla aquí.</p></div>'; return; }
    container.innerHTML = entries.map((item) => this.recordMarkup(item, true)).join('');
  }
  recordMarkup(item, favoriteView = false) {
    const content = this.recordContentMarkup(item, favoriteView);
    const tags = (Array.isArray(item.tags) ? item.tags : []).map((tag) => `<span class="record-tag">${escapeHTML(tag)}</span>`).join('');
    return `<div class="library-record-row"><label class="record-select-control" aria-label="Seleccionar ${escapeHTML(item.name || item.expression || 'registro')}"><input type="checkbox" data-record-select data-id="${escapeHTML(item.id)}" ${this.selectedRecordIds?.has(item.id) ? 'checked' : ''}><span></span></label><div class="library-record-content">${content}${tags ? `<div class="record-tags" aria-label="Etiquetas">${tags}</div>` : ''}</div></div>`;
  }
  recordContentMarkup(item, favoriteView = false) {
    if (item.recordType === 'graph' && item.graph) {
      const functions = item.graph.functions.filter((fn) => fn.expression && fn.visible !== false).map((fn) => `${fn.label} = ${fn.expression}`).join(' · ');
      const roots = Array.isArray(item.graph.zeros) ? item.graph.zeros.reduce((sum, entry) => sum + (entry.roots?.length || 0), 0) : 0;
      return `<article class="record-row record-graph">
        <div class="record-main"><div class="record-expression">⌁ · Gráfica matemática</div><div class="record-result">${escapeHTML(item.result || 'Gráfica guardada')}</div><div class="record-meta"><span>${escapeHTML(formatTimestamp(item.createdAt))}</span><span>${escapeHTML(functions || item.expression)}</span><span>Intervalo X: ${escapeHTML(String(item.graph.viewport?.xMin ?? ''))} a ${escapeHTML(String(item.graph.viewport?.xMax ?? ''))}</span></div></div>
        <div class="record-actions"><button class="small-icon-button" type="button" title="Abrir gráfica" aria-label="Abrir gráfica" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>${favoriteView ? `<button class="small-icon-button" type="button" title="Quitar de favoritos" aria-label="Quitar de favoritos" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button" type="button" title="Añadir a proyecto" aria-label="Añadir a proyecto" data-history-action="project" data-id="${escapeHTML(item.id)}">＋</button><button class="small-icon-button" type="button" title="Copiar funciones" aria-label="Copiar funciones" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar registro de gráfica" aria-label="Eliminar registro de gráfica" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}</div>
      </article>`;
    }
    if (item.recordType === 'solution' && item.solution) {
      const solution = item.solution;
      const label = solution.solverType === 'arithmetic' ? 'Procedimiento aritmético' : solution.solverType === 'linear-system' ? 'Sistema de ecuaciones' : solution.solverType === 'quadratic' ? 'Ecuación cuadrática' : 'Ecuación lineal';
      return `<article class="record-row record-solution">
        <div class="record-main"><div class="record-expression">${escapeHTML(label)}</div><div class="record-result">${escapeHTML(item.result || 'Procedimiento guardado')}</div><div class="record-meta"><span>${escapeHTML(formatTimestamp(item.createdAt))}</span><span>${escapeHTML(solution.input || item.expression)}</span><span>${escapeHTML(`${solution.steps?.length || 0} pasos`)}</span>${solution.approximate ? '<span>Aproximado</span>' : ''}</div></div>
        <div class="record-actions"><button class="small-icon-button" type="button" title="Ver procedimiento" aria-label="Ver procedimiento" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>${favoriteView ? `<button class="small-icon-button" type="button" title="Quitar de favoritos" aria-label="Quitar de favoritos" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button" type="button" title="Añadir a proyecto" aria-label="Añadir a proyecto" data-history-action="project" data-id="${escapeHTML(item.id)}">＋</button><button class="small-icon-button" type="button" title="Copiar resultado" aria-label="Copiar resultado" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar procedimiento" aria-label="Eliminar procedimiento" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}</div>
      </article>`;
    }
    if (item.recordType === 'finance' && item.finance) {
      const finance = item.finance;
      return `<article class="record-row finance-record">
        <div class="record-main"><div class="record-expression">${escapeHTML(finance.title || 'Cálculo financiero')}</div><div class="record-result">${escapeHTML(item.result || finance.snapshot?.summary || 'Resultado guardado')}</div><div class="record-meta"><span>${escapeHTML(formatTimestamp(item.createdAt))}</span><span>${escapeHTML(finance.currency || '')}</span><span>Finanzas y compras</span></div></div>
        <div class="record-actions"><button class="small-icon-button" type="button" title="Recuperar cálculo" aria-label="Recuperar cálculo" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>${favoriteView ? `<button class="small-icon-button" type="button" title="Quitar de favoritos" aria-label="Quitar de favoritos" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button" type="button" title="Añadir a proyecto" aria-label="Añadir a proyecto" data-history-action="project" data-id="${escapeHTML(item.id)}">＋</button><button class="small-icon-button" type="button" title="Copiar resultado" aria-label="Copiar resultado" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar cálculo financiero" aria-label="Eliminar cálculo financiero" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}</div>
      </article>`;
    }
    if (item.recordType === 'template' && item.template) {
      const template = item.template;
      const values = Object.entries(template.values || {}).slice(0, 5).map(([key, value]) => `${key}: ${value}`).join(' · ');
      return `<article class="record-row record-template">
        <div class="record-main"><div class="record-expression">ƒ(x) · ${escapeHTML(template.templateName || 'Plantilla matemática')}</div><div class="record-result">${escapeHTML(item.result || 'Ejecución guardada')}</div><div class="record-meta"><span>${escapeHTML(formatTimestamp(item.createdAt))}</span><span>${escapeHTML(template.category || 'General')}</span><span>${escapeHTML(values)}</span><code>${escapeHTML(template.expression || item.expression)}</code></div></div>
        <div class="record-actions"><button class="small-icon-button" type="button" title="Repetir ejecución" aria-label="Repetir ejecución" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>${favoriteView ? `<button class="small-icon-button" type="button" title="Quitar de favoritos" aria-label="Quitar de favoritos" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button" type="button" title="Añadir a proyecto" aria-label="Añadir a proyecto" data-history-action="project" data-id="${escapeHTML(item.id)}">＋</button><button class="small-icon-button" type="button" title="Copiar resultado" aria-label="Copiar resultado" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar ejecución" aria-label="Eliminar ejecución" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}</div>
      </article>`;
    }
    if (item.recordType === 'conversion' && item.conversion) {
      const conversion = item.conversion;
      const category = conversion.categoryName || conversion.category || 'Conversión';
      return `<article class="record-row conversion-record">
        <div class="record-main"><div class="record-expression">${escapeHTML(category)} · ${escapeHTML(conversion.amount)} ${escapeHTML(conversion.fromSymbol || conversion.fromUnit)} → ${escapeHTML(conversion.toSymbol || conversion.toUnit)}</div><div class="record-result">${escapeHTML(item.result || 'Conversión guardada')}</div><div class="record-meta"><span>${escapeHTML(formatTimestamp(item.createdAt))}</span><span>Conversión de unidades</span></div></div>
        <div class="record-actions"><button class="small-icon-button" type="button" title="Repetir conversión" aria-label="Repetir conversión" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>${favoriteView ? `<button class="small-icon-button" type="button" title="Quitar de favoritos" aria-label="Quitar de favoritos" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button" type="button" title="Añadir a proyecto" aria-label="Añadir a proyecto" data-history-action="project" data-id="${escapeHTML(item.id)}">＋</button><button class="small-icon-button" type="button" title="Copiar resultado" aria-label="Copiar resultado" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar conversión" aria-label="Eliminar conversión" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}</div>
      </article>`;
    }
    return `<article class="record-row">
      <div class="record-main"><div class="record-expression">${escapeHTML(item.name || item.expression)}</div><div class="record-result">${escapeHTML(item.result || 'Expresión guardada')}</div><div class="record-meta"><span>${escapeHTML(item.expression)}</span><span>${escapeHTML(formatTimestamp(item.createdAt))}</span>${item.lastUsedAt ? `<span>Usado ${escapeHTML(formatTimestamp(item.lastUsedAt))}</span>` : ''}<span>${escapeHTML(item.description || '')}</span><span>${escapeHTML(item.mode === 'scientific' ? `Científica · ${item.angleMode || 'DEG'}` : 'Estándar')}</span></div></div>
      <div class="record-actions">
        <button class="small-icon-button" type="button" title="Usar expresión" aria-label="Usar expresión" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>
        <button class="small-icon-button" type="button" title="Compartir solo esta expresión" aria-label="Compartir solo esta expresión" data-history-action="share" data-id="${escapeHTML(item.id)}">⇧</button>
        ${favoriteView ? `<button class="small-icon-button" type="button" title="Editar nombre" aria-label="Editar nombre" data-history-action="rename" data-id="${escapeHTML(item.id)}">✎</button><button class="small-icon-button" type="button" title="Eliminar favorito" aria-label="Eliminar favorito" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button ${item.favorite ? 'is-favorite' : ''}" type="button" title="${item.favorite ? 'Quitar favorito' : 'Marcar favorito'}" aria-label="${item.favorite ? 'Quitar favorito' : 'Marcar favorito'}" data-history-action="favorite" data-id="${escapeHTML(item.id)}">${item.favorite ? '★' : '☆'}</button><button class="small-icon-button" type="button" title="Añadir a proyecto" aria-label="Añadir a proyecto" data-history-action="project" data-id="${escapeHTML(item.id)}">＋</button><button class="small-icon-button" type="button" title="Copiar resultado" aria-label="Copiar resultado" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar operación" aria-label="Eliminar operación" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}
      </div>
    </article>`;
  }
  renderConversions(model) {
    const categories = document.querySelector('#conversion-categories');
    const category = model.category;
    if (categories.dataset.activeCategory !== model.categoryId) {
      categories.innerHTML = model.categories.map((item) => `<button type="button" class="conversion-category ${item.id === model.categoryId ? 'is-active' : ''}" data-conversion-category="${escapeHTML(item.id)}" aria-pressed="${item.id === model.categoryId}"><span class="conversion-category-icon" aria-hidden="true">${escapeHTML(item.icon)}</span><span>${escapeHTML(item.name)}</span></button>`).join('');
      categories.dataset.activeCategory = model.categoryId;
    } else {
      categories.querySelectorAll('[data-conversion-category]').forEach((button) => {
        const selected = button.dataset.conversionCategory === model.categoryId;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
    }

    document.querySelector('#conversion-category-kicker').textContent = category.name.toLocaleUpperCase('es-CO');
    document.querySelector('#conversion-workspace-title').textContent = `Convertir ${category.name.toLocaleLowerCase('es-CO')}`;
    document.querySelector('#conversion-category-description').textContent = category.description;
    const amount = document.querySelector('#conversion-amount');
    if (document.activeElement !== amount && amount.value !== model.amount) amount.value = model.amount;

    for (const [id, selected] of [['conversion-from', model.fromUnit], ['conversion-to', model.toUnit]]) {
      const select = document.getElementById(id);
      if (select.dataset.category !== model.categoryId) {
        select.innerHTML = category.units.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)} (${escapeHTML(item.symbol)})</option>`).join('');
        select.dataset.category = model.categoryId;
      }
      select.value = selected;
    }

    const value = document.querySelector('#conversion-result-value');
    const status = document.querySelector('#conversion-result-status');
    const summary = document.querySelector('#conversion-result-summary');
    const error = document.querySelector('#conversion-error');
    const copy = document.querySelector('#conversion-copy');
    if (model.error) {
      value.textContent = '—';
      status.textContent = 'No se pudo convertir';
      summary.textContent = 'Revisa la cantidad introducida.';
      error.textContent = model.error.message;
      error.hidden = false;
    } else if (model.result) {
      value.textContent = `${formatDisplay(model.result.result)} ${model.result.toSymbol}`;
      status.textContent = model.result.approximate ? 'Resultado aproximado' : 'Resultado exacto';
      summary.textContent = model.result.summary;
      error.textContent = '';
      error.hidden = true;
    } else {
      value.textContent = '—';
      status.textContent = 'Esperando una cantidad';
      summary.textContent = 'Introduce una cantidad para ver su equivalencia.';
      error.textContent = '';
      error.hidden = true;
    }
    copy.disabled = !model.result || Boolean(model.error);
  }

  renderRecentConversions(entries) {
    const container = document.querySelector('#conversion-recent-list');
    const conversions = entries.filter((item) => item.recordType === 'conversion' && item.conversion).slice(0, 6);
    if (!conversions.length) {
      container.innerHTML = '<div class="empty-inline">Tus conversiones recientes aparecerán aquí.</div>';
      return;
    }
    container.innerHTML = conversions.map((item) => `<button type="button" class="conversion-recent-item" data-history-action="use" data-id="${escapeHTML(item.id)}"><span class="conversion-recent-main"><strong>${escapeHTML(item.conversion.amount)} ${escapeHTML(item.conversion.fromSymbol || item.conversion.fromUnit)} <span aria-hidden="true">→</span> ${escapeHTML(item.conversion.toSymbol || item.conversion.toUnit)}</strong><small>${escapeHTML(item.conversion.categoryName || item.conversion.category)}</small></span><span class="conversion-recent-result">${escapeHTML(item.result)}</span><span class="conversion-recent-arrow" aria-hidden="true">↗</span></button>`).join('');
  }

  renderNavigation(active, title) {
    document.querySelectorAll('.nav-item, .sidebar-settings-link').forEach((link) => {
      const selected = link.dataset.view === active;
      link.classList.toggle('is-active', selected);
      if (selected) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-view-panel]').forEach((panel) => { panel.hidden = panel.dataset.viewPanel !== active; });
    document.querySelector('#page-title').textContent = title;
    document.title = title === 'Calculadora' ? 'Calculadora — Operaciones, análisis y proyectos' : `${title} — Calculadora`;
    const descriptions = {
      calculator: 'Calculadora científica y de uso diario con operaciones, memoria, teclas científicas e historial reciente.',
      solver: 'Resuelve operaciones, ecuaciones y sistemas paso a paso con procedimientos explicados.',
      graph: 'Representa funciones, explora intervalos y consulta raíces, intersecciones y tablas de valores.',
      statistics: 'Analiza conjuntos de datos con estadística descriptiva, frecuencias, regresión y comparación.',
      finances: 'Calcula presupuestos, cuotas, intereses, compras y escenarios financieros.',
      conversions: 'Convierte magnitudes físicas, unidades y valores entre categorías de medida.',
      projects: 'Organiza cálculos, notas, escenarios y análisis en proyectos de trabajo.',
      templates: 'Guarda fórmulas parametrizadas y vuelve a ejecutar plantillas matemáticas.',
      history: 'Consulta, filtra, organiza y recupera tus cálculos y operaciones anteriores.',
      favorites: 'Accede a expresiones, resultados y colecciones que guardaste como favoritos.',
      privacy: 'Administra tus datos locales y de cuenta, exportaciones, sincronización y privacidad.',
      settings: 'Personaliza el tema, la precisión, las preferencias de cálculo y la cuenta.',
    };
    const description = descriptions[active] || 'Herramientas de cálculo, análisis y organización en Calculadora.';
    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta) descriptionMeta.content = description;
    const socialTitle = document.querySelector('meta[property="og:title"]');
    if (socialTitle) socialTitle.content = document.title;
    const socialDescription = document.querySelector('meta[property="og:description"]');
    if (socialDescription) socialDescription.content = description;
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.content = document.title;
    const twitterDescription = document.querySelector('meta[name="twitter:description"]');
    if (twitterDescription) twitterDescription.content = description;
    const groups = { calculator: 'Cálculo', solver: 'Cálculo', graph: 'Análisis', statistics: 'Análisis', finances: 'Análisis', conversions: 'Análisis', projects: 'Organización', templates: 'Organización', history: 'Organización', favorites: 'Organización', privacy: 'Cuenta', settings: 'Cuenta' };
    const breadcrumbGroup = document.querySelector('#breadcrumb-group');
    if (breadcrumbGroup) breadcrumbGroup.textContent = groups[active] || 'Inicio';
    const calculatorActive = active === 'calculator';
    document.querySelector('#mode-switch').hidden = !calculatorActive;
    document.querySelector('.topbar').classList.toggle('topbar-without-mode', !calculatorActive);
  }
  renderSettings(preferences) {
    document.querySelector('#theme-select').value = preferences.theme;
    document.querySelector('#precision-select').value = String(preferences.precision);
    document.querySelector('#angle-select').value = preferences.angleMode;
    document.querySelector('#sync-enabled').checked = Boolean(preferences.syncEnabled);
  }
  renderAccount(user) {
    const signedIn = Boolean(user?.id);
    const sessionState = signedIn ? 'signed-in' : 'guest';
    const sessionLabel = signedIn ? 'Sesión conectada' : 'Sin sesión iniciada';
    const localStatus = document.querySelector('#local-status');
    const localStatusLabel = document.querySelector('#local-status-label');
    const workspaceStatus = document.querySelector('#workspace-status');
    if (localStatus) {
      localStatus.dataset.sessionState = sessionState;
      localStatus.classList.toggle('is-signed-in', signedIn);
      localStatus.classList.toggle('is-guest', !signedIn);
      localStatus.setAttribute('aria-label', sessionLabel);
      localStatus.title = sessionLabel;
    }
    if (localStatusLabel) localStatusLabel.textContent = sessionLabel;
    if (workspaceStatus) {
      workspaceStatus.classList.toggle('is-signed-in', signedIn);
      workspaceStatus.classList.toggle('is-guest', !signedIn);
      workspaceStatus.setAttribute('aria-label', sessionLabel);
      workspaceStatus.title = sessionLabel;
    }
    const label = user?.username?.trim() || user?.displayName?.trim() || user?.email || 'Modo invitado';
    document.querySelector('#account-label').textContent = label;
    document.querySelector('#account-subtitle').textContent = signedIn ? (user.username ? user.email : 'Sincronización disponible') : 'Datos en este dispositivo';
    this.renderAvatar('account-avatar-image', 'account-avatar-initial', user);
    const headerName = user?.username?.trim() || user?.displayName?.trim() || user?.email || 'Modo invitado';
    const headerEmail = user?.email || 'Sesión local';
    for (const id of ['header-user-name', 'user-menu-name']) { const node = document.getElementById(id); if (node) node.textContent = headerName; }
    for (const id of ['header-user-email', 'user-menu-email']) { const node = document.getElementById(id); if (node) node.textContent = headerEmail; }
    this.renderAvatar('header-avatar-image', 'header-avatar-initial', user);
    document.querySelector('#account-signed-in').hidden = !signedIn;
    document.querySelector('#auth-form').hidden = signedIn;
    document.querySelector('#auth-tabs').hidden = signedIn;
    if (signedIn) {
      document.querySelector('#signed-email').textContent = user.email;
      this.renderAvatar('signed-avatar-image', 'signed-avatar-initial', user);
    }
  }
  renderAvatar(imageId, initialId, user, overrideUrl = undefined) {
    const image = document.getElementById(imageId);
    const initial = document.getElementById(initialId);
    if (!image || !initial) return;
    const label = user?.username?.trim() || user?.displayName?.trim() || user?.email || 'G';
    initial.textContent = label.slice(0, 1).toUpperCase();
    const url = overrideUrl === undefined ? user?.avatarUrl : overrideUrl;
    image.onerror = () => {
      image.hidden = true;
      image.removeAttribute('src');
      initial.hidden = false;
    };
    if (url) {
      image.src = url;
      image.hidden = false;
      initial.hidden = true;
    } else {
      image.hidden = true;
      image.removeAttribute('src');
      initial.hidden = false;
    }
  }
  renderProfileSettings(user) {
    const signedIn = Boolean(user);
    document.querySelector('#profile-guest').hidden = signedIn;
    document.querySelector('#profile-editor').hidden = !signedIn;
    if (!signedIn) return;
    const values = {
      'profile-account-id': user.id || '',
      'profile-first-name': user.firstName || '',
      'profile-last-name': user.lastName || '',
      'profile-username': user.username || '',
      'profile-email': user.email || '',
      'profile-bio': user.bio || '',
      'profile-job-title': user.jobTitle || '',
      'profile-company': user.company || '',
      'profile-website-url': user.websiteUrl || '',
      'profile-social-url': user.socialUrl || '',
      'profile-phone-country-code': user.phoneCountryCode || '+57',
      'profile-phone-number': user.phoneNumber || '',
      'profile-country': user.country || '',
      'profile-city': user.city || '',
      'profile-address': user.address || '',
      'profile-timezone': user.timezone || 'America/Bogota',
      'profile-language': user.preferredLanguage || 'es',
    };
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      if (field) field.value = value;
    }
    document.querySelector('#profile-bio-count').textContent = String((user.bio || '').length);
    document.querySelector('#profile-new-email').value = '';
    document.querySelector('#email-change-current-password').value = '';
    document.querySelector('#password-current').value = '';
    document.querySelector('#password-new').value = '';
    document.querySelector('#password-confirm').value = '';
    document.querySelector('#profile-avatar-zoom').value = '1';
    document.querySelector('#profile-avatar-zoom').disabled = true;
    document.querySelector('#profile-avatar-image').style.transformOrigin = 'center center';
    document.querySelector('#profile-avatar-image').style.transform = 'scale(1)';
    document.querySelector('#profile-avatar-zoom-value').textContent = '1×';
    for (const id of ['email-change-status', 'password-change-status', 'totp-setup-status', 'totp-disable-status']) {
      const status = document.getElementById(id);
      if (status) { status.textContent = ''; status.className = 'field-note security-status'; }
    }
    const phoneStatus = document.querySelector('#profile-phone-status');
    phoneStatus.textContent = user.phoneVerifiedAt ? 'Verificado' : 'No verificado. La verificación SMS todavía no está disponible.';
    phoneStatus.classList.toggle('is-verified', Boolean(user.phoneVerifiedAt));
    const notifications = user.notifications || {};
    const preferenceMap = {
      'pref-email-security': true,
      'pref-email-account-activity': notifications.email_account_activity === true,
      'pref-email-product-updates': notifications.email_product_updates === true,
      'pref-push-security': notifications.push_security === true,
      'pref-push-account-activity': notifications.push_account_activity === true,
      'pref-push-product-updates': notifications.push_product_updates === true,
      'pref-sms-security': notifications.sms_security === true,
      'pref-sms-account-activity': notifications.sms_account_activity === true,
      'pref-sms-product-updates': notifications.sms_product_updates === true,
    };
    for (const [id, checked] of Object.entries(preferenceMap)) {
      const checkbox = document.getElementById(id);
      if (checkbox) checkbox.checked = checked;
    }
    this.renderAvatar('profile-avatar-image', 'profile-avatar-initial', user);
    document.querySelector('#profile-remove-avatar').hidden = !user.avatarUrl;
    document.querySelector('#profile-avatar-status').textContent = user.avatarUrl ? 'Tu foto de perfil está guardada.' : 'JPEG, PNG o WebP. Máximo 1,4 MB.';
    document.querySelector('#profile-avatar-file').value = '';
  }
  previewProfileAvatar(url, user) {
    this.renderAvatar('profile-avatar-image', 'profile-avatar-initial', user, url);
    document.querySelector('#profile-avatar-status').textContent = 'La nueva foto se guardará al pulsar «Guardar perfil».';
    document.querySelector('#profile-remove-avatar').hidden = false;
  }
}
