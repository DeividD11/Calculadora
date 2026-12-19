import test from 'node:test';
import assert from 'node:assert/strict';
import { HistoryModel, normalizeRecordTags } from '../../src/models/HistoryModel.js';

const rows = [
  { id: 'a', name: 'Zeta', expression: '2+2', result: '4', createdAt: '2026-12-10T12:00:00.000Z', mode: 'standard', favorite: true, approximate: false, tags: ['Trabajo'], usageCount: 2 },
  { id: 'b', name: 'Alpha', expression: 'sin(30)', result: '0.5', createdAt: '2026-12-12T12:00:00.000Z', mode: 'scientific', favorite: false, approximate: true, tags: ['Estudios'], usageCount: 8 },
  { id: 'c', name: 'Beta', expression: '3*3', result: '9', createdAt: '2026-12-11T12:00:00.000Z', mode: 'standard', favorite: true, approximate: false, tags: ['Trabajo', 'Finanzas'], usageCount: 5 },
];

test('tag normalization trims, collapses spaces, deduplicates and caps at twelve tags', () => {
  assert.deepEqual(normalizeRecordTags([' Trabajo ', 'Trabajo', '  Finanzas   personales ', '', null]), ['Trabajo', 'Finanzas personales']);
  assert.equal(normalizeRecordTags(Array.from({ length: 20 }, (_, i) => `tag-${i}`)).length, 12);
  assert.deepEqual(normalizeRecordTags('Personal'), []);
});

test('history filters by inclusive date interval, mode, tag, favorite and accuracy together', () => {
  const model = new HistoryModel(rows);
  const filtered = model.search('', 'all', { dateFrom: '2026-12-11', dateTo: '2026-12-12', mode: 'standard', tag: 'Trabajo', favoriteOnly: true, accuracy: 'exact' });
  assert.deepEqual(filtered.map((item) => item.id), ['c']);
});

test('legacy favorite and period filters remain compatible with advanced filtering', () => {
  const model = new HistoryModel(rows);
  assert.deepEqual(model.search('', 'favorites').map((item) => item.id).sort(), ['a', 'c']);
  assert.deepEqual(model.search('sin', 'all', { mode: 'scientific', accuracy: 'approximate' }).map((item) => item.id), ['b']);
});

test('history sorts by date, name and actual usage frequency', () => {
  const model = new HistoryModel(rows);
  assert.deepEqual(model.search('', 'all', { sort: 'newest' }).map((item) => item.id), ['b', 'c', 'a']);
  assert.deepEqual(model.search('', 'all', { sort: 'oldest' }).map((item) => item.id), ['a', 'c', 'b']);
  assert.deepEqual(model.search('', 'all', { sort: 'name' }).map((item) => item.id), ['b', 'c', 'a']);
  assert.deepEqual(model.search('', 'all', { sort: 'usage' }).map((item) => item.id), ['b', 'c', 'a']);
});
