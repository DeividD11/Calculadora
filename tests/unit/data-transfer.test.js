import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTransferService } from '../../src/services/DataTransferService.js';

const service = new DataTransferService();
const ids = {
  history: '11111111-1111-4111-8111-111111111111',
  favorite: '22222222-2222-4222-8222-222222222222',
  collection: '33333333-3333-4333-8333-333333333333',
  project: '44444444-4444-4444-8444-444444444444',
  section: '55555555-5555-4555-8555-555555555555',
  entry: '66666666-6666-4666-8666-666666666666',
  source: '77777777-7777-4777-8777-777777777777',
  scenario: '88888888-8888-4888-8888-888888888888',
  graph: '99999999-9999-4999-8999-999999999999',
  analysis: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  template: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
};
const history = [{ id: ids.history, expression: '12 × 8', result: '96', mode: 'standard', angleMode: null, approximate: false, recordType: 'calculation', tags: ['Trabajo'], usageCount: 3, createdAt: '2026-12-12T10:00:00.000Z', lastUsedAt: '2026-12-12T11:00:00.000Z' }];
const favorites = [{ id: ids.favorite, name: 'Área', expression: '8 × 5', result: '40', description: 'Área de referencia', mode: 'standard', angleMode: null, approximate: false, recordType: 'calculation', tags: ['Estudios'], usageCount: 2, createdAt: '2026-12-11T10:00:00.000Z' }];
const projects = [{ id: ids.project, name: 'Remodelación', description: 'Cálculos', kind: 'project', originTemplateId: null,
  sections: [{ id: ids.section, name: 'Medidas', entries: [{ id: ids.entry, kind: 'calculation', title: 'Superficie', description: 'Piso', note: 'Medido', recordId: ids.source,
    sourceRecord: { id: ids.source, expression: '4 × 3', result: '12', mode: 'standard', angleMode: null, approximate: false }, amount: 12, unit: 'm²', includeInSummary: true, createdAt: '2026-12-12T10:00:00.000Z' }] }],
  scenarios: [{ id: ids.scenario, name: 'Base', total: 120, unit: 'USD', note: 'Estimación', createdAt: '2026-12-12T10:00:00.000Z' }], createdAt: '2026-12-12T09:00:00.000Z', updatedAt: '2026-12-12T09:00:00.000Z' }];
const collections = [{ id: ids.collection, name: 'Fórmulas escolares', description: 'Colección personal', color: '#2563eb', favoriteIds: [ids.favorite], createdAt: '2026-12-12T09:00:00.000Z', updatedAt: '2026-12-12T09:00:00.000Z' }];
const graphs = [{ id: ids.graph, name: 'Parábola', description: '', functions: [{ id: 'f', label: 'f(x)', expression: 'x^2', visible: true }, { id: 'g', label: 'g(x)', expression: '', visible: false }, { id: 'h', label: 'h(x)', expression: '', visible: false }], viewport: { xMin: -5, xMax: 5, yMin: -2, yMax: 25, autoY: false }, angleMode: 'DEG', createdAt: '2026-12-12T09:00:00.000Z', updatedAt: '2026-12-12T09:00:00.000Z' }];
const analyses = [{ id: ids.analysis, name: 'Muestra', description: '', analysisType: 'descriptive', datasets: { values: [1, 2, 3] }, options: { varianceMode: 'sample', binCount: '' }, createdAt: '2026-12-12T09:00:00.000Z', updatedAt: '2026-12-12T09:00:00.000Z' }];
const templates = [{ id: ids.template, name: 'Distancia', description: '', category: 'General', expression: 'velocidad × tiempo', resultUnit: 'm', variables: [{ id: 'velocidad', label: 'Velocidad', required: true, defaultValue: '2' }, { id: 'tiempo', label: 'Tiempo', required: true, defaultValue: '3' }], angleMode: 'DEG', isFavorite: true, createdAt: '2026-12-12T09:00:00.000Z', updatedAt: '2026-12-12T09:00:00.000Z' }];
const data = { history, favorites, favoriteCollections: collections, projects, graphs, savedAnalyses: analyses, templates,
  preferences: { theme: 'dark', precision: 15, angleMode: 'RAD', defaultMode: 'scientific', numberFormat: 'plain', syncEnabled: true, accessToken: 'must-not-export' } };

async function blobText(blob) { return await blob.text(); }

