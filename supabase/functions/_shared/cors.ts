const PRODUCTION_ORIGIN = 'https://deividd11.github.io';

function isLoopbackIPv4(hostname) {
  const match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const octets = match.slice(1).map(Number);
  if (octets.some((octet) => octet < 0 || octet > 255)) return false;
  return octets[0] === 127;
}

/**
 * Accept localhost/loopback over HTTP on any port. The URL must be a bare
 * browser Origin, not a URL containing credentials, path, query or fragment.
 */
export function isLocalDevelopmentOrigin(origin) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }

  if (url.protocol !== 'http:' || url.username || url.password || url.origin !== origin) {
    return false;
  }

  const hostname = url.hostname.toLowerCase();
  return hostname === 'localhost'
    || hostname.endsWith('.localhost')
    || hostname === '[::1]'
    || hostname === '::1'
    || isLoopbackIPv4(hostname);
}

export function allowedOrigins() {
  const configured = (Deno.env.get('APP_ALLOWED_ORIGINS') || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const projectOrigin = [];
  try {
    const projectUrl = new URL(Deno.env.get('SUPABASE_URL') || '');
    if (projectUrl.protocol === 'https:' && !projectUrl.username && !projectUrl.password) projectOrigin.push(projectUrl.origin);
  } catch { /* omit project origin when unset */ }
  return [...new Set([PRODUCTION_ORIGIN, ...projectOrigin, ...configured])];
}

export function originAllowed(req) {
  const origin = req.headers.get('Origin');
  if (!origin) return true;
  return isLocalDevelopmentOrigin(origin) || allowedOrigins().includes(origin);
}

export function corsHeaders(req) {
  const origin = req.headers.get('Origin');
  const headers = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, apikey, x-client-info, x-session-token',
    'Access-Control-Max-Age': '600',
  };
  if (origin && originAllowed(req)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}
