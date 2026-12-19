/* Resolve the last selected theme before the app stylesheet and first paint. */
(() => {
  const root = document.documentElement;
  let selected = 'system';
  try {
    const remembered = localStorage.getItem('calculadora-theme');
    if (remembered === 'light' || remembered === 'dark' || remembered === 'system') {
      selected = remembered;
    } else {
      // Older releases primarily persisted preferences in the local JSON fallback.
      const legacyState = JSON.parse(localStorage.getItem('calculadora-state') || 'null');
      const legacyTheme = legacyState?.preferences?.theme;
      if (legacyTheme === 'light' || legacyTheme === 'dark' || legacyTheme === 'system') selected = legacyTheme;
    }
  } catch { /* Storage may be disabled or contain invalid legacy data. */ }

  let systemPrefersDark = false;
  try { systemPrefersDark = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches); } catch { /* Older browsers. */ }
  const actual = selected === 'system' ? (systemPrefersDark ? 'dark' : 'light') : selected;
  root.dataset.theme = actual;
  root.dataset.themeBooting = 'true';

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', actual === 'dark' ? '#141923' : '#eef2f7');
  const colorScheme = document.querySelector('meta[name="color-scheme"]');
  if (colorScheme) colorScheme.setAttribute('content', actual);
})();
