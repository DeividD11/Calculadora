import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthenticationService } from '../../src/services/AuthenticationService.js';
import { ApiService } from '../../src/services/ApiService.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    dump: () => Object.fromEntries(values),
  };
}

test('password login sends rememberMe and persists through ApiService only when explicitly requested', async () => {
  const calls = [];
  const api = {
    request: async (...args) => { calls.push(args); return { user: { id: 'u1' }, session: { accessToken: 'access', refreshToken: 'refresh', refreshExpiresAt: '2030-01-01T00:00:00.000Z' } }; },
    saveSession: (...args) => calls.push(['saveSession', ...args]),
  };
  const service = new AuthenticationService(api);
  const user = await service.login('person@example.com', 'correct-password', { rememberMe: true });
  assert.deepEqual(user, { id: 'u1' });
  assert.deepEqual(calls[0][1], { email: 'person@example.com', password: 'correct-password', rememberMe: true });
  assert.equal(calls[0][2].publicRequest, true);
  assert.deepEqual(calls[1], ['saveSession', { accessToken: 'access', refreshToken: 'refresh', refreshExpiresAt: '2030-01-01T00:00:00.000Z' }, true]);
});

test('passwordless login request and verification use the custom login endpoint', async () => {
  const calls = [];
  const api = {
    request: async (...args) => {
      calls.push(args);
      return args[1].action === 'verify-email-code'
        ? { user: { id: 'u2' }, session: { accessToken: 'a2', refreshToken: 'r2' } }
        : { ok: true, message: 'Si el correo existe, enviaremos un código.' };
    },
    saveSession: (...args) => calls.push(['saveSession', ...args]),
  };
  const service = new AuthenticationService(api);
  const requested = await service.requestLoginCode('person@example.com');
  const user = await service.verifyLoginCode('person@example.com', '123456', { rememberMe: false });
  assert.equal(requested.ok, true);
  assert.equal(calls[0][0], 'login');
  assert.equal(calls[0][1].action, 'request-email-code');
  assert.equal(calls[0][2].publicRequest, true);
  assert.deepEqual(calls[1][1], { action: 'verify-email-code', email: 'person@example.com', code: '123456', rememberMe: false });
  assert.deepEqual(user, { id: 'u2' });
  assert.deepEqual(calls[2], ['saveSession', { accessToken: 'a2', refreshToken: 'r2' }, false]);
});

test('remembered session stores only the refresh token persistently and can restore it after tab storage is gone', () => {
  const oldSessionStorage = globalThis.sessionStorage;
  const oldLocalStorage = globalThis.localStorage;
  globalThis.sessionStorage = createStorage();
  globalThis.localStorage = createStorage();
  try {
    const api = new ApiService();
    api.saveSession({ accessToken: 'access-secret', refreshToken: 'refresh-token-012345678901234567890123456789', refreshExpiresAt: '2030-01-01T00:00:00.000Z' }, true);
    const persistent = globalThis.localStorage.dump()['calculadora-persistent-refresh'];
    assert.ok(persistent);
    assert.equal(persistent.includes('access-secret'), false);
    assert.equal(JSON.parse(persistent).refreshToken, 'refresh-token-012345678901234567890123456789');
    globalThis.sessionStorage.clear();
    api.memorySession = null;
    assert.deepEqual(api.readSession(), { refreshToken: 'refresh-token-012345678901234567890123456789', refreshExpiresAt: '2030-01-01T00:00:00.000Z', rememberMe: true });
    api.clearSession();
    assert.equal(globalThis.localStorage.getItem('calculadora-persistent-refresh'), null);
  } finally {
    if (oldSessionStorage === undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage = oldSessionStorage;
    if (oldLocalStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = oldLocalStorage;
  }
});

 test('unremembered session does not leave refresh tokens in persistent local storage', () => {
  const oldSessionStorage = globalThis.sessionStorage;
  const oldLocalStorage = globalThis.localStorage;
  globalThis.sessionStorage = createStorage();
  globalThis.localStorage = createStorage();
  try {
    const api = new ApiService();
    api.saveSession({ accessToken: 'a', refreshToken: 'r' }, false);
    assert.equal(globalThis.localStorage.getItem('calculadora-persistent-refresh'), null);
    assert.equal(JSON.parse(globalThis.sessionStorage.getItem('calculadora-session')).rememberMe, false);
  } finally {
    if (oldSessionStorage === undefined) delete globalThis.sessionStorage; else globalThis.sessionStorage = oldSessionStorage;
    if (oldLocalStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = oldLocalStorage;
  }
});
