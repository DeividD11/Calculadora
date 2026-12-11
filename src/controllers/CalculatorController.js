import { CalculatorEngine, CalculatorError, Rational } from '../services/CalculatorEngine.js';
import { createId, expressionDisplayPositionToRaw, expressionRawPositionToDisplay } from '../utils/format.js';

const VIEW_TITLES = { calculator: 'Calculadora', history: 'Historial', favorites: 'Favoritos', settings: 'Preferencias' };

export class CalculatorController {
  constructor({ model, history, preferences, repository, view, auth, user, cloudSync, profileService, accountSecurityService }) {
    this.model = model;
    this.history = history;
    this.preferences = preferences;
    this.repository = repository;
    this.view = view;
    this.auth = auth;
    this.user = user;
    this.cloudSync = cloudSync;
    this.profileService = profileService;
    this.accountSecurityService = accountSecurityService;
    this.engine = new CalculatorEngine();
    this.favorites = [];
    this.deletedHistoryIds = [];
    this.deletedFavoriteIds = [];
    this.activeView = 'calculator';
    this.authMode = 'login';
    this.persistQueue = Promise.resolve();
    this.syncPromise = null;
    this.syncRequested = false;
    this.accountScrollLock = null;
    this.accountFeedbackTimeout = null;
    this.pendingAvatarFile = null;
    this.avatarPreviewUrl = null;
    this.avatarDeleteRequested = false;
    this.sidebarScrollLock = null;
    this.settingsBaseline = [];
  }

  async initialize() {
    const stored = await this.repository.load();
    if (stored) {
      this.history.entries = Array.isArray(stored.history) ? stored.history : [];
      this.favorites = Array.isArray(stored.favorites) ? stored.favorites : [];
      this.deletedHistoryIds = Array.isArray(stored.deletedHistoryIds) ? stored.deletedHistoryIds : [];
      this.deletedFavoriteIds = Array.isArray(stored.deletedFavoriteIds) ? stored.deletedFavoriteIds : [];
      this.preferences.update(stored.preferences || {});
      this.model.angleMode = this.preferences.value.angleMode;
      this.model.precision = this.preferences.value.precision;
      this.model.mode = this.preferences.value.defaultMode;
      this.model.memory = stored.memory ?? null;
      this.cloudInitializedFor = stored.cloudInitializedFor || null;
    } else this.cloudInitializedFor = null;

    this.applyTheme(this.preferences.value.theme);
    this.view.renderSettings(this.preferences.value);
    this.view.renderCalculator(this.model);
    this.renderAll();
    this.bindEvents();
    this.view.renderAccount(null);
    this.view.renderProfileSettings(null);
    this.captureSettingsBaseline();

    const restoredUser = await this.auth.restore();
    if (restoredUser) {
      this.user.set(restoredUser);
      this.view.renderAccount(this.user.value);
      document.querySelector('#sync-status-text').textContent = 'Cuenta conectada';
      await this.afterLogin();
    }
  }

