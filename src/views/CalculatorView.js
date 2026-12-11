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
    const formattedExpression = formatExpression(model.expression.value);\n    if (this.expression.value !== formattedExpression) this.expression.value = formattedExpression;\n    this.expression.scrollLeft = this.expression.scrollWidth;
    this.result.textContent = model.result?.result ? formatDisplay(model.result.result) : '0';
    this.status.textContent = model.error ? model.error.message : model.hasResult ? 'Cálculo completado' : model.expression.value ? 'Vista previa' : 'Resultado listo';
    this.status.classList.toggle('is-error', Boolean(model.error));
    this.copyButton.disabled = !model.result || Boolean(model.error);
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
  renderHistory(entries) {
    const container = document.querySelector('#history-list');
    if (!entries.length) { container.innerHTML = '<div class="empty-state"><span class="empty-icon">◷</span><strong>No hay operaciones para mostrar</strong><p>Prueba otra búsqueda o realiza un nuevo cálculo.</p></div>'; return; }
    container.innerHTML = entries.map((item) => this.recordMarkup(item)).join('');
  }
  renderFavorites(entries) {
    const container = document.querySelector('#favorites-list');
    if (!entries.length) { container.innerHTML = '<div class="empty-state"><span class="empty-icon">☆</span><strong>Aún no tienes favoritos</strong><p>Guarda cualquier expresión desde la calculadora para encontrarla aquí.</p></div>'; return; }
    container.innerHTML = entries.map((item) => this.recordMarkup(item, true)).join('');
  }
  recordMarkup(item, favoriteView = false) {
    return `<article class="record-row">
      <div class="record-main"><div class="record-expression">${escapeHTML(item.name || item.expression)}</div><div class="record-result">${escapeHTML(item.result || 'Expresión guardada')}</div><div class="record-meta"><span>${escapeHTML(item.expression)}</span><span>${escapeHTML(formatTimestamp(item.createdAt))}</span>${item.lastUsedAt ? `<span>Usado ${escapeHTML(formatTimestamp(item.lastUsedAt))}</span>` : ''}<span>${escapeHTML(item.description || '')}</span><span>${escapeHTML(item.mode === 'scientific' ? `Científica · ${item.angleMode || 'DEG'}` : 'Estándar')}</span></div></div>
      <div class="record-actions">
        <button class="small-icon-button" type="button" title="Usar expresión" aria-label="Usar expresión" data-history-action="use" data-id="${escapeHTML(item.id)}">↗</button>
        ${favoriteView ? `<button class="small-icon-button" type="button" title="Editar nombre" aria-label="Editar nombre" data-history-action="rename" data-id="${escapeHTML(item.id)}">✎</button><button class="small-icon-button" type="button" title="Eliminar favorito" aria-label="Eliminar favorito" data-history-action="remove-favorite" data-id="${escapeHTML(item.id)}">×</button>` : `<button class="small-icon-button ${item.favorite ? 'is-favorite' : ''}" type="button" title="${item.favorite ? 'Quitar favorito' : 'Marcar favorito'}" aria-label="${item.favorite ? 'Quitar favorito' : 'Marcar favorito'}" data-history-action="favorite" data-id="${escapeHTML(item.id)}">${item.favorite ? '★' : '☆'}</button><button class="small-icon-button" type="button" title="Copiar resultado" aria-label="Copiar resultado" data-history-action="copy" data-id="${escapeHTML(item.id)}">⧉</button><button class="small-icon-button" type="button" title="Eliminar operación" aria-label="Eliminar operación" data-history-action="delete" data-id="${escapeHTML(item.id)}">×</button>`}
      </div>
    </article>`;
  }
  renderNavigation(active, title) {
    document.querySelectorAll('.nav-item').forEach((button) => {
      const selected = button.dataset.view === active;
      button.classList.toggle('is-active', selected);
      if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-view-panel]').forEach((panel) => { panel.hidden = panel.dataset.viewPanel !== active; });
    document.querySelector('#page-title').textContent = title;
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
    const signedIn = Boolean(user);
    const label = user?.username?.trim() || user?.displayName?.trim() || user?.email || 'Modo invitado';
    document.querySelector('#account-label').textContent = label;
    document.querySelector('#account-subtitle').textContent = signedIn ? (user.username ? user.email : 'Sincronización disponible') : 'Datos en este dispositivo';
    this.renderAvatar('account-avatar-image', 'account-avatar-initial', user);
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
    document.querySelector('#profile-display-name').value = user.displayName || '';
    document.querySelector('#profile-username').value = user.username || '';
    document.querySelector('#profile-email').value = user.email || '';
    document.querySelector('#profile-new-email').value = '';
    document.querySelector('#email-change-current-password').value = '';
    document.querySelector('#password-current').value = '';
    document.querySelector('#password-new').value = '';
    document.querySelector('#password-confirm').value = '';
    for (const id of ['email-change-status', 'password-change-status']) {
      const status = document.querySelector(`#${id}`);
      status.textContent = '';
      status.className = 'field-note security-status';
    }
    this.renderAvatar('profile-avatar-image', 'profile-avatar-initial', user);
    document.querySelector('#profile-remove-avatar').hidden = !user.avatarUrl;
    document.querySelector('#profile-avatar-status').textContent = user.avatarUrl ? 'Tu foto de perfil está guardada.' : 'Puedes subir una foto JPEG, PNG o WebP de hasta 1,4 MB.';
    document.querySelector('#profile-avatar-file').value = '';
  }
  previewProfileAvatar(url, user) {
    this.renderAvatar('profile-avatar-image', 'profile-avatar-initial', user, url);
    document.querySelector('#profile-avatar-status').textContent = 'La nueva foto se guardará al pulsar «Guardar perfil».';
    document.querySelector('#profile-remove-avatar').hidden = false;
  }
}
