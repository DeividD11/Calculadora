const TABS = new Set(['descriptive', 'frequency', 'regression', 'comparison']);

export class StatisticsModel {
  constructor() {
    this.activeTab = 'descriptive';
    this.values = '';
    this.compareValues = '';
    this.xValues = '';
    this.yValues = '';
    this.varianceMode = 'sample';
    this.binCount = '';
    this.result = null;
  }

  setTab(tab) {
    if (!TABS.has(tab)) return false;
    this.activeTab = tab;
    this.result = null;
    return true;
  }

  update(patch = {}) {
    for (const field of ['values', 'compareValues', 'xValues', 'yValues']) {
      if (field in patch) this[field] = String(patch[field] ?? '').slice(0, 100_000);
    }
    if ('varianceMode' in patch && ['sample', 'population'].includes(patch.varianceMode)) this.varianceMode = patch.varianceMode;
    if ('binCount' in patch) this.binCount = String(patch.binCount ?? '').slice(0, 2);
    return this;
  }

  config() {
    return {
      activeTab: this.activeTab, values: this.values, compareValues: this.compareValues,
      xValues: this.xValues, yValues: this.yValues, varianceMode: this.varianceMode, binCount: this.binCount,
    };
  }

  load(config = {}) {
    this.activeTab = TABS.has(config.activeTab) ? config.activeTab : 'descriptive';
    this.update(config);
    this.result = null;
    return this.config();
  }
}
