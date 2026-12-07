export class CloudSyncService {
  constructor(api) { this.api = api; }
  async fetchAll() { return this.api.request('cloud-data', { action: 'fetch' }); }
  async syncAll({ history, favorites, preferences, mode = 'merge', deletedHistoryIds = [], deletedFavoriteIds = [] }) {
    return this.api.request('cloud-data', { action: 'sync', history, favorites, preferences, mode, deletedHistoryIds, deletedFavoriteIds });
  }
  async updatePreferences(preferences) { return this.api.request('cloud-data', { action: 'preferences', preferences }); }
}
