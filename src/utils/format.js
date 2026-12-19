export function formatDisplay(value) {
  if (value === null || value === undefined || value === '') return '0';
  const raw = String(value);
  if (/[eE][+-]?\d+$/.test(raw)) return raw.replace('e', 'E');
  if (raw.length > 70) return `${raw.slice(0, 24)}…${raw.slice(-20)}`;
  const [integer, decimal] = raw.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decimal === undefined ? grouped : `${grouped}.${decimal}`;
}
const NUMBER_TOKEN = /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/g;

export function formatExpressionWithMap(value) {
  const expression = String(value ?? '');
  const separatorPositions = new Set();

  for (const match of expression.matchAll(NUMBER_TOKEN)) {
    const token = match[0];
    const mantissa = token.split(/[eE]/, 1)[0];
    const integerPart = mantissa.split('.', 1)[0];
    for (let offset = integerPart.length - 3; offset > 0; offset -= 3) {
      separatorPositions.add(match.index + offset);
    }
  }

  let formatted = '';
  const rawToDisplay = new Array(expression.length + 1);
  for (let index = 0; index <= expression.length; index += 1) {
    if (separatorPositions.has(index)) formatted += ' ';
    rawToDisplay[index] = formatted.length;
    if (index < expression.length) formatted += expression[index];
  }

  return { formatted, rawToDisplay };
}

export function formatExpression(value) {
  return formatExpressionWithMap(value).formatted;
}

export function expressionDisplayPositionToRaw(value, displayPosition) {
  const expression = String(value ?? '');
  const safePosition = Math.max(0, Math.min(expression.length, Number(displayPosition) || 0));
  return expression.slice(0, safePosition).replace(/\s/g, '').length;
}

export function expressionRawPositionToDisplay(value, rawPosition) {
  const { rawToDisplay } = formatExpressionWithMap(value);
  const safePosition = Math.max(0, Math.min(rawToDisplay.length - 1, Number(rawPosition) || 0));
  return rawToDisplay[safePosition];
}

export function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha desconocida';
  let locale = 'es-CO';
  let timeZone;
  try {
    const language = localStorage.getItem('calculadora-locale') || 'es';
    const locales = { es: 'es-CO', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR' };
    locale = locales[language] || 'es-CO';
    timeZone = localStorage.getItem('calculadora-timezone') || undefined;
  } catch { /* use the browser's default locale and timezone */ }
  const options = { dateStyle: 'medium', timeStyle: 'short', ...(timeZone ? { timeZone } : {}) };
  try { return new Intl.DateTimeFormat(locale, options).format(date); }
  catch { return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date); }
}

export function createId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
