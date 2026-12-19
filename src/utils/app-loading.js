export function showAppLoading(message = 'Cargando tus datos y preferencias…') {
  const overlay = document.getElementById('app-loading');
  if (!overlay) return;
  const label = document.getElementById('app-loading-message');
  if (label) label.textContent = message;
  overlay.hidden = false;
  document.body.classList.add('app-is-loading');
}

export function hideAppLoading() {
  const overlay = document.getElementById('app-loading');
  if (overlay) overlay.hidden = true;
  document.body.classList.remove('app-is-loading');
}
