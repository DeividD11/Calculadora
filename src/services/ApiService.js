import { API_BASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config/supabase.config.js';

const SESSION_KEY = 'calculadora-session';
const LEGACY_SESSION_KEY = 'calculadora-temporary-session';
const PERSISTENT_REFRESH_KEY = 'calculadora-persistent-refresh';
const SESSION_REFRESH_LOCK = 'calculadora-session-refresh';
const ACCESS_REFRESH_WINDOW_MS = 60_000;
const SESSION_AUTH_CODES = new Set(['UNAUTHENTICATED', 'SESSION_INVALID', 'SESSION_EXPIRED', 'SESSION_REVOKED']);
const INVALID_REFRESH_CODES = new Set(['REFRESH_INVALID', 'REFRESH_REUSED', 'SESSION_INVALID', 'SESSION_REVOKED']);

function createSessionExpiredError() {
  const error = new Error('Tu sesión ha caducado. Inicia sesión de nuevo para continuar.');
  error.status = 401;
  error.code = 'SESSION_EXPIRED';
  return error;
}

export class ApiService {
  constructor() {
    this.baseUrl = API_BASE_URL;
    this.refreshing = null;
    this.memorySession = null;
    this.sessionChannel = null;
    this.initializeSessionChannel();
  }

  initializeSessionChannel() {
    // Sincroniza la rotación de tokens entre pestañas sin persistir tokens temporales.
    if (typeof window === 'undefined' || typeof globalThis.BroadcastChannel !== 'function') return;
    try {
      this.sessionChannel = new globalThis.BroadcastChannel('calculadora-session-refresh');
      this.sessionChannel.addEventListener('message', (event) => {
        const message = event?.data;
        if (message?.type !== 'session-refreshed' || !message.session?.accessToken || !message.session?.refreshToken) return;
        const current = this.readSession();
        if (!current) return;
        const sameSession = current.refreshToken === message.previousRefreshToken
          || (message.previousAccessToken && current.accessToken === message.previousAccessToken);
        if (sameSession) this.saveSession(message.session, message.rememberMe === true);
      });
    } catch {
      this.sessionChannel = null;
    }
  }

  publishSessionRefresh(previousSession, nextSession, rememberMe) {
    try {
      this.sessionChannel?.postMessage({
        type: 'session-refreshed',
        previousRefreshToken: previousSession?.refreshToken || null,
        previousAccessToken: previousSession?.accessToken || null,
        session: nextSession,
        rememberMe: rememberMe === true,
      });
    } catch { /* La sincronización entre pestañas es una mejora; no bloquea la sesión actual. */ }
  }

  readSession() {
    let temporary = null;
    try {
      temporary = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (!temporary) {
        const legacy = JSON.parse(sessionStorage.getItem(LEGACY_SESSION_KEY) || 'null');
        if (legacy && typeof legacy === 'object') {
          temporary = { ...legacy, rememberMe: false };
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(temporary));
          sessionStorage.removeItem(LEGACY_SESSION_KEY);
        }
      }
    } catch { /* continúa con memoria o con la sesión persistente */ }

    if (temporary && typeof temporary === 'object') {
      if (temporary.rememberMe === true) {
        try {
          const persistent = JSON.parse(localStorage.getItem(PERSISTENT_REFRESH_KEY) || 'null');
          if (persistent?.rememberMe === true && typeof persistent.refreshToken === 'string'
            && persistent.refreshToken.length >= 32 && Date.parse(persistent.refreshExpiresAt) > Date.now()) {
            return { ...temporary, refreshToken: persistent.refreshToken, refreshExpiresAt: persistent.refreshExpiresAt };
          }
        } catch { /* utiliza la sesión de la pestaña como respaldo */ }
      }
      return temporary;
    }

    if (this.memorySession) return this.memorySession;
    try {
      const persistent = JSON.parse(localStorage.getItem(PERSISTENT_REFRESH_KEY) || 'null');
      if (persistent?.rememberMe === true && typeof persistent.refreshToken === 'string'
        && persistent.refreshToken.length >= 32 && Date.parse(persistent.refreshExpiresAt) > Date.now()) {
        return { refreshToken: persistent.refreshToken, refreshExpiresAt: persistent.refreshExpiresAt, rememberMe: true };
      }
      if (persistent) localStorage.removeItem(PERSISTENT_REFRESH_KEY);
    } catch { /* el almacenamiento puede estar deshabilitado */ }
    return null;
  }

  saveSession(session, rememberMe = Boolean(session?.rememberMe)) {
    const normalized = { ...session, rememberMe: Boolean(rememberMe) };
    this.memorySession = normalized;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(normalized)); } catch { /* la sesión queda solo en memoria */ }
    try {
      if (normalized.rememberMe && normalized.refreshToken) {
        localStorage.setItem(PERSISTENT_REFRESH_KEY, JSON.stringify({
          refreshToken: normalized.refreshToken,
          refreshExpiresAt: normalized.refreshExpiresAt,
          rememberMe: true,
        }));
      } else localStorage.removeItem(PERSISTENT_REFRESH_KEY);
    } catch { /* no se pierde la sesión activa: permanece en memoria/sessionStorage */ }
  }

  clearSession() {
    this.memorySession = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /* almacenamiento deshabilitado */ }
    try { localStorage.removeItem(PERSISTENT_REFRESH_KEY); } catch { /* almacenamiento deshabilitado */ }
  }

  refreshTokenExpired(session) {
    const expiry = Date.parse(session?.refreshExpiresAt || '');
    return Number.isFinite(expiry) && expiry <= Date.now();
  }

  shouldRefreshBeforeRequest(session) {
    if (!session?.refreshToken) return false;
    if (!session.accessToken) return true;
    if (typeof session.expiresAt !== 'string' || !session.expiresAt) return false;
    const expiry = Date.parse(session.expiresAt);
    return !Number.isFinite(expiry) || expiry <= Date.now() + ACCESS_REFRESH_WINDOW_MS;
  }

  async request(functionName, payload = {}, { method = 'POST', allowRefresh = true, publicRequest = false } = {}) {
    const makeRequest = async (session) => {
      const headers = {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'X-Client-Info': 'calculadora-web/1.0',
      };
      if (session?.accessToken) headers['X-Session-Token'] = session.accessToken;
      let response;
      try {
        response = await fetch(`${this.baseUrl}/${functionName}`, {
          method,
          headers,
          body: method === 'GET' ? undefined : JSON.stringify(payload),
          credentials: 'omit',
          cache: 'no-store',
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

    let session = publicRequest ? null : this.readSession();

    // Las sesiones recordadas comienzan con solo refreshToken. Renovar primero evita
    // enviar una llamada protegida sin X-Session-Token y generar un 401 innecesario.
    if (!publicRequest && allowRefresh && session?.refreshToken && this.shouldRefreshBeforeRequest(session)) {
      if (this.refreshTokenExpired(session)) {
        this.clearSession();
        throw createSessionExpiredError();
      }
      const refreshed = await this.refreshSession({ failedSession: session });
      if (!refreshed) throw createSessionExpiredError();
      session = this.readSession();
      if (!session?.accessToken) throw createSessionExpiredError();
    }

    let { response, data } = await makeRequest(publicRequest ? null : session);
    if (response.status === 401 && allowRefresh && !publicRequest
      && session?.refreshToken && SESSION_AUTH_CODES.has(data.code)
      && !(functionName === 'session' && payload.action === 'refresh')) {
      const refreshed = await this.refreshSession({ failedSession: session });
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

  async refreshSession({ failedSession = null } = {}) {
    if (this.refreshing) return this.refreshing;

    const performRefresh = async () => {
      const current = this.readSession();
      if (!current?.refreshToken) return false;

      // Otra pestaña pudo completar la rotación mientras esta esperaba el bloqueo.
      if (failedSession?.accessToken && current.accessToken
        && current.accessToken !== failedSession.accessToken
        && !this.shouldRefreshBeforeRequest(current)) return true;

      if (this.refreshTokenExpired(current)) {
        if (this.readSession()?.refreshToken === current.refreshToken) this.clearSession();
        return false;
      }

      const requestRefresh = (refreshToken) => this.request(
        'session',
        { action: 'refresh', refreshToken },
        { allowRefresh: false, publicRequest: true },
      );

      const commitRefresh = (data, previousSession) => {
        this.saveSession(data.session, previousSession.rememberMe === true);
        this.publishSessionRefresh(previousSession, data.session, previousSession.rememberMe === true);
        return true;
      };

      let usedRefreshToken = current.refreshToken;
      try {
        const data = await requestRefresh(usedRefreshToken);
        return commitRefresh(data, current);
      } catch (error) {
        const latest = this.readSession();
        if (latest?.accessToken && failedSession?.accessToken
          && latest.accessToken !== failedSession.accessToken
          && !this.shouldRefreshBeforeRequest(latest)) return true;

        // En sesiones recordadas el refresh token se comparte entre pestañas. Si otra
        // pestaña lo rotó mientras esta llamada estaba en vuelo, reintentar con el nuevo.
        if (latest?.refreshToken && latest.refreshToken !== usedRefreshToken) {
          if (this.refreshTokenExpired(latest)) {
            if (this.readSession()?.refreshToken === latest.refreshToken) this.clearSession();
            return false;
          }
          usedRefreshToken = latest.refreshToken;
          try {
            const retryData = await requestRefresh(usedRefreshToken);
            return commitRefresh(retryData, latest);
          } catch (retryError) {
            const afterRetry = this.readSession();
            if (afterRetry?.accessToken && afterRetry.accessToken !== current.accessToken
              && !this.shouldRefreshBeforeRequest(afterRetry)) return true;
            if (INVALID_REFRESH_CODES.has(retryError.code) && afterRetry?.refreshToken === usedRefreshToken) {
              this.clearSession();
              return false;
            }
            throw retryError;
          }
        }

        if (INVALID_REFRESH_CODES.has(error.code) && latest?.refreshToken === usedRefreshToken) {
          this.clearSession();
          return false;
        }
        throw error;
      }
    };

    const locks = globalThis.navigator?.locks;
    const operation = locks?.request
      ? locks.request(SESSION_REFRESH_LOCK, { mode: 'exclusive' }, performRefresh)
      : performRefresh();
    this.refreshing = Promise.resolve(operation).finally(() => { this.refreshing = null; });
    return this.refreshing;
  }
}
