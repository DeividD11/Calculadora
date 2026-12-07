import { ExpressionModel } from './ExpressionModel.js';

export class CalculatorModel {
  constructor(preferences = {}) {
    this.expression = new ExpressionModel();
    this.result = null;
    this.error = null;
    this.hasResult = false;
    this.angleMode = preferences.angleMode || 'DEG';
    this.mode = preferences.defaultMode || 'standard';
    this.precision = Number(preferences.precision || 12);
    this.memory = null;
    this.lastResultCanonical = null;
  }
  setExpression(value) { this.expression.set(value); this.hasResult = false; this.error = null; }
  insert(value, start, end) { return this.expression.insert(value, start, end); }
  backspace(start, end) { this.hasResult = false; return this.expression.backspace(start, end); }
  clear() { this.expression.clear(); this.result = null; this.error = null; this.hasResult = false; this.lastResultCanonical = null; }
}
