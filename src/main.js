import { CalculatorModel } from './models/CalculatorModel.js';
import { HistoryModel } from './models/HistoryModel.js';
import { PreferencesModel } from './models/PreferencesModel.js';
import { UserModel } from './models/UserModel.js';
import { LocalRepository } from './repositories/LocalRepository.js';
import { ApiService } from './services/ApiService.js';
import { AuthenticationService } from './services/AuthenticationService.js';
import { CloudSyncService } from './services/CloudSyncService.js';
import { ProfileService } from './services/ProfileService.js';
import { AccountSecurityService } from './services/AccountSecurityService.js';
import { PrivacyDataService } from './services/PrivacyDataService.js';
import { CalculatorView } from './views/CalculatorView.js';
import { CalculatorController } from './controllers/CalculatorController.js';
import { ConversionModel } from './models/ConversionModel.js';
import { UnitConversionService } from './services/UnitConversionService.js';
import { FinanceModel } from './models/FinanceModel.js';
import { FinanceService } from './services/FinanceService.js';
import { FinanceView } from './views/FinanceView.js';
import { MathTemplateService } from './services/MathTemplateService.js';
import { MathTemplateModel } from './models/MathTemplateModel.js';
import { MathTemplateView } from './views/MathTemplateView.js';
import { MathSolverService } from './services/MathSolverService.js';
import { SolverModel } from './models/SolverModel.js';
import { SolverView } from './views/SolverView.js';
import { GraphModel } from './models/GraphModel.js';
import { GraphService } from './services/GraphService.js';
import { GraphView } from './views/GraphView.js';
import { StatisticsService } from './services/StatisticsService.js';
import { StatisticsModel } from './models/StatisticsModel.js';
import { StatisticsView } from './views/StatisticsView.js';
import { ProjectModel } from './models/ProjectModel.js';
import { FavoriteCollectionModel } from './models/FavoriteCollectionModel.js';
import { ProjectService } from './services/ProjectService.js';
import { DataTransferService } from './services/DataTransferService.js';
import { ProjectView } from './views/ProjectView.js';
import { SyncStateModel } from './models/SyncStateModel.js';
import { hideAppLoading } from './utils/app-loading.js';

