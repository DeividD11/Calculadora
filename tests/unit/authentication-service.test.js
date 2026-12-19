import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthenticationService } from '../../src/services/AuthenticationService.js';

test('el registro envía nombre, versiones legales, aceptación y honeypot al endpoint personalizado', async () => {
  const calls = [];
  const api = {
    request: async (...args) => { calls.push(args); return { user: { id: 'user-1' }, session: { accessToken: 'session' } }; },
    saveSession: (session) => calls.push(['saveSession', session]),
  };
  const service = new AuthenticationService(api);
  const consent = {
    termsAccepted: true,
    termsVersion: '2026-12-14',
    privacyPolicyVersion: '2026-12-14',
    website: '',
  };
  const user = await service.register('person@example.com', 'SecurePass123!', 'Nombre Completo', consent);
  assert.deepEqual(user, { id: 'user-1' });
  assert.equal(calls[0][0], 'register');
  assert.deepEqual(calls[0][1], {
    email: 'person@example.com', password: 'SecurePass123!', displayName: 'Nombre Completo', ...consent,
  });
  assert.equal(calls[0][2].publicRequest, true);
  assert.equal(calls[0][2].allowRefresh, false);
  assert.deepEqual(calls[1], ['saveSession', { accessToken: 'session' }]);
});
