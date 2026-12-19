export class AccountSecurityService {
  constructor(api) { this.api = api; }

  async changePassword(currentPassword, newPassword) {
    return this.api.request('account-security', { action: 'change-password', currentPassword, newPassword });
  }

  async requestEmailChange(newEmail, currentPassword) {
    return this.api.request('account-security', { action: 'request-email-change', newEmail, currentPassword });
  }

  async confirmEmailChange(token) {
    return this.api.request('account-security', { action: 'confirm-email-change', token }, { publicRequest: true, allowRefresh: false });
  }

  async listSessions() {
    return this.api.request('account-security', { action: 'list-sessions' });
  }

  async revokeSession(sessionId) {
    return this.api.request('account-security', { action: 'revoke-session', sessionId });
  }

  async revokeOtherSessions() {
    return this.api.request('account-security', { action: 'revoke-other-sessions' });
  }

  async getTotpStatus() {
    return this.api.request('account-security', { action: 'totp-status' });
  }

  async beginTotpSetup(currentPassword) {
    return this.api.request('account-security', { action: 'totp-begin', currentPassword });
  }

  async confirmTotpSetup(code) {
    return this.api.request('account-security', { action: 'totp-confirm', code });
  }

  async disableTotp(currentPassword, code) {
    return this.api.request('account-security', { action: 'totp-disable', currentPassword, code });
  }
}
