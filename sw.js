<<<<<<< HEAD
const CACHE_NAME = 'calculadora-static-v6';
=======
const CACHE_NAME = 'calculadora-static-v35';
>>>>>>> 73f1389 (release: publicar Calculadora v1.24.1)
const APP_SHELL = [
  './', './index.html', './manifest.webmanifest', './public/icons/favicon.svg', './public/icons/icon-192.png', './public/icons/icon-512.png', './public/icons/apple-touch-icon.png', './public/icons/og-calculadora.png',
  './src/main.js', './src/utils/theme-init.js', './src/styles/navigation.css', './src/styles/footer.css', './src/styles/body.css', './src/utils/app-loading.js', './src/utils/legal-navigation.js', './src/utils/legal-theme.js',
  './terms.html', './privacy-policy.html',
  './src/config/supabase.config.js',
  './src/controllers/CalculatorController.js',
  './src/models/ProjectModel.js', './src/models/FinanceModel.js', './src/models/MathTemplateModel.js', './src/models/SolverModel.js', './src/models/GraphModel.js', './src/models/StatisticsModel.js',
  './src/models/SyncStateModel.js', './src/models/CalculatorModel.js', './src/models/ConversionModel.js', './src/models/ExpressionModel.js', './src/models/HistoryModel.js', './src/models/FavoriteCollectionModel.js', './src/models/PreferencesModel.js', './src/models/UserModel.js',
  './src/repositories/LocalRepository.js',
  './src/services/ProjectService.js', './src/services/DataTransferService.js', './src/services/ApiService.js', './src/services/AuthenticationService.js', './src/services/AccountSecurityService.js', './src/services/PrivacyDataService.js', './src/services/CalculatorEngine.js', './src/services/CloudSyncService.js', './src/services/ProfileService.js', './src/services/UnitConversionService.js', './src/services/FinanceService.js', './src/services/MathTemplateService.js', './src/services/MathSolverService.js', './src/services/GraphService.js', './src/services/StatisticsService.js',
  './src/views/ProjectView.js', './src/views/CalculatorView.js', './src/views/FinanceView.js', './src/views/MathTemplateView.js', './src/views/SolverView.js', './src/views/GraphView.js', './src/views/StatisticsView.js', './src/utils/format.js',
  './src/styles/auth.css', './src/styles/legal.css', './src/styles/projects.css', './src/styles/transfer.css', './src/styles/sync.css', './src/styles/privacy.css', './src/styles/main.css', './src/styles/graph.css', './src/styles/reset.css', './src/styles/variables.css', './src/styles/layout.css', './src/styles/calculator.css', './src/styles/records.css', './src/styles/conversions.css', './src/styles/finances.css', './src/styles/templates.css', './src/styles/solver.css', './src/styles/statistics.css', './src/styles/responsive.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match('./index.html'))));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  })));
});
