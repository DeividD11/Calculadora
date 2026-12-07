const DEFAULTS = Object.freeze({ theme: 'system', precision: 12, angleMode: 'DEG', defaultMode: 'standard', numberFormat: 'auto', syncEnabled: false });
export class PreferencesModel {
  constructor(value = {}) { this.value = { ...DEFAULTS, ...(value || {}) }; }
  update(patch) { this.value = { ...this.value, ...patch }; return this.value; }
  get() { return { ...this.value }; }
  static defaults() { return { ...DEFAULTS }; }
}