test('JSON complete backup preserves restore data and excludes credentials and sync decisions', () => {
  const backup = service.createBackup('all', data, {});
  assert.equal(backup.format, 'calculadora-data-backup');
  assert.equal(backup.schemaVersion, 1);
  assert.equal(backup.contents.history.length, 1);
  assert.equal(backup.contents.projects[0].sections[0].entries[0].sourceRecord.expression, '4 × 3');
  assert.equal(backup.contents.favoriteCollections[0].favoriteIds[0], ids.favorite);
  assert.deepEqual(backup.contents.preferences, { theme: 'dark', precision: 15, angleMode: 'RAD', defaultMode: 'scientific', numberFormat: 'plain' });
  const serialized = JSON.stringify(backup);
  assert.doesNotMatch(serialized, /accessToken|syncEnabled|password|sessionToken/i);
});

test('JSON round-trip validates and restores history, favorites, collections, templates, projects, graphs and analyses', () => {
  const backup = service.createBackup('all', data, { includeDates: true, includeDescriptions: true });
  const parsed = service.parseImport(JSON.stringify(backup), 'backup.json');
  assert.equal(parsed.contents.history[0].tags[0], 'Trabajo');
  assert.equal(parsed.contents.favorites[0].description, 'Área de referencia');
  assert.equal(parsed.contents.favoriteCollections[0].favoriteIds[0], ids.favorite);
  assert.equal(parsed.contents.projects[0].sections[0].entries[0].sourceRecord.expression, '4 × 3');
  assert.equal(parsed.contents.graphs[0].functions[0].expression, 'x^2');
  assert.deepEqual(parsed.contents.savedAnalyses[0].datasets.values, [1, 2, 3]);
  assert.equal(parsed.contents.templates[0].expression, 'velocidad × tiempo');
});

test('JSON options may omit dates and descriptions, but never strip expressions required for restore', () => {
  const backup = service.createBackup('all', data, { includeDates: false, includeExpressions: false, includeDescriptions: false });
  assert.equal(backup.contents.history[0].expression, '12 × 8');
  assert.equal(backup.contents.projects[0].sections[0].entries[0].sourceRecord.expression, '4 × 3');
  assert.equal('createdAt' in backup.contents.history[0], false);
  assert.equal('description' in backup.contents.projects[0], false);
});

test('collection export contains only the selected collection and its favorites', () => {
  const backup = service.createBackup('collection', data, {}, { targetId: ids.collection });
  assert.equal(backup.contents.favoriteCollections.length, 1);
  assert.equal(backup.contents.favorites.length, 1);
  assert.equal(backup.contents.favorites[0].id, ids.favorite);
  assert.equal('history' in backup.contents, false);
});

test('project export is scoped to one project and includes section snapshots and scenarios', () => {
  const backup = service.createBackup('project', data, {}, { targetId: ids.project });
  assert.equal(backup.contents.projects.length, 1);
  assert.equal(backup.contents.projects[0].name, 'Remodelación');
  assert.equal(backup.contents.projects[0].scenarios[0].total, 120);
  assert.equal('favorites' in backup.contents, false);
});

