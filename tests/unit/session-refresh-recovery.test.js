import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiService } from '../../src/services/ApiService.js';

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(String(key), String(value)); }
  removeItem(key) { this.values.delete(String(key)); }
  clear() { this.values.clear(); }
}

async function withBrowserStorage(run) {
  const previous = {
    fetch: globalThis.fetch,
    sessionStorage: globalThis.sessionStorage,
    localStorage: globalThis.localStorage,
  };
  globalThis.sessionStorage = new MemoryStorage();
  globalThis.localStorage = new MemoryStorage();
  try { await run({ sessionStorage: globalThis.sessionStorage, localStorage: globalThis.localStorage }); }
  finally {
    globalThis.fetch = previous.fetch;
    if (previous.sessionStorage === undefined) delete globalThis.sessionStorage;
    else globalThis.sessionStorage = previous.sessionStorage;
    if (previous.localStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous.localStorage;
  }
}

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

function future(minutes) { return new Date(Date.now() + minutes * 60_000).toISOString(); }

const refreshSession = {
  accessToken: 'new-access-token-value-0123456789abcdef',
  refreshToken: 'new-refresh-token-value-0123456789abcdef',
  expiresAt: future(15),
  refreshExpiresAt: future(24 * 60),
  rememberMe: false,
};

test('restaura sesión recordada antes de llamar a un endpoint privado y evita el 401 inicial', async () => {
  await withBrowserStorage(async ({ localStorage }) => {
    localStorage.setItem('calculadora-persistent-refresh', JSON.stringify({
      refreshToken: 'persistent-refresh-token-0123456789abcdef',
      refreshExpiresAt: future(24 * 60),
      rememberMe: true,
    }));
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      if (url.endsWith('/session')) return response({ session: { ...refreshSession, rememberMe: true } });
      return response({ ok: true });
    };

    const api = new ApiService();
    const result = await api.request('cloud-data', { action: 'load' });
    assert.deepEqual(result, { ok: true });
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/session$/);
    assert.equal(JSON.parse(calls[0].options.body).action, 'refresh');
    assert.equal(calls[0].options.headers['X-Session-Token'], undefined);
    assert.match(calls[1].url, /\/cloud-data$/);
    assert.equal(calls[1].options.headers['X-Session-Token'], refreshSession.accessToken);
  });
});

test('renueva proactivamente un access token próximo a expirar', async () => {
  await withBrowserStorage(async ({ sessionStorage }) => {
    sessionStorage.setItem('calculadora-session', JSON.stringify({
      accessToken: 'expiring-access-token-0123456789abcdef',
      refreshToken: 'valid-refresh-token-0123456789abcdef',
      expiresAt: future(0.25),
      refreshExpiresAt: future(24 * 60),
      rememberMe: false,
    }));
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      return url.endsWith('/session') ? response({ session: refreshSession }) : response({ ok: true });
    };

    const api = new ApiService();
    await api.request('cloud-data', { action: 'load' });
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/session$/);
    assert.equal(calls[1].options.headers['X-Session-Token'], refreshSession.accessToken);
  });
});

test('no renueva una sesión con access token vigente', async () => {
  await withBrowserStorage(async ({ sessionStorage }) => {
    sessionStorage.setItem('calculadora-session', JSON.stringify({
      accessToken: 'active-access-token-0123456789abcdef',
      refreshToken: 'active-refresh-token-0123456789abcdef',
      expiresAt: future(10),
      refreshExpiresAt: future(24 * 60),
      rememberMe: false,
    }));
    const calls = [];
    globalThis.fetch = async (url, options) => { calls.push({ url, options }); return response({ ok: true }); };

    const api = new ApiService();
    await api.request('cloud-data', { action: 'load' });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/cloud-data$/);
    assert.equal(calls[0].options.headers['X-Session-Token'], 'active-access-token-0123456789abcdef');
  });
});

test('un refresh token expirado se elimina localmente sin llamar al endpoint de sesión', async () => {
  await withBrowserStorage(async ({ sessionStorage, localStorage }) => {
    sessionStorage.setItem('calculadora-session', JSON.stringify({
      refreshToken: 'expired-refresh-token-0123456789abcdef',
      refreshExpiresAt: new Date(Date.now() - 60_000).toISOString(),
      rememberMe: false,
    }));
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; return response({ ok: true }); };

    const api = new ApiService();
    await assert.rejects(api.request('cloud-data', { action: 'load' }), (error) => {
      assert.equal(error.code, 'SESSION_EXPIRED');
      assert.equal(error.status, 401);
      return true;
    });
    assert.equal(calls, 0);
    assert.equal(sessionStorage.getItem('calculadora-session'), null);
    assert.equal(localStorage.getItem('calculadora-persistent-refresh'), null);
  });
});

test('un 401 de contraseña incorrecta no dispara una renovación de sesión', async () => {
  await withBrowserStorage(async ({ sessionStorage }) => {
    sessionStorage.setItem('calculadora-session', JSON.stringify({
      accessToken: 'active-access-token-0123456789abcdef',
      refreshToken: 'active-refresh-token-0123456789abcdef',
      expiresAt: future(10),
      refreshExpiresAt: future(24 * 60),
      rememberMe: false,
    }));
    const calls = [];
    globalThis.fetch = async (url) => {
      calls.push(url);
      return response({ code: 'CURRENT_PASSWORD_INVALID', message: 'La contraseña actual no es correcta.' }, 401);
    };

    const api = new ApiService();
    await assert.rejects(api.request('profile', { action: 'change-password' }), (error) => {
      assert.equal(error.code, 'CURRENT_PASSWORD_INVALID');
      return true;
    });
    assert.equal(calls.length, 1);
    assert.match(calls[0], /\/profile$/);
  });
});
