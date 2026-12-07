import test from 'node:test';
import assert from 'node:assert/strict';
import { ProfileService } from '../../src/services/ProfileService.js';
import { UserModel } from '../../src/models/UserModel.js';

test('account label follows username, display name, then email', () => {
  const user = new UserModel({ id: '1', email: 'person@example.com', displayName: 'Nombre', username: 'persona', avatarUrl: '' });
  assert.equal(user.label, 'persona');
  user.set({ id: '1', email: 'person@example.com', displayName: 'Nombre', username: '', avatarUrl: '' });
  assert.equal(user.label, 'Nombre');
  user.set({ id: '1', email: 'person@example.com', displayName: '', username: '', avatarUrl: '' });
  assert.equal(user.label, 'person@example.com');
  user.set(null);
  assert.equal(user.label, 'Modo invitado');
});

test('profile service sends metadata operations through the authenticated profile endpoint', async () => {
  const calls = [];
  const api = { request: async (...args) => { calls.push(args); return { user: { id: 'u1', email: 'a@example.com', displayName: 'A', username: 'a_user', avatarUrl: '' } }; } };
  const service = new ProfileService(api);
  const loaded = await service.getProfile();
  const updated = await service.updateProfile({ displayName: 'A', username: 'a_user' });
  await service.deleteAvatar();
  assert.equal(loaded.username, 'a_user');
  assert.equal(updated.displayName, 'A');
  assert.deepEqual(calls.map(call => call[1].action), ['get', 'update', 'avatar-delete']);
});

test('avatar uploads are type-checked and encoded for the authenticated Edge Function', async () => {
  let received;
  const api = { request: async (name, payload) => { received = { name, payload }; return { user: { id: 'u1', avatarUrl: 'https://example.test/signed' } }; } };
  const service = new ProfileService(api);
  const jpeg = new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0x00])], { type: 'image/jpeg' });
  const user = await service.uploadAvatar(jpeg);
  assert.equal(received.name, 'profile');
  assert.equal(received.payload.action, 'avatar-upload');
  assert.equal(received.payload.mimeType, 'image/jpeg');
  assert.equal(atob(received.payload.data).length, 4);
  assert.equal(user.avatarUrl, 'https://example.test/signed');
  await assert.rejects(service.uploadAvatar(new Blob(['not-an-image'], { type: 'image/svg+xml' })), /JPEG, PNG o WebP/);
});
