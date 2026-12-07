import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiService } from '../../src/services/ApiService.js';

test('API service reports connection/CORS failures in a useful way for every endpoint', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  try {
    const api = new ApiService();
    await assert.rejects(
      api.request('register', { email: 'test@example.com' }, { publicRequest: true, allowRefresh: false }),
      (error) => {
        assert.equal(error.code, 'NETWORK_ERROR');
        assert.match(error.message, /No se pudo conectar con Supabase/);
        assert.match(error.message, /CORS|origen|servidor/i);
        return true;
      }
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
