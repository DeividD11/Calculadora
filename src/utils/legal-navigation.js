const params = new URLSearchParams(location.search);
let storedReturn = '';
try { storedReturn = sessionStorage.getItem('calculadora-legal-return-url') || ''; } catch { /* session storage may be disabled */ }
const suppliedReturn = params.get('return');
const restore = params.get('restore') === 'account-modal' ? 'account-modal' : '';
const returnUrl = suppliedReturn || storedReturn || (restore ? `./index.html?restore=${restore}&auth-tab=register` : './index.html');
const hops = Math.max(1, Math.min(12, Number.parseInt(params.get('hops') || '1', 10) || 1));

for (const link of document.querySelectorAll('[data-legal-return]')) {
  link.href = returnUrl;
  link.target = '_self';
  link.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const referrer = document.referrer;
    const sameOriginReturn = (() => {
      try { return Boolean(referrer) && new URL(referrer).origin === location.origin; }
      catch { return false; }
    })();
    if (sameOriginReturn && history.length > hops) {
      event.preventDefault();
      history.go(-hops);
      return;
    }
    // The fallback URL contains the saved account and registration state.
  });
}
for (const link of document.querySelectorAll('[data-legal-cross-link]')) {
  const target = new URL(link.getAttribute('href') || './index.html', location.href);
  target.searchParams.set('return', returnUrl);
  target.searchParams.set('hops', String(Math.min(12, hops + 1)));
  link.href = target.href;
  link.target = '_self';
}
