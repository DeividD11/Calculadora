import { CalculatorEngine, CalculatorError, Rational } from '../services/CalculatorEngine.js';
<<<<<<< HEAD
import { createId, expressionDisplayPositionToRaw, expressionRawPositionToDisplay } from '../utils/format.js';
=======
import { createId, escapeHTML, formatTimestamp, expressionDisplayPositionToRaw, expressionRawPositionToDisplay } from '../utils/format.js';
import { normalizeRecordTags } from '../models/HistoryModel.js';
import { SyncStateModel, SYNC_MODULES, SYNC_MODULE_LABELS, syncFingerprint, replaceSyncCollectionItem } from '../models/SyncStateModel.js';
import { showAppLoading, hideAppLoading } from '../utils/app-loading.js';
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)

const VIEW_TITLES = { calculator: 'Calculadora', conversions: 'Conversiones', finances: 'Finanzas y compras', templates: 'Plantillas', solver: 'Solucionador', graph: 'Modo gráfico', statistics: 'Estadística', projects: 'Proyectos', history: 'Historial', favorites: 'Favoritos', settings: 'Preferencias', privacy: 'Mis datos' };

export class CalculatorController {
  constructor({ model, history, preferences, repository, view, financeView, financeModel, auth, user, cloudSync, profileService, accountSecurityService, conversionModel, templateService, templateModel, templateView, solverService, solverModel, solverView, graphService, graphModel, graphView, statisticsService, statisticsModel, statisticsView, projectModel, projectService, projectView, favoriteCollectionModel, dataTransferService, syncStateModel, privacyDataService }) {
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
    this.conversionModel = conversionModel;
    this.financeView = financeView;
    this.financeModel = financeModel;
    this.templateService = templateService;
    this.templateModel = templateModel;
    this.templateView = templateView;
    this.solverService = solverService;
    this.solverModel = solverModel;
    this.solverView = solverView;
    this.graphService = graphService;
    this.graphModel = graphModel;
    this.graphView = graphView;
    this.statisticsService = statisticsService;
    this.statisticsModel = statisticsModel;
    this.statisticsView = statisticsView;
    this.projectModel = projectModel;
    this.projectService = projectService;
    this.projectView = projectView;
    this.favoriteCollectionModel = favoriteCollectionModel;
    this.dataTransferService = dataTransferService;
    this.privacyDataService = privacyDataService;
    this.privacySummary = null;
    this.privacyRemoteFavorites = [];
    this.privacyLoading = false;
    this.syncState = syncStateModel || new SyncStateModel();
    this.selectedRecordIds = new Set();
    this.favoritesCollectionFilter = 'all';
    this.deletedFavoriteCollectionIds = [];
    this.deletedProjectIds = [];
    this.savedAnalyses = [];
    this.deletedAnalysisIds = [];
    this.savedGraphs = [];
    this.deletedGraphIds = [];
    this.templateQuery = '';
    this.templateCategory = 'all';
    this.activeTemplateForRun = null;
    this.actionDialogResolver = null;
    this.lastCommittedFingerprint = null;
    this.conversionSaveTimer = null;
    this.statisticsDraftTimer = null;
    this.engine = new CalculatorEngine();
    this.favorites = [];
    this.deletedHistoryIds = [];
    this.deletedFavoriteIds = [];
    this.deletedTemplateIds = [];
    this.activeView = 'calculator';
    this.authMode = 'login';
    this.persistQueue = Promise.resolve();
    this.syncPromise = null;
    this.syncRequested = false;
    this.syncManualRequested = false;
    this.accountScrollLock = null;
    this.accountFeedbackTimeout = null;
    this.pendingAvatarFile = null;
    this.avatarPreviewUrl = null;
    this.avatarDeleteRequested = false;
    this.sidebarScrollLock = null;
    this.settingsBaseline = [];
    this.transferContext = { scope: 'all', targetId: null, selectedRecords: [] };
    this.pendingImport = null;
    this.shareDraft = null;
    this.incomingSharedCalculation = null;
    this.pendingTwoFactorChallenge = null;
    this.twoFactorRememberMe = false;
    this.profileAvatarZoom = 1;
    this.profileAvatarOffsetX = 0;
    this.profileAvatarOffsetY = 0;
    this.avatarDragState = null;
    this.activeProfileTab = 'personal';
    this.pendingProfileConfirmation = null;
    this.notifications = [];
    this.sidebarCollapsed = false;
    this.expressionSelection = { start: 0, end: 0 };
    this.operationLoadingDepth = 0;
  }

