const DB_NAME = 'calculadora-local';
const STORE = 'app-state';
const STATE_KEY = 'primary';

export class LocalRepository {
  constructor() { this.dbPromise = null; }
  async open() {
    if (!('indexedDB' in globalThis)) return null;
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }).catch(() => null);
    }
    return this.dbPromise;
  }
  async load() {
    const db = await this.open();
    if (db) {
      try {
        return await new Promise((resolve, reject) => {
          const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(STATE_KEY);
          request.onsuccess = () => resolve(request.result?.value ?? null);
          request.onerror = () => reject(request.error);
        });
      } catch { /* fallback below */ }
    }
    try { return JSON.parse(localStorage.getItem('calculadora-state') || 'null'); } catch { return null; }
  }
  async save(value) {
    const db = await this.open();
    if (db) {
      try {
        await new Promise((resolve, reject) => {
          const transaction = db.transaction(STORE, 'readwrite');
          transaction.objectStore(STORE).put({ id: STATE_KEY, value });
          transaction.oncomplete = resolve;
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
        });
        return true;
      } catch { /* fallback below */ }
    }
    try { localStorage.setItem('calculadora-state', JSON.stringify(value)); return true; } catch { return false; }
  }
}
