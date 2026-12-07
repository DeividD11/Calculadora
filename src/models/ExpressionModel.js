export class ExpressionModel {
  constructor(value = '') { this.value = value; }
  set(value) { this.value = String(value ?? '').slice(0, 512); return this.value; }
  insert(text, start = this.value.length, end = start) {
    const before = this.value.slice(0, start);
    const after = this.value.slice(end);
    this.value = `${before}${text}${after}`.slice(0, 512);
    return before.length + String(text).length;
  }
  backspace(start = this.value.length, end = start) {
    if (start !== end) { this.value = this.value.slice(0, start) + this.value.slice(end); return Math.max(0, start); }
    if (start <= 0) return 0;
    this.value = this.value.slice(0, start - 1) + this.value.slice(start);
    return start - 1;
  }
  clear() { this.value = ''; }
}
