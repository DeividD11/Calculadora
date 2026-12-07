export class AuthenticationService {
  constructor(api) { this.api = api; }
  async register(email, password, displayName = '') {
    const result = await this.api.request('register', { email, password, displayName }, { publicRequest: true, allowRefresh: false });
    if (result.session) this.api.saveSession(result.session);
    return result.user;
  }
  async login(email, password) {
    const result = await this.api.request('login', { email, password }, { publicRequest: true, allowRefresh: false });
    this.api.saveSession(result.session);
    return result.user;
  }
  async restore() {
    const current = this.api.readSession();
    if (!current) return null;
    try {
      const result = await this.api.request('session', { action: 'validate' });
      return result.user;
    } catch {
      this.api.clearSession();
      return null;
    }
  }
  clearSession() { this.api.clearSession(); }
  async logout() {
    try { await this.api.request('logout', {}); } finally { this.api.clearSession(); }
  }
  async requestRecovery(email) {
    return this.api.request('password-recovery', { email }, { publicRequest: true, allowRefresh: false });
  }
  async resetPassword(token, password) {
    return this.api.request('password-reset', { token, password }, { publicRequest: true, allowRefresh: false });
  }
}