  bindEvents() {
    document.querySelector('#keypad').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.insert !== undefined) this.insert(button.dataset.insert);
      if (button.dataset.action) this.handleAction(button.dataset.action);
    });
    document.querySelector('#scientific-grid').addEventListener('click', (event) => {
      const button = event.target.closest('[data-insert]');
      if (button) this.insert(button.dataset.insert);
    });
    document.querySelector('.memory-row').addEventListener('click', (event) => {
      const button = event.target.closest('[data-key]');
      if (button) this.handleMemory(button.dataset.key);
    });
    const expressionInput = this.view.expression;
    expressionInput.setAttribute('inputmode', 'none');
    expressionInput.addEventListener('input', (event) => this.handleExpressionInput(event));
    expressionInput.addEventListener('focus', () => {
      if (this.isMobileCalculatorDevice()) expressionInput.blur();
    });
    document.querySelector('#expression-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); this.equals(); }
      if (event.key === 'Escape') { event.preventDefault(); this.clear(); }
    });
    document.addEventListener('keydown', (event) => this.handlePhysicalKeyboard(event));

    document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => this.navigate(button.dataset.view)));
    document.querySelector('#mobile-brand').addEventListener('click', () => {
      this.navigate('calculator');
      window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth' });
    });
    document.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => this.setMode(button.dataset.mode)));
    document.querySelectorAll('[data-angle]').forEach((button) => button.addEventListener('click', () => this.setAngle(button.dataset.angle)));
    document.querySelector('#copy-result').addEventListener('click', () => this.copyResult());
    document.querySelector('#save-favorite').addEventListener('click', () => this.saveCurrentFavorite());
    document.querySelector('#history-search').addEventListener('input', () => this.renderHistory());
    document.querySelector('#history-filter').addEventListener('change', () => this.renderHistory());
    document.querySelector('#clear-history').addEventListener('click', () => this.clearHistory());
    document.querySelector('#history-list').addEventListener('click', (event) => this.handleRecordAction(event));
    document.querySelector('#favorites-list').addEventListener('click', (event) => this.handleRecordAction(event));
    document.querySelector('#recent-history').addEventListener('click', (event) => this.handleRecordAction(event));

    document.querySelector('#settings-form').addEventListener('submit', (event) => this.saveSettings(event));
    document.querySelector('#save-profile').addEventListener('click', () => this.saveProfile());
    document.querySelector('#request-email-change').addEventListener('click', () => this.requestEmailChange());
    document.querySelector('#change-password').addEventListener('click', () => this.changePassword());
    document.querySelector('#email-change-confirm').addEventListener('click', () => {
      const token = document.querySelector('#email-change-token').value;
      this.confirmEmailChange(token);
    });
    document.querySelector('#email-change-cancel').addEventListener('click', () => {
      document.querySelector('#email-change-modal').close();
      document.querySelector('#email-change-token').value = '';
      document.querySelector('#email-change-status').textContent = '';
    });
    document.querySelector('#email-change-modal').addEventListener('close', () => {
      document.querySelector('#email-change-token').value = '';
    });
    document.querySelector('#profile-avatar-file').addEventListener('change', (event) => this.handleAvatarSelection(event));
    document.querySelector('#profile-remove-avatar').addEventListener('click', () => this.requestAvatarRemoval());
    document.querySelector('#profile-open-account').addEventListener('click', () => this.openAccount());
    const settingsForm = document.querySelector('#settings-form');
    settingsForm.addEventListener('input', () => this.updateSettingsDirtyState());
    settingsForm.addEventListener('change', () => this.updateSettingsDirtyState());
    document.querySelector('#discard-settings').addEventListener('click', () => this.discardSettingsChanges());
    document.querySelector('#theme-toggle').addEventListener('click', () => this.toggleTheme());
    document.querySelector('#mobile-menu').addEventListener('click', () => this.setSidebarOpen(!document.body.classList.contains('menu-open')));
    document.querySelector('#sidebar-backdrop').addEventListener('click', () => this.setSidebarOpen(false));
    window.addEventListener('resize', () => {
      this.configureExpressionInput();
      if (window.innerWidth > 700) this.setSidebarOpen(false);
    });
    window.addEventListener('pageshow', () => this.suppressMobileExpressionFocus());
    window.addEventListener('focus', () => this.suppressMobileExpressionFocus());
    window.addEventListener('pagehide', () => this.view.expression.blur());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.view.expression.blur();
      else this.suppressMobileExpressionFocus();
    });
    this.configureExpressionInput();

    document.querySelector('#open-account').addEventListener('click', () => { this.setSidebarOpen(false); this.openAccount(); });
    document.querySelector('#settings-account').addEventListener('click', () => this.openAccount());
    document.querySelector('#account-modal').addEventListener('close', () => {
      this.unlockDocumentScroll();
      this.clearAccountFeedback();
    });
    document.querySelectorAll('[data-auth-tab]').forEach((button) => button.addEventListener('click', () => this.switchAuthMode(button.dataset.authTab)));
    document.querySelector('#auth-form').addEventListener('submit', (event) => this.submitAuth(event));
    document.querySelector('#logout-button').addEventListener('click', () => this.logout());
    document.querySelector('#sync-now').addEventListener('click', () => this.openImportChoice());
    document.querySelectorAll('[data-import]').forEach((button) => button.addEventListener('click', () => this.performSync(button.dataset.import)));
    document.querySelector('#forgot-password').addEventListener('click', () => this.openRecovery());
    document.querySelector('#recovery-form').addEventListener('submit', (event) => this.submitRecovery(event));
    document.querySelector('#reset-form').addEventListener('submit', (event) => this.submitPasswordReset(event));
  }

  isMobileCalculatorDevice() {
    return window.matchMedia?.('(max-width: 700px), (pointer: coarse)').matches ?? window.innerWidth <= 700;
  }

  configureExpressionInput() {
    const input = this.view.expression;
    const mobile = this.isMobileCalculatorDevice();
    input.readOnly = mobile;
    input.setAttribute('inputmode', 'none');
    input.setAttribute('aria-readonly', String(mobile));
    document.querySelector('#expression-hint').textContent = mobile
      ? 'Usa las teclas de la calculadora para introducir la operación.'
      : 'Escribe una operación o utiliza el teclado de la calculadora.';
    if (mobile) input.blur();
  }

  suppressMobileExpressionFocus() {
    if (!this.isMobileCalculatorDevice() || this.activeView !== 'calculator') return;
    this.view.expression.blur();
  }

  handleExpressionInput(event) {
    const input = event.currentTarget;
    const displayStart = input.selectionStart ?? input.value.length;
    const displayEnd = input.selectionEnd ?? displayStart;
    const rawStart = expressionDisplayPositionToRaw(input.value, displayStart);
    const rawEnd = expressionDisplayPositionToRaw(input.value, displayEnd);
    const rawExpression = input.value.replace(/\s/g, '').slice(0, 512);
    this.model.setExpression(rawExpression);
    this.updatePreview({ cursorStart: Math.min(rawStart, rawExpression.length), cursorEnd: Math.min(rawEnd, rawExpression.length) });
  }

  setSidebarOpen(open) {
    const body = document.body;
    const backdrop = document.querySelector('#sidebar-backdrop');
    const menuButton = document.querySelector('#mobile-menu');
    if (open) {
      if (this.sidebarScrollLock || window.innerWidth > 700) return;
      const root = document.documentElement;
      const scrollY = window.scrollY || root.scrollTop || 0;
      this.sidebarScrollLock = {
        scrollY,
        rootOverflow: root.style.overflow,
        rootOverscrollBehavior: root.style.overscrollBehavior,
        rootScrollBehavior: root.style.scrollBehavior,
        bodyPosition: body.style.position,
        bodyTop: body.style.top,
        bodyLeft: body.style.left,
        bodyRight: body.style.right,
        bodyWidth: body.style.width,
        bodyOverflow: body.style.overflow,
        bodyOverscrollBehavior: body.style.overscrollBehavior
      };
      root.style.overflow = 'hidden';
      root.style.overscrollBehavior = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${scrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      body.classList.add('menu-open');
      backdrop.hidden = false;
      menuButton.setAttribute('aria-expanded', 'true');
      menuButton.setAttribute('aria-label', 'Cerrar navegación');
      return;
    }

    body.classList.remove('menu-open');
    backdrop.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Abrir navegación');
    const state = this.sidebarScrollLock;
    if (!state) return;
    this.sidebarScrollLock = null;
    const root = document.documentElement;
    root.style.overflow = state.rootOverflow;
    root.style.overscrollBehavior = state.rootOverscrollBehavior;
    root.style.scrollBehavior = 'auto';
    body.style.position = state.bodyPosition;
    body.style.top = state.bodyTop;
    body.style.left = state.bodyLeft;
    body.style.right = state.bodyRight;
    body.style.width = state.bodyWidth;
    body.style.overflow = state.bodyOverflow;
    body.style.overscrollBehavior = state.bodyOverscrollBehavior;
    window.scrollTo(0, state.scrollY);
    root.style.scrollBehavior = state.rootScrollBehavior;
  }

  captureSettingsBaseline(scope = 'all') {
    const form = document.querySelector('#settings-form');
    if (!form) return;
    const profileFields = new Set(['profile-display-name', 'profile-username', 'profile-avatar-file']);
    const preferenceFields = new Set(['theme-select', 'precision-select', 'angle-select', 'sync-enabled']);
    const targetFields = scope === 'profile' ? profileFields : scope === 'preferences' ? preferenceFields : null;
    const snapshot = (element) => ({
      element,
      value: element.type === 'file' ? '' : element.value,
      checked: 'checked' in element ? element.checked : null
    });
    if (!targetFields || !this.settingsBaseline.length) {
      this.settingsBaseline = [...form.querySelectorAll('input, select, textarea')].map(snapshot);
    } else {
      const updates = new Map([...form.querySelectorAll('input, select, textarea')]
        .filter((element) => targetFields.has(element.id))
        .map((element) => [element, snapshot(element)]));
      this.settingsBaseline = this.settingsBaseline.map((entry) => updates.get(entry.element) || entry);
    }
    this.updateSettingsDirtyState();
  }

  hasSettingsChanges() {
    if (this.pendingAvatarFile || this.avatarDeleteRequested) return true;
    return this.settingsBaseline.some(({ element, value, checked }) => {
      const currentValue = element.type === 'file' ? (element.files?.length ? element.value : '') : element.value;
      return currentValue !== value || (checked !== null && element.checked !== checked);
    });
  }

  updateSettingsDirtyState() {
    const button = document.querySelector('#discard-settings');
    if (!button) return;
    const changed = this.hasSettingsChanges();
    button.hidden = !changed;
    button.disabled = !changed;
    button.setAttribute('aria-hidden', String(!changed));
  }

  discardSettingsChanges() {
    if (!this.hasSettingsChanges()) {
      this.updateSettingsDirtyState();
      return;
    }
    this.pendingAvatarFile = null;
    this.avatarDeleteRequested = false;
    this.clearAvatarPreview();
    this.view.renderSettings(this.preferences.value);
    this.view.renderProfileSettings(this.user.value);
    this.applyTheme(this.preferences.value.theme);
    this.captureSettingsBaseline();
    this.showToast('Se restauraron los últimos valores guardados.', 'success');
  }

  persist() {
    const state = {
      history: this.history.entries,
      favorites: this.favorites,
      deletedHistoryIds: this.deletedHistoryIds.slice(-1000),
      deletedFavoriteIds: this.deletedFavoriteIds.slice(-1000),
      preferences: this.preferences.value,
      memory: this.model.memory,
      cloudInitializedFor: this.cloudInitializedFor || null
    };
    this.persistQueue = this.persistQueue.then(() => this.repository.save(state)).catch(() => false);
    return this.persistQueue;
  }

  renderAll() {
    this.view.renderCalculator(this.model);
    this.view.renderRecent(this.history.entries);
    this.renderHistory();
    this.view.renderFavorites(this.favorites);
    document.querySelector('#history-count').textContent = String(this.history.entries.length);
    document.querySelector('#angle-control').hidden = this.model.mode !== 'scientific';
    document.querySelector('#scientific-grid').hidden = this.model.mode !== 'scientific';
    document.querySelectorAll('[data-mode]').forEach((button) => {
      const selected = button.dataset.mode === this.model.mode;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('[data-angle]').forEach((button) => {
      const selected = button.dataset.angle === this.model.angleMode;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  updatePreview({ cursorStart = null, cursorEnd = cursorStart } = {}) {
    const expression = this.model.expression.value.trim();
    if (!expression) { this.model.result = null; this.model.error = null; }
    else {
      try {
        this.model.result = this.engine.evaluate(expression, { angleMode: this.model.angleMode, precision: this.model.precision });
        this.model.lastResultCanonical = this.model.result.canonical;
        this.model.error = null;
      } catch (error) {
        this.model.error = error instanceof CalculatorError ? error : new CalculatorError('No se pudo evaluar esta expresión.', 'INTERNAL');
        this.model.result = null;
      }
    }
    this.view.renderCalculator(this.model);
    if (cursorStart !== null) {
      const start = expressionRawPositionToDisplay(this.model.expression.value, cursorStart);
      const end = expressionRawPositionToDisplay(this.model.expression.value, cursorEnd ?? cursorStart);
      this.view.expression.setSelectionRange(start, end);
    }
    this.persist();
  }

  insert(value) {
    const operators = ['+', '-', '*', '/', '^', '%', '!'];
    let start = this.model.expression.value.length;
    let end = start;
    if (this.model.hasResult) {
      if (operators.includes(value)) this.model.expression.set(`(${this.model.lastResultCanonical ?? this.model.result?.canonical ?? '0'})`);
      else this.model.expression.clear();
      this.model.hasResult = false;
      start = end = this.model.expression.value.length;
    } else if (document.activeElement === this.view.expression && !this.view.expression.readOnly) {
      start = expressionDisplayPositionToRaw(this.view.expression.value, this.view.expression.selectionStart ?? this.view.expression.value.length);
      end = expressionDisplayPositionToRaw(this.view.expression.value, this.view.expression.selectionEnd ?? start);
    }
    const nextPosition = this.model.insert(value, start, end);
    this.updatePreview({ cursorStart: nextPosition });
  }

  handleAction(action) {
    if (action === 'clear') this.clear();
    else if (action === 'backspace') this.deleteLast();
    else if (action === 'equals') this.equals();
    else if (action === 'sign') this.toggleSign();
  }
  clear() {
    this.model.clear();
    this.updatePreview({ cursorStart: 0 });
  }
  deleteLast() {
    const input = this.view.expression;
    let start = this.model.expression.value.length;
    let end = start;
    if (document.activeElement === input && !input.readOnly) {
      start = expressionDisplayPositionToRaw(input.value, input.selectionStart ?? input.value.length);
      end = expressionDisplayPositionToRaw(input.value, input.selectionEnd ?? start);
    }
    const next = this.model.backspace(start, end);
    this.updatePreview({ cursorStart: next });
  }
  toggleSign() {
    const expression = this.model.expression.value.trim();
    if (!expression) { this.model.setExpression('-'); }
    else if (expression.startsWith('-(') && expression.endsWith(')')) this.model.setExpression(expression.slice(2, -1));
    else this.model.setExpression(`-(${expression})`);
    this.updatePreview({ cursorStart: this.model.expression.value.length });
  }
  equals() {
    const expression = this.model.expression.value.trim();
    if (!expression) return;
    try {
      const result = this.engine.evaluate(expression, { angleMode: this.model.angleMode, precision: this.model.precision });
      this.model.result = result;
      this.model.lastResultCanonical = result.canonical;
      this.model.error = null;
      this.model.hasResult = true;
      const record = {
        id: createId(), expression, result: result.result,
        createdAt: new Date().toISOString(), mode: this.model.mode,
        angleMode: this.model.mode === 'scientific' ? this.model.angleMode : null,
        favorite: false, approximate: result.isApproximate
      };
      this.history.add(record);
      this.persist();
      this.requestBackgroundSync();
      this.renderAll();
      this.view.renderCalculator(this.model);
      this.showToast('Operación calculada y guardada en el historial.', 'success');
    } catch (error) {
      this.model.error = error instanceof CalculatorError ? error : new CalculatorError('No se pudo completar el cálculo.', 'INTERNAL');
      this.model.result = null;
      this.model.hasResult = false;
      this.view.renderCalculator(this.model);
      this.showToast(this.model.error.message, 'error');
    }
  }

  handlePhysicalKeyboard(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target === this.view.expression) return;
    const editable = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable;
    if (editable && target !== this.view.expression) return;
    if (event.key === 'Enter' || event.key === '=') { event.preventDefault(); this.equals(); return; }
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
      event.preventDefault();
      this.setSidebarOpen(false);
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); this.clear(); return; }
    if (event.key === 'Backspace') { if (target !== this.view.expression) { event.preventDefault(); this.deleteLast(); } return; }
    if (/^[0-9.+\-*/^()%!,]$/.test(event.key)) {
      if (target !== this.view.expression) event.preventDefault();
      this.insert(event.key);
    }
  }

  handleMemory(action) {
    if (action === 'MC') this.model.memory = null;
    else if (action === 'MR') {
      if (this.model.memory === null) return this.showToast('La memoria está vacía.', 'error');
      this.insert(this.model.memory);
      return;
    } else {
      const current = this.currentRational();
      if (!current) return this.showToast('Primero realiza un cálculo válido.', 'error');
      const toMemory = (value) => {
        const decimal = value.toCanonical(24);
        return value.decimalExponent() >= 16 || value.decimalExponent() < -6 || decimal.length > 400 ? value.toScientific(17) : decimal;
      };
      if (action === 'MS') this.model.memory = toMemory(current);
      if (action === 'M+') this.model.memory = toMemory(Rational.from(this.model.memory ?? '0').add(current));
      if (action === 'M-') this.model.memory = toMemory(Rational.from(this.model.memory ?? '0').sub(current));
    }
    this.persist();
    this.view.renderCalculator(this.model);
    this.showToast(action === 'MC' ? 'Memoria borrada.' : 'Memoria actualizada.', 'success');
  }
  currentRational() {
    if (this.model.result?.exact instanceof Rational) return this.model.result.exact;
    if (this.model.result?.canonical) return Rational.from(this.model.result.canonical);
    return null;
  }

  saveCurrentFavorite() {
    const expression = this.model.expression.value.trim();
    if (!expression) return this.showToast('No hay una expresión para guardar.', 'error');
    const existing = this.favorites.some((item) => item.expression === expression);
    if (existing) return this.showToast('Esta expresión ya está en favoritos.');
    const defaultName = expression.slice(0, 30);
    const name = window.prompt('Nombre para este favorito:', defaultName);
    if (name === null) return;
    const description = window.prompt('Descripción opcional:', '') ?? '';
    this.favorites.unshift({ id: createId(), name: name.trim().slice(0, 64) || defaultName, expression, result: this.model.result?.result || '', description: description.trim().slice(0, 500), createdAt: new Date().toISOString(), lastUsedAt: null, mode: this.model.mode, angleMode: this.model.angleMode });
    this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Expresión guardada en favoritos.', 'success');
  }

  handleRecordAction(event) {
    const button = event.target.closest('[data-history-action]');
    if (!button) return;
    const { historyAction: action, id } = button.dataset;
    const historyItem = this.history.find(id);
    const favorite = this.favorites.find((item) => item.id === id);
    const item = historyItem || favorite;
    if (!item && !['remove-favorite'].includes(action)) return;
    if (action === 'use') {
      if (favorite) { favorite.lastUsedAt = new Date().toISOString(); this.persist(); this.requestBackgroundSync(); }
      this.model.setExpression(item.expression);
      this.model.angleMode = item.angleMode || this.model.angleMode;
      this.navigate('calculator');
      this.updatePreview({ cursorStart: this.model.expression.value.length });
    } else if (action === 'copy') {
      this.copyText(item.result);
    } else if (action === 'favorite') {
      this.history.toggleFavorite(id);
      if (this.history.find(id)?.favorite) { this.deletedFavoriteIds = this.deletedFavoriteIds.filter((value) => value !== id); this.favorites.unshift({ id, name: item.expression.slice(0, 40), expression: item.expression, result: item.result, createdAt: item.createdAt, mode: item.mode, angleMode: item.angleMode }); }
      else { this.deletedFavoriteIds.push(id); this.favorites = this.favorites.filter((entry) => entry.id !== id); }
      this.persist(); this.renderAll(); this.requestBackgroundSync();
    } else if (action === 'delete') {
      this.history.remove(id); this.favorites = this.favorites.filter((entry) => entry.id !== id); this.deletedHistoryIds.push(id); this.deletedFavoriteIds.push(id); this.persist(); this.renderAll(); this.requestBackgroundSync();
    } else if (action === 'remove-favorite') {
      this.favorites = this.favorites.filter((entry) => entry.id !== id);
      this.deletedFavoriteIds.push(id);
      const matching = this.history.find(id); if (matching) matching.favorite = false;
      this.persist(); this.renderAll(); this.requestBackgroundSync();
    } else if (action === 'rename') {
      const nextName = window.prompt('Nuevo nombre del favorito:', favorite?.name || '');
      if (nextName !== null) { const found = this.favorites.find((entry) => entry.id === id); if (found) found.name = nextName.trim().slice(0, 64) || found.expression.slice(0, 40); this.persist(); this.renderAll(); this.requestBackgroundSync(); }
    }
  }

  renderHistory() {
    const query = document.querySelector('#history-search')?.value || '';
    const filter = document.querySelector('#history-filter')?.value || 'all';
    this.view.renderHistory(this.history.search(query, filter));
  }
  clearHistory() {
    if (!this.history.entries.length) return this.showToast('El historial ya está vacío.');
    if (!window.confirm('¿Eliminar todas las operaciones del historial? Los favoritos se conservarán.')) return;
    this.deletedHistoryIds.push(...this.history.entries.map((entry) => entry.id));
    this.history.clear(); this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Historial eliminado.');
  }
  navigate(view) {
    if (!VIEW_TITLES[view]) return;
    this.activeView = view;
    this.view.renderNavigation(view, VIEW_TITLES[view]);
    this.setSidebarOpen(false);
    if (view === 'history') this.renderHistory();
    if (view === 'favorites') this.view.renderFavorites(this.favorites);
    if (view === 'settings') this.view.renderProfileSettings(this.user.value);
  }
  setMode(mode) { this.model.mode = mode; this.preferences.update({ defaultMode: mode }); this.renderAll(); this.persist(); this.requestBackgroundSync(); }
  setAngle(angle) { this.model.angleMode = angle; this.preferences.update({ angleMode: angle }); this.updatePreview(); this.renderAll(); this.persist(); this.requestBackgroundSync(); }

  async saveSettings(event) {
    event.preventDefault();
    const patch = {
      theme: document.querySelector('#theme-select').value,
      precision: Number(document.querySelector('#precision-select').value),
      angleMode: document.querySelector('#angle-select').value,
      syncEnabled: document.querySelector('#sync-enabled').checked
    };
    this.preferences.update(patch);
    this.model.precision = patch.precision;
    this.model.angleMode = patch.angleMode;
    this.applyTheme(patch.theme);
    this.updatePreview();
    this.persist();
    this.captureSettingsBaseline('preferences');
    if (this.user.authenticated) {
      try { await this.cloudSync.updatePreferences(this.preferences.value); }
      catch { this.showToast('Preferencias guardadas localmente; la nube no está disponible.', 'error'); return; }
    }
    this.requestBackgroundSync();
    this.showToast('Preferencias guardadas.', 'success');
  }
  applyTheme(theme) {
    const actual = theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
    document.documentElement.dataset.theme = actual;
  }
  toggleTheme() {
    const current = document.documentElement.dataset.theme || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    this.preferences.update({ theme: next });
    document.querySelector('#theme-select').value = next;
    this.applyTheme(next); this.persist(); this.captureSettingsBaseline('preferences'); this.requestBackgroundSync();
  }

  lockDocumentScroll() {
    if (this.accountScrollLock) return;

    const root = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY || root.scrollTop || 0;

    this.accountScrollLock = {
      scrollY,
      rootOverflow: root.style.overflow,
      rootOverscrollBehavior: root.style.overscrollBehavior,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior
    };

    root.classList.add('dialog-scroll-locked');
    body.classList.add('dialog-scroll-locked');
    root.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
  }

  unlockDocumentScroll() {
    const state = this.accountScrollLock;
    if (!state) return;

    this.accountScrollLock = null;
    const root = document.documentElement;
    const body = document.body;
    root.classList.remove('dialog-scroll-locked');
    body.classList.remove('dialog-scroll-locked');
    root.style.overflow = state.rootOverflow;
    root.style.overscrollBehavior = state.rootOverscrollBehavior;
    body.style.position = state.bodyPosition;
    body.style.top = state.bodyTop;
    body.style.left = state.bodyLeft;
    body.style.right = state.bodyRight;
    body.style.width = state.bodyWidth;
    body.style.overflow = state.bodyOverflow;
    body.style.overscrollBehavior = state.bodyOverscrollBehavior;
    window.scrollTo(0, state.scrollY);
  }

  clearAccountFeedback() {
    if (this.accountFeedbackTimeout) {
      clearTimeout(this.accountFeedbackTimeout);
      this.accountFeedbackTimeout = null;
    }
    const feedback = document.querySelector('#account-feedback');
    if (!feedback) return;
    feedback.hidden = true;
    feedback.className = 'account-feedback';
    feedback.textContent = '';
  }

  openAccount() {
    this.view.renderAccount(this.user.value);
    const modal = document.querySelector('#account-modal');
    if (!modal.open) {
      this.clearAccountFeedback();
      this.lockDocumentScroll();
      try {
        modal.showModal();
      } catch (error) {
        this.unlockDocumentScroll();
        throw error;
      }
    }
  }
  switchAuthMode(mode) {
    this.authMode = mode;
    document.querySelectorAll('[data-auth-tab]').forEach((button) => {
      const active = button.dataset.authTab === mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    const confirm = document.querySelector('#confirm-password-wrap');
    confirm.hidden = mode !== 'register';
    const password = document.querySelector('#auth-password');
    password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    document.querySelector('#auth-submit').textContent = mode === 'register' ? 'Crear cuenta' : 'Iniciar sesión';
    document.querySelector('#forgot-password').hidden = mode === 'register';
  }
  async submitAuth(event) {
    event.preventDefault();
    const email = document.querySelector('#auth-email').value.trim();
    const password = document.querySelector('#auth-password').value;
    const submit = document.querySelector('#auth-submit');
    if (this.authMode === 'register' && password !== document.querySelector('#auth-confirm-password').value) return this.showToast('Las contraseñas no coinciden.', 'error');
    submit.disabled = true; submit.textContent = 'Conectando…';
    try {
      const user = this.authMode === 'register' ? await this.auth.register(email, password) : await this.auth.login(email, password);
      this.user.set(user);
      this.view.renderAccount(user);
      document.querySelector('#account-modal').close();
      this.showToast(this.authMode === 'register' ? 'Cuenta creada correctamente.' : 'Sesión iniciada.', 'success');
      await this.afterLogin();
    } catch (error) { this.showToast(error.message, 'error'); }
    finally { submit.disabled = false; submit.textContent = this.authMode === 'register' ? 'Crear cuenta' : 'Iniciar sesión'; }
  }
  async afterLogin() {
    try {
      const profile = await this.profileService.getProfile();
      this.user.set(profile);
    } catch (error) {
      this.showToast(`La sesión está activa, pero no se pudo cargar el perfil: ${error.message}`, 'error');
    }
    this.view.renderAccount(this.user.value);
    this.view.renderProfileSettings(this.user.value);
    this.captureSettingsBaseline();
    document.querySelector('#sync-status-text').textContent = 'Cuenta conectada';
    if (this.cloudInitializedFor !== this.user.value.id) {
      try {
        const cloud = await this.cloudSync.fetchAll();
        if (this.history.entries.length || this.favorites.length) {
          document.querySelector('#import-modal').showModal();
        } else {
          this.applyCloudData(cloud);
          this.cloudInitializedFor = this.user.value.id; await this.persist();
        }
      } catch { this.showToast('Tu cuenta está activa, pero aún no se pudieron cargar los datos de la nube.', 'error'); }
    }
  }
  openImportChoice() { document.querySelector('#import-modal').showModal(); }
  async performSync(mode) {
    const modal = document.querySelector('#import-modal');
    modal.close();
    try {
      const cloud = await this.cloudSync.fetchAll();
      if (mode === 'cloud') {
        this.deletedHistoryIds = [];
        this.deletedFavoriteIds = [];
        this.applyCloudData(cloud);
      } else if (mode === 'merge') {
        const deletedHistory = new Set(this.deletedHistoryIds);
        const deletedFavorites = new Set(this.deletedFavoriteIds);
        const mergedHistory = new Map([...(cloud.history || []).filter((item) => !deletedHistory.has(item.id)), ...this.history.entries].map((item) => [item.id, item]));
        const mergedFavorites = new Map([...(cloud.favorites || []).filter((item) => !deletedFavorites.has(item.id)), ...this.favorites].map((item) => [item.id, item]));
        this.history.entries = [...mergedHistory.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 500);
        this.favorites = [...mergedFavorites.values()];
      } else if (mode === 'local') {
        this.cloudInitializedFor = this.user.value.id;
        this.preferences.update({ syncEnabled: false });
        this.view.renderSettings(this.preferences.value);
        await this.persist();
        this.showToast('Los historiales permanecen separados. La sincronización automática está desactivada.', 'success'); return;
      }
      const response = await this.cloudSync.syncAll({ history: this.history.entries, favorites: this.favorites, preferences: this.preferences.value, mode: 'merge', deletedHistoryIds: this.deletedHistoryIds, deletedFavoriteIds: this.deletedFavoriteIds });
      if (response.history) this.history.entries = response.history;
      if (response.favorites) this.favorites = response.favorites;
      this.deletedHistoryIds = []; this.deletedFavoriteIds = [];
      this.cloudInitializedFor = this.user.value.id;
      await this.persist(); this.renderAll();
      document.querySelector('#sync-status-text').textContent = 'Sincronización completada';
      this.showToast('Tus datos se sincronizaron correctamente.', 'success');
    } catch (error) { this.showToast(`No se pudo sincronizar: ${error.message}`, 'error'); }
  }
  requestBackgroundSync() {
    if (!this.user.authenticated || !this.preferences.value.syncEnabled || this.cloudInitializedFor !== this.user.value.id) return;
    this.syncRequested = true;
    if (this.syncPromise) return;
    this.syncPromise = (async () => {
      while (this.syncRequested) {
        this.syncRequested = false;
        try {
          await this.cloudSync.syncAll({
            history: this.history.entries,
            favorites: this.favorites,
            preferences: this.preferences.value,
            deletedHistoryIds: this.deletedHistoryIds,
            deletedFavoriteIds: this.deletedFavoriteIds
          });
          this.deletedHistoryIds = [];
          this.deletedFavoriteIds = [];
          document.querySelector('#sync-status-text').textContent = 'Sincronizado';
          await this.persist();
        } catch {
          document.querySelector('#sync-status-text').textContent = 'Cambios locales pendientes de sincronizar';
          break;
        }
      }
    })().finally(() => { this.syncPromise = null; });
  }

  applyCloudData(data) {
    this.history.entries = Array.isArray(data.history) ? data.history : [];
    this.favorites = Array.isArray(data.favorites) ? data.favorites : [];
    if (data.preferences) {
      this.preferences.update(data.preferences);
      this.model.precision = this.preferences.value.precision;
      this.model.angleMode = this.preferences.value.angleMode;
      this.applyTheme(this.preferences.value.theme);
      this.view.renderSettings(this.preferences.value);
      this.captureSettingsBaseline('preferences');
    }
    this.renderAll();
  }
  async logout() {
    try { await this.auth.logout(); } catch { /* local session still cleared by service */ }
    this.user.set(null);
    this.clearAvatarPreview();
    this.pendingAvatarFile = null;
    this.avatarDeleteRequested = false;
    this.view.renderAccount(null);
    this.view.renderProfileSettings(null);
    this.showToast('Sesión cerrada. Tus datos locales se conservan.', 'success');
  }
  handleAvatarSelection(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      event.target.value = '';
      this.showToast('Selecciona una imagen JPEG, PNG o WebP.', 'error');
      return;
    }
    if (file.size < 1 || file.size > 1_400_000) {
      event.target.value = '';
      this.showToast('La imagen no puede superar 1,4 MB.', 'error');
      return;
    }
    this.clearAvatarPreview();
    this.pendingAvatarFile = file;
    this.avatarDeleteRequested = false;
    this.avatarPreviewUrl = URL.createObjectURL(file);
    this.view.previewProfileAvatar(this.avatarPreviewUrl, this.user.value);
    this.updateSettingsDirtyState();
  }
  requestAvatarRemoval() {
    if (!this.user.authenticated) return;
    this.clearAvatarPreview();
    this.pendingAvatarFile = null;
    this.avatarDeleteRequested = true;
    document.querySelector('#profile-avatar-file').value = '';
    this.view.previewProfileAvatar('', this.user.value);
    document.querySelector('#profile-avatar-status').textContent = 'La foto se quitará cuando guardes el perfil.';
    this.updateSettingsDirtyState();
  }
  clearAvatarPreview() {
    if (this.avatarPreviewUrl) URL.revokeObjectURL(this.avatarPreviewUrl);
    this.avatarPreviewUrl = null;
  }
  async saveProfile() {
    if (!this.user.authenticated) return this.openAccount();
    const button = document.querySelector('#save-profile');
    const displayName = document.querySelector('#profile-display-name').value.trim();
    const username = document.querySelector('#profile-username').value.trim();
    if (username && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,23}$/.test(username)) {
      return this.showToast('El usuario debe tener entre 3 y 24 caracteres y solo puede incluir letras, números, puntos, guiones y guiones bajos.', 'error');
    }
    button.disabled = true;
    button.textContent = 'Guardando…';
    let profileSaved = false;
    try {
      let updated = await this.profileService.updateProfile({ displayName, username });
      profileSaved = true;
      this.user.set(updated);
      if (this.pendingAvatarFile) {
        updated = await this.profileService.uploadAvatar(this.pendingAvatarFile);
        this.pendingAvatarFile = null;
        this.avatarDeleteRequested = false;
      } else if (this.avatarDeleteRequested) {
        updated = await this.profileService.deleteAvatar();
        this.avatarDeleteRequested = false;
      }
      this.user.set(updated);
      this.clearAvatarPreview();
      this.view.renderAccount(this.user.value);
      this.view.renderProfileSettings(this.user.value);
      this.captureSettingsBaseline('profile');
      this.showToast('Tu perfil se actualizó correctamente.', 'success');
    } catch (error) {
      this.view.renderAccount(this.user.value);
      if (profileSaved) {
        this.pendingAvatarFile = null;
        this.avatarDeleteRequested = false;
        this.clearAvatarPreview();
        this.view.renderProfileSettings(this.user.value);
        this.captureSettingsBaseline('profile');
        this.showToast(`El nombre y el usuario se guardaron, pero no se pudo actualizar la foto: ${error.message}`, 'error');
      } else {
        this.showToast(error.message, 'error');
      }
    } finally {
      button.disabled = false;
      button.textContent = 'Guardar perfil';
    }
  }
  openRecovery() {
    document.querySelector('#account-modal').close();
    document.querySelector('#recovery-email').value = document.querySelector('#auth-email').value;
    document.querySelector('#recovery-modal').showModal();
  }
  async submitRecovery(event) {
    event.preventDefault();
    try {
      await this.auth.requestRecovery(document.querySelector('#recovery-email').value.trim());
      document.querySelector('#recovery-modal').close();
      this.showToast('Si la cuenta existe, recibirás instrucciones en el correo indicado.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }


  async requestEmailChange() {
    if (!this.user.authenticated) return this.openAccount();
    const email = document.querySelector('#profile-new-email').value.trim();
    const currentPassword = document.querySelector('#email-change-current-password').value;
    const button = document.querySelector('#request-email-change');
    const status = document.querySelector('#email-change-status');
    if (!email || !currentPassword) {
      status.textContent = 'Escribe el correo nuevo y tu contraseña actual.';
      status.className = 'field-note security-status is-error';
      return;
    }
    button.disabled = true;
    button.textContent = 'Enviando enlace…';
    status.textContent = '';
    try {
      const result = await this.accountSecurityService.requestEmailChange(email, currentPassword);
      document.querySelector('#email-change-current-password').value = '';
      status.textContent = result.message || 'Revisa el correo nuevo y confirma el enlace.';
      status.className = 'field-note security-status is-success';
      this.showToast(result.message || 'Enviamos un enlace de confirmación.', 'success');
    } catch (error) {
      status.textContent = error.message;
      status.className = 'field-note security-status is-error';
      this.showToast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Enviar confirmación';
    }
  }

  async changePassword() {
    if (!this.user.authenticated) return this.openAccount();
    const currentPassword = document.querySelector('#password-current').value;
    const newPassword = document.querySelector('#password-new').value;
    const confirmation = document.querySelector('#password-confirm').value;
    const button = document.querySelector('#change-password');
    const status = document.querySelector('#password-change-status');
    if (!currentPassword || newPassword.length < 10) {
      status.textContent = 'La contraseña nueva debe tener al menos 10 caracteres.';
      status.className = 'field-note security-status is-error';
      return;
    }
    if (newPassword !== confirmation) {
      status.textContent = 'Las contraseñas nuevas no coinciden.';
      status.className = 'field-note security-status is-error';
      return;
    }
    button.disabled = true;
    button.textContent = 'Actualizando…';
    status.textContent = '';
    try {
      const result = await this.accountSecurityService.changePassword(currentPassword, newPassword);
      document.querySelector('#password-current').value = '';
      document.querySelector('#password-new').value = '';
      document.querySelector('#password-confirm').value = '';
      status.textContent = result.message || 'Contraseña actualizada correctamente.';
      status.className = 'field-note security-status is-success';
      this.showToast(result.message || 'Contraseña actualizada.', 'success');
    } catch (error) {
      status.textContent = error.message;
      status.className = 'field-note security-status is-error';
      this.showToast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'Cambiar contraseña';
    }
  }

  promptEmailChangeConfirmation(token) {
    const input = document.querySelector('#email-change-token');
    const status = document.querySelector('#email-change-confirm-status');
    input.value = token;
    status.textContent = 'Comprueba que solicitaste este cambio. Al confirmar, el correo de tu cuenta se actualizará y tendrás que iniciar sesión de nuevo.';
    status.className = 'field-note security-status';
    document.querySelector('#email-change-modal').showModal();
  }

  async confirmEmailChange(token) {
    const dialog = document.querySelector('#email-change-modal');
    const button = document.querySelector('#email-change-confirm');
    const status = document.querySelector('#email-change-confirm-status');
    if (!token || token.length < 32) {
      status.textContent = 'El enlace de confirmación no es válido. Solicita un nuevo cambio de correo.';
      status.className = 'field-note security-status is-error';
      return;
    }

    button.disabled = true;
    button.textContent = 'Confirmando…';
    status.textContent = '';
    try {
      const result = await this.accountSecurityService.confirmEmailChange(token);
      this.auth.clearSession();
      this.user.set(null);
      this.view.renderAccount(null);
      this.view.renderProfileSettings(null);
      document.querySelector('#email-change-token').value = '';
      dialog.close();
      this.openAccount();
      this.switchAuthMode('login');
      this.showToast(result.message || 'Correo actualizado. Inicia sesión de nuevo.', 'success');
    } catch (error) {
      status.textContent = error.message || 'No se pudo confirmar el cambio de correo.';
      status.className = 'field-note security-status is-error';
    } finally {
      button.disabled = false;
      button.textContent = 'Confirmar cambio de correo';
    }
  }

  async submitPasswordReset(event) {
    event.preventDefault();
    const token = document.querySelector('#reset-token').value;
    const password = document.querySelector('#reset-password').value;
    const confirmation = document.querySelector('#reset-confirm-password').value;
    if (password !== confirmation) return this.showToast('Las contraseñas no coinciden.', 'error');
    const submit = document.querySelector('#reset-submit');
    submit.disabled = true; submit.textContent = 'Actualizando…';
    try {
      await this.auth.resetPassword(token, password);
      document.querySelector('#reset-modal').close();
      this.openAccount();
      this.switchAuthMode('login');
      this.showToast('Contraseña actualizada. Ya puedes iniciar sesión.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
    finally { submit.disabled = false; submit.textContent = 'Actualizar contraseña'; }
  }

  async copyResult() { if (this.model.result) await this.copyText(this.model.result.canonical); }
  async copyText(value) {
    try { await navigator.clipboard.writeText(String(value)); this.showToast('Copiado al portapapeles.', 'success'); }
    catch { this.showToast('El navegador no permitió copiar el resultado.', 'error'); }
  }
  showToast(message, type = '') {
    const accountModal = document.querySelector('#account-modal');
    if (accountModal?.open) {
      const feedback = document.querySelector('#account-feedback');
      if (feedback) {
        if (this.accountFeedbackTimeout) clearTimeout(this.accountFeedbackTimeout);
        feedback.className = `account-feedback ${type}`.trim();
        feedback.textContent = String(message);
        feedback.hidden = false;
        this.accountFeedbackTimeout = setTimeout(() => {
          feedback.hidden = true;
          feedback.className = 'account-feedback';
          feedback.textContent = '';
          this.accountFeedbackTimeout = null;
        }, 6000);
        return;
      }
    }

    const region = document.querySelector('#toast-region');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    region.append(toast);
    setTimeout(() => toast.remove(), 3600);
  }
}