// En desarrollo local, los errores JavaScript no controlados también se reflejan
// en la terminal de npm run dev. En GitHub Pages no se envía telemetría.
const isLocalDevelopment = ['localhost', '127.0.0.1'].includes(location.hostname);
if (isLocalDevelopment) {
  const reportClientError = (type, message, details = {}) => {
    const payload = {
      type,
      message: String(message || 'Error sin mensaje').slice(0, 600),
      source: String(details.source || '').split('?')[0].slice(0, 300),
      line: Number(details.line) || 0,
      column: Number(details.column) || 0,
      stack: String(details.stack || '').slice(0, 1800),
    };
    fetch('/__client-log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true }).catch(() => {});
  };
  window.__CALCULADORA_DEV_REPORT__ = reportClientError;
  window.addEventListener('error', (event) => reportClientError('error', event.message, {
    source: event.filename, line: event.lineno, column: event.colno, stack: event.error?.stack,
  }));
  window.addEventListener('unhandledrejection', (event) => reportClientError('unhandledrejection', event.reason?.message || event.reason, {
    stack: event.reason?.stack,
  }));
}

async function bootstrap() {
  const footerYear = document.querySelector('#footer-year');
  if (footerYear) footerYear.textContent = String(new Date().getFullYear());
  const repository = new LocalRepository();
  const preferences = new PreferencesModel();
  const model = new CalculatorModel(preferences.value);
  const history = new HistoryModel();
  const conversionModel = new ConversionModel(new UnitConversionService());
  const financeModel = new FinanceModel(new FinanceService());
  const financeView = new FinanceView();
  const templateService = new MathTemplateService();
  const templateModel = new MathTemplateModel(templateService);
  const templateView = new MathTemplateView();
  const solverService = new MathSolverService();
  const solverModel = new SolverModel();
  const solverView = new SolverView();
  const graphModel = new GraphModel(preferences.value.angleMode);
  const graphService = new GraphService();
  const graphView = new GraphView();
  const statisticsService = new StatisticsService();
  const statisticsModel = new StatisticsModel();
  const statisticsView = new StatisticsView();
  const projectModel = new ProjectModel();
  const favoriteCollectionModel = new FavoriteCollectionModel();
  const projectService = new ProjectService();
  const dataTransferService = new DataTransferService();
  const syncStateModel = new SyncStateModel();
  const projectView = new ProjectView();
  const view = new CalculatorView();
  const api = new ApiService();
  const auth = new AuthenticationService(api);
  const cloudSync = new CloudSyncService(api);
  const profileService = new ProfileService(api);
  const accountSecurityService = new AccountSecurityService(api);
  const privacyDataService = new PrivacyDataService(api);
  const user = new UserModel();
  const controller = new CalculatorController({ model, history, preferences, repository, view, financeView, financeModel, auth, user, cloudSync, profileService, accountSecurityService, conversionModel, templateService, templateModel, templateView, solverService, solverModel, solverView, graphService, graphModel, graphView, statisticsService, statisticsModel, statisticsView, projectModel, projectService, projectView, favoriteCollectionModel, dataTransferService, syncStateModel, privacyDataService });
  await controller.initialize();
  // Keep browser chrome and CSS transitions stable until local and account
  // preferences have been resolved by the controller.
  document.documentElement.classList.add('theme-ready');
  delete document.documentElement.dataset.themeBooting;
  const query = new URLSearchParams(location.search);
  const requestedView = query.get('view');
  if (requestedView && ['calculator','solver','graph','statistics','projects','conversions','finances','templates','history','favorites','privacy','settings'].includes(requestedView)) {
    controller.navigate(requestedView, { syncUrl: false });
  }
  if (query.get('restore') === 'account-modal') {
    controller.openAccount();
    if (query.get('auth-tab') === 'register') controller.switchAuthMode('register');
  }
  const resetToken = query.get('reset');
  const sharedTemplate = query.get('template');
  const emailChangeToken = query.get('email-change');
  const sharedCalculation = new URLSearchParams(location.hash.replace(/^#/, '')).get('share');
  if (resetToken) {
    document.querySelector('#reset-token').value = resetToken;
    document.querySelector('#reset-modal').showModal();
    window.history.replaceState(null, '', location.pathname + location.hash);
  } else if (emailChangeToken) {
    window.history.replaceState(null, '', location.pathname + location.hash);
    controller.promptEmailChangeConfirmation(emailChangeToken);
  } else if (sharedTemplate) {
    window.history.replaceState(null, '', location.pathname + location.hash);
    controller.promptTemplateImport(sharedTemplate);
  }
  if (sharedCalculation) {
    window.history.replaceState(null, '', location.pathname + location.search);
    controller.promptSharedCalculation(sharedCalculation);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('https')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  hideAppLoading();
}

bootstrap().catch((error) => {
  console.error('No fue posible iniciar la calculadora:', error);
  if (isLocalDevelopment) {
    fetch('/__client-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'bootstrap', message: error?.message || String(error), stack: error?.stack || '' }),
      keepalive: true,
    }).catch(() => {});
  }
  const result = document.querySelector('#result-status');
  if (result) result.textContent = 'No fue posible iniciar la aplicación. Recarga la página.';
  const message = document.querySelector('#app-loading-message');
  if (message) message.textContent = 'No fue posible cargar todos los datos. Comprueba tu conexión e inténtalo de nuevo.';
  const reload = document.querySelector('#app-loading-reload');
  if (reload) { reload.hidden = false; reload.addEventListener('click', () => location.reload(), { once: true }); }
});
