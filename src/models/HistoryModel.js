export class HistoryModel {
  constructor(entries = []) { this.entries = Array.isArray(entries) ? entries : []; }
  add(record) {
    this.entries = [record, ...this.entries.filter((item) => item.id !== record.id)].slice(0, 500);
    return this.entries;
  }
  remove(id) { this.entries = this.entries.filter((item) => item.id !== id); }
  toggleFavorite(id) {
    this.entries = this.entries.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item);
  }
  clear() { this.entries = []; }
  find(id) { return this.entries.find((item) => item.id === id); }
  search(query = '', filter = 'all') {
    const normalized = query.trim().toLowerCase();
    const today = new Date().toDateString();
    return this.entries.filter((item) => {
      const matchesQuery = !normalized || `${item.expression} ${item.result}`.toLowerCase().includes(normalized);
      const date = new Date(item.createdAt);
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const matchesFilter = filter === 'all' || (filter === 'favorites' && item.favorite) || (filter === 'today' && date.toDateString() === today) || (filter === 'week' && date.getTime() >= weekAgo);
      return matchesQuery && matchesFilter;
    });
  }
}
