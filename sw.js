const CACHE_NAME = 'calculadora-static-v5';
const APP_SHELL = [
  './', './index.html', './manifest.webmanifest', './public/icons/favicon.svg',
  './src/main.js',
  './src/config/supabase.config.js',
  './src/controllers/CalculatorController.js',
  './src/models/CalculatorModel.js', './src/models/ExpressionModel.js', './src/models/HistoryModel.js', './src/models/PreferencesModel.js', './src/models/UserModel.js',
  './src/repositories/LocalRepository.js',
  './src/services/ApiService.js', './src/services/AuthenticationService.js', './src/services/AccountSecurityService.js', './src/services/CalculatorEngine.js', './src/services/CloudSyncService.js', './src/services/ProfileService.js',
  './src/views/CalculatorView.js', './src/utils/format.js',
  './src/styles/main.css', './src/styles/reset.css', './src/styles/variables.css', './src/styles/layout.css', './src/styles/calculator.css', './src/styles/records.css', './src/styles/responsive.css'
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
