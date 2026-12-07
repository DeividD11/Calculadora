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
import { CalculatorView } from './views/CalculatorView.js';
import { CalculatorController } from './controllers/CalculatorController.js';

async function bootstrap() {
  const repository = new LocalRepository();
  const preferences = new PreferencesModel();
  const model = new CalculatorModel(preferences.value);
  const history = new HistoryModel();
  const view = new CalculatorView();
  const api = new ApiService();
  const auth = new AuthenticationService(api);
  const cloudSync = new CloudSyncService(api);
  const profileService = new ProfileService(api);
  const accountSecurityService = new AccountSecurityService(api);
  const user = new UserModel();
  const controller = new CalculatorController({ model, history, preferences, repository, view, auth, user, cloudSync, profileService, accountSecurityService });
  await controller.initialize();
  const query = new URLSearchParams(location.search);
  const resetToken = query.get('reset');
  const emailChangeToken = query.get('email-change');
  if (resetToken) {
    document.querySelector('#reset-token').value = resetToken;
    document.querySelector('#reset-modal').showModal();
    window.history.replaceState(null, '', location.pathname + location.hash);
  } else if (emailChangeToken) {
    window.history.replaceState(null, '', location.pathname + location.hash);
    controller.promptEmailChangeConfirmation(emailChangeToken);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('https')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

bootstrap().catch((error) => {
  console.error('No fue posible iniciar la calculadora:', error);
  const result = document.querySelector('#result-status');
  if (result) result.textContent = 'No fue posible iniciar la aplicación. Recarga la página.';
});
