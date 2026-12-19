/**
 * Operaciones de privacidad sobre datos remotos de la cuenta.
 * Toda autorización se resuelve en la Edge Function mediante X-Session-Token.
 */
export class PrivacyDataService {
  constructor(api) { this.api = api; }

  getSummary() {
    return this.api.request('account-security', { action: 'data-summary' });
  }

  exportAccount() {
    return this.api.request('account-security', { action: 'export-data' });
  }

  listFavorites() {
    return this.api.request('account-security', { action: 'list-favorites' });
  }

  deleteHistory() {
    return this.api.request('account-security', { action: 'delete-history' });
  }

  deleteFavorites(ids) {
    return this.api.request('account-security', { action: 'delete-favorites', ids });
  }

  deleteAccount(currentPassword) {
    return this.api.request('account-security', { action: 'delete-account', currentPassword }, { allowRefresh: false });
  }
}