  async initialize() {
    const stored = await this.repository.load();
    if (stored) {
      this.history.entries = Array.isArray(stored.history) ? stored.history.map((item) => this.history.normalize(item)) : [];
      this.favorites = Array.isArray(stored.favorites) ? stored.favorites : [];
      this.favoriteCollectionModel?.load(Array.isArray(stored.favoriteCollections) ? stored.favoriteCollections : []);
      this.deletedFavoriteCollectionIds = Array.isArray(stored.deletedFavoriteCollectionIds) ? stored.deletedFavoriteCollectionIds : [];
      this.deletedHistoryIds = Array.isArray(stored.deletedHistoryIds) ? stored.deletedHistoryIds : [];
      this.deletedFavoriteIds = Array.isArray(stored.deletedFavoriteIds) ? stored.deletedFavoriteIds : [];
      this.deletedTemplateIds = Array.isArray(stored.deletedTemplateIds) ? stored.deletedTemplateIds : [];
      this.savedGraphs = Array.isArray(stored.savedGraphs) ? stored.savedGraphs : [];
      this.deletedGraphIds = Array.isArray(stored.deletedGraphIds) ? stored.deletedGraphIds : [];
      this.savedAnalyses = Array.isArray(stored.savedAnalyses) ? stored.savedAnalyses : [];
      this.deletedAnalysisIds = Array.isArray(stored.deletedAnalysisIds) ? stored.deletedAnalysisIds : [];
      this.deletedProjectIds = Array.isArray(stored.deletedProjectIds) ? stored.deletedProjectIds : [];
      this.projectModel?.load(Array.isArray(stored.projects) ? stored.projects : []);
      this.projectModel?.setFilter(stored.projectFilter === 'templates' ? 'templates' : 'projects');
      if (stored.activeProjectId) this.projectModel?.select(stored.activeProjectId);
      this.statisticsModel?.load(stored.statisticsDraft || {});
      this.graphModel?.load(stored.graphDraft || {});
      this.templateModel.merge(Array.isArray(stored.templates) ? stored.templates : []);
      this.preferences.update(stored.preferences || {});
      this.model.angleMode = this.preferences.value.angleMode;
      this.model.precision = this.preferences.value.precision;
      this.model.mode = this.preferences.value.defaultMode;
      this.model.memory = stored.memory ?? null;
      this.cloudInitializedFor = stored.cloudInitializedFor || null;
      this.syncState.load(stored.syncState || {});
    } else { this.cloudInitializedFor = null; this.templateModel.merge([]); this.favoriteCollectionModel?.load([]); this.syncState.load({}); }

    this.applyTheme(this.preferences.value.theme);
    this.view.renderSettings(this.preferences.value);
    this.view.renderCalculator(this.model);
    this.renderAll();
    this.bindEvents();
    this.solverView?.setMode(this.solverModel?.mode || 'steps');
    this.graphView?.render(null, this.savedGraphs);
    this.statisticsView?.setTab(this.statisticsModel?.activeTab || 'descriptive');
    this.statisticsView?.renderSaved(this.savedAnalyses);
    this.renderProjects();
    this.view.renderAccount(null);
    this.view.renderProfileSettings(null);
    this.captureSettingsBaseline();
    this.renderSyncManager();

    const restoredUser = await this.auth.restore();
    if (restoredUser) {
      this.user.set(restoredUser);
      this.syncState.setAccount(restoredUser.id);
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
<<<<<<< HEAD
    expressionInput.setAttribute('inputmode', 'none');
    expressionInput.addEventListener('input', (event) => this.handleExpressionInput(event));
    expressionInput.addEventListener('focus', () => {
      if (this.isMobileCalculatorDevice()) expressionInput.blur();
=======
    expressionInput.readOnly = false;
    expressionInput.setAttribute('inputmode', 'text');
    expressionInput.addEventListener('input', (event) => this.handleExpressionInput(event));
    ['select', 'click', 'keyup', 'mouseup', 'touchend', 'blur'].forEach((type) => {
      expressionInput.addEventListener(type, () => this.rememberExpressionSelection());
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
    });
    document.querySelector('#expression-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); if (!event.repeat) this.equals(); }
      if (event.key === 'Escape') { event.preventDefault(); this.clear(); }
    });
    document.addEventListener('keydown', (event) => this.handlePhysicalKeyboard(event));

    document.querySelectorAll('[data-view]').forEach((control) => control.addEventListener('click', (event) => {
      if (control.tagName === 'A') {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
      }
      this.navigate(control.dataset.view);
      if (control.id === 'mobile-brand') {
        window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth' });
      }
    }));
    document.querySelectorAll('[data-mode]').forEach((button) => button.addEventListener('click', () => this.setMode(button.dataset.mode)));
    document.querySelectorAll('[data-angle]').forEach((button) => button.addEventListener('click', () => this.setAngle(button.dataset.angle)));
    document.querySelector('#copy-result').addEventListener('click', () => this.copyResult());
    document.querySelector('#share-result').addEventListener('click', () => this.openShareCalculation({ expression: this.model.expression.value, result: this.model.result?.result || '', mode: this.model.mode, angleMode: this.model.angleMode, approximate: this.model.result?.isApproximate === true, createdAt: new Date().toISOString() }));
    document.querySelector('#export-history').addEventListener('click', () => this.openDataTransfer('export', 'history'));
    document.querySelector('#import-history').addEventListener('click', () => this.openDataTransfer('import', 'history'));
    document.querySelector('#export-favorites').addEventListener('click', () => this.openDataTransfer('export', 'favorites'));
    document.querySelector('#import-favorites').addEventListener('click', () => this.openDataTransfer('import', 'favorites'));
    document.querySelector('#export-favorite-collection').addEventListener('click', () => this.favoritesCollectionFilter === 'all' ? this.openDataTransfer('export', 'favorites') : this.openDataTransfer('export', 'collection', { targetId: this.favoritesCollectionFilter }));
    document.querySelector('#import-project-backup').addEventListener('click', () => this.openDataTransfer('import', 'projects'));
    document.querySelectorAll('[data-transfer-tab]').forEach((button) => button.addEventListener('click', () => this.setDataTransferTab(button.dataset.transferTab)));
    document.querySelector('#data-transfer-format').addEventListener('change', () => this.updateDataTransferPreview());
    document.querySelector('#data-transfer-scope').addEventListener('change', (event) => { this.transferContext.scope = event.target.value; this.updateDataTransferPreview(); });
    ['#transfer-include-dates', '#transfer-include-expressions', '#transfer-include-descriptions'].forEach((selector) => document.querySelector(selector).addEventListener('change', () => this.updateDataTransferPreview()));
    document.querySelector('#data-transfer-export-confirm').addEventListener('click', () => this.exportDataTransfer());
    document.querySelector('#data-transfer-modal').addEventListener('close', () => this.unlockDocumentScroll());
    document.querySelector('#data-transfer-file').addEventListener('change', (event) => this.previewDataImport(event));
    document.querySelector('#data-transfer-import-confirm').addEventListener('click', () => this.confirmDataImport());
    ['#share-include-result', '#share-include-date', '#share-include-description'].forEach((selector) => document.querySelector(selector).addEventListener('change', () => this.updateSharePreview()));
    document.querySelector('#share-calculation-confirm').addEventListener('click', () => this.confirmShareCalculation());
    document.querySelector('#shared-calculation-open').addEventListener('click', () => this.loadSharedCalculation());
    document.querySelector('#shared-calculation-dismiss').addEventListener('click', () => document.querySelector('#shared-calculation-modal').close());
    document.querySelector('#save-favorite').addEventListener('click', () => this.saveCurrentFavorite());
    document.querySelector('#history-search').addEventListener('input', () => this.renderHistory());
    document.querySelector('#history-filter').addEventListener('change', () => this.renderHistory());
    ['#history-date-from', '#history-date-to', '#history-mode', '#history-tag', '#history-accuracy', '#history-sort'].forEach((selector) => document.querySelector(selector)?.addEventListener('change', () => this.renderHistory()));
    ['#favorites-date-from', '#favorites-date-to', '#favorites-mode', '#favorites-accuracy', '#favorites-sort'].forEach((selector) => document.querySelector(selector)?.addEventListener('change', () => this.renderFavorites()));
    document.querySelector('#favorites-search')?.addEventListener('input', () => this.renderFavorites());
    document.querySelector('#favorites-collection-filter')?.addEventListener('change', (event) => { this.favoritesCollectionFilter = event.target.value; this.selectedRecordIds.clear(); this.renderFavorites(); });
    document.querySelector('#favorites-tag-filter')?.addEventListener('change', () => this.renderFavorites());
    document.querySelector('#favorite-collection-create')?.addEventListener('click', () => this.createFavoriteCollection());
    document.querySelector('#favorite-collection-manage')?.addEventListener('click', () => { document.querySelector('#favorite-collections-list')?.classList.toggle('is-managing'); });
    document.querySelector('#favorite-collections-list')?.addEventListener('click', (event) => this.handleFavoriteCollectionAction(event));
    document.querySelector('#clear-history').addEventListener('click', () => this.clearHistory());
    document.querySelector('#create-template').addEventListener('click', () => this.openTemplateEditor());
    document.querySelector('#import-template').addEventListener('click', () => this.openTemplateImport());
    document.querySelector('#template-search').addEventListener('input', (event) => { this.templateQuery = event.target.value; this.renderTemplates(); });
    document.querySelector('#template-category-filter').addEventListener('change', (event) => { this.templateCategory = event.target.value; this.renderTemplates(); });
    document.querySelector('#templates-list').addEventListener('click', (event) => this.handleTemplateAction(event));
    document.querySelector('#template-formula').addEventListener('input', () => this.updateTemplateVariableEditor());
    document.querySelector('#template-editor-form').addEventListener('submit', (event) => this.saveTemplate(event));
    document.querySelector('#template-runner-form').addEventListener('submit', (event) => this.submitTemplateRun(event));
    document.querySelector('#template-import-form').addEventListener('submit', (event) => this.importTemplate(event));
    document.querySelector('#solver-mode-tabs').addEventListener('click', (event) => {
      const button = event.target.closest('[data-solver-mode]');
      if (button) this.setSolverMode(button.dataset.solverMode);
    });
    document.querySelector('#solver-step-form').addEventListener('submit', (event) => this.explainArithmetic(event));
    document.querySelector('#solver-equation-form').addEventListener('submit', (event) => this.solveEquation(event));
    document.querySelector('#solver-system-form').addEventListener('submit', (event) => this.solveLinearSystem(event));
    ['#solver-step-output', '#solver-equation-output', '#solver-system-output'].forEach((selector) => {
      document.querySelector(selector).addEventListener('click', (event) => {
        if (event.target.closest('[data-solver-action="copy"]')) this.copySolverResult();
      });
    });
    document.querySelector('#graph-form').addEventListener('submit', (event) => this.plotGraph(event));
    document.querySelector('#statistics-tabs').addEventListener('click', (event) => {
      const button = event.target.closest('[data-statistics-tab]');
      if (button) this.setStatisticsTab(button.dataset.statisticsTab);
    });
    document.querySelector('#statistics-run-descriptive').addEventListener('click', () => this.runStatisticsAnalysis('descriptive'));
    document.querySelector('#statistics-frequency-form').addEventListener('submit', (event) => { event.preventDefault(); this.runStatisticsAnalysis('frequency'); });
    document.querySelector('#statistics-regression-form').addEventListener('submit', (event) => { event.preventDefault(); this.runStatisticsAnalysis('regression'); });
    document.querySelector('#statistics-comparison-form').addEventListener('submit', (event) => { event.preventDefault(); this.runStatisticsAnalysis('comparison'); });
    document.querySelector('#statistics-save').addEventListener('click', () => this.saveCurrentAnalysis());
    document.querySelector('#add-current-to-project').addEventListener('click', () => this.addCurrentCalculationToProject());
    document.querySelector('#project-create').addEventListener('click', () => this.projectView.openProjectDialog());
    document.querySelector('#project-editor-form').addEventListener('submit', (event) => this.submitProjectEditor(event));
    document.querySelector('#project-entry-form').addEventListener('submit', (event) => this.submitProjectEntry(event));
    document.querySelector('#project-section-form').addEventListener('submit', (event) => this.submitProjectSection(event));
    document.querySelector('#project-scenario-form').addEventListener('submit', (event) => this.submitProjectScenario(event));
    document.querySelector('#projects-collection').addEventListener('click', (event) => this.handleProjectCollectionAction(event));
    document.querySelectorAll('[data-project-filter]').forEach((button) => button.addEventListener('click', () => { this.projectModel.setFilter(button.dataset.projectFilter); this.renderProjects(); }));
    document.querySelector('#project-workspace').addEventListener('click', (event) => this.handleProjectWorkspaceAction(event));
    document.querySelector('#project-workspace').addEventListener('change', (event) => this.handleProjectWorkspaceChange(event));
    document.querySelector('#project-entry-kind').addEventListener('change', (event) => this.projectView.setEntryKind(event.target.value));
    document.querySelector('#project-entry-project').addEventListener('change', (event) => { const project = this.projectModel.projects.find((item) => item.id === event.target.value); this.projectView.renderSectionOptions(project); });
    document.querySelector('#saved-analyses-list').addEventListener('click', (event) => this.handleSavedAnalysisAction(event));
    ['#statistics-values', '#statistics-compare-values', '#statistics-x-values', '#statistics-y-values', '#statistics-variance', '#statistics-bins'].forEach((selector) => {
      document.querySelector(selector).addEventListener('input', () => this.handleStatisticsInputChange());
      document.querySelector(selector).addEventListener('change', () => this.handleStatisticsInputChange());
    });
    document.querySelector('#graph-save').addEventListener('click', () => this.saveCurrentGraph());
    document.querySelector('#saved-graphs-list').addEventListener('click', (event) => this.handleSavedGraphAction(event));
    document.querySelector('#graph-auto-y').addEventListener('change', (event) => this.setGraphAutoY(event.target.checked));
    document.querySelector('#graph-reset-view').addEventListener('click', () => this.resetGraphView());
    document.querySelector('#graph-zoom-in').addEventListener('click', () => this.zoomGraph(0.8));
    document.querySelector('#graph-zoom-out').addEventListener('click', () => this.zoomGraph(1.25));
    this.graphView?.bindInteractions({ onViewportChange: (viewport) => this.updateGraphViewport(viewport) });
    document.querySelectorAll('[data-close-dialog]').forEach((button) => button.addEventListener('click', () => document.querySelector(`#${button.dataset.closeDialog}`).close()));
    document.querySelector('#action-modal-form').addEventListener('submit', (event) => this.submitActionDialog(event));
    document.querySelector('#action-modal-cancel').addEventListener('click', () => this.finishActionDialog({ confirmed: false, values: {} }));
    document.querySelector('#action-modal').addEventListener('close', () => { if (this.actionDialogResolver) this.finishActionDialog({ confirmed: false, values: {} }, false); });
    document.querySelector('#history-list').addEventListener('click', (event) => this.handleRecordAction(event));
    document.querySelector('#history-list').addEventListener('change', (event) => this.handleRecordSelection(event));
    document.querySelector('#favorites-list').addEventListener('change', (event) => this.handleRecordSelection(event));
    document.querySelector('#history-bulk-bar')?.addEventListener('click', (event) => this.handleBulkRecordAction(event));
    document.querySelector('#favorites-bulk-bar')?.addEventListener('click', (event) => this.handleBulkRecordAction(event));
    document.querySelector('#favorites-list').addEventListener('click', (event) => this.handleRecordAction(event));
    document.querySelector('#recent-history').addEventListener('click', (event) => this.handleRecordAction(event));
    document.querySelector('#conversion-recent-list').addEventListener('click', (event) => this.handleRecordAction(event));
    document.querySelector('#conversion-categories').addEventListener('click', (event) => {
      const button = event.target.closest('[data-conversion-category]');
      if (!button) return;
      this.conversionModel.setCategory(button.dataset.conversionCategory, this.preferences.value.precision);
      this.view.renderConversions(this.conversionModel);
      this.queueConversionSave();
    });
    document.querySelector('#conversion-amount').addEventListener('input', (event) => {
      this.conversionModel.setAmount(event.target.value, this.preferences.value.precision);
      this.view.renderConversions(this.conversionModel);
    });
    document.querySelector('#conversion-amount').addEventListener('change', () => this.queueConversionSave());
    document.querySelector('#conversion-amount').addEventListener('blur', () => this.queueConversionSave());
    document.querySelector('#conversion-from').addEventListener('change', (event) => {
      this.conversionModel.setUnit('from', event.target.value, this.preferences.value.precision);
      this.view.renderConversions(this.conversionModel);
      this.queueConversionSave();
    });
    document.querySelector('#conversion-to').addEventListener('change', (event) => {
      this.conversionModel.setUnit('to', event.target.value, this.preferences.value.precision);
      this.view.renderConversions(this.conversionModel);
      this.queueConversionSave();
    });
    document.querySelector('#conversion-swap').addEventListener('click', () => {
      this.conversionModel.swap(this.preferences.value.precision);
      this.view.renderConversions(this.conversionModel);
      this.queueConversionSave();
    });
    document.querySelector('#conversion-copy').addEventListener('click', () => this.copyConversionResult());

    document.querySelector('#finance-area-tabs').addEventListener('click', (event) => {
      const button = event.target.closest('[data-finance-area]');
      if (!button || !this.financeModel.setArea(button.dataset.financeArea)) return;
      this.financeView.render(this.financeModel);
    });
    document.querySelector('#finance-tool-list').addEventListener('click', (event) => {
      const button = event.target.closest('[data-finance-tool]');
      if (!button || !this.financeModel.setTool(button.dataset.financeTool)) return;
      this.financeView.render(this.financeModel);
    });
    const financeForm = document.querySelector('#finance-form-container');
    financeForm.addEventListener('input', (event) => this.handleFinanceInput(event));
    financeForm.addEventListener('change', (event) => {
      if (event.target.matches('select, input[type="checkbox"]')) this.handleFinanceInput(event);
    });
    document.querySelector('#finance-result').addEventListener('click', (event) => {
      if (event.target.closest('[data-finance-action="save"]')) this.commitFinance();
    });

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
    document.querySelector('#profile-confirm-cancel')?.addEventListener('click', () => this.resolveProfileConfirmation(false));
    document.querySelector('#profile-confirm-accept')?.addEventListener('click', () => this.resolveProfileConfirmation(true));
    document.querySelector('.profile-tabs')?.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-profile-tab]');
      if (tab) this.switchProfileTab(tab.dataset.profileTab);
    });
    document.querySelector('#profile-bio')?.addEventListener('input', (event) => {
      document.querySelector('#profile-bio-count').textContent = String(event.target.value.length);
    });
    document.querySelector('#profile-avatar-zoom')?.addEventListener('input', (event) => {
      this.profileAvatarZoom = Number(event.target.value) || 1;
      document.querySelector('#profile-avatar-zoom-value').textContent = `${this.profileAvatarZoom.toFixed(1).replace(/\.0$/, '')}×`;
      this.updateAvatarCropPreview();
      event.target.setAttribute('aria-valuetext', `${this.profileAvatarZoom.toFixed(1).replace(/\.0$/, '')} veces`);
      this.updateSettingsDirtyState();
    });
    const avatarCrop = document.querySelector('#profile-avatar-preview');
    avatarCrop?.addEventListener('pointerdown', (event) => this.startAvatarCropDrag(event));
    avatarCrop?.addEventListener('pointermove', (event) => this.moveAvatarCropDrag(event));
    avatarCrop?.addEventListener('pointerup', (event) => this.finishAvatarCropDrag(event));
    avatarCrop?.addEventListener('pointercancel', (event) => this.finishAvatarCropDrag(event));
    avatarCrop?.addEventListener('lostpointercapture', () => { this.avatarDragState = null; });
    document.querySelector('#save-notification-preferences')?.addEventListener('click', () => this.saveNotificationPreferences());
    document.querySelector('#profile-phone-verify')?.addEventListener('click', () => this.requestPhoneVerification());
    document.querySelector('#profile-export-data')?.addEventListener('click', () => this.exportCompleteAccountCopy());
    document.querySelector('#profile-open-data')?.addEventListener('click', () => this.navigate('privacy'));
    document.querySelector('#profile-delete-account')?.addEventListener('click', () => this.openDeleteAccountDialog());
    document.querySelector('#sessions-refresh')?.addEventListener('click', () => this.loadAccountSecurity());
    document.querySelector('#revoke-other-sessions')?.addEventListener('click', () => this.revokeOtherSessions());
    document.querySelector('#active-session-list')?.addEventListener('click', (event) => {
      const current = event.target.closest('[data-current-close]');
      if (current) { this.requestProfileConfirmation('Vas a cerrar la sesión en este dispositivo. Tendrás que iniciar sesión de nuevo para acceder a tus datos sincronizados.', 'Cerrar sesión en este dispositivo', 'Cerrar sesión', () => this.logout()); return; }
      const button = event.target.closest('[data-revoke-session]');
      if (button) this.revokeSession(button.dataset.revokeSession);
    });
    document.querySelector('#totp-enable-open')?.addEventListener('click', () => { document.querySelector('#totp-setup-panel').hidden = false; document.querySelector('#totp-current-password').focus(); });
    document.querySelector('#totp-begin')?.addEventListener('click', () => this.beginTotpSetup());
    document.querySelector('#totp-confirm')?.addEventListener('click', () => this.confirmTotpSetup());
    document.querySelector('#totp-disable-open')?.addEventListener('click', () => { document.querySelector('#totp-disable-panel').hidden = false; document.querySelector('#totp-disable-current-password').focus(); });
    document.querySelector('#totp-disable')?.addEventListener('click', () => this.disableTotp());
    document.querySelector('#totp-backup-copy')?.addEventListener('click', () => this.copyTotpBackupCodes());
    document.querySelector('#totp-backup-download')?.addEventListener('click', () => this.downloadTotpBackupCodes());
    document.addEventListener('click', (event) => {
      const toggle = event.target.closest('[data-toggle-password]');
      if (!toggle) return;
      const input = document.getElementById(toggle.dataset.togglePassword);
      if (!input || input.disabled) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.textContent = show ? 'Ocultar' : 'Mostrar';
      toggle.setAttribute('aria-label', `${show ? 'Ocultar' : 'Mostrar'} contraseña`);
      toggle.setAttribute('aria-pressed', String(show));
      toggle.title = `${show ? 'Ocultar' : 'Mostrar'} contraseña`;
    });
    document.querySelector('#totp-backup-dismiss')?.addEventListener('click', () => { document.querySelector('#totp-backup-codes').hidden = true; document.querySelector('#totp-backup-list').textContent = ''; });
    document.querySelector('#password-new')?.addEventListener('input', () => this.updatePasswordStrength());
    const settingsForm = document.querySelector('#settings-form');
    settingsForm.addEventListener('input', () => this.updateSettingsDirtyState());
    settingsForm.addEventListener('change', () => this.updateSettingsDirtyState());
    document.querySelector('#discard-settings').addEventListener('click', () => this.discardSettingsChanges());
    document.querySelector('#theme-toggle').addEventListener('click', () => this.toggleTheme());
    document.querySelector('#mobile-menu').addEventListener('click', () => this.setSidebarOpen(!document.body.classList.contains('menu-open')));
    document.querySelector('#sidebar-backdrop').addEventListener('click', () => this.setSidebarOpen(false));
    window.addEventListener('resize', () => {
      this.configureExpressionInput();
<<<<<<< HEAD
      if (window.innerWidth > 700) this.setSidebarOpen(false);
    });
    window.addEventListener('pageshow', () => this.suppressMobileExpressionFocus());
    window.addEventListener('focus', () => this.suppressMobileExpressionFocus());
    window.addEventListener('pagehide', () => this.view.expression.blur());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.view.expression.blur();
      else this.suppressMobileExpressionFocus();
=======
      if (window.innerWidth > 960) this.setSidebarOpen(false);
    });
    window.addEventListener('beforeunload', (event) => { if (this.activeView === 'settings' && this.hasSettingsChanges()) { event.preventDefault(); event.returnValue = ''; } });
    window.addEventListener('pagehide', () => this.view.expression.blur());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.view.expression.blur();
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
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
    ['#auth-name', '#auth-email', '#auth-password'].forEach((selector) => {
      const input = document.querySelector(selector);
      input?.addEventListener('input', () => { if (input.id === 'auth-password') this.updatePasswordRequirements(); this.validateAuthField(input.id, false); });
      input?.addEventListener('blur', () => this.validateAuthField(input.id, true));
    });
    document.querySelector('#auth-terms')?.addEventListener('change', () => this.validateAuthField('auth-terms', true));
    document.querySelector('#auth-password-toggle')?.addEventListener('click', () => this.toggleAuthPasswordVisibility());
    document.querySelector('#auth-passwordless-start')?.addEventListener('click', () => this.requestLoginCode());
    document.querySelector('#auth-passwordless-send')?.addEventListener('click', () => this.requestLoginCode({ resend: true }));
    document.querySelector('#auth-passwordless-verify')?.addEventListener('click', () => this.verifyLoginCode());
    document.querySelector('#auth-passwordless-cancel')?.addEventListener('click', () => this.cancelPasswordlessLogin());
    document.querySelector('#auth-twofactor-verify')?.addEventListener('click', () => this.verifyTwoFactorLogin());
    document.querySelector('#auth-twofactor-cancel')?.addEventListener('click', () => this.cancelTwoFactorLogin());
    document.querySelector('#auth-twofactor-code')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); this.verifyTwoFactorLogin(); } });
    document.querySelector('#auth-passwordless-code')?.addEventListener('input', (event) => {
      event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
    });
    document.querySelector('#auth-switch-register')?.addEventListener('click', () => this.switchAuthMode('register'));
    document.querySelectorAll('[data-legal-link]').forEach((link) => link.addEventListener('click', (event) => this.prepareLegalNavigation(event, link)));
    this.initializeNavigationChrome();
    document.querySelector('#auth-email')?.addEventListener('input', () => this.clearAuthGeneralError());
    document.querySelector('#auth-password')?.addEventListener('input', () => this.clearAuthGeneralError());
    document.querySelector('#logout-button').addEventListener('click', () => this.logout());
    document.querySelector('#sync-now').addEventListener('click', () => this.openSyncManager());
    document.querySelector('#sync-manager-open')?.addEventListener('click', () => this.openSyncManager());
    document.querySelector('#privacy-refresh')?.addEventListener('click', () => this.refreshPrivacyData());
    document.querySelector('#privacy-export-account')?.addEventListener('click', () => this.exportCompleteAccountCopy());
    document.querySelector('#privacy-clear-history')?.addEventListener('click', () => this.deleteAccountHistory());
    document.querySelector('#privacy-favorites-select')?.addEventListener('change', () => this.updatePrivacyFavoriteSelection());
    document.querySelector('#privacy-delete-favorites')?.addEventListener('click', () => this.deleteSelectedPrivacyFavorites());
    document.querySelector('#privacy-clear-local')?.addEventListener('click', () => this.clearDeviceData());
    document.querySelector('#privacy-sync-enabled')?.addEventListener('change', (event) => this.setPrivacySyncEnabled(event.target.checked));
    document.querySelector('#privacy-delete-account-open')?.addEventListener('click', () => this.openDeleteAccountDialog());
    document.querySelector('#privacy-delete-account-form')?.addEventListener('submit', (event) => this.confirmDeleteAccount(event));
    ['#privacy-delete-account-password', '#privacy-delete-account-phrase'].forEach((selector) => document.querySelector(selector)?.addEventListener('input', () => this.updateDeleteAccountAvailability()));
    document.querySelector('#sync-retry')?.addEventListener('click', () => this.runSynchronization({ manual: true }));
    document.querySelector('#sync-module-options')?.addEventListener('change', (event) => this.handleSyncSelection(event));
    document.querySelector('#sync-conflicts-list')?.addEventListener('click', (event) => this.handleSyncConflictAction(event));
    window.addEventListener('offline', () => { this.syncState.setStatus('offline'); this.renderSyncManager(); this.persist(); });
    window.addEventListener('online', () => { this.syncState.setStatus('pending'); this.renderSyncManager(); if (this.preferences.value.syncEnabled) this.requestBackgroundSync(); });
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
<<<<<<< HEAD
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
=======
    input.readOnly = false;
    input.setAttribute('inputmode', 'text');
    input.setAttribute('aria-readonly', 'false');
    const initialCursor = this.model.expression.value.length;
    this.expressionSelection = { start: initialCursor, end: initialCursor };
    document.querySelector('#expression-hint').textContent = this.isMobileCalculatorDevice()
      ? 'Puedes editar la operación directamente o usar las teclas de la calculadora.'
      : 'Escribe, selecciona o corrige cualquier parte de la operación.';
  }

  suppressMobileExpressionFocus() {
    // Direct editing is supported on touch screens as well as desktop devices.
  }

  rememberExpressionSelection() {
    const input = this.view.expression;
    if (!input || input.readOnly) return;
    const displayStart = input.selectionStart ?? input.value.length;
    const displayEnd = input.selectionEnd ?? displayStart;
    this.expressionSelection = {
      start: expressionDisplayPositionToRaw(input.value, displayStart),
      end: expressionDisplayPositionToRaw(input.value, displayEnd),
    };
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
  }

  handleExpressionInput(event) {
    const input = event.currentTarget;
    const displayStart = input.selectionStart ?? input.value.length;
    const displayEnd = input.selectionEnd ?? displayStart;
    const rawStart = expressionDisplayPositionToRaw(input.value, displayStart);
    const rawEnd = expressionDisplayPositionToRaw(input.value, displayEnd);
    const rawExpression = input.value.replace(/\s/g, '').slice(0, 512);
<<<<<<< HEAD
=======
    this.expressionSelection = { start: Math.min(rawStart, rawExpression.length), end: Math.min(rawEnd, rawExpression.length) };
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
    this.model.setExpression(rawExpression);
    this.updatePreview({ cursorStart: Math.min(rawStart, rawExpression.length), cursorEnd: Math.min(rawEnd, rawExpression.length) });
  }

  setSidebarOpen(open) {
    const body = document.body;
    const backdrop = document.querySelector('#sidebar-backdrop');
    const menuButton = document.querySelector('#mobile-menu');
    if (open) {
      if (this.sidebarScrollLock || window.innerWidth > 960) return;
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
      this.updateSidebarCollapseControl();
      return;
    }

    body.classList.remove('menu-open');
    backdrop.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Abrir navegación');
    const state = this.sidebarScrollLock;
    if (!state) {
      this.updateSidebarCollapseControl();
      return;
    }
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
    this.updateSidebarCollapseControl();
  }

  captureSettingsBaseline(scope = 'all') {
    const form = document.querySelector('#settings-form');
    if (!form) return;
    const profileFields = new Set(['profile-first-name','profile-last-name','profile-username','profile-bio','profile-job-title','profile-company','profile-website-url','profile-social-url','profile-phone-country-code','profile-phone-number','profile-country','profile-city','profile-address','profile-timezone','profile-language','profile-avatar-file','profile-avatar-zoom']);
    const preferenceFields = new Set(['theme-select','precision-select','angle-select','sync-enabled']);
    const notificationFields = new Set(['pref-email-security','pref-email-account-activity','pref-email-product-updates','pref-push-security','pref-push-account-activity','pref-push-product-updates','pref-sms-security','pref-sms-account-activity','pref-sms-product-updates']);
    const targetFields = scope === 'profile' ? profileFields : scope === 'notifications' ? notificationFields : scope === 'preferences' ? preferenceFields : null;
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

  captureSyncData() {
    return { history: this.history.entries, favorites: this.favorites, favoriteCollections: this.favoriteCollectionModel?.collections || [], projects: this.projectModel?.projects || [], templates: this.templateModel?.templates || [], graphs: this.savedGraphs, savedAnalyses: this.savedAnalyses, preferences: this.preferences.value };
  }

  touchModifiedSyncRecords(data = this.captureSyncData()) {
    const baseline = this.syncState?.value?.baseline || {};
    const groups = {
      history: [['history', data.history || []]],
      favorites: [['favorites', data.favorites || []], ['favoriteCollections', data.favoriteCollections || []]],
      projects: [['projects', data.projects || []]],
      tools: [['templates', data.templates || []], ['graphs', data.graphs || []], ['savedAnalyses', data.savedAnalyses || []]],
    };
    const now = new Date().toISOString();
    for (const [module, collections] of Object.entries(groups)) {
      for (const [collection, items] of collections) {
        for (const item of items) {
          const key = `${collection}:${item.id}`;
          const previous = baseline[module]?.[key];
          if (previous !== undefined && previous !== syncFingerprint(item)) item.updatedAt = now;
          else if (!item.updatedAt) item.updatedAt = item.createdAt || now;
        }
      }
    }
    if (baseline.preferences?.['preferences:preferences'] !== undefined && baseline.preferences['preferences:preferences'] !== syncFingerprint(data.preferences)) data.preferences.updatedAt = now;
    return data;
  }

  persist() {
    const syncData = this.touchModifiedSyncRecords(this.captureSyncData());
    this.syncState?.refreshPending(syncData);
    const state = {
      history: this.history.entries,
      favorites: this.favorites,
      favoriteCollections: this.favoriteCollectionModel?.collections || [],
      deletedFavoriteCollectionIds: this.deletedFavoriteCollectionIds.slice(-1000),
      templates: this.templateModel.templates,
      deletedTemplateIds: this.deletedTemplateIds.slice(-1000),
      savedGraphs: this.savedGraphs,
      deletedGraphIds: this.deletedGraphIds.slice(-1000),
      savedAnalyses: this.savedAnalyses,
      deletedAnalysisIds: this.deletedAnalysisIds.slice(-1000),
      projects: this.projectModel?.projects || [],
      deletedProjectIds: this.deletedProjectIds.slice(-1000),
      activeProjectId: this.projectModel?.selectedId || null,
      projectFilter: this.projectModel?.filter || 'projects',
      statisticsDraft: this.captureStatisticsDraft(),
      graphDraft: this.graphModel?.config() || null,
      deletedHistoryIds: this.deletedHistoryIds.slice(-1000),
      deletedFavoriteIds: this.deletedFavoriteIds.slice(-1000),
      preferences: this.preferences.value,
      memory: this.model.memory,
      cloudInitializedFor: this.cloudInitializedFor || null,
      syncState: this.syncState?.snapshot() || null
    };
    this.persistQueue = this.persistQueue.then(() => this.repository.save(state)).catch(() => false);
    return this.persistQueue;
  }

  renderAll() {
    this.view.renderCalculator(this.model);
    this.view.renderRecent(this.history.entries);
    this.renderHistory();
    this.renderFavorites();
    this.renderTemplates();
    this.graphView?.renderSaved(this.savedGraphs);
    this.statisticsView?.renderSaved(this.savedAnalyses);
    this.renderProjects();
    this.view.renderConversions(this.conversionModel);
    this.view.renderRecentConversions(this.history.entries);
    if (this.activeView === 'finances') this.financeView.render(this.financeModel);
    document.querySelector('#history-count').textContent = String(this.history.entries.length);
    document.querySelector('#projects-count').textContent = String(this.projectModel?.projects.filter((item) => item.kind === 'project').length || 0);
    document.querySelector('#add-current-to-project').disabled = !this.model.result || Boolean(this.model.error) || !this.model.expression.value.trim();
    document.querySelector('#share-result').disabled = !this.model.result || Boolean(this.model.error) || !this.model.expression.value.trim();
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
<<<<<<< HEAD
      const start = expressionRawPositionToDisplay(this.model.expression.value, cursorStart);
      const end = expressionRawPositionToDisplay(this.model.expression.value, cursorEnd ?? cursorStart);
      this.view.expression.setSelectionRange(start, end);
=======
      const rawStart = Math.min(cursorStart, this.model.expression.value.length);
      const rawEnd = Math.min(cursorEnd ?? cursorStart, this.model.expression.value.length);
      const start = expressionRawPositionToDisplay(this.model.expression.value, rawStart);
      const end = expressionRawPositionToDisplay(this.model.expression.value, rawEnd);
      this.view.expression.setSelectionRange(start, end);
      this.expressionSelection = { start: rawStart, end: rawEnd };
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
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
<<<<<<< HEAD
    } else if (document.activeElement === this.view.expression && !this.view.expression.readOnly) {
      start = expressionDisplayPositionToRaw(this.view.expression.value, this.view.expression.selectionStart ?? this.view.expression.value.length);
      end = expressionDisplayPositionToRaw(this.view.expression.value, this.view.expression.selectionEnd ?? start);
=======
    } else if (!this.view.expression.readOnly) {
      if (document.activeElement === this.view.expression) this.rememberExpressionSelection();
      start = Math.min(this.expressionSelection?.start ?? this.model.expression.value.length, this.model.expression.value.length);
      end = Math.min(this.expressionSelection?.end ?? start, this.model.expression.value.length);
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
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
<<<<<<< HEAD
    if (document.activeElement === input && !input.readOnly) {
      start = expressionDisplayPositionToRaw(input.value, input.selectionStart ?? input.value.length);
      end = expressionDisplayPositionToRaw(input.value, input.selectionEnd ?? start);
=======
    if (!input.readOnly) {
      if (document.activeElement === input) this.rememberExpressionSelection();
      start = Math.min(this.expressionSelection?.start ?? start, this.model.expression.value.length);
      end = Math.min(this.expressionSelection?.end ?? start, this.model.expression.value.length);
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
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
    const fingerprint = [expression, this.model.mode, this.model.mode === 'scientific' ? this.model.angleMode : '', this.model.precision].join('|');
    if (this.model.hasResult && this.lastCommittedFingerprint === fingerprint) return;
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
      this.lastCommittedFingerprint = fingerprint;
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
      this.lastCommittedFingerprint = null;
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

  async saveCurrentFavorite() {
    const expression = this.model.expression.value.trim();
    if (!expression) return this.showToast('No hay una expresión para guardar.', 'error');
    const existing = this.favorites.some((item) => item.expression === expression);
    if (existing) return this.showToast('Esta expresión ya está en favoritos.');
    const defaultName = expression.slice(0, 30);
    const dialog = await this.openActionDialog({
      title: 'Guardar en favoritos',
      description: 'Conserva esta expresión para recuperarla rápidamente. Las plantillas con variables se crean desde el módulo Plantillas.',
      confirmLabel: 'Guardar favorito',
      fields: [
        { id: 'name', label: 'Nombre', value: defaultName, required: true, maxLength: 64 },
        { id: 'description', label: 'Descripción (opcional)', value: '', required: false, maxLength: 500 },
      ],
    });
    if (!dialog?.confirmed) return;
    this.favorites.unshift({ id: createId(), name: dialog.values.name.trim().slice(0, 64) || defaultName, expression, result: this.model.result?.result || '', description: dialog.values.description.trim().slice(0, 500), createdAt: new Date().toISOString(), lastUsedAt: null, usageCount: 0, tags: [], mode: this.model.mode, angleMode: this.model.angleMode, recordType: 'calculation' });
    this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Expresión guardada en favoritos.', 'success');
  }

  async handleRecordAction(event) {
    const button = event.target.closest('[data-history-action]');
    if (!button) return;
    const { historyAction: action, id } = button.dataset;
    const historyItem = this.history.find(id);
    const favorite = this.favorites.find((item) => item.id === id);
    const item = historyItem || favorite;
    if (!item && !['remove-favorite'].includes(action)) return;
    if (action === 'project') { this.openProjectEntryDialog(item.id); return; }
    if (action === 'share') {
      if (item.recordType && item.recordType !== 'calculation') return this.showToast('Solo se pueden compartir expresiones aritméticas evaluables. Para otros elementos, exporta un respaldo JSON.', 'error');
      this.openShareCalculation(item); return;
    }
    if (action === 'use') {
      const timestamp = new Date().toISOString();
      item.usageCount = Math.min(100000, (Number(item.usageCount) || 0) + 1);
      item.lastUsedAt = timestamp;
      if (historyItem && favorite) { favorite.usageCount = item.usageCount; favorite.lastUsedAt = timestamp; }
      if (item.recordType === 'template' && item.template) { this.persist(); this.requestBackgroundSync(); this.openTemplateFromHistory(item); return; }
      if (item.recordType === 'solution' && item.solution) { this.persist(); this.requestBackgroundSync(); this.openSolutionFromHistory(item); return; }
      if (item.recordType === 'graph' && item.graph) { this.persist(); this.requestBackgroundSync(); this.openGraphFromHistory(item); return; }
      if (item.recordType === 'finance' && item.finance) {
        this.persist(); this.requestBackgroundSync();
        if (!this.financeModel.loadRecord(item)) { this.showToast('No se pudo recuperar este cálculo financiero.', 'error'); return; }
        this.navigate('finances'); this.financeView.render(this.financeModel); return;
      }
      if (item.recordType === 'conversion' && item.conversion) {
        this.persist(); this.requestBackgroundSync();
        if (!this.conversionModel.loadConversion(item, this.preferences.value.precision)) { this.showToast('No se pudo recuperar esta conversión.', 'error'); return; }
        this.navigate('conversions'); this.view.renderConversions(this.conversionModel); return;
      }
      if (favorite) { favorite.lastUsedAt = timestamp; }
      this.persist(); this.requestBackgroundSync();
      this.model.setExpression(item.expression);
      this.model.angleMode = item.angleMode || this.model.angleMode;
      this.navigate('calculator');
      this.updatePreview({ cursorStart: this.model.expression.value.length });
    } else if (action === 'copy') {
      this.copyText(item.result);
    } else if (action === 'favorite') {
      const current = this.history.find(id);
      if (!current) return;
      current.favorite = !current.favorite;
      if (current.favorite) {
        this.deletedFavoriteIds = this.deletedFavoriteIds.filter((value) => value !== id);
        if (!favorite) this.favorites.unshift({ ...current, name: current.name || current.expression.slice(0, 40), tags: [...(current.tags || [])] });
      } else {
        this.deletedFavoriteIds.push(id); this.favorites = this.favorites.filter((entry) => entry.id !== id);
        this.favoriteCollectionModel?.removeFavoriteReferences([id]);
      }
      this.persist(); this.renderAll(); this.requestBackgroundSync();
    } else if (action === 'delete') {
      await this.withOperationLoading('Eliminando la operación…', async () => {
        this.history.remove(id); this.favorites = this.favorites.filter((entry) => entry.id !== id);
        this.favoriteCollectionModel?.removeFavoriteReferences([id]);
        this.deletedHistoryIds.push(id); this.deletedFavoriteIds.push(id); this.selectedRecordIds.delete(id);
        await this.persist(); this.renderAll(); this.requestBackgroundSync();
      });
    } else if (action === 'remove-favorite') {
      await this.withOperationLoading('Actualizando tus favoritos…', async () => {
        this.selectedRecordIds.delete(id);
        this.favorites = this.favorites.filter((entry) => entry.id !== id);
        this.favoriteCollectionModel?.removeFavoriteReferences([id]);
        this.deletedFavoriteIds.push(id);
        const matching = this.history.find(id); if (matching) matching.favorite = false;
        await this.persist(); this.renderAll(); this.requestBackgroundSync();
      });
    } else if (action === 'rename') {
      this.renameFavorite(id, favorite);
    }
  }

  setSolverMode(mode) {
    if (!this.solverModel?.setMode(mode)) return;
    this.solverView?.setMode(mode);
  }

  explainArithmetic(event) {
    event.preventDefault();
    const expression = this.solverView.readValue('#solver-step-expression').trim();
    const angleMode = this.solverView.readValue('#solver-step-angle') || this.preferences.value.angleMode;
    try {
      const result = this.solverService.explainArithmetic(expression, { angleMode, precision: this.preferences.value.precision });
      this.solverModel.setMode('steps');
      this.solverModel.setResult(result);
      this.solverView.setMode('steps');
      this.solverView.renderResult('steps', result);
      this.commitSolution(result, 'arithmetic', expression, '', angleMode);
    } catch (error) {
      this.solverModel.setError(error);
      this.solverView.renderError('steps', error.message || 'Revisa la expresión e inténtalo de nuevo.');
    }
  }

  solveEquation(event) {
    event.preventDefault();
    const equation = this.solverView.readValue('#solver-equation-input').trim();
    try {
      const result = this.solverService.solveEquation(equation, { precision: this.preferences.value.precision });
      this.solverModel.setMode('equation');
      this.solverModel.setResult(result);
      this.solverView.setMode('equation');
      this.solverView.renderResult('equation', result);
      this.commitSolution(result, result.solverType, equation);
    } catch (error) {
      this.solverModel.setError(error);
      this.solverView.renderError('equation', error.message || 'No se pudo resolver la ecuación.');
    }
  }

  solveLinearSystem(event) {
    event.preventDefault();
    const first = this.solverView.readValue('#solver-system-first').trim();
    const second = this.solverView.readValue('#solver-system-second').trim();
    try {
      const result = this.solverService.solveSystem(first, second, { precision: this.preferences.value.precision });
      this.solverModel.setMode('system');
      this.solverModel.setResult(result);
      this.solverView.setMode('system');
      this.solverView.renderResult('system', result);
      this.commitSolution(result, 'linear-system', first, second);
    } catch (error) {
      this.solverModel.setError(error);
      this.solverView.renderError('system', error.message || 'No se pudo resolver el sistema.');
    }
  }

  commitSolution(result, solverType, input, secondInput = '', angleMode = null) {
    const solution = {
      schemaVersion: 1,
      solverType,
      input: String(input || '').slice(0, 512),
      secondInput: String(secondInput || '').slice(0, 256),
      result: String(result.result || '').slice(0, 256),
      approximate: result.approximate === true,
      angleMode: angleMode === 'DEG' || angleMode === 'RAD' ? angleMode : null,
      solutions: (Array.isArray(result.solutions) ? result.solutions : []).slice(0, 2).map((item) => ({
        variable: String(item.variable || '').slice(0, 8),
        value: String(item.value || '').slice(0, 64),
      })),
      steps: (Array.isArray(result.steps) ? result.steps : []).slice(0, 64).map((step, index) => ({
        number: index + 1,
        title: String(step.title || '').slice(0, 64),
        description: String(step.description || '').slice(0, 240),
        before: String(step.before || '').slice(0, 512),
        after: String(step.after || '').slice(0, 512),
        value: String(step.value || '').slice(0, 64),
      })),
      explanation: String(result.explanation || '').slice(0, 240),
    };
    const fingerprint = JSON.stringify([solverType, solution.input, solution.secondInput, solution.angleMode, solution.result, solution.approximate]);
    const latest = this.history.entries[0];
    const latestSolution = latest?.recordType === 'solution' ? latest.solution : null;
    const latestFingerprint = latestSolution ? JSON.stringify([latestSolution.solverType, latestSolution.input, latestSolution.secondInput, latestSolution.angleMode, latestSolution.result, latestSolution.approximate]) : null;
    // The latest persisted history record is the deduplication guard, so repeated Enter
    // remains harmless even after a reload; a different history action permits a new run.
    if (fingerprint === latestFingerprint) return false;
    const expression = solution.secondInput ? `${solution.input}  |  ${solution.secondInput}` : solution.input;
    const record = {
      id: createId(),
      recordType: 'solution',
      solution,
      expression: expression.slice(0, 512),
      result: solution.result,
      mode: 'standard',
      angleMode: null,
      approximate: solution.approximate,
      favorite: false,
      createdAt: new Date().toISOString(),
    };
    this.history.add(record);
    this.persist();
    this.renderAll();
    this.requestBackgroundSync();
    this.showToast('Procedimiento guardado en el historial.', 'success');
    return true;
  }

  openSolutionFromHistory(record) {
    const solution = record.solution;
    const mode = solution.solverType === 'arithmetic' ? 'steps' : solution.solverType === 'linear-system' ? 'system' : 'equation';
    this.setSolverMode(mode);
    if (mode === 'steps') {
      this.solverView.setValue('#solver-step-expression', solution.input || record.expression);
      this.solverView.setValue('#solver-step-angle', solution.angleMode || this.preferences.value.angleMode);
    } else if (mode === 'equation') {
      this.solverView.setValue('#solver-equation-input', solution.input || record.expression);
    } else {
      const [first = '', second = ''] = String(solution.input || record.expression).split(';').map((value) => value.trim());
      this.solverView.setValue('#solver-system-first', first);
      this.solverView.setValue('#solver-system-second', solution.secondInput || second);
    }
    const result = {
      type: mode === 'steps' ? 'arithmetic' : mode === 'system' ? 'system' : 'equation',
      ...solution,
    };
    this.solverModel.setResult(result);
    this.navigate('solver');
    this.setSolverMode(mode);
    this.solverView.renderResult(mode, result, { historical: true });
  }

  async copySolverResult() {
    const result = this.solverModel?.result?.result;
    if (result) await this.copyText(result);
  }

  readGraphForm() {
    const functions = ['f', 'g', 'h'].map((id) => ({ id, expression: document.querySelector(`#graph-function-${id}`).value.trim(), visible: true }));
    const angleMode = document.querySelector('#graph-angle-mode').value === 'RAD' ? 'RAD' : 'DEG';
    const autoY = document.querySelector('#graph-auto-y').checked;
    const viewport = {
      xMin: Number(document.querySelector('#graph-x-min').value),
      xMax: Number(document.querySelector('#graph-x-max').value),
      yMin: Number(document.querySelector('#graph-y-min').value),
      yMax: Number(document.querySelector('#graph-y-max').value),
      autoY,
    };
    return { functions, viewport, angleMode };
  }

  async plotGraph(event = null, { saveHistory = true } = {}) {
    event?.preventDefault();
    try {
      const config = this.readGraphForm();
      this.graphModel.load(config);
      const result = this.graphService.graph(this.graphModel.functions, this.graphModel.viewport, { angleMode: this.graphModel.angleMode });
      this.graphModel.setResult(result);
      if (result.viewport.autoY) this.graphModel.viewport = { ...result.viewport, autoY: true };
      this.graphView.render(result, this.savedGraphs);
      this.graphView.setFunctionInputs(this.graphModel.functions);
      document.querySelector('#graph-save').disabled = false;
      this.graphView.setStatus(`${result.functions.length} ${result.functions.length === 1 ? 'función graficada' : 'funciones graficadas'} · ${result.functions.reduce((sum, fn) => sum + fn.samples.filter((point) => point.y !== null).length, 0)} puntos válidos muestreados.`);
      if (saveHistory) this.commitGraphHistory(result);
      this.persist();
      return result;
    } catch (error) {
      this.graphModel.setError(error);
      this.graphView.renderError(error.message || 'No fue posible representar las funciones.');
      document.querySelector('#graph-save').disabled = true;
      return null;
    }
  }

  commitGraphHistory(result) {
    const graph = {
      schemaVersion: 1,
      functions: this.graphModel.functions.map((fn) => ({ id: fn.id, label: fn.label, expression: fn.expression, visible: fn.visible !== false })),
      viewport: { ...result.requestedViewport },
      angleMode: this.graphModel.angleMode,
    };
    const active = graph.functions.filter((fn) => fn.expression && fn.visible);
    const expression = active.map((fn) => `${fn.label} = ${fn.expression}`).join('  ·  ').slice(0, 512);
    const summary = active.map((fn) => fn.expression).join(' | ').slice(0, 180);
    const fingerprint = JSON.stringify([graph.functions, graph.viewport, graph.angleMode]);
    const latest = this.history.entries[0];
    const previous = latest?.recordType === 'graph' ? latest.graph : null;
    if (previous && JSON.stringify([previous.functions, previous.viewport, previous.angleMode]) === fingerprint) return false;
    this.history.add({
      id: createId(), recordType: 'graph', graph, expression: expression || 'Gráfica matemática',
      result: `${active.length} ${active.length === 1 ? 'función' : 'funciones'} · ${result.zeros.reduce((sum, item) => sum + item.roots.length, 0)} raíces detectadas · ${result.intersections.length} intersecciones`,
      mode: 'standard', angleMode: null, approximate: true, favorite: false, createdAt: new Date().toISOString(),
    });
    this.renderAll();
    this.requestBackgroundSync();
    return true;
  }

  fillGraphViewportInputs(viewport) {
    for (const [id, value] of Object.entries({ 'graph-x-min': viewport.xMin, 'graph-x-max': viewport.xMax, 'graph-y-min': viewport.yMin, 'graph-y-max': viewport.yMax })) {
      document.getElementById(id).value = String(value);
    }
    document.getElementById('graph-auto-y').checked = viewport.autoY === true;
    document.getElementById('graph-y-min').disabled = viewport.autoY === true;
    document.getElementById('graph-y-max').disabled = viewport.autoY === true;
  }

  openGraphFromHistory(record) {
    const graph = record.graph;
    if (!graph) return;
    this.graphModel.load({ functions: graph.functions, viewport: graph.viewport, angleMode: graph.angleMode || 'DEG' });
    this.graphView.setFunctionInputs(this.graphModel.functions);
    this.fillGraphViewportInputs(this.graphModel.viewport);
    this.navigate('graph');
    document.querySelector('#graph-save').disabled = true;
    this.plotGraph(null, { saveHistory: false });
    this.graphView.setStatus('Gráfica recuperada del historial. Puedes modificarla y guardarla como una nueva favorita.');
  }

  async saveCurrentGraph() {
    if (!this.graphModel.result) return this.showToast('Primero genera una gráfica.', 'error');
    const active = this.graphModel.functions.filter((fn) => fn.expression && fn.visible);
    const fallback = active.map((fn) => fn.expression).join(' y ').slice(0, 52) || 'Mi gráfica';
    const dialog = await this.openActionDialog({
      title: 'Guardar gráfica',
      description: 'Conserva las funciones y el intervalo actual para abrir la gráfica en otro momento.',
      confirmLabel: 'Guardar gráfica',
      fields: [
        { id: 'name', label: 'Nombre', value: fallback, required: true, maxLength: 80 },
        { id: 'description', label: 'Descripción (opcional)', value: '', required: false, maxLength: 500 },
      ],
    });
    if (!dialog?.confirmed) return;
    const timestamp = new Date().toISOString();
    const graph = {
      id: createId(),
      name: dialog.values.name.trim().slice(0, 80) || fallback,
      description: dialog.values.description.trim().slice(0, 500),
      functions: this.graphModel.functions.map((fn) => ({ id: fn.id, label: fn.label, expression: fn.expression, visible: fn.visible !== false })),
      viewport: { ...this.graphModel.viewport },
      angleMode: this.graphModel.angleMode,
      createdAt: timestamp, updatedAt: timestamp, lastUsedAt: timestamp,
    };
    this.savedGraphs.unshift(graph);
    this.savedGraphs = this.savedGraphs.slice(0, 100);
    this.deletedGraphIds = this.deletedGraphIds.filter((id) => id !== graph.id);
    this.persist();
    this.graphView.renderSaved(this.savedGraphs);
    this.requestBackgroundSync();
    this.showToast('Gráfica guardada en tu colección.', 'success');
  }

  async handleSavedGraphAction(event) {
    const button = event.target.closest('[data-graph-action]');
    if (!button) return;
    const graph = this.savedGraphs.find((item) => item.id === button.dataset.id);
    if (!graph) return;
    if (button.dataset.graphAction === 'use') {
      graph.lastUsedAt = new Date().toISOString();
      this.graphModel.load(graph);
      this.graphView.setFunctionInputs(this.graphModel.functions);
      this.fillGraphViewportInputs(this.graphModel.viewport);
      this.navigate('graph');
      await this.plotGraph(null, { saveHistory: false });
      this.graphView.setStatus(`Gráfica «${graph.name}» recuperada.`);
      this.persist();
      this.requestBackgroundSync();
    } else if (button.dataset.graphAction === 'delete') {
      const answer = await this.openActionDialog({ title: 'Eliminar gráfica guardada', description: `¿Eliminar «${graph.name}» de tu colección? Los registros del historial no se modificarán.`, confirmLabel: 'Eliminar gráfica', danger: true });
      if (!answer?.confirmed) return;
      await this.withOperationLoading('Eliminando la gráfica guardada…', async () => {
        this.savedGraphs = this.savedGraphs.filter((item) => item.id !== graph.id);
        this.deletedGraphIds.push(graph.id);
        await this.persist(); this.graphView.renderSaved(this.savedGraphs); this.requestBackgroundSync();
      });
      this.showToast('Gráfica eliminada de tu colección.', 'success');
    }
  }

  setGraphAutoY(enabled) {
    for (const id of ['graph-y-min', 'graph-y-max']) document.getElementById(id).disabled = enabled;
    this.graphModel.viewport.autoY = enabled;
    if (this.graphModel.result) this.plotGraph(null, { saveHistory: false });
    else this.persist();
  }

  updateGraphViewport(viewport) {
    try {
      this.graphModel.setViewport(viewport);
      for (const [id, value] of Object.entries({ 'graph-x-min': viewport.xMin, 'graph-x-max': viewport.xMax, 'graph-y-min': viewport.yMin, 'graph-y-max': viewport.yMax })) {
        const input = document.getElementById(id);
        input.value = String(Number(value.toPrecision(7)));
      }
      document.getElementById('graph-auto-y').checked = viewport.autoY === true;
      document.getElementById('graph-y-min').disabled = viewport.autoY === true;
      document.getElementById('graph-y-max').disabled = viewport.autoY === true;
      this.plotGraph(null, { saveHistory: false });
    } catch (error) { this.graphView.setStatus(error.message, true); }
  }

  zoomGraph(factor) {
    const viewport = this.graphModel.viewport;
    const centerX = (viewport.xMin + viewport.xMax) / 2;
    const centerY = (viewport.yMin + viewport.yMax) / 2;
    this.updateGraphViewport({
      ...viewport,
      xMin: centerX + (viewport.xMin - centerX) * factor,
      xMax: centerX + (viewport.xMax - centerX) * factor,
      yMin: centerY + (viewport.yMin - centerY) * factor,
      yMax: centerY + (viewport.yMax - centerY) * factor,
      autoY: false,
    });
  }

  resetGraphView() {
    this.updateGraphViewport({ xMin: -10, xMax: 10, yMin: -10, yMax: 10, autoY: true });
  }

  renderTemplates() {
    if (!this.templateView || !this.templateModel) return;
    this.templateView.renderList(this.templateModel.list(), { query: this.templateQuery, category: this.templateCategory });
  }

  openTemplateEditor(template = null) {
    const dialog = document.querySelector('#template-editor-modal');
    this.templateView.renderEditor(template, template?.variables || []);
    document.querySelector('#template-formula-status').textContent = '';
    dialog.showModal();
    if (!template) document.querySelector('#template-name').focus({ preventScroll: true });
  }

  updateTemplateVariableEditor() {
    const formula = document.querySelector('#template-formula').value;
    const status = document.querySelector('#template-formula-status');
    try {
      const current = this.templateView.readVariables();
      const variables = this.templateService.normalizeVariables(formula, current);
      this.templateView.renderVariableFields(variables);
      status.textContent = variables.length ? `${variables.length} variable(s) detectada(s).` : 'La fórmula no contiene variables.';
      status.className = 'field-note template-formula-status';
    } catch (error) {
      status.textContent = error.message;
      status.className = 'field-note template-formula-status is-error';
    }
  }

  async saveTemplate(event) {
    event.preventDefault();
    const input = {
      id: document.querySelector('#template-id').value || '',
      name: document.querySelector('#template-name').value,
      description: document.querySelector('#template-description').value,
      category: document.querySelector('#template-category').value,
      expression: document.querySelector('#template-formula').value,
      resultUnit: document.querySelector('#template-result-unit').value,
      variables: this.templateView.readVariables(),
    };
    try {
      const saved = this.templateModel.save(input);
      this.deletedTemplateIds = this.deletedTemplateIds.filter((id) => id !== saved.id);
      document.querySelector('#template-editor-modal').close();
      this.persist(); this.renderAll(); this.requestBackgroundSync();
      this.showToast('Plantilla guardada correctamente.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  async handleTemplateAction(event) {
    const button = event.target.closest('[data-template-action]');
    if (!button) return;
    const action = button.dataset.templateAction;
    const id = button.dataset.id;
    const template = id ? this.templateModel.get(id) : null;
    if (action === 'create') return this.openTemplateEditor();
    if (!template) return;
    if (action === 'run') this.openTemplateRunner(template);
    else if (action === 'edit') this.openTemplateEditor(template);
    else if (action === 'favorite') {
      this.templateModel.toggleFavorite(id); this.persist(); this.renderTemplates(); this.requestBackgroundSync();
    } else if (action === 'duplicate') {
      try { const duplicate = this.templateModel.duplicate(id); this.deletedTemplateIds = this.deletedTemplateIds.filter((value) => value !== duplicate.id); this.persist(); this.renderTemplates(); this.requestBackgroundSync(); this.showToast('Plantilla duplicada.', 'success'); }
      catch (error) { this.showToast(error.message, 'error'); }
    } else if (action === 'history') {
      this.navigate('history');
      document.querySelector('#history-search').value = template.name;
      this.renderHistory();
    } else if (action === 'share') {
      try { const token = this.templateService.encodeShare(template); const url = new URL(location.href); url.searchParams.set('template', token); await this.copyText(url.toString()); }
      catch (error) { this.showToast(error.message, 'error'); }
    } else if (action === 'delete') {
      const answer = await this.openActionDialog({ title: 'Eliminar plantilla', description: `¿Eliminar «${template.name}»? Las ejecuciones ya guardadas en el historial se conservarán.`, confirmLabel: 'Eliminar plantilla', danger: true });
      if (!answer?.confirmed) return;
      await this.withOperationLoading('Eliminando la plantilla…', async () => {
        this.templateModel.remove(id); this.deletedTemplateIds.push(id); await this.persist(); this.renderAll(); this.requestBackgroundSync();
      });
      this.showToast('Plantilla eliminada.');
    }
  }

  openTemplateRunner(template, values = {}) {
    this.activeTemplateForRun = template;
    this.templateView.renderRunner(template, values);
    document.querySelector('#template-runner-modal').showModal();
  }

  openTemplateFromHistory(record) {
    const metadata = record.template;
    const current = this.templateModel.get(metadata.templateId);
    // Rebuild the exact formula/variable snapshot used at execution time. The
    // live template may have changed since this historical run was recorded.
    const snapshot = metadata.templateSnapshot;
    const template = {
      id: snapshot?.id || metadata.templateId,
      name: snapshot?.name || metadata.templateName || current?.name || 'Plantilla guardada',
      description: snapshot?.description || metadata.description || current?.description || 'Fórmula recuperada desde el historial.',
      category: snapshot?.category || metadata.category || 'General',
      expression: snapshot?.expression || metadata.expression || record.expression,
      resultUnit: snapshot?.resultUnit || metadata.resultUnit || '',
      variables: Array.isArray(snapshot?.variables) ? snapshot.variables : (Array.isArray(metadata.variables) ? metadata.variables : []),
      isFavorite: snapshot?.isFavorite === true || current?.isFavorite === true,
      createdAt: snapshot?.createdAt || record.createdAt,
      updatedAt: snapshot?.updatedAt || record.createdAt,
      lastUsedAt: current?.lastUsedAt || snapshot?.lastUsedAt || null,
    };
    this.openTemplateRunner(template, metadata.values || {});
    this.navigate('templates');
  }

  async submitTemplateRun(event) {
    event.preventDefault();
    const template = this.activeTemplateForRun;
    if (!template) return this.showToast('No se encontró la plantilla seleccionada.', 'error');
    try {
      const calculation = this.templateService.calculate(template, this.templateView.readRunnerValues(), { angleMode: this.model.angleMode, precision: this.preferences.value.precision });
      const templateMetadata = {
        schemaVersion: 1,
        templateId: template.id,
        templateName: template.name,
        category: template.category || 'General',
        description: template.description || '',
        expression: template.expression,
        resultUnit: template.resultUnit || '',
        angleMode: this.model.angleMode,
        resultCanonical: calculation.result.canonical,
        resultDisplay: calculation.result.result,
        values: calculation.values,
        variables: calculation.variables.map(({ id, label, description, unit, required, defaultValue }) => ({ id, label, description, unit, required, defaultValue })),
        templateSnapshot: { ...template, angleMode: this.model.angleMode },
      };
      const record = {
        id: createId(), recordType: 'template', template: templateMetadata,
        expression: template.expression,
        result: `${calculation.result.result}${template.resultUnit ? ` ${template.resultUnit}` : ''}`,
        mode: 'standard', angleMode: null, favorite: false,
        approximate: calculation.result.isApproximate,
        createdAt: new Date().toISOString(),
      };
      this.templateModel.markUsed(template.id);
      this.history.add(record);
      this.persist(); this.renderAll(); this.requestBackgroundSync();
      this.templateView.renderRunResult(template, calculation);
      this.showToast('Ejecución calculada y guardada en el historial.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  openTemplateImport(token = '') {
    const dialog = document.querySelector('#template-import-modal');
    const input = document.querySelector('#template-import-code');
    const preview = document.querySelector('#template-import-preview');
    input.value = token;
    preview.hidden = true;
    if (token) {
      try { this.templateView.showImportPreview(this.templateService.decodeShare(token)); }
      catch (error) { this.showToast(error.message, 'error'); }
    }
    dialog.showModal();
  }

  promptTemplateImport(token) { this.openTemplateImport(token); }

  async importTemplate(event) {
    event.preventDefault();
    let source = document.querySelector('#template-import-code').value.trim();
    try {
      if (/^https?:\/\//i.test(source)) source = new URL(source).searchParams.get('template') || '';
      const imported = this.templateService.decodeShare(source);
      const saved = this.templateModel.save({ ...imported, id: '', name: this.templateModel.templates.some((item) => item.name === imported.name) ? `${imported.name} (importada)` : imported.name, isFavorite: false });
      this.deletedTemplateIds = this.deletedTemplateIds.filter((id) => id !== saved.id);
      document.querySelector('#template-import-modal').close();
      this.templateCategory = 'all'; this.templateQuery = '';
      this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Plantilla importada correctamente.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  async renameFavorite(id, favorite) {
    if (!favorite) return;
    const answer = await this.openActionDialog({ title: 'Renombrar favorito', description: 'Asigna un nombre que te ayude a identificar esta expresión.', confirmLabel: 'Guardar nombre', fields: [{ id: 'name', label: 'Nombre', value: favorite.name, required: true, maxLength: 80 }] });
    if (!answer?.confirmed) return;
    const found = this.favorites.find((entry) => entry.id === id);
    if (found) found.name = answer.values.name.trim().slice(0, 80) || found.expression.slice(0, 40);
    this.persist(); this.renderAll(); this.requestBackgroundSync();
  }

  openActionDialog({ title, description = '', confirmLabel = 'Confirmar', danger = false, fields = [] }) {
    const dialog = document.querySelector('#action-modal');
    if (dialog.open) this.finishActionDialog({ confirmed: false, values: {} });
    document.querySelector('#action-modal-title').textContent = title;
    document.querySelector('#action-modal-description').textContent = description;
    const confirm = document.querySelector('#action-modal-confirm');
    confirm.textContent = confirmLabel;
    confirm.classList.toggle('button-danger', danger);
    document.querySelector('#action-modal-symbol').textContent = danger ? '!' : '◎';
    const container = document.querySelector('#action-modal-fields');
    container.replaceChildren();
    for (const field of fields) {
      const label = document.createElement('label'); label.className = 'action-modal-field'; label.textContent = field.label;
      let input;
      if (field.type === 'select') {
        input = document.createElement('select');
        for (const option of field.options || []) input.add(new Option(option.label, option.value));
        input.value = field.value || input.options[0]?.value || '';
      } else {
        input = document.createElement('input'); input.type = field.type || 'text'; input.value = field.value || ''; input.maxLength = field.maxLength || 500;
      }
      input.name = field.id; input.dataset.actionField = field.id; input.required = field.required !== false;
      label.append(input); container.append(label);
    }
    dialog.showModal();
    if (fields.length) container.querySelector('input, select')?.focus({ preventScroll: true });
    return new Promise((resolve) => { this.actionDialogResolver = resolve; });
  }

  submitActionDialog(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const values = Object.fromEntries([...form.querySelectorAll('[data-action-field]')].map((input) => [input.dataset.actionField, input.value]));
    this.finishActionDialog({ confirmed: true, values });
  }

  finishActionDialog(result, close = true) {
    const resolver = this.actionDialogResolver;
    this.actionDialogResolver = null;
    const dialog = document.querySelector('#action-modal');
    if (close && dialog.open) dialog.close();
    resolver?.(result);
  }
  libraryFilterOptions(prefix = 'history') {
    const value = (name) => document.querySelector(`#${prefix}-${name}`)?.value || '';
    return {
      dateFrom: value('date-from'), dateTo: value('date-to'), mode: value('mode') || 'all',
      tag: value('tag'), accuracy: value('accuracy') || 'all', sort: value('sort') || 'newest',
    };
  }
  isLibraryDateRangeValid(prefix, options) {
    const from = options.dateFrom ? Date.parse(`${options.dateFrom}T00:00:00`) : null;
    const to = options.dateTo ? Date.parse(`${options.dateTo}T00:00:00`) : null;
    const valid = from === null || to === null || from <= to;
    for (const name of ['date-from', 'date-to']) {
      const input = document.querySelector(`#${prefix}-${name}`);
      input?.setAttribute('aria-invalid', String(!valid));
    }
    const error = document.querySelector(`#${prefix}-date-error`);
    if (error) error.hidden = valid;
    return valid;
  }
  allRecordTags() {
    return [...new Set([...this.history.entries, ...this.favorites].flatMap((item) => normalizeRecordTags(item.tags)))].sort((a, b) => a.localeCompare(b, 'es'));
  }
  refreshRecordTagOptions() {
    const tags = this.allRecordTags();
    for (const selector of ['#history-tag', '#favorites-tag-filter']) {
      const select = document.querySelector(selector);
      if (!select) continue;
      const current = select.value;
      select.replaceChildren(new Option('Todas las etiquetas', ''));
      tags.forEach((tag) => select.add(new Option(tag, tag)));
      if (tags.includes(current)) select.value = current;
    }
  }
  updateBulkBars() {
    const count = this.selectedRecordIds.size;
    document.querySelectorAll('.library-bulk-bar').forEach((bar) => {
      bar.hidden = count === 0;
      const label = bar.querySelector('[data-selection-count]');
      if (label) label.textContent = `${count} ${count === 1 ? 'seleccionado' : 'seleccionados'}`;
    });
  }
  handleRecordSelection(event) {
    const input = event.target.closest('[data-record-select]');
    if (!input) return;
    if (input.checked) this.selectedRecordIds.add(input.dataset.id);
    else this.selectedRecordIds.delete(input.dataset.id);
    this.updateBulkBars();
  }
  renderHistory() {
    const query = document.querySelector('#history-search')?.value || '';
    const filter = document.querySelector('#history-filter')?.value || 'all';
    const options = this.libraryFilterOptions('history');
    if (!this.isLibraryDateRangeValid('history', options)) {
      this.view.renderHistory([], this.selectedRecordIds);
      this.updateBulkBars();
      return;
    }
    this.view.renderHistory(this.history.search(query, filter, options), this.selectedRecordIds);
    this.refreshRecordTagOptions();
    this.updateBulkBars();
  }
  renderFavorites() {
    const query = document.querySelector('#favorites-search')?.value || '';
    const collectionId = document.querySelector('#favorites-collection-filter')?.value || this.favoritesCollectionFilter || 'all';
    this.favoritesCollectionFilter = collectionId;
    const selectedCollection = this.favoriteCollectionModel?.collections.find((item) => item.id === collectionId);
    const items = selectedCollection ? this.favorites.filter((item) => selectedCollection.favoriteIds.includes(item.id)) : this.favorites;
    const options = { ...this.libraryFilterOptions('favorites'), tag: document.querySelector('#favorites-tag-filter')?.value || '', sort: document.querySelector('#favorites-sort')?.value || 'usage' };
    if (!this.isLibraryDateRangeValid('favorites', options)) {
      this.view.renderFavorites([], this.selectedRecordIds);
      this.refreshRecordTagOptions();
      this.renderFavoriteCollections();
      this.updateBulkBars();
      return;
    }
    const filtered = this.history.filterRecords(items, query, 'all', options);
    this.view.renderFavorites(filtered, this.selectedRecordIds);
    this.refreshRecordTagOptions();
    this.renderFavoriteCollections();
    this.updateBulkBars();
  }
  getDataTransferSnapshot() {
    return {
      history: this.history.entries,
      favorites: this.favorites,
      favoriteCollections: this.favoriteCollectionModel?.collections || [],
      templates: this.templateModel.templates,
      projects: this.projectModel?.projects || [],
      graphs: this.savedGraphs,
      savedAnalyses: this.savedAnalyses,
      preferences: this.preferences.value,
    };
  }

  openDataTransfer(mode = 'export', scope = 'all', context = {}) {
    if (scope === 'collection' && !context.targetId) return this.showToast('Selecciona una colección concreta antes de exportarla.', 'error');
    if (scope === 'project' && !context.targetId) return this.showToast('Selecciona un proyecto antes de exportarlo.', 'error');
    this.transferContext = {
      scope,
      targetId: context.targetId || null,
      selectedRecords: Array.isArray(context.selectedRecords) ? context.selectedRecords.map((item) => ({ ...item })) : [],
    };
    this.pendingImport = null;
    const dialog = document.querySelector('#data-transfer-modal');
    document.querySelector('#data-transfer-file').value = '';
    document.querySelector('#data-transfer-import-confirm').disabled = true;
    document.querySelector('#data-transfer-import-preview').textContent = 'Selecciona un respaldo JSON o un CSV exportado desde Calculadora.';
    const scopeSelect = document.querySelector('#data-transfer-scope');
    scopeSelect.value = scope;
    scopeSelect.querySelector('option[value="collection"]').disabled = !context.targetId || scope !== 'collection';
    scopeSelect.querySelector('option[value="project"]').disabled = !context.targetId || scope !== 'project';
    scopeSelect.querySelector('option[value="selected"]').disabled = !this.transferContext.selectedRecords.length || scope !== 'selected';
    scopeSelect.disabled = ['collection', 'project', 'selected'].includes(scope);
    document.querySelector('#transfer-include-dates').checked = true;
    document.querySelector('#transfer-include-expressions').checked = true;
    document.querySelector('#transfer-include-descriptions').checked = true;
    this.setDataTransferTab(mode);
    this.updateDataTransferPreview();
    if (!dialog.open) {
      this.lockDocumentScroll();
      try { dialog.showModal(); }
      catch (error) { this.unlockDocumentScroll(); throw error; }
    }
  }

  setDataTransferTab(mode = 'export') {
    const selected = mode === 'import' ? 'import' : 'export';
    document.querySelectorAll('[data-transfer-tab]').forEach((button) => {
      const active = button.dataset.transferTab === selected;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    document.querySelector('#data-transfer-export-panel').hidden = selected !== 'export';
    document.querySelector('#data-transfer-import-panel').hidden = selected !== 'import';
    document.querySelector('#data-transfer-title').textContent = selected === 'export' ? 'Exportar datos' : 'Importar respaldo';
    if (selected === 'export') this.updateDataTransferPreview();
  }

  updateDataTransferPreview() {
    const scope = document.querySelector('#data-transfer-scope').value;
    this.transferContext.scope = scope;
    const format = document.querySelector('#data-transfer-format').value;
    const options = {
      format,
      includeDates: document.querySelector('#transfer-include-dates').checked,
      includeExpressions: document.querySelector('#transfer-include-expressions').checked,
      includeDescriptions: document.querySelector('#transfer-include-descriptions').checked,
    };
    const expressionOption = document.querySelector('#transfer-include-expressions');
    const note = document.querySelector('#data-transfer-format-note');
    if (format === 'json') {
      expressionOption.checked = true;
      expressionOption.disabled = true;
      note.textContent = 'JSON es un respaldo restaurable: conserva expresiones y metadatos necesarios. Puedes omitir fechas y descripciones, pero no las expresiones que permiten recuperar los cálculos.';
    } else {
      expressionOption.disabled = false;
      note.textContent = 'CSV, PDF y texto son formatos de consulta y uso externo. Para recuperar proyectos completos con sus secciones, notas y escenarios, utiliza JSON.';
    }
    try {
      const result = this.dataTransferService.export(scope, this.getDataTransferSnapshot(), options, this.transferContext);
      const preview = document.querySelector('#data-transfer-export-preview');
      preview.textContent = `${result.count} elemento(s) preparados · ${result.filename} · ${format.toUpperCase()}. La descarga se iniciará solo cuando confirmes.`;
      document.querySelector('#data-transfer-export-confirm').disabled = false;
    } catch (error) {
      document.querySelector('#data-transfer-export-preview').textContent = error.message;
      document.querySelector('#data-transfer-export-confirm').disabled = true;
    }
  }

  async exportDataTransfer() {
    const scope = document.querySelector('#data-transfer-scope').value;
    const options = {
      format: document.querySelector('#data-transfer-format').value,
      includeDates: document.querySelector('#transfer-include-dates').checked,
      includeExpressions: document.querySelector('#transfer-include-expressions').checked,
      includeDescriptions: document.querySelector('#transfer-include-descriptions').checked,
    };
    await this.withOperationLoading('Preparando tu archivo de exportación…', async () => {
      try {
        const file = this.dataTransferService.export(scope, this.getDataTransferSnapshot(), options, this.transferContext);
        this.dataTransferService.download(file.filename, file.content, file.mimeType);
        document.querySelector('#data-transfer-modal').close();
        this.showToast(`${file.filename} preparado correctamente.`, 'success');
      } catch (error) { this.showToast(error.message || 'No se pudo preparar la exportación.', 'error'); }
    });
  }

  async previewDataImport(event) {
    const file = event.target.files?.[0];
    const preview = document.querySelector('#data-transfer-import-preview');
    const confirm = document.querySelector('#data-transfer-import-confirm');
    this.pendingImport = null;
    confirm.disabled = true;
    if (!file) { preview.textContent = 'Selecciona un respaldo JSON o un CSV exportado desde Calculadora.'; return; }
    if (file.size > 8 * 1024 * 1024) { preview.textContent = 'El archivo supera el límite de 8 MB.'; return; }
    try {
      const parsed = this.dataTransferService.parseImport(await file.text(), file.name);
      this.pendingImport = parsed;
      const counts = Object.entries(parsed.counts || {}).filter(([, count]) => count > 0).map(([key, count]) => `${count} ${this.importSectionLabel(key)}`);
      preview.textContent = `${file.name} · ${(file.size / 1024).toFixed(1)} KB\n${counts.join(' · ') || 'No hay elementos para importar.'}\n\nLa importación combinará estos datos con los actuales. Los identificadores existentes se omitirán y no se sobrescribirá información local.`;
      confirm.disabled = !counts.length;
    } catch (error) {
      preview.textContent = `No se pudo leer el archivo: ${error.message}`;
      confirm.disabled = true;
    }
  }

  importSectionLabel(key) {
    return ({ history: 'operaciones', favorites: 'favoritos', favoriteCollections: 'colecciones', templates: 'plantillas', projects: 'proyectos', graphs: 'gráficas', savedAnalyses: 'análisis', preferences: 'preferencias' })[key] || key;
  }

  mergeById(current = [], incoming = [], limit = 500) {
    const merged = new Map();
    for (const item of Array.isArray(current) ? current : []) {
      if (item?.id && merged.size < limit && !merged.has(item.id)) merged.set(item.id, item);
    }
    let added = 0;
    for (const item of Array.isArray(incoming) ? incoming : []) {
      if (!item?.id || merged.has(item.id) || merged.size >= limit) continue;
      merged.set(item.id, item);
      added += 1;
    }
    return { items: [...merged.values()], added };
  }

  async confirmDataImport() {
    const pending = this.pendingImport;
    if (!pending?.contents) return this.showToast('Primero selecciona y revisa un archivo válido.', 'error');
    showAppLoading('Importando y organizando tus datos…');
    await new Promise((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(resolve) : setTimeout(resolve, 0)));
    const contents = pending.contents;
    const additions = {};
    try {
      if (contents.history) {
        const merged = this.mergeById(this.history.entries, contents.history.map((item) => this.history.normalize(item)), 500);
        this.history.entries = merged.items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        additions.history = merged.added;
        this.deletedHistoryIds = this.deletedHistoryIds.filter((id) => !contents.history.some((item) => item.id === id));
      }
      if (contents.favorites) {
        const merged = this.mergeById(this.favorites, contents.favorites, 500);
        this.favorites = merged.items;
        additions.favorites = merged.added;
        this.deletedFavoriteIds = this.deletedFavoriteIds.filter((id) => !contents.favorites.some((item) => item.id === id));
      }
      if (contents.favoriteCollections) {
        const merged = this.mergeById(this.favoriteCollectionModel?.collections || [], contents.favoriteCollections, 100);
        const validFavorites = new Set(this.favorites.map((item) => item.id));
        this.favoriteCollectionModel?.load(merged.items.map((item) => ({ ...item, favoriteIds: (item.favoriteIds || []).filter((id) => validFavorites.has(id)) })));
        additions.favoriteCollections = merged.added;
        this.deletedFavoriteCollectionIds = this.deletedFavoriteCollectionIds.filter((id) => !contents.favoriteCollections.some((item) => item.id === id));
      }
      if (contents.templates) {
        const validTemplates = [];
        for (const item of contents.templates) {
          try { validTemplates.push(this.templateService.validateTemplate(item, { preserveTimestamps: true })); }
          catch { /* descarta individualmente definiciones incompatibles o alteradas */ }
        }
        const before = this.templateModel.templates.length;
        const beforeIds = new Set(this.templateModel.templates.map((item) => item.id));
        this.templateModel.merge(validTemplates);
        additions.templates = this.templateModel.templates.filter((item) => !beforeIds.has(item.id)).length;
        this.deletedTemplateIds = this.deletedTemplateIds.filter((id) => !validTemplates.some((item) => item.id === id));
      }
      if (contents.projects) {
        const merged = this.mergeById(this.projectModel.projects, contents.projects, 100);
        this.projectModel.load(merged.items);
        additions.projects = merged.added;
        this.deletedProjectIds = this.deletedProjectIds.filter((id) => !contents.projects.some((item) => item.id === id));
      }
      if (contents.graphs) {
        const merged = this.mergeById(this.savedGraphs, contents.graphs, 100);
        this.savedGraphs = merged.items;
        additions.graphs = merged.added;
        this.deletedGraphIds = this.deletedGraphIds.filter((id) => !contents.graphs.some((item) => item.id === id));
      }
      if (contents.savedAnalyses) {
        const merged = this.mergeById(this.savedAnalyses, contents.savedAnalyses, 100);
        this.savedAnalyses = merged.items;
        additions.savedAnalyses = merged.added;
        this.deletedAnalysisIds = this.deletedAnalysisIds.filter((id) => !contents.savedAnalyses.some((item) => item.id === id));
      }
      if (contents.preferences) {
        this.preferences.update(contents.preferences);
        this.model.precision = this.preferences.value.precision;
        this.model.angleMode = this.preferences.value.angleMode;
        this.model.mode = this.preferences.value.defaultMode;
        this.conversionModel.calculate(this.preferences.value.precision);
        this.applyTheme(this.preferences.value.theme);
        this.view.renderSettings(this.preferences.value);
        this.captureSettingsBaseline('preferences');
        additions.preferences = 1;
      }
      await this.persist();
      this.renderAll();
      this.requestBackgroundSync();
      this.pendingImport = null;
      document.querySelector('#data-transfer-file').value = '';
      document.querySelector('#data-transfer-modal').close();
      const summary = Object.entries(additions).filter(([, count]) => count > 0).map(([key, count]) => `${count} ${this.importSectionLabel(key)}`).join(' · ');
      this.showToast(summary ? `Importación completada: ${summary}.` : 'El archivo no contenía datos nuevos; los duplicados se conservaron sin cambios.', 'success');
    } catch (error) {
      this.showToast(`No se pudo completar la importación: ${error.message}`, 'error');
    } finally {
      hideAppLoading();
    }
  }

  openShareCalculation(record) {
    const expression = String(record?.expression || '').trim();
    if (!expression || expression.length > 512) return this.showToast('La expresión no se puede compartir.', 'error');
    if (record.recordType && record.recordType !== 'calculation') return this.showToast('Solo se pueden compartir expresiones aritméticas evaluables.', 'error');
    this.shareDraft = {
      expression,
      result: String(record.result || '').slice(0, 256),
      mode: record.mode === 'scientific' ? 'scientific' : 'standard',
      angleMode: record.mode === 'scientific' && record.angleMode === 'RAD' ? 'RAD' : 'DEG',
      approximate: record.approximate === true,
      createdAt: record.createdAt || new Date().toISOString(),
      description: String(record.description || '').slice(0, 240),
    };
    document.querySelector('#share-include-result').checked = Boolean(this.shareDraft.result);
    document.querySelector('#share-include-date').checked = false;
    document.querySelector('#share-include-description').checked = false;
    this.updateSharePreview();
    document.querySelector('#share-calculation-modal').showModal();
  }

  updateSharePreview() {
    if (!this.shareDraft) return;
    document.querySelector('#share-preview-expression').textContent = this.shareDraft.expression;
    document.querySelector('#share-preview-result').textContent = document.querySelector('#share-include-result').checked ? this.shareDraft.result || 'No disponible' : 'No incluido';
    const description = document.querySelector('#share-include-description').checked ? this.shareDraft.description : '';
    const date = document.querySelector('#share-include-date').checked ? this.shareDraft.createdAt : '';
    document.querySelector('#share-preview-description').textContent = [description, date ? `Fecha: ${new Date(date).toLocaleString('es-CO')}` : ''].filter(Boolean).join(' · ');
  }

  async confirmShareCalculation() {
    if (!this.shareDraft) return;
    try {
      const token = this.dataTransferService.encodeShare(this.shareDraft, {
        includeResult: document.querySelector('#share-include-result').checked,
        includeDate: document.querySelector('#share-include-date').checked,
        includeDescription: document.querySelector('#share-include-description').checked,
      });
      const url = this.dataTransferService.createShareURL(location.href, token);
      document.querySelector('#share-calculation-modal').close();
      this.shareDraft = null;
      if (typeof navigator.share === 'function') {
        try { await navigator.share({ title: 'Operación compartida · Calculadora', text: 'Revisa esta expresión matemática.', url }); this.showToast('Enlace compartido.', 'success'); return; }
        catch (error) { if (error?.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(url); this.showToast('Enlace creado y copiado. Ya puedes compartirlo.', 'success'); }
      catch { this.showToast('El enlace se creó, pero el navegador no permitió copiarlo. Revisa la URL del navegador para copiarla manualmente.', 'error'); history.replaceState(null, '', url); }
    } catch (error) { this.showToast(error.message || 'No se pudo crear el enlace.', 'error'); }
  }

  promptSharedCalculation(token) {
    try {
      const shared = this.dataTransferService.decodeShare(token);
      const calculated = this.engine.evaluate(shared.expression, { angleMode: shared.angleMode, precision: this.preferences.value.precision });
      this.incomingSharedCalculation = { ...shared, calculated };
      document.querySelector('#shared-preview-expression').textContent = shared.expression;
      document.querySelector('#shared-preview-result').textContent = calculated.result;
      document.querySelector('#shared-preview-description').textContent = [shared.description, shared.createdAt ? `Fecha compartida: ${new Date(shared.createdAt).toLocaleString('es-CO')}` : ''].filter(Boolean).join(' · ');
      const reported = Number(shared.result);
      const actual = Number(calculated.result);
      const mismatch = shared.result && Number.isFinite(reported) && Number.isFinite(actual) && Math.abs(reported - actual) > Math.max(1e-10, Math.abs(actual) * 1e-10);
      const warning = document.querySelector('#shared-preview-warning');
      warning.hidden = !mismatch;
      warning.textContent = mismatch ? 'El resultado mostrado por el enlace no coincide con el cálculo local. Se utilizará el resultado recalculado por esta aplicación.' : '';
      document.querySelector('#shared-calculation-open').disabled = false;
      document.querySelector('#shared-calculation-modal').showModal();
    } catch (error) {
      this.incomingSharedCalculation = null;
      this.showToast(`No se pudo abrir la expresión compartida: ${error.message}`, 'error');
    }
  }

  loadSharedCalculation() {
    const shared = this.incomingSharedCalculation;
    if (!shared?.calculated) return;
    this.model.mode = shared.mode;
    this.model.angleMode = shared.angleMode;
    this.model.setExpression(shared.expression);
    this.model.result = null;
    this.model.error = null;
    this.model.hasResult = false;
    this.navigate('calculator');
    this.updatePreview({ cursorStart: shared.expression.length });
    this.renderAll();
    document.querySelector('#shared-calculation-modal').close();
    this.incomingSharedCalculation = null;
    this.showToast('Expresión cargada. Revísala y pulsa = para guardar tu propio resultado.', 'success');
  }

  renderFavoriteCollections() {
    const list = document.querySelector('#favorite-collections-list');
    const select = document.querySelector('#favorites-collection-filter');
    if (select) {
      const current = this.favoritesCollectionFilter || 'all';
      select.replaceChildren(new Option('Todos los favoritos', 'all'));
      for (const collection of this.favoriteCollectionModel?.collections || []) select.add(new Option(`${collection.name} (${collection.favoriteIds.length})`, collection.id));
      select.value = [...select.options].some((option) => option.value === current) ? current : 'all';
      this.favoritesCollectionFilter = select.value;
    }
    if (!list) return;
    const collections = this.favoriteCollectionModel?.collections || [];
    if (!collections.length) { list.innerHTML = '<p class="collections-empty">Crea colecciones para agrupar tus fórmulas escolares, cálculos frecuentes u operaciones de trabajo.</p>'; return; }
    list.innerHTML = collections.map((item) => `<article class="favorite-collection-card" style="--collection-color:${item.color}"><button type="button" class="favorite-collection-open" data-collection-filter="${item.id}"><span class="favorite-collection-swatch"></span><span><strong>${this.escapeLibraryText(item.name)}</strong><small>${item.favoriteIds.length} favoritos</small></span></button><div class="favorite-collection-actions"><button type="button" class="small-icon-button" data-collection-action="rename" data-id="${item.id}" aria-label="Editar colección" title="Editar">✎</button><button type="button" class="small-icon-button" data-collection-action="duplicate" data-id="${item.id}" aria-label="Duplicar colección" title="Duplicar">⧉</button><button type="button" class="small-icon-button" data-collection-action="delete" data-id="${item.id}" aria-label="Eliminar colección" title="Eliminar">×</button></div></article>`).join('');
  }
  escapeLibraryText(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
  handleFavoriteCollectionAction(event) {
    const filterButton = event.target.closest('[data-collection-filter]');
    if (filterButton) {
      this.favoritesCollectionFilter = filterButton.dataset.collectionFilter;
      const select = document.querySelector('#favorites-collection-filter'); if (select) select.value = this.favoritesCollectionFilter;
      this.renderFavorites(); return;
    }
    const button = event.target.closest('[data-collection-action]');
    if (!button) return;
    const id = button.dataset.id; const collection = this.favoriteCollectionModel?.collections.find((item) => item.id === id);
    if (!collection) return;
    if (button.dataset.collectionAction === 'rename') this.renameFavoriteCollection(collection);
    if (button.dataset.collectionAction === 'duplicate') {
      try { this.favoriteCollectionModel.duplicate(id); this.persist(); this.renderFavorites(); this.requestBackgroundSync(); this.showToast('Colección duplicada.', 'success'); }
      catch (error) { this.showToast(error.message, 'error'); }
    }
    if (button.dataset.collectionAction === 'delete') this.deleteFavoriteCollection(collection);
  }
  async createFavoriteCollection() {
    const answer = await this.openActionDialog({ title: 'Nueva colección', description: 'Agrupa tus favoritos por contexto: estudios, trabajo, compras o finanzas.', confirmLabel: 'Crear colección', fields: [{ id: 'name', label: 'Nombre', required: true, maxLength: 64 }, { id: 'description', label: 'Descripción', required: false, maxLength: 240 }, { id: 'color', label: 'Color', type: 'color', value: '#64748b', required: true }] });
    if (!answer?.confirmed) return;
    try { const collection = this.favoriteCollectionModel.create(answer.values); this.favoritesCollectionFilter = collection.id; this.persist(); this.renderFavorites(); this.requestBackgroundSync(); this.showToast('Colección creada.', 'success'); }
    catch (error) { this.showToast(error.message, 'error'); }
  }
  async renameFavoriteCollection(collection) {
    const answer = await this.openActionDialog({ title: 'Editar colección', description: 'Cambia el nombre, la descripción o el color de la colección.', confirmLabel: 'Guardar cambios', fields: [{ id: 'name', label: 'Nombre', value: collection.name, required: true, maxLength: 64 }, { id: 'description', label: 'Descripción', value: collection.description, required: false, maxLength: 240 }, { id: 'color', label: 'Color', type: 'color', value: collection.color, required: true }] });
    if (!answer?.confirmed) return;
    try { this.favoriteCollectionModel.update(collection.id, answer.values); this.persist(); this.renderFavorites(); this.requestBackgroundSync(); }
    catch (error) { this.showToast(error.message, 'error'); }
  }
  async deleteFavoriteCollection(collection) {
    const answer = await this.openActionDialog({ title: 'Eliminar colección', description: `¿Eliminar «${collection.name}»? Los favoritos no se eliminarán, solo se perderá este grupo.`, confirmLabel: 'Eliminar colección', danger: true });
    if (!answer?.confirmed) return;
    await this.withOperationLoading('Eliminando la colección…', async () => {
      this.favoriteCollectionModel.remove(collection.id); this.deletedFavoriteCollectionIds.push(collection.id);
      if (this.favoritesCollectionFilter === collection.id) this.favoritesCollectionFilter = 'all';
      await this.persist(); this.renderFavorites(); this.requestBackgroundSync();
    });
  }
  selectedLibraryRecords() {
    const map = new Map();
    for (const item of this.history.entries) map.set(item.id, item);
    for (const item of this.favorites) if (!map.has(item.id)) map.set(item.id, item);
    return [...this.selectedRecordIds].map((id) => map.get(id)).filter(Boolean);
  }
  async handleBulkRecordAction(event) {
    const button = event.target.closest('[data-bulk-action]');
    if (!button) return;
    const action = button.dataset.bulkAction;
    const ids = [...this.selectedRecordIds];
    const records = this.selectedLibraryRecords();
    if (!ids.length || !records.length) return;
    if (action === 'clear') { this.selectedRecordIds.clear(); this.renderAll(); return; }
    if (action === 'favorite') {
      for (const record of records) {
        const existing = this.favorites.find((item) => item.id === record.id);
        if (!existing) this.favorites.unshift({ ...record, name: record.name || record.expression.slice(0, 40), tags: [...(record.tags || [])] });
        const historyItem = this.history.find(record.id); if (historyItem) historyItem.favorite = true;
        this.deletedFavoriteIds = this.deletedFavoriteIds.filter((id) => id !== record.id);
      }
      this.selectedRecordIds.clear(); this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Operaciones añadidas a favoritos.', 'success'); return;
    }
    if (action === 'tags') {
      const answer = await this.openActionDialog({ title: 'Asignar etiquetas', description: 'Escribe etiquetas separadas por comas. Sugerencias: Personal, Trabajo, Estudios, Compras, Materiales y Finanzas. Se añadirán a las etiquetas que ya existan.', confirmLabel: 'Asignar etiquetas', fields: [{ id: 'tags', label: 'Etiquetas', required: true, maxLength: 400 }] });
      if (!answer?.confirmed) return;
      const newTags = normalizeRecordTags(answer.values.tags.split(/[,;\n]/));
      if (!newTags.length) return this.showToast('Escribe al menos una etiqueta válida.', 'error');
      for (const id of ids) {
        for (const item of [this.history.find(id), this.favorites.find((entry) => entry.id === id)].filter(Boolean)) item.tags = normalizeRecordTags([...(item.tags || []), ...newTags]);
      }
      this.selectedRecordIds.clear(); this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Etiquetas asignadas.', 'success'); return;
    }
    if (action === 'export') { this.openDataTransfer('export', 'selected', { selectedRecords: records }); return; }
    if (action === 'share') { if (records.length !== 1) return this.showToast('Selecciona una sola operación para compartirla.', 'error'); this.openShareCalculation(records[0]); return; }
    if (action === 'delete') {
      const favoritesPage = this.activeView === 'favorites';
      const answer = await this.openActionDialog({ title: favoritesPage ? 'Quitar favoritos' : 'Eliminar operaciones', description: favoritesPage ? `Se quitarán ${ids.length} favoritos. Las operaciones del historial permanecerán intactas.` : `Se eliminarán ${ids.length} operaciones del historial y de favoritos. Las copias ya añadidas a proyectos permanecerán intactas.`, confirmLabel: favoritesPage ? 'Quitar favoritos' : 'Eliminar operaciones', danger: true });
      if (!answer?.confirmed) return;
      await this.withOperationLoading('Aplicando los cambios seleccionados…', async () => {
        if (favoritesPage) {
          this.favorites = this.favorites.filter((item) => !this.selectedRecordIds.has(item.id));
          this.deletedFavoriteIds.push(...ids);
        } else {
          this.history.entries = this.history.entries.filter((item) => !this.selectedRecordIds.has(item.id));
          this.favorites = this.favorites.filter((item) => !this.selectedRecordIds.has(item.id));
          this.deletedHistoryIds.push(...ids); this.deletedFavoriteIds.push(...ids);
        }
        this.favoriteCollectionModel?.removeFavoriteReferences(ids);
        this.selectedRecordIds.clear(); await this.persist(); this.renderAll(); this.requestBackgroundSync();
      });
      return;
    }
    if (action === 'project') {
      const projects = this.projectModel.projects.filter((item) => item.kind === 'project');
      if (!projects.length) return this.showToast('Crea primero un proyecto para añadir operaciones.', 'error');
      const answer = await this.openActionDialog({ title: 'Añadir a proyecto', description: 'Las operaciones seleccionadas se copiarán en la primera sección del proyecto. El historial original no se modificará.', confirmLabel: 'Añadir operaciones', fields: [{ id: 'projectId', label: 'Proyecto', type: 'select', options: projects.map((item) => ({ value: item.id, label: item.name })), value: this.projectModel.selectedId || projects[0].id }] });
      if (!answer?.confirmed) return;
      const project = this.projectModel.projects.find((item) => item.id === answer.values.projectId);
      if (!project) return this.showToast('Selecciona un proyecto válido.', 'error');
      const section = project.sections[0];
      try {
        for (const item of records) this.projectModel.addEntry(project.id, section.id, { kind: 'calculation', title: item.name || item.expression || 'Operación', description: item.description || `Copiado desde la biblioteca · ${item.recordType || 'cálculo'}`, note: '', recordId: item.id, sourceRecord: { ...item }, amount: null, unit: '', includeInSummary: false });
        this.selectedRecordIds.clear(); this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast(`${records.length} operaciones añadidas al proyecto.`, 'success');
      } catch (error) { this.showToast(error.message, 'error'); }
      return;
    }
    if (action === 'collection') {
      const collections = this.favoriteCollectionModel?.collections || [];
      if (!collections.length) return this.showToast('Crea una colección antes de añadir favoritos.', 'error');
      const answer = await this.openActionDialog({ title: 'Añadir a colección', description: 'Los favoritos se conservarán y también aparecerán en la colección seleccionada.', confirmLabel: 'Añadir a colección', fields: [{ id: 'collectionId', label: 'Colección', type: 'select', options: collections.map((item) => ({ value: item.id, label: item.name })), value: collections[0].id }] });
      if (!answer?.confirmed) return;
      try { this.favoriteCollectionModel.addFavorites(answer.values.collectionId, ids.filter((id) => this.favorites.some((item) => item.id === id))); this.selectedRecordIds.clear(); this.persist(); this.renderFavorites(); this.requestBackgroundSync(); this.showToast('Favoritos añadidos a la colección.', 'success'); }
      catch (error) { this.showToast(error.message, 'error'); }
    }
  }
  async clearHistory() {
    if (!this.history.entries.length) return this.showToast('El historial ya está vacío.');
    const confirmation = await this.openActionDialog({
      title: 'Eliminar historial',
      description: '¿Eliminar todos los registros del historial? Los favoritos y las plantillas se conservarán.',
      confirmLabel: 'Eliminar historial',
      danger: true,
    });
    if (!confirmation?.confirmed) return;
    await this.withOperationLoading('Eliminando el historial…', async () => {
      this.deletedHistoryIds.push(...this.history.entries.map((entry) => entry.id));
      this.history.clear(); await this.persist(); this.renderAll(); this.requestBackgroundSync(); this.showToast('Historial eliminado.');
    });
  }

  queueConversionSave() {
    if (this.conversionSaveTimer) window.clearTimeout(this.conversionSaveTimer);
    this.conversionSaveTimer = window.setTimeout(() => {
      this.conversionSaveTimer = null;
      this.commitConversion();
    }, 650);
  }

  commitConversion() {
    const result = this.conversionModel?.result;
    if (!result || this.conversionModel.error) return false;
    const conversion = {
      category: result.categoryId,
      categoryName: result.categoryName,
      amount: result.amount,
      amountCanonical: result.amountCanonical,
      amountNumerator: result.amountNumerator,
      amountDenominator: result.amountDenominator,
      fromUnit: result.fromUnit,
      toUnit: result.toUnit,
      fromSymbol: result.fromSymbol,
      toSymbol: result.toSymbol,
      resultCanonical: result.canonical,
      resultDisplay: result.result,
    };
    const same = (item) => item.recordType === 'conversion' && item.conversion
      && item.conversion.category === conversion.category
      && item.conversion.amount === conversion.amount
      && item.conversion.fromUnit === conversion.fromUnit
      && item.conversion.toUnit === conversion.toUnit;
    const existing = this.history.entries.find(same);
    const record = existing || {
      id: createId(),
      recordType: 'conversion',
      expression: result.expression,
      result: `${result.result} ${result.toSymbol}`,
      mode: 'standard',
      angleMode: null,
      favorite: false,
      approximate: result.approximate,
      createdAt: new Date().toISOString(),
    };
    record.recordType = 'conversion';
    record.expression = result.expression;
    record.result = `${result.result} ${result.toSymbol}`;
    record.conversion = conversion;
    record.approximate = result.approximate;
    record.createdAt = new Date().toISOString();
    this.history.add(record);
    this.persist();
    this.renderAll();
    this.requestBackgroundSync();
    return true;
  }

  async copyConversionResult() {
    const result = this.conversionModel?.result;
    if (!result) return;
    await this.copyText(`${result.canonical} ${result.toSymbol}`);
    this.commitConversion();
  }

  handleFinanceInput(event) {
    const input = event.target.closest('[data-finance-input]');
    if (!input) return;
    const value = input.type === 'checkbox' ? input.checked : input.value;
    if (!this.financeModel.setInput(input.dataset.financeInput, value)) return;
    this.financeView.renderResult(this.financeModel);
  }

  commitFinance() {
    const output = this.financeModel.result;
    const finance = this.financeModel.toHistoryMetadata();
    if (!output || !finance) {
      this.showToast(this.financeModel.error?.message || 'Completa los datos antes de guardar.', 'error');
      return false;
    }
    const record = {
      id: createId(),
      recordType: 'finance',
      expression: `${output.title} · ${output.summary}`.slice(0, 512),
      result: output.summary.slice(0, 256),
      finance,
      mode: 'standard',
      angleMode: null,
      favorite: false,
      approximate: ['loan-payment', 'loan-compare', 'simple-interest', 'compound-savings', 'savings-goal', 'savings-compare'].includes(this.financeModel.activeTool),
      createdAt: new Date().toISOString(),
    };
    this.history.add(record);
    this.persist();
    this.renderAll();
    this.requestBackgroundSync();
    this.showToast('Cálculo financiero guardado en el historial.', 'success');
    return true;
  }

  handleStatisticsInputChange() {
    if (this.statisticsModel) this.statisticsModel.result = null;
    this.statisticsView?.clearResult();
    const save = document.querySelector('#statistics-save');
    if (save) save.disabled = true;
    const status = document.querySelector('#statistics-status');
    if (status) status.textContent = 'Los datos cambiaron. Ejecuta de nuevo el análisis antes de guardar.';
    if (this.statisticsDraftTimer) clearTimeout(this.statisticsDraftTimer);
    this.statisticsDraftTimer = setTimeout(() => {
      this.statisticsDraftTimer = null;
      this.persist();
    }, 350);
  }

  captureStatisticsDraft() {
    if (typeof document === 'undefined') return this.statisticsModel?.config() || {};
    const values = document.getElementById('statistics-values');
    const compare = document.getElementById('statistics-compare-values');
    const x = document.getElementById('statistics-x-values');
    const y = document.getElementById('statistics-y-values');
    const variance = document.getElementById('statistics-variance');
    const bins = document.getElementById('statistics-bins');
    this.statisticsModel?.update({
      values: values?.value ?? this.statisticsModel.values,
      compareValues: compare?.value ?? this.statisticsModel.compareValues,
      xValues: x?.value ?? this.statisticsModel.xValues,
      yValues: y?.value ?? this.statisticsModel.yValues,
      varianceMode: variance?.value ?? this.statisticsModel.varianceMode,
      binCount: bins?.value ?? this.statisticsModel.binCount,
    });
    return this.statisticsModel?.config() || {};
  }

  restoreStatisticsDraft() {
    const draft = this.statisticsModel?.config() || {};
    const fields = {
      'statistics-values': draft.values,
      'statistics-compare-values': draft.compareValues,
      'statistics-x-values': draft.xValues,
      'statistics-y-values': draft.yValues,
      'statistics-variance': draft.varianceMode || 'sample',
      'statistics-bins': draft.binCount || '',
    };
    for (const [id, value] of Object.entries(fields)) {
      const element = document.getElementById(id);
      if (element && value !== undefined) element.value = value;
    }
  }

  setStatisticsTab(tab) {
    if (!this.statisticsModel?.setTab(tab)) return;
    this.captureStatisticsDraft();
    this.statisticsView?.setTab(tab);
    this.statisticsView?.showError('Selecciona el conjunto de datos y ejecuta el análisis para ver los resultados.');
    document.querySelector('#statistics-save').disabled = true;
    document.querySelector('#statistics-status').textContent = `Análisis seleccionado: ${({ descriptive: 'estadística descriptiva', frequency: 'distribución de frecuencias', regression: 'regresión lineal', comparison: 'comparación de conjuntos' })[tab]}.`;
    this.persist();
  }

  runStatisticsAnalysis(type) {
    this.captureStatisticsDraft();
    this.statisticsModel.setTab(type);
    try {
      let result;
      const options = { varianceMode: this.statisticsModel.varianceMode, binCount: this.statisticsModel.binCount || '' };
      if (type === 'descriptive') {
        const values = this.statisticsService.parseValues(this.statisticsModel.values, 'conjunto A');
        result = this.statisticsService.describe(values, this.statisticsModel.varianceMode);
        this.statisticsModel.result = { type, result, datasets: { values }, options };
        this.statisticsView.renderDescriptive(result);
      } else if (type === 'frequency') {
        const values = this.statisticsService.parseValues(this.statisticsModel.values, 'conjunto A');
        result = this.statisticsService.frequencyDistribution(values, this.statisticsModel.binCount || null);
        this.statisticsModel.result = { type, result, datasets: { values }, options };
        this.statisticsView.renderFrequency(result);
      } else if (type === 'regression') {
        const xValues = this.statisticsService.parseValues(this.statisticsModel.xValues, 'valores X');
        const yValues = this.statisticsService.parseValues(this.statisticsModel.yValues, 'valores Y');
        result = this.statisticsService.linearRegression(xValues, yValues);
        this.statisticsModel.result = { type, result, datasets: { xValues, yValues }, options };
        this.statisticsView.renderRegression(result);
      } else if (type === 'comparison') {
        const first = this.statisticsService.parseValues(this.statisticsModel.values, 'conjunto A');
        const second = this.statisticsService.parseValues(this.statisticsModel.compareValues, 'conjunto B');
        result = this.statisticsService.compare(first, second, this.statisticsModel.varianceMode);
        this.statisticsModel.result = { type, result, datasets: { values: first, compareValues: second }, options };
        this.statisticsView.renderComparison(result);
      } else return;
      this.statisticsView.setTab(type);
      document.querySelector('#statistics-save').disabled = false;
      document.querySelector('#statistics-status').textContent = 'Análisis completado. Los datos se han procesado localmente.';
      this.persist();
    } catch (error) {
      this.statisticsModel.result = null;
      this.statisticsView.showError(error.message || 'Comprueba los datos introducidos.');
      document.querySelector('#statistics-save').disabled = true;
      document.querySelector('#statistics-status').textContent = 'Corrige los datos para volver a ejecutar el análisis.';
    }
  }

  async saveCurrentAnalysis() {
    this.captureStatisticsDraft();
    const current = this.statisticsModel?.result;
    if (!current) return this.showToast('Primero completa un análisis estadístico.', 'error');
    if (this.savedAnalyses.length >= 100) return this.showToast('Has alcanzado el límite de 100 análisis guardados. Elimina uno para guardar otro.', 'error');
    const labels = { descriptive: 'Estadística descriptiva', frequency: 'Distribución de frecuencias', regression: 'Regresión lineal', comparison: 'Comparación de conjuntos' };
    const defaults = { descriptive: 'Análisis descriptivo', frequency: 'Distribución de frecuencias', regression: 'Regresión lineal', comparison: 'Comparación de conjuntos' };
    const existingValues = this.savedAnalyses.reduce((total, analysis) => total + Object.values(analysis.datasets || {}).reduce((sum, values) => sum + (Array.isArray(values) ? values.length : 0), 0), 0);
    const currentValues = Object.values(current.datasets || {}).reduce((sum, values) => sum + (Array.isArray(values) ? values.length : 0), 0);
    if (existingValues + currentValues > 30_000) return this.showToast('La colección alcanzó el límite de 30.000 observaciones sincronizables. Elimina conjuntos antiguos antes de guardar otro.', 'error');
    const dialog = await this.openActionDialog({
      title: 'Guardar análisis',
      description: 'Se conservarán los datos de entrada y la configuración para volver a ejecutar el análisis.',
      confirmLabel: 'Guardar conjunto',
      fields: [
        { id: 'name', label: 'Nombre', value: defaults[current.type], required: true, maxLength: 80 },
        { id: 'description', label: 'Descripción (opcional)', value: '', required: false, maxLength: 500 },
      ],
    });
    if (!dialog?.confirmed) return;
    const timestamp = new Date().toISOString();
    const item = {
      id: createId(),
      name: dialog.values.name.trim().slice(0, 80) || defaults[current.type],
      description: dialog.values.description.trim().slice(0, 500),
      analysisType: current.type,
      analysisTypeLabel: labels[current.type],
      datasets: current.datasets,
      options: current.options || { varianceMode: this.statisticsModel.varianceMode, binCount: this.statisticsModel.binCount || '' },
      createdAt: timestamp, updatedAt: timestamp, lastUsedAt: timestamp,
    };
    this.savedAnalyses.unshift(item);
    this.savedAnalyses = this.savedAnalyses.slice(0, 100);
    this.deletedAnalysisIds = this.deletedAnalysisIds.filter((id) => id !== item.id);
    await this.persist();
    this.statisticsView?.renderSaved(this.savedAnalyses);
    this.requestBackgroundSync();
    this.showToast('Análisis guardado. Puedes volver a abrirlo desde tu colección.', 'success');
  }

  async handleSavedAnalysisAction(event) {
    const button = event.target.closest('[data-analysis-action]');
    if (!button) return;
    const item = this.savedAnalyses.find((entry) => entry.id === button.dataset.id);
    if (!item) return;
    if (button.dataset.analysisAction === 'open') {
      const datasets = item.datasets || {};
      this.statisticsModel.update({
        values: Array.isArray(datasets.values) ? datasets.values.join('; ') : '',
        compareValues: Array.isArray(datasets.compareValues) ? datasets.compareValues.join('; ') : '',
        xValues: Array.isArray(datasets.xValues) ? datasets.xValues.join('; ') : '',
        yValues: Array.isArray(datasets.yValues) ? datasets.yValues.join('; ') : '',
        varianceMode: item.options?.varianceMode || 'sample',
        binCount: item.options?.binCount || '',
      });
      this.statisticsModel.setTab(item.analysisType);
      this.restoreStatisticsDraft();
      this.navigate('statistics');
      this.runStatisticsAnalysis(item.analysisType);
      item.lastUsedAt = new Date().toISOString();
      item.updatedAt = item.lastUsedAt;
      this.savedAnalyses.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
      this.statisticsView?.renderSaved(this.savedAnalyses);
      await this.persist();
      this.requestBackgroundSync();
      document.querySelector('#statistics-status').textContent = `Se ha recuperado «${item.name}». Puedes editar sus datos y volver a analizar.`;
    } else if (button.dataset.analysisAction === 'delete') {
      const answer = await this.openActionDialog({ title: 'Eliminar análisis guardado', description: `¿Eliminar «${item.name}» de tu colección?`, confirmLabel: 'Eliminar análisis', danger: true });
      if (!answer?.confirmed) return;
      await this.withOperationLoading('Eliminando el análisis guardado…', async () => {
        this.savedAnalyses = this.savedAnalyses.filter((entry) => entry.id !== item.id);
        this.deletedAnalysisIds.push(item.id);
        await this.persist();
        this.statisticsView?.renderSaved(this.savedAnalyses);
        this.requestBackgroundSync();
      });
      this.showToast('Análisis eliminado de tu colección.', 'success');
    }
  }

  renderProjects() {
    if (!this.projectModel || !this.projectView) return;
    const projects = this.projectModel.projects;
    this.projectView.renderCollection(projects, this.projectModel.selectedId, this.projectModel.filter);
    this.projectView.renderWorkspace(this.projectModel.selected, this.projectModel);
    const count = document.querySelector('#projects-count');
    if (count) count.textContent = String(projects.filter((item) => item.kind === 'project').length);
  }

  async handleProjectCollectionAction(event) {
    const button = event.target.closest('[data-project-select]');
    if (!button) return;
    const project = this.projectModel.select(button.dataset.projectSelect);
    if (!project) return;
    project.lastUsedAt = new Date().toISOString();
    project.updatedAt = project.lastUsedAt;
    await this.persist();
    this.renderProjects();
    this.requestBackgroundSync();
  }

  submitProjectEditor(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const id = document.querySelector('#project-edit-id').value;
    const name = document.querySelector('#project-edit-name').value.trim();
    const description = document.querySelector('#project-edit-description').value.trim();
    try {
      const existing = id ? this.projectModel.projects.find((item) => item.id === id) : null;
      if (id) this.projectModel.update(id, { name, description });
      else this.projectModel.create({ name, description });
      document.querySelector('#project-editor-modal').close();
      this.projectModel.setFilter(existing?.kind === 'template' ? 'templates' : 'projects');
      this.renderProjects();
      this.persist(); this.requestBackgroundSync();
      this.showToast(id ? (existing?.kind === 'template' ? 'Plantilla actualizada.' : 'Proyecto actualizado.') : 'Proyecto creado.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  openProjectEntryDialog(recordId = '', entry = null, sectionId = '', kind = 'calculation') {
    const projects = this.projectModel.projects.filter((item) => item.kind === 'project');
    if (!projects.length) {
      this.showToast('Primero crea un proyecto o utiliza una plantilla.', 'error');
      this.projectView.openProjectDialog();
      return;
    }
    const chosen = entry ? this.projectModel.selected : (this.projectModel.selected?.kind === 'project' ? this.projectModel.selected : projects[0]);
    if (chosen?.kind === 'project') this.projectModel.select(chosen.id);
    this.projectView.openEntryDialog({ projects, selectedId: chosen?.id || projects[0].id, history: this.history.entries, recordId, sectionId, kind: entry?.kind || kind, entry });
  }

  snapshotRecord(record) {
    if (!record || typeof record !== 'object') return null;
    const snapshot = JSON.parse(JSON.stringify(record));
    // The project stores the complete reusable calculation snapshot, not a foreign key
    // that would break when the user clears or prunes the calculation history.
    const encoded = JSON.stringify(snapshot);
    if (encoded.length > 20_000) {
      const compact = { ...snapshot };
      for (const key of ['solution', 'graph', 'statistics', 'finance', 'template', 'conversion']) {
        if (compact[key] && JSON.stringify(compact[key]).length > 8_000) delete compact[key];
      }
      if (JSON.stringify(compact).length > 20_000) throw new Error('Este registro contiene demasiados detalles para copiarlo al proyecto.');
      return compact;
    }
    return snapshot;
  }

  submitProjectEntry(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const projectId = document.querySelector('#project-entry-project').value;
    const sectionId = document.querySelector('#project-entry-section').value;
    const entryId = document.querySelector('#project-entry-id').value;
    const kind = document.querySelector('#project-entry-kind').value;
    const title = document.querySelector('#project-entry-title').value.trim();
    const description = document.querySelector('#project-entry-description').value.trim();
    const note = document.querySelector('#project-entry-note').value.trim();
    const amount = document.querySelector('#project-entry-amount').value;
    const unit = document.querySelector('#project-entry-unit').value.trim();
    const includeInSummary = document.querySelector('#project-entry-include-total').checked;
    const recordId = kind === 'calculation' ? document.querySelector('#project-entry-record').value : null;
    const sourceRecord = kind === 'calculation' ? this.history.find(recordId) : null;
    if (kind === 'calculation' && !sourceRecord && !entryId) return this.showToast('Selecciona una operación del historial.', 'error');
    try {
      if (entryId) {
        const entry = this.projectModel.updateEntry(projectId, entryId, { title, description, note, amount, unit, includeInSummary });
        if (!entry) throw new Error('No se encontró el elemento que deseas editar.');
        if (sectionId) this.projectModel.moveEntry(projectId, entryId, sectionId);
      } else {
        this.projectModel.addEntry(projectId, sectionId, {
          kind, title: title || (kind === 'note' ? 'Nota' : sourceRecord?.expression || 'Cálculo'),
          description, note, recordId: sourceRecord?.id || null,
          sourceRecord: sourceRecord ? this.snapshotRecord(sourceRecord) : null,
          amount: kind === 'note' ? null : amount,
          unit: kind === 'note' ? '' : unit,
          includeInSummary: kind !== 'note' && includeInSummary,
        });
      }
      this.projectModel.select(projectId);
      document.querySelector('#project-entry-modal').close();
      this.renderProjects(); this.persist(); this.requestBackgroundSync();
      this.showToast(entryId ? 'Elemento actualizado.' : kind === 'note' ? 'Nota añadida al proyecto.' : 'Cálculo añadido al proyecto.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  async submitProjectSection(event) {
    event.preventDefault();
    const name = document.querySelector('#project-section-name').value.trim();
    if (!name) return;
    try {
      const section = this.projectModel.addSection(this.projectModel.selectedId, name);
      document.querySelector('#project-section-modal').close();
      this.renderProjects(); await this.persist(); this.requestBackgroundSync();
      this.showToast(`Sección «${section.name}» creada.`, 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  async submitProjectScenario(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const id = document.querySelector('#project-scenario-id').value;
    const payload = {
      name: document.querySelector('#project-scenario-name').value.trim(),
      total: document.querySelector('#project-scenario-total').value,
      unit: document.querySelector('#project-scenario-unit').value.trim(),
      note: document.querySelector('#project-scenario-note').value.trim(),
    };
    try {
      if (id) this.projectModel.updateScenario(this.projectModel.selectedId, id, payload);
      else this.projectModel.addScenario(this.projectModel.selectedId, payload);
      document.querySelector('#project-scenario-modal').close();
      this.renderProjects(); await this.persist(); this.requestBackgroundSync();
      this.showToast(id ? 'Escenario actualizado.' : 'Escenario añadido.', 'success');
    } catch (error) { this.showToast(error.message, 'error'); }
  }

  async handleProjectWorkspaceAction(event) {
    const project = this.projectModel.selected;
    const actionButton = event.target.closest('[data-project-action]');
    if (actionButton) {
      const action = actionButton.dataset.projectAction;
      if (action === 'create') return this.projectView.openProjectDialog();
      if (!project) return;
      if (action === 'edit') return this.projectView.openProjectDialog(project);
      if (action === 'add-entry') return this.openProjectEntryDialog();
      if (action === 'add-note') return this.openProjectEntryDialog('', null, project.sections[0]?.id || '', 'note');
      if (action === 'add-section') return this.projectView.openSectionDialog();
      if (action === 'add-scenario') return this.projectView.openScenarioDialog();
      if (action === 'export-advanced') { this.openDataTransfer('export', 'project', { targetId: project.id }); return; }
      if (action === 'export-json') { this.projectService.exportJSON(project, this.projectModel); return this.showToast(project.kind === 'template' ? 'Plantilla exportada en formato JSON.' : 'Proyecto exportado en formato JSON.', 'success'); }
      if (action === 'export-csv') { this.projectService.exportCSV(project); return this.showToast(project.kind === 'template' ? 'Elementos de la plantilla exportados en CSV.' : 'Elementos del proyecto exportados en CSV.', 'success'); }
      if (action === 'duplicate') {
        try { const copy = this.projectModel.duplicate(project.id); this.renderProjects(); await this.persist(); this.requestBackgroundSync(); this.showToast(`Se creó «${copy.name}».`, 'success'); }
        catch (error) { this.showToast(error.message, 'error'); }
        return;
      }
      if (action === 'save-template') {
        const answer = await this.openActionDialog({ title: 'Guardar como plantilla', description: 'La plantilla conservará la estructura, los elementos y las notas de este proyecto.', confirmLabel: 'Crear plantilla', fields: [{ id: 'name', label: 'Nombre de la plantilla', value: `${project.name} · Plantilla`, required: true, maxLength: 80 }] });
        if (!answer?.confirmed) return;
        try { const template = this.projectModel.saveAsTemplate(project.id, answer.values.name.trim()); this.renderProjects(); await this.persist(); this.requestBackgroundSync(); this.showToast(`Plantilla «${template.name}» creada.`, 'success'); }
        catch (error) { this.showToast(error.message, 'error'); }
        return;
      }
      if (action === 'use-template' && project.kind === 'template') {
        try { const created = this.projectModel.instantiateTemplate(project.id); this.projectModel.setFilter('projects'); this.renderProjects(); await this.persist(); this.requestBackgroundSync(); this.showToast(`Proyecto «${created.name}» creado desde la plantilla.`, 'success'); }
        catch (error) { this.showToast(error.message, 'error'); }
        return;
      }
      if (action === 'delete' || action === 'delete-template') {
        const answer = await this.openActionDialog({ title: action === 'delete' ? 'Eliminar proyecto' : 'Eliminar plantilla de proyecto', description: `¿Eliminar «${project.name}»? Esta acción no modifica el historial ni otros proyectos.`, confirmLabel: 'Eliminar', danger: true });
        if (!answer?.confirmed) return;
        await this.withOperationLoading(project.kind === 'template' ? 'Eliminando la plantilla…' : 'Eliminando el proyecto…', async () => {
          const removed = this.projectModel.remove(project.id);
          if (removed) this.deletedProjectIds.push(project.id);
          if (this.projectModel.filter === 'templates' && project.kind === 'template') this.projectModel.setFilter('templates');
          this.renderProjects(); await this.persist(); this.requestBackgroundSync();
        });
        this.showToast(project.kind === 'template' ? 'Plantilla eliminada.' : 'Proyecto eliminado.', 'success');
        return;
      }
    }

    const sectionButton = event.target.closest('[data-project-section-action]');
    if (sectionButton && project) {
      const sectionId = sectionButton.dataset.projectSectionId;
      const action = sectionButton.dataset.projectSectionAction;
      if (action === 'add') return this.openProjectEntryDialog('', null, sectionId);
      const section = project.sections.find((item) => item.id === sectionId);
      if (!section) return;
      if (action === 'rename') {
        const answer = await this.openActionDialog({ title: 'Renombrar sección', description: 'Indica un nombre descriptivo para esta sección.', confirmLabel: 'Guardar', fields: [{ id: 'name', label: 'Nombre', value: section.name, required: true, maxLength: 60 }] });
        if (!answer?.confirmed) return;
        try { this.projectModel.renameSection(project.id, sectionId, answer.values.name); this.renderProjects(); await this.persist(); this.requestBackgroundSync(); }
        catch (error) { this.showToast(error.message, 'error'); }
        return;
      }
      if (action === 'remove') {
        const destination = project.sections.find((item) => item.id !== sectionId);
        const answer = await this.openActionDialog({ title: 'Eliminar sección', description: `¿Eliminar «${section.name}»? Sus ${section.entries.length} elementos se moverán a «${destination?.name || 'la sección restante'}».`, confirmLabel: 'Eliminar sección', danger: true });
        if (!answer?.confirmed) return;
        try { await this.withOperationLoading('Actualizando la estructura del proyecto…', async () => { this.projectModel.removeSection(project.id, sectionId); this.renderProjects(); await this.persist(); this.requestBackgroundSync(); }); this.showToast('Sección eliminada; sus elementos se conservaron.', 'success'); }
        catch (error) { this.showToast(error.message, 'error'); }
        return;
      }
    }

    const entryButton = event.target.closest('[data-project-entry-action]');
    if (entryButton && project) {
      const entryId = entryButton.dataset.projectEntryId;
      const entry = project.sections.flatMap((section) => section.entries).find((item) => item.id === entryId);
      if (!entry) return;
      if (entryButton.dataset.projectEntryAction === 'open') return this.openProjectCalculation(entry);
      if (entryButton.dataset.projectEntryAction === 'edit' || entryButton.dataset.projectEntryAction === 'edit-note') return this.openProjectEntryDialog(entry.recordId, entry, project.sections.find((section) => section.entries.some((item) => item.id === entryId))?.id || '');
      if (entryButton.dataset.projectEntryAction === 'remove') {
        const answer = await this.openActionDialog({ title: 'Quitar elemento', description: `¿Quitar «${entry.title}» de este proyecto? El registro del historial permanecerá intacto.`, confirmLabel: 'Quitar elemento', danger: true });
        if (!answer?.confirmed) return;
        await this.withOperationLoading('Quitando el elemento del proyecto…', async () => {
          this.projectModel.removeEntry(project.id, entryId);
          this.renderProjects(); await this.persist(); this.requestBackgroundSync();
        });
        this.showToast('Elemento quitado del proyecto.', 'success');
      }
      return;
    }

    const scenarioButton = event.target.closest('[data-project-scenario-action]');
    if (scenarioButton && project) {
      const scenarioId = scenarioButton.dataset.projectScenarioId;
      const scenario = project.scenarios.find((item) => item.id === scenarioId);
      if (!scenario) return;
      if (scenarioButton.dataset.projectScenarioAction === 'edit') return this.projectView.openScenarioDialog(scenario);
      if (scenarioButton.dataset.projectScenarioAction === 'delete') {
        const answer = await this.openActionDialog({ title: 'Eliminar escenario', description: `¿Eliminar «${scenario.name}» de la comparación?`, confirmLabel: 'Eliminar escenario', danger: true });
        if (!answer?.confirmed) return;
        await this.withOperationLoading('Eliminando el escenario…', async () => { this.projectModel.removeScenario(project.id, scenarioId); this.renderProjects(); await this.persist(); this.requestBackgroundSync(); });
      }
    }
  }

  async handleProjectWorkspaceChange(event) {
    const select = event.target.closest('[data-project-entry-move]');
    if (!select || !this.projectModel.selected) return;
    const moved = this.projectModel.moveEntry(this.projectModel.selected.id, select.dataset.projectEntryMove, select.value);
    if (moved) { this.renderProjects(); await this.persist(); this.requestBackgroundSync(); this.showToast('Elemento movido a otra sección.', 'success'); }
  }

  openProjectCalculation(entry) {
    const record = this.history.find(entry.recordId) || entry.sourceRecord;
    if (!record) return this.showToast('El registro original ya no está disponible.', 'error');
    if (record.recordType === 'template' && record.template) { this.openTemplateFromHistory(record); return; }
    if (record.recordType === 'solution' && record.solution) { this.openSolutionFromHistory(record); return; }
    if (record.recordType === 'graph' && record.graph) { this.openGraphFromHistory(record); return; }
    if (record.recordType === 'finance' && record.finance) {
      if (!this.financeModel.loadRecord(record)) return this.showToast('No se pudo recuperar este cálculo financiero.', 'error');
      this.navigate('finances'); this.financeView.render(this.financeModel); return;
    }
    if (record.recordType === 'conversion' && record.conversion) {
      if (!this.conversionModel.loadConversion(record, this.preferences.value.precision)) return this.showToast('No se pudo recuperar esta conversión.', 'error');
      this.navigate('conversions'); this.view.renderConversions(this.conversionModel); return;
    }
    this.model.setExpression(record.expression || '');
    this.model.angleMode = record.angleMode || this.model.angleMode;
    this.model.hasResult = false;
    this.navigate('calculator');
    this.updatePreview({ cursorStart: this.model.expression.value.length });
  }

  addCurrentCalculationToProject() {
    if (!this.model.result || this.model.error || !this.model.expression.value.trim()) return;
    if (!this.model.hasResult) this.equals();
    const existing = this.history.entries.find((item) => item.expression === this.model.expression.value.trim() && item.result === this.model.result?.result);
    if (!existing) return this.showToast('No se encontró el resultado en el historial. Vuelve a calcularlo.', 'error');
    this.openProjectEntryDialog(existing.id);
  }

  navigate(view, { syncUrl = true } = {}) {
    if (!VIEW_TITLES[view]) return;
    if (this.activeView === 'settings' && view !== 'settings' && this.hasSettingsChanges()) {
      this.requestProfileConfirmation('Tienes cambios sin guardar en tu perfil o preferencias. ¿Deseas salir y descartarlos?', 'Cambios sin guardar', 'Salir y descartar', () => { this.discardSettingsChanges(); this.navigate(view); });
      return;
    }
    if (this.activeView !== view && ['history', 'favorites'].includes(this.activeView)) {
      this.selectedRecordIds.clear();
    }
    if (this.activeView === 'statistics' && view !== 'statistics') {
      if (this.statisticsDraftTimer) clearTimeout(this.statisticsDraftTimer);
      this.statisticsDraftTimer = null;
      this.persist();
    }
    const changedView = this.activeView !== view;
    this.activeView = view;
    if (syncUrl && changedView) {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('view', view);
      nextUrl.searchParams.delete('restore');
      nextUrl.searchParams.delete('auth-tab');
      window.history.pushState({ view }, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
    }
    this.view.renderNavigation(view, VIEW_TITLES[view]);
    const activeNavItem = document.querySelector(`.nav-item[data-view="${view}"]`);
    const activeNavGroup = activeNavItem?.closest('[data-nav-group]')?.dataset.navGroup;
    if (activeNavGroup) this.setNavigationGroup(activeNavGroup, true);
    this.setSidebarOpen(false);
    if (view === 'conversions') { this.view.renderConversions(this.conversionModel); this.view.renderRecentConversions(this.history.entries); }
    if (view === 'finances') this.financeView.render(this.financeModel);
    if (view === 'templates') this.renderTemplates();
    if (view === 'projects') this.renderProjects();
    if (view === 'privacy') { this.refreshPrivacyData(); }
    if (view === 'statistics') {
      this.restoreStatisticsDraft();
      this.statisticsView?.setTab(this.statisticsModel?.activeTab || 'descriptive');
      this.statisticsView?.renderSaved(this.savedAnalyses);
    }
    if (view === 'graph') {
      document.getElementById('graph-angle-mode').value = this.graphModel.angleMode;
      this.graphView?.setFunctionInputs(this.graphModel.functions);
      this.fillGraphViewportInputs(this.graphModel.viewport);
      this.graphView?.render(this.graphModel?.result, this.savedGraphs);
      document.querySelector('#graph-save').disabled = !this.graphModel?.result;
    }
    if (view === 'history') this.renderHistory();
    if (view === 'favorites') this.renderFavorites();
    if (view === 'settings') { this.view.renderProfileSettings(this.user.value); if (this.user.authenticated) this.loadAccountSecurity(); }
    const root = document.documentElement;
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    root.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
    requestAnimationFrame(() => { root.style.scrollBehavior = previousScrollBehavior; });
  }
  requestProfileConfirmation(message, title = '¿Continuar?', acceptLabel = 'Confirmar', callback = null) {
    const modal = document.querySelector('#profile-confirm-modal');
    if (!modal) return false;
    this.pendingProfileConfirmation = callback;
    document.querySelector('#profile-confirm-title').textContent = title;
    document.querySelector('#profile-confirm-message').textContent = message;
    document.querySelector('#profile-confirm-accept').textContent = acceptLabel;
    if (!modal.open) modal.showModal();
    return true;
  }

  resolveProfileConfirmation(confirmed) {
    const modal = document.querySelector('#profile-confirm-modal');
    if (modal?.open) modal.close();
    const callback = this.pendingProfileConfirmation;
    this.pendingProfileConfirmation = null;
    if (confirmed && typeof callback === 'function') callback();
  }

  activateProfileTab(tab) {
    this.activeProfileTab = tab;
    document.querySelectorAll('[data-profile-tab]').forEach((button) => {
      const active = button.dataset.profileTab === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll('[data-profile-panel]').forEach((panel) => {
      const active = panel.dataset.profilePanel === tab;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });
    if (tab === 'security') this.loadAccountSecurity();
  }

  switchProfileTab(tab) {
    if (!['personal','security','notifications','danger'].includes(tab) || tab === this.activeProfileTab) return;
    if (this.hasSettingsChanges()) {
      this.requestProfileConfirmation('Tienes cambios sin guardar. ¿Deseas descartarlos y cambiar de sección?', 'Cambios sin guardar', 'Cambiar de sección', () => {
        this.discardSettingsChanges(); this.activateProfileTab(tab);
      });
      return;
    }
    this.activateProfileTab(tab);
  }

  async loadAccountSecurity() {
    if (!this.user.authenticated) return;
    const list = document.querySelector('#active-session-list');
    if (list) {
      list.setAttribute('aria-busy', 'true');
      list.innerHTML = `<div class="view-skeleton" aria-hidden="true">${Array.from({ length: 3 }, () => '<div class="view-skeleton-row"><span class="view-skeleton-copy"><i class="view-skeleton-line is-medium"></i><i class="view-skeleton-line is-short"></i></span><i class="view-skeleton-block"></i></div>').join('')}</div>`;
    }
    try {
      const [sessionData, totp] = await Promise.all([
        this.accountSecurityService.listSessions(), this.accountSecurityService.getTotpStatus(),
      ]);
      this.renderActiveSessions(sessionData.sessions || [], sessionData.currentSessionId);
      if (list) list.removeAttribute('aria-busy');
      document.querySelector('#totp-status').textContent = totp.enabled ? `Activado · ${totp.backupCodesRemaining} códigos disponibles` : 'Desactivado';
      document.querySelector('#totp-enable-open').hidden = Boolean(totp.enabled);
      document.querySelector('#totp-disable-open').hidden = !totp.enabled;
    } catch (error) {
      if (list) {
        list.removeAttribute('aria-busy');
        list.replaceChildren();
        const state = document.createElement('div'); state.className = 'view-error-state'; state.setAttribute('role', 'alert');
        const title = document.createElement('strong'); title.textContent = 'No se pudieron cargar las sesiones';
        const message = document.createElement('p'); message.textContent = error.message || 'Comprueba la conexión e inténtalo de nuevo.';
        const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'button button-secondary button-small'; retry.textContent = 'Reintentar';
        retry.addEventListener('click', () => this.loadAccountSecurity());
        state.append(title, message, retry); list.append(state);
      }
      document.querySelector('#totp-status').textContent = 'Estado no disponible';
    }
  }

  renderActiveSessions(sessions, currentSessionId) {
    const container = document.querySelector('#active-session-list');
    if (!container) return;
    container.replaceChildren();
    if (!sessions.length) { const empty = document.createElement('p'); empty.className = 'field-note'; empty.textContent = 'No hay sesiones activas registradas.'; container.append(empty); return; }
    for (const session of sessions) {
      const row = document.createElement('article'); row.className = 'active-session-row';
      const details = document.createElement('div'); details.className = 'active-session-details';
      const title = document.createElement('strong'); title.textContent = session.label || `${session.browser || 'Navegador'} · ${session.operatingSystem || 'Sistema'}`;
      const meta = document.createElement('p');
      let last = 'Actividad no disponible';
      if (session.lastActivityAt) { try { last = new Intl.DateTimeFormat(this.user.value?.preferredLanguage || 'es', { dateStyle: 'medium', timeStyle: 'short', timeZone: this.user.value?.timezone || 'America/Bogota' }).format(new Date(session.lastActivityAt)); } catch { last = new Date(session.lastActivityAt).toLocaleString(); } }
      meta.textContent = `${session.location || 'Ubicación aproximada no disponible'} · Última actividad: ${last}`;
      const status = document.createElement('span'); status.className = 'profile-status-pill'; status.textContent = session.current ? 'Este dispositivo' : 'Otra sesión';
      details.append(title, meta, status); row.append(details);
      if (!session.current) {
        const close = document.createElement('button'); close.type = 'button'; close.className = 'button button-danger-soft button-small'; close.dataset.revokeSession = session.id; close.textContent = 'Cerrar sesión';
        row.append(close);
      } else {
        const current = document.createElement('button'); current.type = 'button'; current.className = 'button button-danger-soft button-small'; current.dataset.currentClose = 'true'; current.textContent = 'Cerrar sesión en este dispositivo'; row.append(current);
      }
      container.append(row);
    }
  }

  async revokeSession(sessionId) {
    if (!sessionId) return;
    this.requestProfileConfirmation('¿Cerrar esta sesión? El dispositivo tendrá que iniciar sesión de nuevo.', 'Cerrar sesión remota', 'Cerrar sesión', async () => {
      await this.withOperationLoading('Cerrando la sesión seleccionada…', async () => {
        try {
          const result = await this.accountSecurityService.revokeSession(sessionId);
          if (result.current) return this.logout();
          this.showToast('La sesión seleccionada se cerró.', 'success'); await this.loadAccountSecurity();
        } catch (error) { this.showToast(error.message, 'error'); }
      });
    });
  }

  async revokeOtherSessions() {
    this.requestProfileConfirmation('¿Cerrar todas las demás sesiones de tu cuenta? Este dispositivo permanecerá conectado.', 'Cerrar otras sesiones', 'Cerrar todas', async () => {
      await this.withOperationLoading('Cerrando las demás sesiones…', async () => {
        try {
          const result = await this.accountSecurityService.revokeOtherSessions();
          if (result.currentSessionPreserved !== true || Number(result.otherSessionsRemaining) !== 0) throw new Error('No se pudo confirmar que este dispositivo siga conectado y que las demás sesiones se hayan cerrado. Actualiza la lista antes de continuar.');
          this.showToast(result.revoked > 0 ? `Se cerraron ${result.revoked} sesiones. Este dispositivo permanece conectado.` : 'No había otras sesiones activas. Este dispositivo permanece conectado.', 'success');
          await this.loadAccountSecurity();
        } catch (error) { this.showToast(error.message, 'error'); await this.loadAccountSecurity(); }
      });
    });
  }

  setSecurityStatus(id, message, type = '') {
    const node = document.getElementById(id); if (!node) return;
    node.textContent = message; node.className = `field-note security-status ${type}`.trim();
  }

  async beginTotpSetup() {
    return this.withOperationLoading('Preparando la autenticación en dos pasos…', async () => {
      const button = document.querySelector('#totp-begin'); button.disabled = true;
      try {
        const result = await this.accountSecurityService.beginTotpSetup(document.querySelector('#totp-current-password').value);
        document.querySelector('#totp-secret').textContent = result.secret;
        document.querySelector('#totp-manual-uri').href = result.otpauthUri;
        document.querySelector('#totp-secret-wrap').hidden = false;
        this.setSecurityStatus('totp-setup-status', 'La clave temporal caduca en 10 minutos. Abre el enlace o introdúcela manualmente.', 'is-success');
      } catch (error) { this.setSecurityStatus('totp-setup-status', error.message, 'is-error'); }
      finally { button.disabled = false; }
    });
  }

  async confirmTotpSetup() {
    return this.withOperationLoading('Verificando y activando la autenticación en dos pasos…', async () => {
      const button = document.querySelector('#totp-confirm'); button.disabled = true;
      try {
        const result = await this.accountSecurityService.confirmTotpSetup(document.querySelector('#totp-setup-code').value.trim());
        document.querySelector('#totp-backup-list').textContent = result.backupCodes.join('\n');
        document.querySelector('#totp-backup-codes').hidden = false;
        document.querySelector('#totp-setup-panel').hidden = true;
        document.querySelector('#totp-setup-code').value = '';
        this.setSecurityStatus('totp-setup-status', 'Autenticación en dos pasos activada.', 'is-success');
        await this.loadAccountSecurity();
      } catch (error) { this.setSecurityStatus('totp-setup-status', error.message, 'is-error'); }
      finally { button.disabled = false; }
    });
  }

  async disableTotp() {
    return this.withOperationLoading('Desactivando la autenticación en dos pasos…', async () => {
      const button = document.querySelector('#totp-disable'); button.disabled = true;
      try {
        await this.accountSecurityService.disableTotp(document.querySelector('#totp-disable-current-password').value, document.querySelector('#totp-disable-code').value.trim());
        document.querySelector('#totp-disable-panel').hidden = true;
        document.querySelector('#totp-disable-current-password').value = ''; document.querySelector('#totp-disable-code').value = '';
        this.setSecurityStatus('totp-disable-status', 'Autenticación en dos pasos desactivada.', 'is-success');
        await this.loadAccountSecurity();
      } catch (error) { this.setSecurityStatus('totp-disable-status', error.message, 'is-error'); }
      finally { button.disabled = false; }
    });
  }

  downloadTotpBackupCodes() {
    const value = document.querySelector('#totp-backup-list').textContent;
    if (!value) return;
    const blob = new Blob([`Códigos de respaldo de Calculadora\nGuárdalos en un lugar seguro. Cada código solo puede utilizarse una vez.\n\n${value}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'calculadora-codigos-respaldo.txt'; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  async copyTotpBackupCodes() {
    const value = document.querySelector('#totp-backup-list').textContent;
    if (!value) return;
    try { await navigator.clipboard.writeText(value); this.showToast('Códigos de respaldo copiados.', 'success'); }
    catch { this.showToast('No se pudo acceder al portapapeles. Selecciona y copia los códigos manualmente.', 'error'); }
  }

  async saveNotificationPreferences() {
    if (!this.user.authenticated) return this.openAccount();
    return this.withOperationLoading('Guardando las preferencias de notificación…', async () => {
      const preferences = {
        email_account_activity: document.querySelector('#pref-email-account-activity').checked,
        email_product_updates: document.querySelector('#pref-email-product-updates').checked,
        push_security: document.querySelector('#pref-push-security').checked, push_account_activity: document.querySelector('#pref-push-account-activity').checked, push_product_updates: document.querySelector('#pref-push-product-updates').checked,
        sms_security: document.querySelector('#pref-sms-security').checked, sms_account_activity: document.querySelector('#pref-sms-account-activity').checked, sms_product_updates: document.querySelector('#pref-sms-product-updates').checked,
      };
      const button = document.querySelector('#save-notification-preferences'); button.disabled = true;
      try {
        const saved = await this.profileService.updateNotifications(preferences);
        this.user.value.notifications = { ...saved };
        this.captureSettingsBaseline('notifications');
        this.setSecurityStatus('notification-preferences-status', 'Preferencias guardadas. Los canales no configurados permanecen desactivados.', 'is-success');
        this.showToast('Preferencias de notificación guardadas.', 'success');
      } catch (error) { this.setSecurityStatus('notification-preferences-status', error.message, 'is-error'); }
      finally { button.disabled = false; }
    });
  }

  async requestPhoneVerification() {
    return this.withOperationLoading('Consultando la verificación del teléfono…', async () => {
      try { await this.profileService.requestPhoneVerification(); }
      catch (error) { this.setSecurityStatus('profile-phone-status', error.message, 'is-error'); }
    });
  }

  updatePasswordStrength() {
    const value = document.querySelector('#password-new').value;
    const score = [value.length >= 10, /[A-Z]/.test(value), /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length;
    const meter = document.querySelector('#password-strength-meter'); meter.value = Math.min(4, Math.max(0, score - 1));
    document.querySelector('#password-strength-label').textContent = !value ? 'Fortaleza de la contraseña' : score <= 2 ? 'Débil' : score === 3 ? 'Aceptable' : score === 4 ? 'Buena' : 'Fuerte';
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
    this.conversionModel.calculate(patch.precision);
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
    const selected = ['light', 'dark', 'system'].includes(theme) ? theme : 'system';
    const actual = selected === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : selected;
    const root = document.documentElement;
    root.dataset.theme = actual;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', actual === 'dark' ? '#141923' : '#eef2f7');
    const colorScheme = document.querySelector('meta[name="color-scheme"]');
    if (colorScheme) colorScheme.setAttribute('content', actual);
    try { localStorage.setItem('calculadora-theme', selected); } catch { /* storage may be unavailable */ }
  }
  toggleTheme() {
    const current = document.documentElement.dataset.theme || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    this.preferences.update({ theme: next });
    document.querySelector('#theme-select').value = next;
    this.applyTheme(next); this.persist(); this.captureSettingsBaseline('preferences'); this.requestBackgroundSync();
  }

  async withOperationLoading(message, operation) {
    this.operationLoadingDepth = (this.operationLoadingDepth || 0) + 1;
    showAppLoading(message);
    await new Promise((resolve) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(resolve) : setTimeout(resolve, 0)));
    try {
      return await operation();
    } finally {
      this.operationLoadingDepth = Math.max(0, (this.operationLoadingDepth || 1) - 1);
      if (this.operationLoadingDepth === 0) hideAppLoading();
    }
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
    this.authMode = mode === 'register' ? 'register' : 'login';
    const registering = this.authMode === 'register';
    document.querySelectorAll('[data-auth-tab]').forEach((button) => {
      const active = button.dataset.authTab === this.authMode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    const nameWrap = document.querySelector('#auth-name-wrap');
    const consentWrap = document.querySelector('#auth-consent-wrap');
    const requirements = document.querySelector('#auth-password-requirements');
    const name = document.querySelector('#auth-name');
    const terms = document.querySelector('#auth-terms');
    const password = document.querySelector('#auth-password');
    const email = document.querySelector('#auth-email');
    nameWrap.hidden = !registering;
    consentWrap.hidden = !registering;
    requirements.hidden = !registering;
    name.disabled = !registering;
    name.required = registering;
    terms.disabled = !registering;
    terms.required = registering;
    password.autocomplete = registering ? 'new-password' : 'current-password';
    password.placeholder = registering ? 'Crea una contraseña segura' : 'Tu contraseña';
    email.autocomplete = registering ? 'email' : 'username';
    document.querySelector('#auth-login-controls').hidden = registering;
    document.querySelector('#auth-passwordless-actions').hidden = registering;
    document.querySelector('#auth-register-link').hidden = registering;
    document.querySelector('#auth-password-field').hidden = false;
    document.querySelector('#auth-submit').hidden = false;
    document.querySelector('#auth-passwordless-panel').hidden = true;
    document.querySelector('#auth-passwordless-code').value = '';
    document.querySelector('#auth-passwordless-status').textContent = '';
    document.querySelector('#auth-submit-label').textContent = registering ? 'Crear cuenta' : 'Iniciar sesión';
    this.clearAuthGeneralError();
    this.clearAuthFieldErrors();
    this.updatePasswordRequirements();
    this.resetAuthPasswordVisibility();
  }

  clearAuthGeneralError() {
    const error = document.querySelector('#auth-general-error');
    if (!error) return;
    error.textContent = '';
    error.hidden = true;
  }

  setAuthGeneralError(message) {
    const error = document.querySelector('#auth-general-error');
    if (!error) return;
    error.textContent = message || '';
    error.hidden = !message;
  }

  clearAuthFieldErrors() {
    ['auth-name', 'auth-email', 'auth-password', 'auth-terms'].forEach((id) => {
      const input = document.querySelector(`#${id}`);
      const error = document.querySelector(`#${id}-error`);
      if (input) input.setAttribute('aria-invalid', 'false');
      if (error) { error.textContent = ''; error.hidden = true; }
    });
  }

  setAuthFieldError(id, message) {
    const input = document.querySelector(`#${id}`);
    const error = document.querySelector(`#${id}-error`);
    if (!input || !error) return !message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
    error.textContent = message || '';
    error.hidden = !message;
    return !message;
  }

  authPasswordRequirements(password) {
    return {
      length: Array.from(password).length >= 10 && Array.from(password).length <= 128,
      uppercase: /\p{Lu}/u.test(password),
      lowercase: /\p{Ll}/u.test(password),
      number: /\p{N}/u.test(password),
      symbol: /[\p{P}\p{S}]/u.test(password),
    };
  }

  updatePasswordRequirements() {
    const password = document.querySelector('#auth-password')?.value || '';
    const requirements = this.authPasswordRequirements(password);
    document.querySelectorAll('[data-password-rule]').forEach((item) => {
      const key = item.dataset.passwordRule;
      const valid = Boolean(requirements[key]);
      item.classList.toggle('is-valid', valid);
      const marker = item.querySelector('span');
      if (marker) marker.textContent = valid ? '✓' : '○';
      item.setAttribute('aria-label', `${item.textContent.replace(/^[✓○]\s*/, '')}: ${valid ? 'cumplido' : 'pendiente'}`);
    });
    return Object.values(requirements).every(Boolean);
  }

  validateAuthField(id, showError = true) {
    const registering = this.authMode === 'register';
    let message = '';
    if (id === 'auth-name' && registering) {
      const name = document.querySelector('#auth-name').value.trim();
      if (name.length < 2) message = 'Escribe tu nombre completo (al menos 2 caracteres).';
      else if (name.length > 80) message = 'El nombre no puede superar 80 caracteres.';
    } else if (id === 'auth-email') {
      const email = document.querySelector('#auth-email').value.trim();
      if (!email) message = 'Escribe tu correo electrónico.';
      else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) message = 'Introduce un correo electrónico válido.';
    } else if (id === 'auth-password') {
      const password = document.querySelector('#auth-password').value;
      if (!password) message = 'Escribe tu contraseña.';
      else if (registering && !this.updatePasswordRequirements()) message = 'Completa todos los requisitos de seguridad indicados.';
      else if (password.length > 128) message = 'La contraseña supera la longitud permitida.';
    } else if (id === 'auth-terms' && registering && !document.querySelector('#auth-terms').checked) {
      message = 'Debes aceptar los Términos de servicio y la Política de privacidad para crear una cuenta.';
    }
    if (showError) return this.setAuthFieldError(id, message);
    if (!message) this.setAuthFieldError(id, '');
    return !message;
  }

  validateAuthForm() {
    const ids = this.authMode === 'register'
      ? ['auth-name', 'auth-email', 'auth-password', 'auth-terms']
      : ['auth-email', 'auth-password'];
    let valid = true;
    for (const id of ids) valid = this.validateAuthField(id, true) && valid;
    if (!valid) {
      document.querySelector(`#${ids.find((id) => document.querySelector(`#${id}`).getAttribute('aria-invalid') === 'true')}`)?.focus();
    }
    return valid;
  }

  toggleAuthPasswordVisibility() {
    const input = document.querySelector('#auth-password');
    const button = document.querySelector('#auth-password-toggle');
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
    button.title = visible ? 'Ocultar contraseña' : 'Mostrar contraseña';
    button.setAttribute('aria-pressed', String(visible));
  }

  resetAuthPasswordVisibility() {
    const input = document.querySelector('#auth-password');
    const button = document.querySelector('#auth-password-toggle');
    if (!input || !button) return;
    input.type = 'password';
    button.setAttribute('aria-label', 'Mostrar contraseña');
    button.title = 'Mostrar contraseña';
    button.setAttribute('aria-pressed', 'false');
  }

  async submitAuth(event) {
    event.preventDefault();
    if (!this.validateAuthForm()) return;
    const email = document.querySelector('#auth-email').value.trim();
    const password = document.querySelector('#auth-password').value;
    const registering = this.authMode === 'register';
    const submit = document.querySelector('#auth-submit');
    const spinner = document.querySelector('#auth-submit-spinner');
    const label = document.querySelector('#auth-submit-label');
    const payload = registering ? {
      displayName: document.querySelector('#auth-name').value.trim(),
      termsAccepted: document.querySelector('#auth-terms').checked,
      termsVersion: '2026-12-14',
      privacyPolicyVersion: '2026-12-14',
      website: document.querySelector('#auth-website').value,
    } : null;
    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    spinner.hidden = false;
    label.textContent = registering ? 'Creando cuenta…' : 'Verificando…';
    this.clearAuthGeneralError();
    try {
      const user = registering
        ? await this.auth.register(email, password, payload.displayName, payload)
        : await this.auth.login(email, password, { rememberMe: document.querySelector('#auth-remember').checked });
      await this.completeAuthentication(user, registering ? 'Cuenta creada correctamente.' : 'Sesión iniciada.');
    } catch (error) {
      if (!registering && error.code === 'INVALID_CREDENTIALS') {
        this.setAuthGeneralError('Correo o contraseña incorrectos.');
      } else if (error.code === 'RATE_LIMITED') {
        this.setAuthGeneralError('Has realizado demasiados intentos. Espera antes de volver a intentarlo.');
      } else {
        this.setAuthGeneralError(error.message || 'No se pudo completar el acceso. Inténtalo de nuevo.');
      }
    } finally {
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
      spinner.hidden = true;
      label.textContent = this.authMode === 'register' ? 'Crear cuenta' : 'Iniciar sesión';
    }
  }

  async completeAuthentication(user, message = 'Sesión iniciada.') {
    if (user?.requiresTwoFactor) return this.showTwoFactorChallenge(user);
    showAppLoading('Validando tu cuenta, perfil y sincronización…');
    this.user.set(user);
    this.view.renderAccount(user);
    document.querySelector('#account-modal').close();
    this.showToast(message, 'success');
    try { await this.afterLogin(); } finally { hideAppLoading(); }
    document.querySelector('#auth-form').reset();
    this.clearAuthFieldErrors();
    this.clearAuthGeneralError();
    this.switchAuthMode('login');
  }

  showTwoFactorChallenge(result) {
    this.pendingTwoFactorChallenge = result.challengeToken;
    this.twoFactorRememberMe = document.querySelector('#auth-remember').checked;
    document.querySelector('#auth-name-wrap').hidden = true;
    document.querySelector('#auth-email-field').hidden = true;
    document.querySelector('#auth-password-field').hidden = true;
    document.querySelector('#auth-login-controls').hidden = true;
    document.querySelector('#auth-passwordless-actions').hidden = true;
    document.querySelector('#auth-passwordless-panel').hidden = true;
    document.querySelector('#auth-tabs').hidden = true;
    document.querySelector('#auth-submit').hidden = true;
    document.querySelector('#auth-consent-wrap').hidden = true;
    document.querySelector('#auth-twofactor-panel').hidden = false;
    document.querySelector('#auth-twofactor-code').focus();
  }

  cancelTwoFactorLogin() {
    this.pendingTwoFactorChallenge = null;
    document.querySelector('#auth-twofactor-panel').hidden = true;
    document.querySelector('#auth-twofactor-code').value = '';
    document.querySelector('#auth-name-wrap').hidden = this.authMode !== 'register';
    document.querySelector('#auth-email-field').hidden = false;
    document.querySelector('#auth-password-field').hidden = false;
    document.querySelector('#auth-login-controls').hidden = this.authMode === 'register';
    document.querySelector('#auth-passwordless-actions').hidden = this.authMode === 'register';
    document.querySelector('#auth-tabs').hidden = false;
    document.querySelector('#auth-submit').hidden = false;
    document.querySelector('#auth-consent-wrap').hidden = this.authMode !== 'register';
    document.querySelector('#auth-passwordless-panel').hidden = true;
    document.querySelector('#auth-twofactor-status').textContent = '';
  }

  async verifyTwoFactorLogin() {
    if (!this.pendingTwoFactorChallenge) return;
    const code = document.querySelector('#auth-twofactor-code').value.trim();
    if (!/^(?:\d{6}|[A-Za-z2-7\s-]{10,16})$/.test(code)) {
      document.querySelector('#auth-twofactor-status').textContent = 'Introduce un código TOTP de seis dígitos o un código de respaldo.'; return;
    }
    const button = document.querySelector('#auth-twofactor-verify'); button.disabled = true; button.textContent = 'Verificando…';
    try {
      const user = await this.auth.verifyTwoFactorLogin(this.pendingTwoFactorChallenge, code);
      this.pendingTwoFactorChallenge = null;
      await this.completeAuthentication(user, 'Autenticación en dos pasos completada.');
    } catch (error) { document.querySelector('#auth-twofactor-status').textContent = error.message || 'El código no es válido.'; }
    finally { button.disabled = false; button.textContent = 'Verificar y entrar'; }
  }

  setPasswordlessStatus(message, type = '') {
    const status = document.querySelector('#auth-passwordless-status');
    status.textContent = message || '';
    status.className = `auth-passwordless-status ${type}`.trim();
  }

  async requestLoginCode({ resend = false } = {}) {
    if (!this.validateAuthField('auth-email', true)) {
      document.querySelector('#auth-email').focus();
      return;
    }
    const email = document.querySelector('#auth-email').value.trim();
    const trigger = document.querySelector(resend ? '#auth-passwordless-send' : '#auth-passwordless-start');
    const original = trigger.textContent;
    trigger.disabled = true;
    trigger.textContent = 'Enviando…';
    this.setPasswordlessStatus('Solicitando el código de acceso…');
    try {
      const result = await this.auth.requestLoginCode(email);
      document.querySelector('#auth-passwordless-panel').hidden = false;
      document.querySelector('#auth-password-field').hidden = true;
      document.querySelector('#auth-submit').hidden = true;
      document.querySelector('#auth-passwordless-actions').hidden = true;
      this.setPasswordlessStatus(result.message || 'Si el correo está asociado a una cuenta activa, enviaremos un código de acceso.', 'is-success');
      if (!resend) document.querySelector('#auth-passwordless-code').focus();
    } catch (error) {
      this.setPasswordlessStatus(error.message || 'No se pudo solicitar el código. Inténtalo de nuevo.', 'is-error');
    } finally {
      trigger.disabled = false;
      trigger.textContent = original;
    }
  }

  cancelPasswordlessLogin() {
    document.querySelector('#auth-passwordless-panel').hidden = true;
    document.querySelector('#auth-password-field').hidden = false;
    document.querySelector('#auth-submit').hidden = false;
    document.querySelector('#auth-passwordless-actions').hidden = false;
    document.querySelector('#auth-passwordless-code').value = '';
    this.setPasswordlessStatus('');
  }

  async verifyLoginCode() {
    if (!this.validateAuthField('auth-email', true)) {
      document.querySelector('#auth-email').focus();
      return;
    }
    const email = document.querySelector('#auth-email').value.trim();
    const codeInput = document.querySelector('#auth-passwordless-code');
    const code = codeInput.value.trim();
    if (!/^\d{6}$/.test(code)) {
      this.setPasswordlessStatus('Escribe el código de seis dígitos que recibiste por correo.', 'is-error');
      codeInput.focus();
      return;
    }
    const button = document.querySelector('#auth-passwordless-verify');
    const original = button.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Verificando…';
    this.setPasswordlessStatus('Verificando el código…');
    try {
      const user = await this.auth.verifyLoginCode(email, code, {
        rememberMe: document.querySelector('#auth-remember').checked,
      });
      await this.completeAuthentication(user, 'Acceso verificado correctamente.');
    } catch (error) {
      this.setPasswordlessStatus(error.message || 'El código no es válido o ha caducado. Solicita otro.', 'is-error');
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.textContent = original;
    }
  }

  async afterLogin() {
    // Fetch the account profile and calculator cloud data in parallel. They use
    // the same refreshed application session but are independent requests.
    const profileRequest = this.profileService.getProfile().then(
      (value) => ({ value, error: null }),
      (error) => ({ value: null, error }),
    );
    const cloudRequest = this.cloudSync.fetchAll().then(
      (value) => ({ value, error: null }),
      (error) => ({ value: null, error }),
    );
    const profileResult = await profileRequest;
    if (profileResult.value) {
      const profile = profileResult.value;
      this.user.set(profile);
      try {
        localStorage.setItem('calculadora-locale', profile.preferredLanguage || 'es');
        localStorage.setItem('calculadora-timezone', profile.timezone || 'America/Bogota');
      } catch { /* browser storage may be unavailable */ }
    } else {
      this.showToast(`La sesión está activa, pero no se pudo cargar el perfil: ${profileResult.error?.message || 'Error desconocido'}`, 'error');
    }
    this.syncState.setAccount(this.user.value.id);
    this.view.renderAccount(this.user.value);
    this.view.renderProfileSettings(this.user.value);
    this.captureSettingsBaseline();
    document.querySelector('#sync-status-text').textContent = 'Cuenta conectada';
    try {
      const cloudResult = await cloudRequest;
      if (cloudResult.error) throw cloudResult.error;
      const cloud = cloudResult.value;
      this.syncState.mergeEvents(cloud.syncEvents || []);
      this.syncState.value.remoteCounts = this.countSyncData(cloud);
      const latestEvent = this.syncState.value.events[0];
      if (latestEvent?.finishedAt && !this.syncState.value.lastSyncedAt) this.syncState.value.lastSyncedAt = latestEvent.finishedAt;
      if (this.cloudInitializedFor !== this.user.value.id) {
        const hasLocalData = this.history.entries.length || this.favorites.length || this.templateModel.templates.length
          || this.savedGraphs.length || this.savedAnalyses.length || this.projectModel.projects.length
          || (this.favoriteCollectionModel?.collections || []).length;
        if (hasLocalData) {
          document.querySelector('#import-modal').showModal();
        } else {
          this.applyCloudData(cloud);
          this.syncState.setBaseline(cloud, SYNC_MODULES);
          this.cloudInitializedFor = this.user.value.id;
          this.syncState.value.remoteCounts = this.countSyncData(cloud);
          this.syncState.value.lastSyncedAt = latestEvent?.finishedAt || null;
          this.syncState.setStatus('synced');
          await this.persist();
        }
      } else {
        this.syncState.value.remoteCounts = this.countSyncData(cloud);
        this.syncState.refreshPending(this.captureSyncData());
        if (this.preferences.value.syncEnabled && navigator.onLine && this.syncState.value.pendingChanges.length) this.requestBackgroundSync();
      }
    } catch (error) {
      this.syncState.setStatus(navigator.onLine ? 'error' : 'offline', error.message);
      this.showToast('Tu cuenta está activa, pero no se pudieron consultar los datos remotos. Tus datos locales siguen disponibles.', 'error');
    }
    this.renderSyncManager();
    await this.persist();
    // Si Mis datos ya está abierto, refleja el cambio de invitado a cuenta sin
    // exigir un clic manual en «Actualizar información».
    if (document.querySelector('#view-privacy')?.hidden === false) await this.refreshPrivacyData();
  }

  openImportChoice() { document.querySelector('#import-modal').showModal(); }

  async refreshPrivacyData() {
    if (this.privacyLoading) return;
    this.privacyLoading = true;
    const status = document.querySelector('#privacy-inventory-status');
    const button = document.querySelector('#privacy-refresh');
    const totals = document.querySelector('#privacy-inventory-totals');
    const inventory = document.querySelector('#privacy-data-inventory');
    if (button) { button.disabled = true; button.textContent = 'Actualizando…'; }
    if (status) { status.textContent = 'Consultando la información de este dispositivo…'; status.dataset.state = 'loading'; }
    if (this.user.authenticated && !this.privacySummary) {
      totals?.setAttribute('aria-busy', 'true');
      inventory?.setAttribute('aria-busy', 'true');
      if (totals) totals.innerHTML = `<article class="view-skeleton" aria-hidden="true"><i class="view-skeleton-line is-short"></i><i class="view-skeleton-line"></i><i class="view-skeleton-block"></i></article><article class="view-skeleton" aria-hidden="true"><i class="view-skeleton-line is-short"></i><i class="view-skeleton-line"></i><i class="view-skeleton-block"></i></article>`;
      if (inventory) inventory.innerHTML = `<div class="view-skeleton" aria-hidden="true">${Array.from({ length: 4 }, () => '<div class="view-skeleton-row"><span class="view-skeleton-copy"><i class="view-skeleton-line is-medium"></i><i class="view-skeleton-line is-short"></i></span><i class="view-skeleton-block"></i></div>').join('')}</div>`;
    }
    try {
      if (this.user.authenticated) {
        const [summary, remoteFavorites] = await Promise.all([this.privacyDataService.getSummary(), this.privacyDataService.listFavorites()]);
        this.privacySummary = summary;
        this.privacyRemoteFavorites = Array.isArray(remoteFavorites.favorites) ? remoteFavorites.favorites : [];
        if (status) { status.textContent = `Información de la cuenta actualizada · ${formatTimestamp(this.privacySummary.generatedAt)}`; status.dataset.state = 'success'; }
      } else {
        this.privacySummary = null;
        this.privacyRemoteFavorites = [];
        if (status) { status.textContent = 'Modo invitado: solo hay datos locales. Inicia sesión para consultar la información de tu cuenta.'; status.dataset.state = 'idle'; }
      }
      this.renderPrivacyInventory();
      this.renderPrivacyFavorites();
    } catch (error) {
      if (status) { status.textContent = `No se pudo consultar la información remota: ${error.message} Puedes volver a intentarlo con «Actualizar información».`; status.dataset.state = 'error'; }
      this.renderPrivacyInventory();
      this.renderPrivacyFavorites();
      this.showToast(`No se pudo actualizar «Mis datos»: ${error.message}`, 'error');
    } finally {
      this.privacyLoading = false;
      totals?.removeAttribute('aria-busy');
      inventory?.removeAttribute('aria-busy');
      if (button) { button.disabled = false; button.textContent = 'Actualizar información'; }
      const exportButton = document.querySelector('#privacy-export-account');
      if (exportButton) { exportButton.disabled = false; exportButton.textContent = this.user.authenticated ? 'Descargar copia completa' : 'Exportar datos locales'; }
      const exportTitle = document.querySelector('#privacy-export-title');
      if (exportTitle) exportTitle.textContent = this.user.authenticated ? 'Copia completa de la cuenta' : 'Copia local del dispositivo';
      const historyButton = document.querySelector('#privacy-clear-history');
      if (historyButton) historyButton.disabled = !this.user.authenticated && !this.history.entries.length;
      const syncToggle = document.querySelector('#privacy-sync-enabled');
      if (syncToggle) { syncToggle.checked = this.preferences.value.syncEnabled; syncToggle.disabled = !this.user.authenticated; }
      const deleteAccountButton = document.querySelector('#privacy-delete-account-open');
      if (deleteAccountButton) deleteAccountButton.disabled = !this.user.authenticated;
    }
  }

  getPrivacyLocalSnapshot(stored = null) {
    const state = stored && typeof stored === 'object' ? stored : {};
    return {
      history: this.history.entries,
      favorites: this.favorites,
      favoriteCollections: this.favoriteCollectionModel?.collections || [],
      projects: this.projectModel?.projects || [],
      templates: this.templateModel?.templates || [],
      graphs: this.savedGraphs,
      savedAnalyses: this.savedAnalyses,
      preferences: this.preferences.get(),
      calculatorMemory: this.model.memory,
      statisticsDraft: state.statisticsDraft || this.statisticsModel?.config?.() || {},
      graphDraft: state.graphDraft || this.graphModel?.config?.() || null,
      syncState: this.syncState?.snapshot() || null,
      pendingDeletions: {
        history: this.deletedHistoryIds,
        favorites: this.deletedFavoriteIds,
        templates: this.deletedTemplateIds,
        graphs: this.deletedGraphIds,
        analyses: this.deletedAnalysisIds,
        projects: this.deletedProjectIds,
        favoriteCollections: this.deletedFavoriteCollectionIds,
      },
    };
  }

  renderPrivacyInventory() {
    const local = this.captureSyncData();
    const localRows = [
      ['Historial', local.history.length],
      ['Favoritos', local.favorites.length],
      ['Colecciones de favoritos', local.favoriteCollections.length],
      ['Proyectos y cuadernos', local.projects.length],
      ['Plantillas', local.templates.length],
      ['Gráficas guardadas', local.graphs.length],
      ['Análisis estadísticos', local.savedAnalyses.length],
      ['Preferencias', 1],
      ['Estado de sincronización', this.syncState?.value?.events?.length || 0],
    ];
    const remote = this.privacySummary?.counts || null;
    const remoteRows = [
      ['Historial', remote?.history ?? '—'],
      ['Favoritos', remote?.favorites ?? '—'],
      ['Colecciones de favoritos', remote?.favoriteCollections ?? '—'],
      ['Proyectos y cuadernos', remote?.projects ?? '—'],
      ['Plantillas', remote?.templates ?? '—'],
      ['Gráficas guardadas', remote?.graphs ?? '—'],
      ['Análisis estadísticos', remote?.savedAnalyses ?? '—'],
      ['Preferencias', remote?.preferences ?? '—'],
      ['Eventos de sincronización', remote?.syncEvents ?? '—'],
      ['Archivos de perfil', remote?.avatarFiles ?? '—'],
      ['Aceptaciones legales', remote?.consents ?? '—'],
    ];
    const localTotal = localRows.reduce((sum, row) => sum + Number(row[1] || 0), 0);
    const remoteTotal = remote ? Object.entries(remote).reduce((sum, [key, value]) => key === 'total' ? sum : sum + Number(value || 0), 0) : null;
    const account = this.privacySummary?.account;
    const profile = document.querySelector('#privacy-account-summary-text');
    if (profile) profile.textContent = account ? `${account.email}${account.username ? ` · @${account.username}` : ''} · Cuenta creada ${account.createdAt ? formatTimestamp(account.createdAt) : 'sin fecha disponible'}` : 'No hay una cuenta conectada en este dispositivo.';
    const totals = document.querySelector('#privacy-inventory-totals');
    if (totals) totals.innerHTML = `<article><span>En este dispositivo</span><strong>${localTotal}</strong><small>Elementos y ajustes locales contabilizados</small></article><article><span>En la cuenta</span><strong>${remoteTotal === null ? '—' : remoteTotal}</strong><small>${remoteTotal === null ? 'Inicia sesión para consultar el total remoto' : 'Registros remotos y archivos de perfil'}</small></article>`;
    const target = document.querySelector('#privacy-data-inventory');
    if (target) target.innerHTML = `<div class="privacy-inventory-column"><h3>Este dispositivo</h3>${localRows.map(([label, count]) => `<div><span>${escapeHTML(label)}</span><strong>${Number(count).toLocaleString('es-CO')}</strong></div>`).join('')}</div><div class="privacy-inventory-column"><h3>Cuenta en la nube</h3>${remoteRows.map(([label, count]) => `<div><span>${escapeHTML(label)}</span><strong>${typeof count === 'number' ? count.toLocaleString('es-CO') : escapeHTML(String(count))}</strong></div>`).join('')}</div>`;
    const syncStatus = document.querySelector('#privacy-sync-status');
    if (syncStatus) syncStatus.textContent = this.user.authenticated ? (this.preferences.value.syncEnabled ? 'La sincronización está activada en este dispositivo.' : 'La sincronización está desactivada; los datos existentes en la cuenta se conservan.') : 'La sincronización requiere una cuenta iniciada.';
    const localOnly = document.querySelector('#privacy-local-data-note');
    if (localOnly) localOnly.textContent = `${local.history.length + local.favorites.length + local.projects.length + local.templates.length + local.graphs.length + local.savedAnalyses.length} elementos principales guardados localmente. La memoria de calculadora y los borradores también se incluyen en la copia local.`;
  }

  renderPrivacyFavorites() {
    const target = document.querySelector('#privacy-favorites-select');
    if (!target) return;
    const combined = new Map();
    for (const item of this.privacyRemoteFavorites || []) combined.set(item.id, { ...item, privacySource: 'Cuenta' });
    for (const item of this.favorites || []) {
      const remote = combined.get(item.id);
      combined.set(item.id, { ...remote, ...item, privacySource: remote ? 'Cuenta y dispositivo' : 'Solo dispositivo' });
    }
    this.privacyFavorites = [...combined.values()].sort((a, b) => String(a.name || a.expression).localeCompare(String(b.name || b.expression), 'es'));
    if (!this.privacyFavorites.length) {
      target.innerHTML = '<p class="privacy-empty">No hay favoritos guardados en la cuenta ni en este dispositivo.</p>';
    } else {
      target.innerHTML = this.privacyFavorites.map((item) => `<label class="privacy-favorite-row"><input type="checkbox" value="${escapeHTML(item.id)}" data-privacy-favorite><span><strong>${escapeHTML(item.name || item.expression || 'Favorito')}</strong><small>${escapeHTML(item.expression || '')}${item.result ? ` = ${escapeHTML(item.result)}` : item.lastResult ? ` = ${escapeHTML(item.lastResult)}` : ''}</small></span><em>${escapeHTML(item.privacySource || 'Cuenta')}</em></label>`).join('');
    }
    this.updatePrivacyFavoriteSelection();
  }

  updatePrivacyFavoriteSelection() {
    const count = document.querySelectorAll('#privacy-favorites-select [data-privacy-favorite]:checked').length;
    const label = document.querySelector('#privacy-selected-favorites-count');
    const button = document.querySelector('#privacy-delete-favorites');
    if (label) label.textContent = `${count} seleccionados`;
    if (button) button.disabled = count === 0;
  }

  async exportCompleteAccountCopy() {
    const button = document.querySelector('#privacy-export-account');
    if (button) { button.disabled = true; button.textContent = 'Preparando copia…'; }
    await this.withOperationLoading('Preparando la copia completa de tus datos…', async () => {
    try {
      const remote = this.user.authenticated ? await this.privacyDataService.exportAccount() : { account: null, data: null };
      const localState = await this.repository.load();
      const archive = {
        format: 'calculadora-account-privacy-export',
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        application: { name: 'Calculadora', version: '1.21.0' },
        account: remote.account,
        accountData: remote.data,
        localDeviceData: this.getPrivacyLocalSnapshot(localState),
        privacy: {
          omitted: ['password_hash', 'session tokens and refresh tokens', 'password recovery tokens', 'email change tokens', 'server API keys'],
          note: 'La copia combina los registros remotos de la cuenta con los datos y borradores locales de este dispositivo. Los datos de otros dispositivos se incluyen solo cuando ya están sincronizados en la cuenta.',
        },
      };
      const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `calculadora-copia-completa-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      this.showToast(this.user.authenticated ? 'Copia completa de la cuenta y de este dispositivo preparada.' : 'Copia de los datos locales de este dispositivo preparada.', 'success');
    } catch (error) {
      this.showToast(`No se pudo generar la copia completa: ${error.message}`, 'error');
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Descargar copia completa'; }
    }
    });
  }

  async deleteAccountHistory() {
    const hasLocal = this.history.entries.length > 0;
    const confirmation = await this.openActionDialog({
      title: 'Eliminar historial',
      description: this.user.authenticated
        ? 'Se eliminarán todos los registros del historial de tu cuenta en la nube y de este dispositivo. Tus favoritos, colecciones, proyectos y plantillas no se eliminarán.'
        : 'Se eliminará el historial de este dispositivo. No hay una cuenta conectada para borrar datos remotos.',
      confirmLabel: 'Eliminar historial', danger: true,
    });
    if (!confirmation?.confirmed) return;
    await this.withOperationLoading('Eliminando el historial de la cuenta…', async () => {
      try {
        if (this.user.authenticated) await this.privacyDataService.deleteHistory();
        this.history.clear();
        this.deletedHistoryIds = [];
        if (this.syncState) {
          this.syncState.setBaseline(this.captureSyncData(), ['history']);
          this.syncState.refreshPending(this.captureSyncData());
          if (this.user.authenticated) this.syncState.value.remoteCounts.history = 0;
        }
        await this.persist();
        this.renderAll();
        await this.refreshPrivacyData();
        this.showToast(hasLocal || this.user.authenticated ? 'Historial eliminado. Los favoritos permanecen intactos.' : 'El historial ya estaba vacío.', 'success');
      } catch (error) {
        this.showToast(`No se pudo eliminar el historial de la cuenta: ${error.message}. No se han cambiado los datos locales.`, 'error');
      }
    });
  }

  async deleteSelectedPrivacyFavorites() {
    const ids = [...document.querySelectorAll('#privacy-favorites-select [data-privacy-favorite]:checked')].map((input) => input.value);
    if (!ids.length) return;
    if (ids.length > 500) return this.showToast('Puedes eliminar hasta 500 favoritos por operación. Reduce la selección e inténtalo de nuevo.', 'error');
    const confirmation = await this.openActionDialog({
      title: 'Eliminar favoritos seleccionados',
      description: `Se eliminarán ${ids.length} favoritos de ${this.user.authenticated ? 'la cuenta y este dispositivo' : 'este dispositivo'}. Las operaciones originales del historial no se eliminarán.`,
      confirmLabel: 'Eliminar favoritos', danger: true,
    });
    if (!confirmation?.confirmed) return;
    await this.withOperationLoading('Eliminando los favoritos seleccionados…', async () => {
      try {
        if (this.user.authenticated) await this.privacyDataService.deleteFavorites(ids);
        const remove = new Set(ids);
        this.favorites = this.favorites.filter((item) => !remove.has(item.id));
        this.privacyRemoteFavorites = (this.privacyRemoteFavorites || []).filter((item) => !remove.has(item.id));
        this.favoriteCollectionModel?.removeFavoriteReferences(ids);
        this.deletedFavoriteIds = this.deletedFavoriteIds.filter((id) => !remove.has(id));
        if (this.syncState) {
          this.syncState.setBaseline(this.captureSyncData(), ['favorites']);
          this.syncState.refreshPending(this.captureSyncData());
          if (this.user.authenticated) this.syncState.value.remoteCounts.favorites = Math.max(0, Number(this.syncState.value.remoteCounts.favorites || 0) - ids.length);
        }
        this.selectedRecordIds.clear();
        await this.persist();
        this.renderAll();
        await this.refreshPrivacyData();
        this.showToast(`${ids.length} favoritos eliminados. El historial se conservó.`, 'success');
      } catch (error) {
        this.showToast(`No se pudieron eliminar los favoritos: ${error.message}. No se han cambiado los datos locales.`, 'error');
      }
    });
  }

  async setPrivacySyncEnabled(enabled) {
    const toggle = document.querySelector('#privacy-sync-enabled');
    if (!this.user.authenticated) { if (toggle) toggle.checked = false; return this.openAccount(); }
    if (toggle) toggle.disabled = true;
    await this.withOperationLoading(enabled ? 'Activando la sincronización…' : 'Actualizando la sincronización…', async () => {
      try {
        const next = Boolean(enabled);
        if (next) await this.cloudSync.updatePreferences({ ...this.preferences.value, syncEnabled: true });
        this.preferences.update({ syncEnabled: next });
        this.view.renderSettings(this.preferences.value);
        await this.persist();
        if (!next) {
          try {
            await this.cloudSync.updatePreferences({ ...this.preferences.value, syncEnabled: false });
            this.showToast('Sincronización desactivada en esta cuenta. Los datos remotos no se eliminaron.', 'success');
          } catch (error) {
            this.showToast(`La sincronización quedó desactivada localmente, pero el servidor no confirmó el cambio: ${error.message}. Revisa tu conexión.`, 'error');
          }
        } else {
          this.showToast('Sincronización activada. Los cambios pendientes no se enviarán hasta que ejecutes una sincronización.', 'success');
        }
        this.renderPrivacyInventory();
        this.captureSettingsBaseline('preferences');
      } catch (error) {
        if (toggle) toggle.checked = this.preferences.value.syncEnabled;
        this.showToast(`No se pudo cambiar la sincronización: ${error.message}`, 'error');
      } finally { if (toggle) toggle.disabled = false; }
    });
  }

  openDeleteAccountDialog() {
    if (!this.user.authenticated) return this.openAccount();
    const form = document.querySelector('#privacy-delete-account-form');
    form?.reset();
    document.querySelector('#privacy-delete-account-status').textContent = 'Esta acción es permanente. Introduce tu contraseña y escribe exactamente ELIMINAR MI CUENTA.';
    this.updateDeleteAccountAvailability();
    document.querySelector('#privacy-delete-account-modal')?.showModal();
  }

  updateDeleteAccountAvailability() {
    const phrase = document.querySelector('#privacy-delete-account-phrase')?.value || '';
    const password = document.querySelector('#privacy-delete-account-password')?.value || '';
    const button = document.querySelector('#privacy-delete-account-confirm');
    if (button) button.disabled = phrase !== 'ELIMINAR MI CUENTA' || password.length === 0;
  }

  async confirmDeleteAccount(event) {
    event.preventDefault();
    if (!this.user.authenticated) return;
    const password = document.querySelector('#privacy-delete-account-password').value;
    const phrase = document.querySelector('#privacy-delete-account-phrase').value;
    if (phrase !== 'ELIMINAR MI CUENTA' || !password) return;
    const button = document.querySelector('#privacy-delete-account-confirm');
    const status = document.querySelector('#privacy-delete-account-status');
    button.disabled = true;
    button.textContent = 'Eliminando cuenta…';
    status.textContent = 'Verificando la contraseña y eliminando los datos asociados…';
    await this.withOperationLoading('Verificando la cuenta y eliminando los datos…', async () => {
    try {
      await this.privacyDataService.deleteAccount(password);
      this.auth.clearSession();
      document.querySelector('#privacy-delete-account-modal').close();
      let localCleanupError = null;
      try { await this.repository.clear(); } catch (error) { localCleanupError = error; }
      this.resetLocalApplicationState();
      await this.refreshPrivacyData();
      if (localCleanupError) this.showToast(`La cuenta fue eliminada en el servidor, pero no se pudo borrar por completo la copia local: ${localCleanupError.message}.`, 'error');
      else this.showToast('La cuenta y sus datos asociados fueron eliminados. Esta acción no se puede deshacer.', 'success');
    } catch (error) {
      status.textContent = `No se pudo completar la eliminación: ${error.message}`;
      this.showToast(`No se pudo eliminar la cuenta: ${error.message}`, 'error');
    } finally {
      button.textContent = 'Eliminar cuenta definitivamente';
      this.updateDeleteAccountAvailability();
    }
    });
  }

  async clearDeviceData() {
    const confirmation = await this.openActionDialog({
      title: 'Borrar datos de este dispositivo',
      description: 'Se eliminarán los datos guardados localmente, las preferencias y los datos pendientes de sincronización. Se cerrará la sesión en este dispositivo. La información que ya esté en la cuenta en la nube permanecerá intacta.',
      confirmLabel: 'Borrar datos locales', danger: true,
    });
    if (!confirmation?.confirmed) return;
    await this.withOperationLoading('Borrando los datos de este dispositivo…', async () => {
    let logoutWarning = '';
    try { await this.auth.logout(); }
    catch (error) { logoutWarning = ` No se pudo confirmar la revocación remota de esta sesión: ${error.message}. El token local sí se retiró.`; this.auth.clearSession(); }
    try {
      await this.repository.clear();
      this.resetLocalApplicationState();
      await this.refreshPrivacyData();
      this.showToast(`Datos locales borrados y sesión de este dispositivo cerrada. La cuenta remota se conservó.${logoutWarning}`, logoutWarning ? 'error' : 'success');
    } catch (error) {
      this.showToast(`No se pudo terminar de borrar el almacenamiento local: ${error.message}`, 'error');
    }
    });
  }

  resetLocalApplicationState() {
    this.history.entries = [];
    this.favorites = [];
    this.favoriteCollectionModel?.load([]);
    this.projectModel?.load([]);
    this.templateModel.templates = [];
    this.savedGraphs = [];
    this.savedAnalyses = [];
    this.deletedHistoryIds = [];
    this.deletedFavoriteIds = [];
    this.deletedFavoriteCollectionIds = [];
    this.deletedTemplateIds = [];
    this.deletedGraphIds = [];
    this.deletedAnalysisIds = [];
    this.deletedProjectIds = [];
    this.preferences.update({ theme: 'system', precision: 12, angleMode: 'DEG', defaultMode: 'standard', numberFormat: 'auto', syncEnabled: false });
    this.model.memory = null;
    this.model.angleMode = 'DEG';
    this.model.precision = 12;
    this.model.mode = 'standard';
    this.model.clear?.();
    this.cloudInitializedFor = null;
    this.syncState.load({});
    this.user.set(null);
    try { localStorage.removeItem('calculadora-locale'); localStorage.removeItem('calculadora-timezone'); } catch { /* browser storage may be unavailable */ }
    this.clearAvatarPreview();
    this.pendingAvatarFile = null;
    this.avatarDeleteRequested = false;
    this.view.renderAccount(null);
    this.view.renderProfileSettings(null);
    this.view.renderSettings(this.preferences.value);
    this.applyTheme('system');
    this.renderAll();
    this.renderSyncManager();
    this.captureSettingsBaseline();
  }

  openSyncManager() {
    if (!this.user.authenticated) { this.openAccount(); return; }
    if (this.cloudInitializedFor !== this.user.value.id) { this.openImportChoice(); return; }
    this.renderSyncManager();
    document.querySelector('#sync-manager-modal')?.showModal();
  }

  countSyncData(data = {}) {
    return {
      history: (data.history || []).length,
      favorites: (data.favorites || []).length + (data.favoriteCollections || []).length,
      projects: (data.projects || []).length,
      tools: (data.templates || []).length + (data.graphs || []).length + (data.savedAnalyses || []).length,
      preferences: data.preferences ? 1 : 0,
    };
  }

  renderSyncManager() {
    const state = this.syncState?.value;
    if (!state) return;
    const statusLabels = { local: 'Solo en este dispositivo', offline: 'Sin conexión · cambios guardados localmente', pending: 'Cambios pendientes', syncing: 'Sincronizando…', synced: 'Todo está sincronizado', partial: 'Sincronización parcial · revisa los conflictos', error: 'No se pudo sincronizar' };
    const label = statusLabels[state.status] || statusLabels.local;
    const statusText = document.querySelector('#sync-status-text');
    if (statusText) statusText.textContent = label;
    const statusLabel = document.querySelector('#sync-center-status');
    if (statusLabel) statusLabel.textContent = label;
    const lastSyncText = state.lastSyncedAt ? formatTimestamp(state.lastSyncedAt) : 'Todavía no hay una sincronización completada.';
    const lastSync = document.querySelector('#sync-last-sync');
    if (lastSync) lastSync.textContent = lastSyncText;
    const settingsLastSync = document.querySelector('#settings-last-sync');
    if (settingsLastSync) settingsLastSync.textContent = lastSyncText;
    const pending = state.pendingChanges || [];
    const pendingCount = document.querySelector('#sync-pending-count');
    if (pendingCount) pendingCount.textContent = String(pending.length);
    const conflictCount = document.querySelector('#sync-conflict-count');
    if (conflictCount) conflictCount.textContent = String(state.conflicts.length);
    const moduleList = document.querySelector('#sync-module-options');
    if (moduleList) {
      const localCounts = this.countSyncData(this.captureSyncData());
      moduleList.querySelectorAll('[data-sync-module]').forEach((input) => {
        input.checked = state.selection[input.dataset.syncModule] !== false;
        const origin = input.closest('label')?.querySelector('[data-sync-origin]');
        if (origin) {
          const module = input.dataset.syncModule;
          origin.textContent = `Este dispositivo: ${localCounts[module] || 0} · Cuenta: ${state.remoteCounts?.[module] ?? '—'}`;
        }
      });
      const totalSelected = SYNC_MODULES.filter((module) => state.selection[module] !== false).length;
      const selectionLabel = document.querySelector('#sync-selection-summary');
      if (selectionLabel) selectionLabel.textContent = `${totalSelected} de ${SYNC_MODULES.length} módulos seleccionados`;
    }
    const pendingList = document.querySelector('#sync-pending-list');
    if (pendingList) {
      pendingList.innerHTML = pending.length ? pending.slice(0, 100).map((item) => {
        const action = { create: 'Nuevo', update: 'Modificado', delete: 'Eliminado' }[item.action] || 'Cambio';
        const route = item.action === 'delete' ? 'Este dispositivo → nube' : 'Este dispositivo → nube';
        return `<li class="sync-change-row"><span class="sync-change-kind">${escapeHTML(action)}</span><span class="sync-change-copy"><strong>${escapeHTML(item.label)}</strong><small>${escapeHTML(SYNC_MODULE_LABELS[item.module] || item.module)} · ${escapeHTML(route)}${item.blockedByConflict ? ' · En conflicto' : ''}</small></span><span class="sync-origin-chip">Local</span></li>`;
      }).join('') : '<li class="sync-empty">No hay cambios pendientes en este dispositivo.</li>';
    }
    const conflictList = document.querySelector('#sync-conflicts-list');
    if (conflictList) {
      conflictList.innerHTML = state.conflicts.length ? state.conflicts.map((conflict) => {
        const local = conflict.local;
        const remote = conflict.remote;
        const summarize = (item) => {
          if (!item) return 'El registro fue eliminado.';
          const expression = item.expression || item.name || item.title || 'Elemento guardado';
          const result = item.result ? ` → ${item.result}` : '';
          return `${expression}${result}`;
        };
        const localDate = conflict.localUpdatedAt ? formatTimestamp(conflict.localUpdatedAt) : 'Eliminación local';
        const remoteDate = conflict.remoteUpdatedAt ? formatTimestamp(conflict.remoteUpdatedAt) : 'Eliminación remota';
        const canCopy = conflict.collection !== 'preferences' && Boolean(local && remote);
        return `<article class="sync-conflict-card" data-sync-conflict-card="${escapeHTML(conflict.id)}"><div class="sync-conflict-heading"><strong>${escapeHTML(conflict.label)}</strong><span>${escapeHTML(SYNC_MODULE_LABELS[conflict.module] || conflict.module)}</span></div><div class="sync-conflict-versions"><div><small>Este dispositivo · ${escapeHTML(localDate)}</small><p>${escapeHTML(summarize(local))}</p></div><div><small>Cuenta · ${escapeHTML(remoteDate)}</small><p>${escapeHTML(summarize(remote))}</p></div></div><div class="sync-conflict-actions"><button type="button" class="button button-secondary" data-sync-conflict="${escapeHTML(conflict.id)}" data-resolution="local">Conservar este dispositivo</button><button type="button" class="button button-secondary" data-sync-conflict="${escapeHTML(conflict.id)}" data-resolution="remote">Usar versión remota</button>${canCopy ? `<button type="button" class="button button-ghost" data-sync-conflict="${escapeHTML(conflict.id)}" data-resolution="copy">Conservar ambas</button>` : ''}</div></article>`;
      }).join('') : '<p class="sync-empty">No hay conflictos por resolver.</p>';
    }
    const eventsList = document.querySelector('#sync-events-list');
    if (eventsList) {
      eventsList.innerHTML = state.events.length ? state.events.slice(0, 30).map((event) => {
        const eventStatus = event.status === 'offline' ? 'Sin conexión' : event.status === 'error' ? 'Error' : event.status === 'partial' ? 'Parcial' : 'Correcta';
        const modules = (event.modules || []).map((module) => SYNC_MODULE_LABELS[module] || module).join(', ');
        return `<li class="sync-event-row"><span class="sync-event-state ${escapeHTML(event.status || 'success')}"></span><span class="sync-event-copy"><strong>${escapeHTML(eventStatus)} · ${escapeHTML(event.source || (event.deviceId === state.deviceId ? 'Este dispositivo' : 'Cuenta'))}</strong><small>${escapeHTML(formatTimestamp(event.finishedAt || event.startedAt))} · ${escapeHTML(modules || 'Sin módulos')}</small>${event.message ? `<small>${escapeHTML(event.message)}</small>` : ''}</span></li>`;
      }).join('') : '<li class="sync-empty">Todavía no hay eventos registrados.</li>';
    }
    const retry = document.querySelector('#sync-retry');
    if (retry) retry.disabled = state.status === 'syncing' || !navigator.onLine;
    const pendingHint = document.querySelector('#sync-pending-hint');
    if (pendingHint) {
      const unselected = pending.filter((item) => state.selection[item.module] === false).length;
      pendingHint.textContent = unselected ? `${unselected} cambio(s) pertenecen a módulos excluidos de la sincronización.` : state.lastError || (pending.length ? 'Los cambios se conservan localmente hasta que se puedan enviar.' : 'Los cambios locales y remotos están alineados.');
    }
  }

  handleSyncSelection(event) {
    const input = event.target.closest('[data-sync-module]');
    if (!input) return;
    this.syncState.setSelection({ ...this.syncState.value.selection, [input.dataset.syncModule]: input.checked });
    this.syncState.refreshPending(this.captureSyncData());
    this.persist();
    this.renderSyncManager();
  }

  handleSyncConflictAction(event) {
    const button = event.target.closest('[data-sync-conflict][data-resolution]');
    if (!button) return;
    this.resolveSyncConflict(button.dataset.syncConflict, button.dataset.resolution);
  }

  resolveSyncConflict(id, resolution) {
    const conflict = this.syncState.value.conflicts.find((item) => item.id === id);
    if (!conflict || !['local', 'remote', 'copy'].includes(resolution)) return;
    if (resolution === 'copy' && (!conflict.local || !conflict.remote || conflict.collection === 'preferences')) return;

    const data = this.captureSyncData();
    const tombstoneField = {
      history: 'deletedHistoryIds', favorites: 'deletedFavoriteIds', favoriteCollections: 'deletedFavoriteCollectionIds',
      projects: 'deletedProjectIds', templates: 'deletedTemplateIds', graphs: 'deletedGraphIds', savedAnalyses: 'deletedAnalysisIds',
    }[conflict.collection];
    const clearTombstone = () => {
      if (tombstoneField) this[tombstoneField] = this[tombstoneField].filter((itemId) => itemId !== conflict.entityId);
    };
    const markDeleted = () => {
      if (tombstoneField && !this[tombstoneField].includes(conflict.entityId)) this[tombstoneField].push(conflict.entityId);
    };

    if (conflict.collection === 'preferences') {
      const chosen = resolution === 'remote' ? conflict.remote : conflict.local;
      if (chosen) data.preferences = chosen;
      else if (conflict.remote) data.preferences = conflict.remote;
    } else if (resolution === 'remote') {
      replaceSyncCollectionItem(data, conflict.collection, conflict.entityId, conflict.remote);
      clearTombstone();
    } else if (resolution === 'local') {
      replaceSyncCollectionItem(data, conflict.collection, conflict.entityId, conflict.local);
      if (conflict.local === null) markDeleted();
      else clearTombstone();
    } else {
      // Keep the remote record under its original ID and preserve the local version as an independent copy.
      replaceSyncCollectionItem(data, conflict.collection, conflict.entityId, conflict.remote);
      clearTombstone();
      const copy = JSON.parse(JSON.stringify(conflict.local));
      copy.id = createId();
      const now = new Date().toISOString();
      copy.createdAt = now;
      copy.updatedAt = now;
      copy.lastUsedAt = null;
      if (copy.name) copy.name = `${copy.name} (copia)`;
      if (conflict.collection === 'projects') {
        for (const section of copy.sections || []) {
          section.id = createId();
          for (const entry of section.entries || []) entry.id = createId();
        }
        for (const scenario of copy.scenarios || []) scenario.id = createId();
      }
      if (!Array.isArray(data[conflict.collection])) data[conflict.collection] = [];
      data[conflict.collection] = [...data[conflict.collection], copy];
    }

    this.applySyncData(data);
    this.syncState.resolveConflict(id);
    this.syncState.refreshPending(this.captureSyncData());
    this.persist();
    this.renderAll();
    this.renderSyncManager();
    if ((resolution === 'local' || resolution === 'copy') && this.preferences.value.syncEnabled) this.requestBackgroundSync();
    const messages = {
      remote: 'Se conservó la versión remota.',
      copy: 'Se conservaron ambas versiones; la local quedó como una copia independiente.',
      local: 'Se conservó la versión de este dispositivo.',
    };
    this.showToast(messages[resolution], 'success');
  }

  applySyncData(data) {
    this.history.entries = (data.history || []).map((item) => this.history.normalize(item));
    this.favorites = data.favorites || [];
    this.favoriteCollectionModel?.load(data.favoriteCollections || []);
    this.projectModel?.load(data.projects || []);
    this.templateModel.templates = data.templates || [];
    this.savedGraphs = data.graphs || [];
    this.savedAnalyses = data.savedAnalyses || [];
    if (data.preferences) {
      this.preferences.update(data.preferences);
      this.model.precision = this.preferences.value.precision;
      this.model.angleMode = this.preferences.value.angleMode;
      this.applyTheme(this.preferences.value.theme);
      this.view.renderSettings(this.preferences.value);
    }
  }

  async performSync(mode) {
    const modal = document.querySelector('#import-modal');
    modal.close();
    this.syncState.setAccount(this.user.value.id);
    if (mode === 'local') {
      this.cloudInitializedFor = this.user.value.id;
      this.preferences.update({ syncEnabled: false });
      this.syncState.setStatus('local');
      this.view.renderSettings(this.preferences.value);
      await this.persist(); this.renderSyncManager();
      this.showToast('Los datos permanecen separados en este dispositivo. Puedes activar la sincronización desde el centro de sincronización.', 'success');
      return;
    }
    try {
      if (mode === 'cloud') {
        const cloud = await this.cloudSync.fetchAll();
        this.applyCloudData(cloud);
        this.syncState.mergeEvents(cloud.syncEvents || []);
        this.syncState.setBaseline(cloud, SYNC_MODULES);
        this.syncState.value.remoteCounts = this.countSyncData(cloud);
        this.syncState.value.lastSyncedAt = this.syncState.value.events[0]?.finishedAt || null;
        this.cloudInitializedFor = this.user.value.id;
        this.syncState.setStatus('synced');
        await this.persist(); this.renderSyncManager();
        this.showToast('Se descargaron los datos de la cuenta; no se enviaron los datos locales.', 'success');
      } else if (mode === 'merge') {
        this.syncState.value.baseline = {};
        this.cloudInitializedFor = null;
        await this.runSynchronization({ manual: true, bootstrap: true });
      }
    } catch (error) {
      this.syncState.setStatus(navigator.onLine ? 'error' : 'offline', error.message);
      this.persist(); this.renderSyncManager();
      this.showToast(`No se pudo completar la sincronización: ${error.message}`, 'error');
    }
  }

  requestBackgroundSync() {
    if (!this.user.authenticated || !this.preferences.value.syncEnabled || this.cloudInitializedFor !== this.user.value.id) {
      this.syncState?.refreshPending(this.captureSyncData());
      this.renderSyncManager();
      return;
    }
    this.runSynchronization({ manual: false });
  }

  async runSynchronization({ manual = true, bootstrap = false } = {}) {
    if (!this.user.authenticated) {
      if (manual) this.openAccount();
      return false;
    }
    if (!this.preferences.value.syncEnabled && !bootstrap) {
      if (manual) this.showToast('La sincronización está desactivada. Actívala desde «Mis datos» o Preferencias para enviar o recibir cambios.', 'error');
      this.syncState?.refreshPending(this.captureSyncData());
      this.renderSyncManager();
      return false;
    }
    if (!navigator.onLine) {
      this.syncState.setStatus('offline');
      await this.persist(); this.renderSyncManager();
      if (manual) this.showToast('No hay conexión. Los cambios siguen guardados localmente.', 'error');
      return false;
    }
    if (this.syncPromise) {
      this.syncRequested = true;
      this.syncManualRequested = this.syncManualRequested || manual;
      const activeSync = this.syncPromise;
      return manual
        ? this.withOperationLoading('Sincronizando los datos seleccionados…', async () => activeSync)
        : activeSync;
    }
    this.syncRequested = true;
    this.syncManualRequested = manual;
    this.syncPromise = (async () => {
      let completed = false;
      while (this.syncRequested) {
        this.syncRequested = false;
        const requestedManually = this.syncManualRequested;
        this.syncManualRequested = false;
        completed = await this.performSyncPass({ manual: requestedManually, bootstrap });
      }
      return completed;
    })().finally(() => { this.syncPromise = null; this.renderSyncManager(); });
    const activeSync = this.syncPromise;
    return manual
      ? this.withOperationLoading('Sincronizando los datos seleccionados…', async () => activeSync)
      : activeSync;
  }

  async performSyncPass({ manual = false, bootstrap = false } = {}) {
    const selectedModules = SYNC_MODULES.filter((module) => this.syncState.value.selection[module] !== false);
    if (!selectedModules.length) {
      if (manual) this.showToast('Selecciona al menos un módulo para sincronizar.', 'error');
      return false;
    }
    const startedAt = new Date().toISOString();
    this.syncState.setStatus('syncing'); this.syncState.refreshPending(this.captureSyncData()); this.renderSyncManager();
    try {
      const remote = await this.cloudSync.fetchAll();
      this.syncState.mergeEvents(remote.syncEvents || []);
      const local = this.captureSyncData();
      const wire = JSON.parse(JSON.stringify(local));
      const selected = new Set(selectedModules);
      const conflicts = this.syncState.value.conflicts.filter((conflict) => !selected.has(conflict.module));
      const collectionsByModule = {
        history: ['history'],
        favorites: ['favorites', 'favoriteCollections'],
        projects: ['projects'],
        tools: ['templates', 'graphs', 'savedAnalyses'],
      };
      for (const module of selectedModules) {
        if (module === 'preferences') {
          const result = this.syncState.reconcileCollection('preferences', 'preferences', local.preferences ? [local.preferences] : [], remote.preferences ? [remote.preferences] : []);
          wire.preferences = result.items[0] || {};
          conflicts.push(...result.conflicts);
          continue;
        }
        for (const collection of collectionsByModule[module] || []) {
          const result = this.syncState.reconcileCollection(module, collection, local[collection] || [], remote[collection] || []);
          wire[collection] = result.items;
          conflicts.push(...result.conflicts);
        }
      }
      const conflictMap = new Map(conflicts.map((item) => [item.id, item]));
      this.syncState.replaceConflicts([...conflictMap.values()]);
      const conflictIds = (module, collection) => new Set(this.syncState.value.conflicts.filter((item) => item.module === module && item.collection === collection).map((item) => item.entityId));
      const eventId = createId();
      const finishedAt = new Date().toISOString();
      const syncEvent = {
        id: eventId, deviceId: this.syncState.value.deviceId, status: this.syncState.value.conflicts.length ? 'partial' : 'success',
        modules: selectedModules, summary: { pending: this.syncState.value.pendingChanges.length, conflicts: this.syncState.value.conflicts.length },
        startedAt, finishedAt, message: this.syncState.value.conflicts.length ? 'Se detectaron cambios simultáneos que requieren revisión.' : 'Sincronización completada.'
      };
      const selection = Object.fromEntries(SYNC_MODULES.map((module) => [module, selected.has(module)]));
      const safeDeleted = (module, values, collection) => selected.has(module) ? values.filter((id) => !conflictIds(module, collection).has(id)) : [];
      const response = await this.cloudSync.syncAll({
        history: selected.has('history') ? wire.history : [],
        favorites: selected.has('favorites') ? wire.favorites : [],
        favoriteCollections: selected.has('favorites') ? wire.favoriteCollections : [],
        templates: selected.has('tools') ? wire.templates : [],
        graphs: selected.has('tools') ? wire.graphs : [],
        savedAnalyses: selected.has('tools') ? wire.savedAnalyses : [],
        projects: selected.has('projects') ? wire.projects : [],
        preferences: selected.has('preferences') ? wire.preferences : null,
        syncSelection: selection,
        syncEvent,
        bootstrap,
        deletedHistoryIds: safeDeleted('history', this.deletedHistoryIds, 'history'),
        deletedFavoriteIds: safeDeleted('favorites', this.deletedFavoriteIds, 'favorites'),
        deletedFavoriteCollectionIds: safeDeleted('favorites', this.deletedFavoriteCollectionIds, 'favoriteCollections'),
        deletedTemplateIds: safeDeleted('tools', this.deletedTemplateIds, 'templates'),
        deletedGraphIds: safeDeleted('tools', this.deletedGraphIds, 'graphs'),
        deletedAnalysisIds: safeDeleted('tools', this.deletedAnalysisIds, 'savedAnalyses'),
        deletedProjectIds: safeDeleted('projects', this.deletedProjectIds, 'projects'),
      });
      this.applyCloudDataModules(response, selectedModules);
      this.syncState.setBaseline(response, selectedModules);
      // A conflict keeps the local variant visible after applying the latest remote state.
      const afterRemote = this.captureSyncData();
      for (const conflict of this.syncState.value.conflicts) {
        if (!selected.has(conflict.module)) continue;
        replaceSyncCollectionItem(afterRemote, conflict.collection, conflict.entityId, conflict.local);
      }
      this.applySyncData(afterRemote);
      const clearUnlessConflicted = (field, module, collection) => {
        const unresolved = conflictIds(module, collection);
        this[field] = this[field].filter((id) => unresolved.has(id));
      };
      if (selected.has('history')) clearUnlessConflicted('deletedHistoryIds', 'history', 'history');
      if (selected.has('favorites')) { clearUnlessConflicted('deletedFavoriteIds', 'favorites', 'favorites'); clearUnlessConflicted('deletedFavoriteCollectionIds', 'favorites', 'favoriteCollections'); }
      if (selected.has('projects')) clearUnlessConflicted('deletedProjectIds', 'projects', 'projects');
      if (selected.has('tools')) { clearUnlessConflicted('deletedTemplateIds', 'tools', 'templates'); clearUnlessConflicted('deletedGraphIds', 'tools', 'graphs'); clearUnlessConflicted('deletedAnalysisIds', 'tools', 'savedAnalyses'); }
      this.cloudInitializedFor = this.user.value.id;
      this.syncState.value.lastSyncedAt = finishedAt;
      this.syncState.value.remoteCounts = this.countSyncData(response);
      this.syncState.mergeEvents(response.syncEvents || []);
      this.syncState.recordEvent({ ...syncEvent, source: 'Este dispositivo' });
      this.syncState.setStatus(this.syncState.value.conflicts.length ? 'partial' : 'synced');
      this.syncState.refreshPending(this.captureSyncData());
      await this.persist(); this.renderAll(); this.renderSyncManager();
      if (manual) this.showToast(this.syncState.value.conflicts.length ? 'Sincronización parcial. Revisa las versiones en conflicto.' : 'Sincronización completada.', this.syncState.value.conflicts.length ? 'error' : 'success');
      return true;
    } catch (error) {
      const offline = !navigator.onLine || error?.code === 'NETWORK_ERROR';
      this.syncState.setStatus(offline ? 'offline' : 'error', error.message);
      this.syncState.recordEvent({ status: offline ? 'offline' : 'error', modules: selectedModules, startedAt, finishedAt: new Date().toISOString(), message: String(error.message || 'Error de sincronización').slice(0, 240), source: 'Este dispositivo' });
      await this.persist(); this.renderSyncManager();
      if (manual) this.showToast(offline ? 'Sin conexión. Los cambios permanecen guardados en este dispositivo.' : `No se pudo sincronizar: ${error.message}`, 'error');
      return false;
    }
  }

  applyCloudDataModules(data, modules) {
    const selected = new Set(modules);
    const current = this.captureSyncData();
    if (selected.has('history')) current.history = data.history || [];
    if (selected.has('favorites')) { current.favorites = data.favorites || []; current.favoriteCollections = data.favoriteCollections || []; }
    if (selected.has('projects')) current.projects = data.projects || [];
    if (selected.has('tools')) { current.templates = data.templates || []; current.graphs = data.graphs || []; current.savedAnalyses = data.savedAnalyses || []; }
    if (selected.has('preferences') && data.preferences) current.preferences = data.preferences;
    this.applySyncData(current);
    if (selected.has('preferences') && data.preferences) {
      this.model.precision = this.preferences.value.precision;
      this.model.angleMode = this.preferences.value.angleMode;
      this.conversionModel.calculate(this.preferences.value.precision);
      this.applyTheme(this.preferences.value.theme);
      this.view.renderSettings(this.preferences.value);
      this.captureSettingsBaseline('preferences');
    }
    this.graphView?.renderSaved(this.savedGraphs);
    this.statisticsView?.renderSaved(this.savedAnalyses);
  }

  applyCloudData(data) {
    this.history.entries = Array.isArray(data.history) ? data.history.map((item) => this.history.normalize(item)) : [];
    this.favorites = Array.isArray(data.favorites) ? data.favorites : [];
    if (Array.isArray(data.favoriteCollections)) this.favoriteCollectionModel?.load(data.favoriteCollections);
    if (Array.isArray(data.templates)) this.templateModel.merge(data.templates);
    if (Array.isArray(data.graphs)) this.savedGraphs = data.graphs;
    if (Array.isArray(data.savedAnalyses)) this.savedAnalyses = data.savedAnalyses;
    if (Array.isArray(data.projects)) this.projectModel.load(data.projects);
    this.graphView?.renderSaved(this.savedGraphs);
    this.statisticsView?.renderSaved(this.savedAnalyses);
    if (data.preferences) {
      this.preferences.update(data.preferences);
      this.model.precision = this.preferences.value.precision;
      this.model.angleMode = this.preferences.value.angleMode;
      this.conversionModel.calculate(this.preferences.value.precision);
      this.applyTheme(this.preferences.value.theme);
      this.view.renderSettings(this.preferences.value);
      this.captureSettingsBaseline('preferences');
    }
    this.renderAll();
  }
  async logout() {
    try { await this.auth.logout(); } catch { /* local session still cleared by service */ }
    this.user.set(null);
    try { localStorage.removeItem('calculadora-locale'); localStorage.removeItem('calculadora-timezone'); } catch { /* browser storage may be unavailable */ }
    this.clearAvatarPreview();
    this.pendingAvatarFile = null;
    this.avatarDeleteRequested = false;
    this.view.renderAccount(null);
    this.view.renderProfileSettings(null);
    this.showToast('Sesión cerrada. Tus datos locales se conservan.', 'success');
    if (document.querySelector('#view-privacy')?.hidden === false) await this.refreshPrivacyData();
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
    this.profileAvatarZoom = 1;
    this.profileAvatarOffsetX = 0;
    this.profileAvatarOffsetY = 0;
    document.querySelector('#profile-avatar-zoom').disabled = false;
    document.querySelector('#profile-avatar-zoom').value = '1';
    document.querySelector('#profile-avatar-zoom-value').textContent = '1×';
    this.avatarPreviewUrl = URL.createObjectURL(file);
    this.view.previewProfileAvatar(this.avatarPreviewUrl, this.user.value);
    this.updateAvatarCropPreview();
    this.updateSettingsDirtyState();
  }
  requestAvatarRemoval() {
    if (!this.user.authenticated) return;
    this.clearAvatarPreview();
    this.pendingAvatarFile = null;
    this.avatarDeleteRequested = true;
    document.querySelector('#profile-avatar-file').value = '';
    document.querySelector('#profile-avatar-zoom').disabled = true;
    this.profileAvatarOffsetX = 0; this.profileAvatarOffsetY = 0;
    this.view.previewProfileAvatar('', this.user.value);
    document.querySelector('#profile-avatar-status').textContent = 'La foto se quitará cuando guardes el perfil.';
    this.updateSettingsDirtyState();
  }
  clearAvatarPreview() {
    if (this.avatarPreviewUrl) URL.revokeObjectURL(this.avatarPreviewUrl);
    this.avatarPreviewUrl = null;
  }
  updateAvatarCropPreview() {
    const image = document.querySelector('#profile-avatar-image');
    if (!image || image.hidden) return;
    const preview = document.querySelector('#profile-avatar-preview');
    const width = preview?.clientWidth || 104;
    const translateX = this.profileAvatarOffsetX * width;
    const translateY = this.profileAvatarOffsetY * width;
    image.style.transformOrigin = 'center center';
    image.style.transform = `translate(${translateX}px, ${translateY}px) scale(${this.profileAvatarZoom})`;
    preview?.setAttribute('aria-label', 'Vista previa circular. Arrastra la imagen para encuadrarla y usa el control de zoom.');
  }

  startAvatarCropDrag(event) {
    if (!this.pendingAvatarFile || event.button !== 0) return;
    const preview = event.currentTarget;
    this.avatarDragState = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, offsetX: this.profileAvatarOffsetX, offsetY: this.profileAvatarOffsetY, width: preview.clientWidth || 104 };
    preview.setPointerCapture?.(event.pointerId);
    preview.classList.add('is-dragging');
    event.preventDefault();
  }

  moveAvatarCropDrag(event) {
    const state = this.avatarDragState;
    if (!state || event.pointerId !== state.pointerId) return;
    const image = document.querySelector('#profile-avatar-image');
    const zoom = Math.max(1, this.profileAvatarZoom);
    const ratio = image?.naturalWidth && image?.naturalHeight ? image.naturalWidth / image.naturalHeight : 1;
    const maxX = Math.max(0, (state.width * (Math.max(1, ratio) * zoom - 1)) / 2);
    const maxY = Math.max(0, (state.width * (Math.max(1, 1 / ratio) * zoom - 1)) / 2);
    const nextX = state.offsetX * state.width + (event.clientX - state.startX);
    const nextY = state.offsetY * state.width + (event.clientY - state.startY);
    this.profileAvatarOffsetX = Math.max(-maxX, Math.min(maxX, nextX)) / state.width;
    this.profileAvatarOffsetY = Math.max(-maxY, Math.min(maxY, nextY)) / state.width;
    this.updateAvatarCropPreview();
    this.updateSettingsDirtyState();
  }

  finishAvatarCropDrag(event) {
    const state = this.avatarDragState;
    if (!state || (event?.pointerId !== undefined && event.pointerId !== state.pointerId)) return;
    event.currentTarget?.classList.remove('is-dragging');
    this.avatarDragState = null;
  }

  async createAvatarCrop(file, zoom = 1, offsetX = 0, offsetY = 0) {
    let image; let temporaryUrl = null;
    if (typeof createImageBitmap === 'function') image = await createImageBitmap(file);
    else {
      temporaryUrl = URL.createObjectURL(file);
      image = await new Promise((resolve, reject) => { const element = new Image(); element.onload = () => resolve(element); element.onerror = () => reject(new Error('No fue posible abrir la imagen.')); element.src = temporaryUrl; });
    }
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
    const context = canvas.getContext('2d'); if (!context) throw new Error('No se pudo preparar el recorte de la foto.');
    const scale = Math.max(512 / image.width, 512 / image.height) * Math.max(1, zoom);
    const width = image.width * scale; const height = image.height * scale;
    const maxOffsetX = Math.max(0, (width - 512) / 2);
    const maxOffsetY = Math.max(0, (height - 512) / 2);
    const cropOffsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, offsetX * 512));
    const cropOffsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, offsetY * 512));
    const x = (512 - width) / 2 - cropOffsetX;
    const y = (512 - height) / 2 - cropOffsetY;
    context.drawImage(image, x, y, width, height);
    image.close?.(); if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
    let blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('No fue posible procesar la foto.')), 'image/jpeg', 0.88));
    if (blob.size > 1_400_000) {
      const reduced = document.createElement('canvas'); reduced.width = 384; reduced.height = 384;
      reduced.getContext('2d').drawImage(canvas, 0, 0, 384, 384);
      blob = await new Promise((resolve, reject) => reduced.toBlob((value) => value ? resolve(value) : reject(new Error('No fue posible comprimir la foto.')), 'image/jpeg', 0.76));
    }
    if (blob.size > 1_400_000) throw new Error('La foto editada supera 1,4 MB. Elige una imagen más sencilla.');
    return new File([blob], 'profile-avatar.jpg', { type: 'image/jpeg' });
  }

  async saveProfile() {
    if (!this.user.authenticated) return this.openAccount();
    const button = document.querySelector('#save-profile');
    const profile = {
      firstName: document.querySelector('#profile-first-name').value.trim(),
      lastName: document.querySelector('#profile-last-name').value.trim(),
      username: document.querySelector('#profile-username').value.trim(),
      bio: document.querySelector('#profile-bio').value.trim(),
      jobTitle: document.querySelector('#profile-job-title').value.trim(),
      company: document.querySelector('#profile-company').value.trim(),
      websiteUrl: document.querySelector('#profile-website-url').value.trim(),
      socialUrl: document.querySelector('#profile-social-url').value.trim(),
      phoneCountryCode: document.querySelector('#profile-phone-country-code').value,
      phoneNumber: document.querySelector('#profile-phone-number').value.trim(),
      country: document.querySelector('#profile-country').value.trim(),
      city: document.querySelector('#profile-city').value.trim(),
      address: document.querySelector('#profile-address').value.trim(),
      timezone: document.querySelector('#profile-timezone').value,
      preferredLanguage: document.querySelector('#profile-language').value,
    };
    for (const [label, value] of [['sitio web', profile.websiteUrl], ['enlace social', profile.socialUrl]]) {
      if (value) { try { const url = new URL(value); if (!['http:','https:'].includes(url.protocol) || !url.hostname) throw new Error(); } catch { return this.showToast(`Introduce una URL válida en ${label} (https://…).`, 'error'); } }
    }
    if (profile.username && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,23}$/.test(profile.username)) return this.showToast('El usuario debe tener entre 3 y 24 caracteres y solo puede incluir letras, números, puntos, guiones y guiones bajos.', 'error');
    button.disabled = true; button.textContent = 'Guardando…';
    let profileSaved = false;
    await this.withOperationLoading('Guardando tu perfil y preparando la fotografía…', async () => {
    try {
      let updated = await this.profileService.updateProfile(profile); profileSaved = true;
      this.user.set(updated);
      if (this.pendingAvatarFile) {
        const image = await this.createAvatarCrop(this.pendingAvatarFile, this.profileAvatarZoom, this.profileAvatarOffsetX, this.profileAvatarOffsetY);
        updated = await this.profileService.uploadAvatar(image);
        this.pendingAvatarFile = null; this.avatarDeleteRequested = false;
      } else if (this.avatarDeleteRequested) {
        updated = await this.profileService.deleteAvatar(); this.avatarDeleteRequested = false;
      }
      this.user.set(updated); this.clearAvatarPreview(); this.profileAvatarZoom = 1; this.profileAvatarOffsetX = 0; this.profileAvatarOffsetY = 0;
      this.view.renderAccount(this.user.value); this.view.renderProfileSettings(this.user.value);
      this.captureSettingsBaseline('profile'); this.showToast('Tu información personal se actualizó correctamente.', 'success');
    } catch (error) {
      this.view.renderAccount(this.user.value);
      if (profileSaved) {
        this.pendingAvatarFile = null; this.avatarDeleteRequested = false; this.clearAvatarPreview();
        this.view.renderProfileSettings(this.user.value); this.captureSettingsBaseline('profile');
        this.showToast(`Los datos del perfil se guardaron, pero no se pudo actualizar la foto: ${error.message}`, 'error');
      } else this.showToast(error.message, 'error');
    } finally { button.disabled = false; button.textContent = 'Guardar información personal'; }
    });
  }

  openRecovery() {
    document.querySelector('#account-modal').close();
    document.querySelector('#recovery-email').value = document.querySelector('#auth-email').value;
    document.querySelector('#recovery-modal').showModal();
  }
  async submitRecovery(event) {
    event.preventDefault();
    await this.withOperationLoading('Solicitando las instrucciones de recuperación…', async () => {
      try {
        await this.auth.requestRecovery(document.querySelector('#recovery-email').value.trim());
        document.querySelector('#recovery-modal').close();
        this.showToast('Si la cuenta existe, recibirás instrucciones en el correo indicado.', 'success');
      } catch (error) { this.showToast(error.message, 'error'); }
    });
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
    await this.withOperationLoading('Solicitando la confirmación del nuevo correo…', async () => {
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
    });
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
    await this.withOperationLoading('Actualizando las credenciales de tu cuenta…', async () => {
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
    });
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
    await this.withOperationLoading('Confirmando el cambio de correo…', async () => {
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
    });
  }

  async submitPasswordReset(event) {
    event.preventDefault();
    const token = document.querySelector('#reset-token').value;
    const password = document.querySelector('#reset-password').value;
    const confirmation = document.querySelector('#reset-confirm-password').value;
    if (password !== confirmation) return this.showToast('Las contraseñas no coinciden.', 'error');
    const submit = document.querySelector('#reset-submit');
    submit.disabled = true; submit.textContent = 'Actualizando…';
    await this.withOperationLoading('Restableciendo la contraseña…', async () => {
      try {
        await this.auth.resetPassword(token, password);
        document.querySelector('#reset-modal').close();
        this.openAccount();
        this.switchAuthMode('login');
        this.showToast('Contraseña actualizada. Ya puedes iniciar sesión.', 'success');
      } catch (error) { this.showToast(error.message, 'error'); }
      finally { submit.disabled = false; submit.textContent = 'Actualizar contraseña'; }
    });
  }

  async copyResult() { if (this.model.result) await this.copyText(this.model.result.canonical); }
  async copyText(value) {
    try { await navigator.clipboard.writeText(String(value)); this.showToast('Copiado al portapapeles.', 'success'); }
    catch { this.showToast('El navegador no permitió copiar el resultado.', 'error'); }
  }

  initializeNavigationChrome() {
    try { this.sidebarCollapsed = localStorage.getItem('calculadora-sidebar-collapsed') === 'true'; } catch { this.sidebarCollapsed = false; }
    document.body.classList.toggle('sidebar-collapsed', this.sidebarCollapsed);
    this.updateSidebarCollapseControl();
    let savedGroups = {};
    try { savedGroups = JSON.parse(localStorage.getItem('calculadora-sidebar-groups') || '{}') || {}; } catch { savedGroups = {}; }
    document.querySelectorAll('[data-nav-group-toggle]').forEach((toggle) => {
      const name = toggle.dataset.navGroupToggle;
      const open = typeof savedGroups[name] === 'boolean' ? savedGroups[name] : true;
      this.setNavigationGroup(name, open, false);
      toggle.addEventListener('click', () => this.setNavigationGroup(name, toggle.getAttribute('aria-expanded') !== 'true'));
    });
    document.querySelector('#sidebar-collapse')?.addEventListener('click', () => this.toggleSidebarCollapsed());
    document.querySelector('#global-search-open')?.addEventListener('click', () => this.openGlobalSearch());
    document.querySelector('#global-search-input')?.addEventListener('input', (event) => this.renderGlobalSearchResults(event.target.value));
    document.querySelector('#global-search-results')?.addEventListener('click', (event) => this.handleGlobalSearchSelection(event));
    document.querySelector('#quick-create-menu')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-quick-create]');
      if (button) this.runQuickCreate(button.dataset.quickCreate);
    });
    document.querySelector('#notifications-mark-read')?.addEventListener('click', () => this.markNotificationsRead());
    document.querySelector('#user-menu')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-user-menu-action]');
      if (!button) return;
      document.querySelector('#user-menu').open = false;
      const action = button.dataset.userMenuAction;
      if (action === 'profile') this.openAccount();
      else if (action === 'preferences') this.navigate('settings');
      else if (action === 'theme') this.toggleTheme();
      else if (action === 'logout') this.logout();
    });
    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); this.openGlobalSearch();
      }
    });
    window.addEventListener('popstate', () => {
      const view = new URLSearchParams(window.location.search).get('view');
      if (VIEW_TITLES[view]) this.navigate(view, { syncUrl: false });
      else if (this.activeView !== 'calculator') this.navigate('calculator', { syncUrl: false });
    });
    const topbarMenus = [...document.querySelectorAll('.quick-create-menu, .notifications-menu, .user-menu')];
    topbarMenus.forEach((menu) => menu.addEventListener('toggle', () => {
      if (!menu.open) return;
      topbarMenus.forEach((other) => { if (other !== menu && other.open) other.open = false; });
      this.updateTopbarPopoverAnchor();
    }));
    document.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const clickedMenu = target?.closest('.quick-create-menu, .notifications-menu, .user-menu') || null;
      topbarMenus.forEach((menu) => { if (menu !== clickedMenu && menu.open) menu.open = false; });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const opened = topbarMenus.find((menu) => menu.open);
      if (!opened) return;
      event.preventDefault();
      topbarMenus.forEach((menu) => { menu.open = false; });
      opened.querySelector('summary')?.focus({ preventScroll: true });
    });
    this.notifications = this.readNotifications();
    this.renderNotificationCenter();
    this.view.renderAccount(this.user.value);
    this.renderGlobalSearchResults('');
    this.initializeMobileRecentActivity();
    this.initializeTopbarBehavior();
  }

  initializeMobileRecentActivity() {
    const disclosure = document.querySelector('#recent-activity-card');
    if (!disclosure || disclosure.dataset.responsiveBound === 'true') return;
    disclosure.dataset.responsiveBound = 'true';
    const media = window.matchMedia('(max-width: 700px)');
    const key = 'calculadora-mobile-recent-activity-expanded';
    const applyViewportState = () => {
      if (!media.matches) {
        disclosure.open = true;
        return;
      }
      let expanded = false;
      try { expanded = localStorage.getItem(key) === 'true'; } catch { /* Default to compact on mobile. */ }
      disclosure.open = expanded;
    };
    applyViewportState();
    disclosure.addEventListener('toggle', () => {
      if (!media.matches) return;
      try { localStorage.setItem(key, String(disclosure.open)); } catch { /* State remains usable for this visit. */ }
    });
    if (typeof media.addEventListener === 'function') media.addEventListener('change', applyViewportState);
    else media.addListener?.(applyViewportState);
  }

  initializeTopbarBehavior() {
    const topbar = document.querySelector('.topbar');
    if (!topbar || topbar.dataset.scrollBehaviorBound === 'true') return;
    topbar.dataset.scrollBehaviorBound = 'true';
    let framePending = false;
    const updatePopoverAnchor = () => {
      const rect = topbar.getBoundingClientRect();
      const top = Math.max(8, Math.ceil(rect.bottom + 8));
      document.documentElement.style.setProperty('--topbar-popover-top', `${top}px`);
    };
    this.updateTopbarPopoverAnchor = updatePopoverAnchor;
    const update = () => {
      const currentY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      topbar.classList.toggle('is-scrolled', currentY > 4);
      updatePopoverAnchor();
    };
    const scheduleUpdate = () => {
      if (framePending) return;
      framePending = true;
      window.requestAnimationFrame(() => {
        framePending = false;
        update();
      });
    };
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    topbar.addEventListener('focusin', () => topbar.classList.add('is-scrolled'));
    update();
  }

  updateSidebarCollapseControl() {
    const button = document.querySelector('#sidebar-collapse');
    if (!button) return;
    const mobileDrawer = window.innerWidth <= 960;
    const drawerOpen = document.body.classList.contains('menu-open');
    const expanded = mobileDrawer ? drawerOpen : !this.sidebarCollapsed;
    const label = mobileDrawer
      ? (drawerOpen ? 'Cerrar navegación' : 'Abrir navegación')
      : (expanded ? 'Contraer menú lateral' : 'Expandir menú lateral');
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', label);
    button.title = label;
    button.querySelector('span').textContent = mobileDrawer ? (drawerOpen ? '×' : '»') : (expanded ? '«' : '»');
  }

  toggleSidebarCollapsed() {
    if (window.innerWidth <= 960) {
      if (document.body.classList.contains('menu-open')) {
        this.setSidebarOpen(false);
        document.querySelector('#mobile-menu')?.focus({ preventScroll: true });
      }
      return;
    }
    this.sidebarCollapsed = !this.sidebarCollapsed;
    document.body.classList.toggle('sidebar-collapsed', this.sidebarCollapsed);
    this.updateSidebarCollapseControl();
    try { localStorage.setItem('calculadora-sidebar-collapsed', String(this.sidebarCollapsed)); } catch { /* local preferences may be unavailable */ }
  }

  setNavigationGroup(name, open, persist = true) {
    const toggle = document.querySelector(`[data-nav-group-toggle="${name}"]`);
    const items = document.querySelector(`[data-nav-group-items="${name}"]`);
    if (!toggle || !items) return;
    toggle.setAttribute('aria-expanded', String(Boolean(open)));
    items.hidden = !open;
    if (persist) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('calculadora-sidebar-groups') || '{}') || {}; } catch { saved = {}; }
      saved[name] = Boolean(open);
      try { localStorage.setItem('calculadora-sidebar-groups', JSON.stringify(saved)); } catch { /* local preferences may be unavailable */ }
    }
  }

  openGlobalSearch() {
    const modal = document.querySelector('#global-search-modal');
    if (!modal) return;
    if (!modal.open) modal.showModal();
    const input = document.querySelector('#global-search-input');
    input.value = '';
    this.renderGlobalSearchResults('');
    window.requestAnimationFrame(() => input.focus());
  }

  globalSearchEntries() {
    return [
      ...Object.entries(VIEW_TITLES).map(([view, title]) => ({ type: 'view', value: view, title, subtitle: ({ calculator: 'Cálculo', solver: 'Cálculo', graph: 'Análisis', statistics: 'Análisis', finances: 'Análisis', conversions: 'Análisis', projects: 'Organización', templates: 'Organización', history: 'Organización', favorites: 'Organización', settings: 'Cuenta', privacy: 'Cuenta' })[view], icon: ({ calculator: '▦', solver: '∑', graph: '⌁', statistics: 'σ', finances: '＄', conversions: '↔', projects: '▤', templates: 'ƒ', history: '◷', favorites: '☆', settings: '⚙', privacy: '◈' })[view] })),
      { type: 'action', value: 'project', title: 'Nuevo proyecto', subtitle: 'Crear rápidamente', icon: '＋' },
      { type: 'action', value: 'template', title: 'Nueva plantilla', subtitle: 'Crear rápidamente', icon: 'ƒ' },
      { type: 'action', value: 'calculation', title: 'Nuevo cálculo', subtitle: 'Limpiar la operación actual', icon: '＋' },
      { type: 'action', value: 'profile', title: 'Mi perfil y cuenta', subtitle: 'Cuenta', icon: '◎' },
      { type: 'action', value: 'sync', title: 'Centro de sincronización', subtitle: 'Cuenta', icon: '↻' },
      ...this.history.entries.slice(0, 120).map((item) => ({ type: 'record', value: item.id, title: item.name || item.expression || item.finance?.title || item.template?.templateName || 'Registro guardado', subtitle: `Historial · ${item.result || item.createdAt || ''}`, icon: '◷' })),
      ...this.favorites.slice(0, 80).map((item) => ({ type: 'record', value: item.id, title: item.name || item.expression || 'Favorito', subtitle: `Favoritos · ${item.result || ''}`, icon: '☆' })),
      ...(this.projectModel?.projects || []).slice(0, 80).map((item) => ({ type: 'project', value: item.id, title: item.name, subtitle: item.kind === 'template' ? 'Plantilla de proyecto' : 'Proyecto', icon: '▤' })),
    ];
  }

  renderGlobalSearchResults(rawQuery = '') {
    const container = document.querySelector('#global-search-results');
    if (!container) return;
    const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const query = normalize(rawQuery.trim());
    const matches = this.globalSearchEntries().filter((entry) => !query || normalize(`${entry.title} ${entry.subtitle}`).includes(query)).slice(0, 12);
    container.replaceChildren();
    if (!matches.length) {
      const empty = document.createElement('p'); empty.className = 'global-search-no-results'; empty.textContent = 'No se encontraron secciones o acciones con ese nombre.'; container.append(empty); return;
    }
    for (const entry of matches) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'global-search-result'; button.dataset.commandType = entry.type; button.dataset.commandValue = entry.value; button.setAttribute('role', 'option');
      const icon = document.createElement('span'); icon.className = 'global-search-result-icon'; icon.textContent = entry.icon;
      const copy = document.createElement('span'); copy.className = 'global-search-result-copy';
      const title = document.createElement('strong'); title.textContent = entry.title;
      const subtitle = document.createElement('small'); subtitle.textContent = entry.subtitle;
      copy.append(title, subtitle); button.append(icon, copy); container.append(button);
    }
  }

  handleGlobalSearchSelection(event) {
    const button = event.target.closest('[data-command-type]');
    if (!button) return;
    document.querySelector('#global-search-modal')?.close();
    if (button.dataset.commandType === 'view') this.navigate(button.dataset.commandValue);
    else if (button.dataset.commandType === 'action') this.runQuickCreate(button.dataset.commandValue);
    else if (button.dataset.commandType === 'record') this.handleRecordAction({ target: { closest: () => ({ dataset: { historyAction: 'use', id: button.dataset.commandValue } }) } });
    else if (button.dataset.commandType === 'project') { this.projectModel.select(button.dataset.commandValue); this.navigate('projects'); this.renderProjects(); }
  }

  runQuickCreate(action) {
    document.querySelector('#quick-create-menu')?.removeAttribute('open');
    if (action === 'project') { this.navigate('projects'); this.projectView.openProjectDialog(); }
    else if (action === 'template') { this.navigate('templates'); this.openTemplateEditor(); }
    else if (action === 'calculation') { this.navigate('calculator'); this.clear(); }
    else if (action === 'profile') this.openAccount();
    else if (action === 'sync') this.openSyncManager();
  }

  readNotifications() {
    try {
      const value = JSON.parse(localStorage.getItem('calculadora-notifications-v1') || '[]');
      if (!Array.isArray(value)) return [];
      return value.filter((item) => item && typeof item.message === 'string' && typeof item.createdAt === 'string').slice(0, 20);
    } catch { return []; }
  }

  persistNotifications() {
    try { localStorage.setItem('calculadora-notifications-v1', JSON.stringify(this.notifications.slice(0, 20))); } catch { /* notification centre remains available in memory */ }
  }

  addNotification(message) {
    const text = String(message || '').trim().slice(0, 240);
    if (!text) return;
    const now = Date.now();
    const previous = this.notifications[0];
    if (previous && previous.message === text && now - Date.parse(previous.createdAt) < 60_000) return;
    this.notifications.unshift({ id: `${now}-${Math.random().toString(36).slice(2, 8)}`, message: text, createdAt: new Date(now).toISOString(), read: false });
    this.notifications = this.notifications.slice(0, 20);
    this.persistNotifications(); this.renderNotificationCenter();
  }

  renderNotificationCenter() {
    const container = document.querySelector('#notification-items');
    if (!container) return;
    const unread = this.notifications.filter((item) => item.read !== true).length;
    const dot = document.querySelector('#notification-dot'); const count = document.querySelector('#notification-count'); const mark = document.querySelector('#notifications-mark-read'); const trigger = document.querySelector('.notification-trigger');
    if (dot) dot.hidden = unread === 0;
    if (count) { count.hidden = unread === 0; count.textContent = unread > 99 ? '99+' : String(unread); }
    if (mark) mark.disabled = unread === 0;
    if (trigger) trigger.setAttribute('aria-label', unread ? `Centro de notificaciones, ${unread} sin leer` : 'Centro de notificaciones, sin pendientes');
    container.replaceChildren();
    if (!this.notifications.length) { const empty = document.createElement('p'); empty.className = 'notification-empty'; empty.textContent = 'No hay notificaciones pendientes. Los avisos importantes de la aplicación aparecerán aquí.'; container.append(empty); return; }
    for (const item of this.notifications) {
      const row = document.createElement('article'); row.className = `notification-item${item.read === true ? '' : ' is-unread'}`;
      const message = document.createElement('p'); message.textContent = item.message;
      const time = document.createElement('time'); time.dateTime = item.createdAt;
      try { time.textContent = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt)); }
      catch { time.textContent = item.createdAt; }
      row.append(message, time); container.append(row);
    }
  }

  markNotificationsRead() {
    this.notifications = this.notifications.map((item) => ({ ...item, read: true }));
    this.persistNotifications(); this.renderNotificationCenter();
  }

  prepareLegalNavigation(event, link) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const currentParams = new URLSearchParams(window.location.search);
    const returnUrl = new URL('./index.html', window.location.href);
    returnUrl.searchParams.set('view', this.activeView || currentParams.get('view') || 'calculator');
    const accountModal = document.querySelector('#account-modal');
    if (accountModal?.open) {
      returnUrl.searchParams.set('restore', 'account-modal');
      returnUrl.searchParams.set('auth-tab', this.authMode === 'register' ? 'register' : 'login');
    }
    try { sessionStorage.setItem('calculadora-legal-return-url', returnUrl.href); } catch { /* history navigation remains available */ }
    const destination = new URL(link.href, window.location.href);
    destination.searchParams.set('return', returnUrl.href);
    destination.searchParams.set('hops', '1');
    if (accountModal?.open) {
      destination.searchParams.set('restore', 'account-modal');
      destination.searchParams.set('auth-tab', this.authMode === 'register' ? 'register' : 'login');
    } else {
      destination.searchParams.delete('restore');
      destination.searchParams.delete('auth-tab');
    }
    link.href = destination.href;
    link.target = '_self';
  }

  showToast(message, type = '') {
    if (type === 'error') { globalThis.__CALCULADORA_DEV_REPORT__?.('application', message); this.addNotification(message); }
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
