export class AccountSecurityService {
  constructor(api) { this.api = api; }

  async changePassword(currentPassword, newPassword) {
    return this.api.request('account-security', {
      action: 'change-password',
      currentPassword,
      newPassword,
    });
  }

  async requestEmailChange(newEmail, currentPassword) {
    return this.api.request('account-security', {
      action: 'request-email-change',
      newEmail,
      currentPassword,
    });
  }

  async confirmEmailChange(token) {
    return this.api.request('account-security', {
      action: 'confirm-email-change',
      token,
    }, { publicRequest: true, allowRefresh: false });
  }
}
