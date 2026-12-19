(() => {
  let selected = 'system';
  try {
    const saved = localStorage.getItem('calculadora-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') selected = saved;
  } catch { /* Storage may be disabled. */ }
  let systemDark = false;
  try { systemDark = Boolean(matchMedia('(prefers-color-scheme: dark)').matches); } catch { /* Unsupported. */ }
  const actual = selected === 'system' ? (systemDark ? 'dark' : 'light') : selected;
  document.documentElement.dataset.theme = actual;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = actual === 'dark' ? '#141923' : '#eef2f7';
  const colorScheme = document.querySelector('meta[name="color-scheme"]');
  if (colorScheme) colorScheme.content = actual;
})();
