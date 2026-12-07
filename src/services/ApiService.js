import { API_BASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config/supabase.config.js';
const SESSION_KEY = 'calculadora-temporary-session';

export class ApiService {
  constructor() { this.baseUrl = API_BASE_URL; this.refreshing = null; this.memorySession = null; }
  readSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') || this.memorySession; } catch { return this.memorySession; }
  }
  saveSession(session) {
    this.memorySession = session;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* la sesión queda solo en memoria en este navegador */ }
  }
  clearSession() {
    this.memorySession = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /* almacenamiento deshabilitado */ }
  }
  async request(functionName, payload = {}, { method = 'POST', allowRefresh = true, publicRequest = false } = {}) {
    const makeRequest = async (session) => {
      const headers = {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_PUBLISHABLE_KEY,
        'X-Client-Info': 'calculadora-web/1.0'
      };
      if (session?.accessToken) headers['X-Session-Token'] = session.accessToken;
      let response;
      try {
        response = await fetch(`${this.baseUrl}/${functionName}`, {
          method,
          headers,
          body: method === 'GET' ? undefined : JSON.stringify(payload),
          credentials: 'omit',
          cache: 'no-store'
        });
      } catch (cause) {
        const error = new Error('No se pudo conectar con Supabase. Comprueba tu conexión y que el servidor permita el origen desde el que estás abriendo la calculadora.');
        error.code = 'NETWORK_ERROR';
        error.cause = cause;
        throw error;
      }
      let data = {};
      try { data = await response.json(); } catch { data = {}; }
      return { response, data };
    };

    let session = this.readSession();
    let { response, data } = await makeRequest(publicRequest ? null : session);
    if (response.status === 401 && allowRefresh && !publicRequest && session?.refreshToken && !(functionName === 'session' && payload.action === 'refresh')) {
      const refreshed = await this.refreshSession();
      if (refreshed) ({ response, data } = await makeRequest(this.readSession()));
    }
    if (!response.ok) {
      const error = new Error(data.message || 'No se pudo completar la solicitud.');
      error.status = response.status;
      error.code = data.code || 'REQUEST_FAILED';
      throw error;
    }
    return data;
  }
  async refreshSession() {
    if (this.refreshing) return this.refreshing;
    const current = this.readSession();
    if (!current?.refreshToken) return false;
    this.refreshing = (async () => {
      try {
        const data = await this.request('session', { action: 'refresh', refreshToken: current.refreshToken }, { allowRefresh: false, publicRequest: true });
        this.saveSession(data.session);
        return true;
      } catch { this.clearSession(); return false; }
      finally { this.refreshing = null; }
    })();
    return this.refreshing;
  }
}
