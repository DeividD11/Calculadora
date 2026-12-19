export class ProfileService {
  constructor(api) { this.api = api; }

  async getProfile() {
    const result = await this.api.request('profile', { action: 'get' });
    return result.user;
  }

  async updateProfile(profile) {
    const result = await this.api.request('profile', { action: 'update', ...profile });
    return result.user;
  }

  async updateNotifications(preferences) {
    const result = await this.api.request('profile', { action: 'notifications-update', preferences });
    return result.preferences;
  }

  async requestPhoneVerification() {
    return this.api.request('profile', { action: 'phone-verification-request' });
  }

  async uploadAvatar(file) {
    if (!(file instanceof Blob)) throw new TypeError('Selecciona una imagen válida.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('La foto debe estar en formato JPEG, PNG o WebP.');
    }
    if (file.size < 1 || file.size > 1_400_000) {
      throw new Error('La foto no puede superar 1,4 MB.');
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
    }
    const result = await this.api.request('profile', {
      action: 'avatar-upload', mimeType: file.type, data: btoa(binary),
    });
    return result.user;
  }

  async deleteAvatar() {
    const result = await this.api.request('profile', { action: 'avatar-delete' });
    return result.user;
  }
}
