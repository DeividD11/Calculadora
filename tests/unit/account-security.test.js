import test from 'node:test';
import assert from 'node:assert/strict';
import { AccountSecurityService } from '../../src/services/AccountSecurityService.js';

 test('account security service sends authenticated password and email change requests', async () => {
  const calls = [];
  const api = { request: async (...args) => { calls.push(args); return { ok: true, message: 'accepted' }; } };
  const service = new AccountSecurityService(api);
  await service.changePassword('current-password', 'new-password-123');
  await service.requestEmailChange('new@example.com', 'current-password');
  const response = await service.confirmEmailChange('a'.repeat(43));

  assert.deepEqual(calls.map(call => call[0]), ['account-security', 'account-security', 'account-security']);
  assert.deepEqual(calls.map(call => call[1].action), ['change-password', 'request-email-change', 'confirm-email-change']);
  assert.deepEqual(calls[0][1], { action: 'change-password', currentPassword: 'current-password', newPassword: 'new-password-123' });
  assert.deepEqual(calls[1][1], { action: 'request-email-change', newEmail: 'new@example.com', currentPassword: 'current-password' });
  assert.equal(calls[2][2].publicRequest, true);
  assert.equal(calls[2][2].allowRefresh, false);
  assert.equal(response.ok, true);
});
