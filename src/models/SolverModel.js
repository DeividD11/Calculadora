export class SolverModel {
  constructor() {
    this.mode = 'steps';
    this.result = null;
    this.error = null;
  }

  setMode(mode) {
    if (!['steps', 'equation', 'system'].includes(mode)) return false;
    this.mode = mode;
    return true;
  }

  setResult(result) {
    this.result = result;
    this.error = null;
    return result;
  }

  setError(error) {
    this.result = null;
    this.error = error;
  }

  clear() {
    this.result = null;
    this.error = null;
  }
}