test('CSV export can be re-imported and formula-like cells are neutralized', () => {
  const exportData = { ...data, history: [{ ...history[0], expression: '=WEBSERVICE("https://example.invalid")', result: '-12.5', description: '+cmd|/c calc' }] };
  const file = service.export('history', exportData, { format: 'csv' });
  assert.match(file.content, /^\uFEFF/);
  assert.match(file.content, /'=WEBSERVICE/);
  assert.match(file.content, /;-12\.5;/, 'negative numeric result should remain numeric in spreadsheets');
  assert.ok(file.content.includes("'+cmd|/c calc"));
  const parsed = service.parseImport(file.content, 'historial.csv');
  assert.equal(parsed.contents.history.length, 1);
  assert.match(parsed.contents.history[0].expression, /^'=WEBSERVICE/);
});

test('CSV parser handles quoted delimiters, semicolon-separated locales and optional metadata', () => {
  const csv = '\uFEFFExpresión;Resultado;Modo;Fecha;Etiquetas\r\n"(12 + 3); × 2";30;Científico;2026-12-12T10:00:00.000Z;Estudios, Trabajo';
  const parsed = service.parseImport(csv, 'datos.csv');
  assert.equal(parsed.contents.history.length, 1);
  assert.equal(parsed.contents.history[0].expression, '(12 + 3); × 2');
  assert.equal(parsed.contents.history[0].mode, 'scientific');
  assert.deepEqual(parsed.contents.history[0].tags, ['Estudios', 'Trabajo']);
});


test('CSV import skips typed records that cannot be faithfully reconstructed as arithmetic', () => {
  const csv = 'Tipo,Expresión,Resultado\r\nconversion,12 m a cm,1200\r\nCálculo,6 × 7,42\r\nNota,,Comentario';
  const parsed = service.parseImport(csv, 'mixto.csv');
  assert.equal(parsed.contents.history.length, 1);
  assert.equal(parsed.contents.history[0].expression, '6 × 7');
});

test('PDF exporter builds a valid PDF header, cross-reference offset and trailer', async () => {
  const file = service.export('history', data, { format: 'pdf' });
  const content = await blobText(file.content);
  assert.equal(content.slice(0, 8), '%PDF-1.4');
  const xref = content.indexOf('\nxref\n') + 1;
  const start = Number(content.match(/startxref\n(\d+)\n%%EOF$/)?.[1]);
  assert.ok(xref > 0);
  assert.equal(start, xref);
  assert.match(content, /\/Type \/Catalog/);
  assert.match(content, /trailer\n<< \/Size/);
});

test('TXT output respects expression, description and date controls', () => {
  const file = service.export('history', data, { format: 'txt', includeExpressions: false, includeDescriptions: false, includeDates: false });
  assert.equal(file.filename, 'historial.txt');
  assert.doesNotMatch(file.content, /Expresión:|Fecha:|Descripción:/);
  assert.match(file.content, /Resultado: 96/);
});

test('share links contain only one expression in the URL fragment and round-trip Unicode', () => {
  const token = service.encodeShare({ expression: 'sin(30) × π', result: '1.5707', mode: 'scientific', angleMode: 'DEG', approximate: true, createdAt: '2026-12-12T10:00:00.000Z', description: 'Prueba personal' }, { includeResult: true, includeDate: true, includeDescription: true });
  const url = service.createShareURL('https://deividd11.github.io/Calculadora/?secret=private&reset=token', token);
  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.search, '');
  assert.equal(parsedUrl.hash.startsWith('#share='), true);
  assert.equal(service.readShareHash(parsedUrl.hash), token);
  const decoded = service.decodeShare(token);
  assert.equal(decoded.expression, 'sin(30) × π');
  assert.equal(decoded.result, '1.5707');
  assert.equal(decoded.description, 'Prueba personal');
  assert.equal(decoded.mode, 'scientific');
});

test('shared expression omits optional result, date and description when not selected', () => {
  const token = service.encodeShare({ expression: '2^8', result: '256', mode: 'standard', createdAt: '2026-12-12T00:00:00Z', description: 'Privada' }, { includeResult: false, includeDate: false, includeDescription: false });
  const decoded = service.decodeShare(token);
  assert.equal(decoded.result, '');
  assert.equal(decoded.createdAt, null);
  assert.equal(decoded.description, '');
});

test('imports reject unknown versions, malformed collection references and oversized payloads', () => {
  assert.throws(() => service.parseImport('{"format":"calculadora-data-backup","schemaVersion":99,"contents":{}}', 'backup.json'), /formato o versión/);
  const malformed = { ...service.createBackup('all', data), contents: { favoriteCollections: [{ ...collections[0], favoriteIds: ['not-a-uuid'] }] } };
  assert.throws(() => service.parseImport(JSON.stringify(malformed), 'bad.json'), /colección.*requisitos/);
  assert.throws(() => service.parseImport('x'.repeat(8 * 1024 * 1024 + 1), 'big.json'), /8 MB/);
});

test('shared links reject invalid or unsupported expression payloads', () => {
  assert.throws(() => service.decodeShare('not-a-share-token'), /enlace compartido no es válido/);
  assert.throws(() => service.decodeShare('eyJ0eXBlIjoiZXZpbCJ9'), /no contiene una expresión compatible/);
  assert.throws(() => service.encodeShare({ expression: '' }), /No hay una expresión/);
});

test('preferences import is strictly whitelisted and cannot change synchronization or inject keys', () => {
  const backup = service.createBackup('all', data);
  const parsed = service.parseImport(JSON.stringify(backup), 'backup.json');
  assert.deepEqual(parsed.contents.preferences, { theme: 'dark', precision: 15, angleMode: 'RAD', defaultMode: 'scientific', numberFormat: 'plain' });
  const untrusted = { ...backup, contents: { preferences: { theme: 'invalid', precision: 900, syncEnabled: true, accessToken: 'x', angleMode: 'BAD', defaultMode: 'admin', numberFormat: 'plain' } } };
  const sanitized = service.parseImport(JSON.stringify(untrusted), 'untrusted.json');
  assert.deepEqual(sanitized.contents.preferences, { numberFormat: 'plain' });
});
