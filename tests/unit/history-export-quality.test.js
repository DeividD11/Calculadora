import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTransferService } from '../../src/services/DataTransferService.js';

const service = new DataTransferService();
const history = [
  {
    id: '11111111-1111-4111-8111-111111111111', expression: '=HYPERLINK("https://example.test")', result: '-1250.5',
    mode: 'scientific', angleMode: 'RAD', approximate: false, recordType: 'calculation', tags: ['Estudios', 'Trabajo'],
    usageCount: 3, createdAt: '2026-12-13T10:00:00.000Z', updatedAt: '2026-12-13T11:00:00.000Z',
    lastUsedAt: '2026-12-13T12:00:00.000Z', description: 'Operación científica de prueba',
  },
];
const data = { history, favorites: [{ ...history[0], name: 'Cálculo de prueba', description: 'Favorito de prueba' }] };

test('history CSV has a stable Spanish schema, timestamps, tags and safe numeric cells', () => {
  const result = service.export('history', data, { format: 'csv' });
  assert.equal(result.filename, 'historial.csv');
  assert.match(result.content, /^\uFEFF\"Tipo\";\"Nombre\";\"Expresión\";\"Resultado\";\"Modo\";\"Ángulo\";\"Fecha\";\"Última modificación\";\"Último uso\";\"Aproximado\";\"Favorito\";\"Usos\";\"Etiquetas\";\"Proyecto\";\"Sección\";\"Importe\";\"Unidad\";\"Descripción\";\"Nota\"\r\n/);
  assert.match(result.content, /'=HYPERLINK/);
  assert.match(result.content, /;-1250\.5;/, 'finite negative numeric results should remain spreadsheet numbers');
  assert.match(result.content, /Estudios, Trabajo/);
  assert.match(result.content, /2026-12-13T11:00:00\.000Z/);
  assert.match(result.content, /2026-12-13T12:00:00\.000Z/);
});

test('history TXT is a structured professional report with summary and full record details', () => {
  const result = service.export('history', data, { format: 'txt' });
  assert.equal(result.filename, 'historial.txt');
  assert.match(result.content, /HISTORIAL DE CÁLCULOS/);
  assert.match(result.content, /Registros incluidos: 1/);
  assert.match(result.content, /Resultados exactos: 1 \| Aproximados: 0 \| Favoritos: 1/);
  assert.match(result.content, /Expresión: =HYPERLINK/);
  assert.match(result.content, /Resultado: -1250\.5/);
  assert.match(result.content, /Última modificación:/);
  assert.match(result.content, /Último uso:/);
  assert.match(result.content, /Etiquetas: Estudios, Trabajo/);
  assert.match(result.content, /Operación científica de prueba/);
  assert.match(result.content, /FIN DEL INFORME/);
});

test('history PDF is a valid multi-page WinAnsi document with page numbering and preserved Spanish text', async () => {
  const many = Array.from({ length: 55 }, (_, index) => ({
    ...history[0], id: `11111111-1111-4111-8111-${String(index + 1).padStart(12, '0')}`,
    expression: `${index + 1} * 3`, result: String((index + 1) * 3), description: 'Operación con información y acentuación española.',
  }));
  const result = service.export('history', { history: many, favorites: [] }, { format: 'pdf' });
  assert.equal(result.filename, 'historial.pdf');
  const document = await result.content.text();
  assert.match(document, /^%PDF-1\.4/);
  assert.match(document, /\/Encoding \/WinAnsiEncoding/);
  assert.match(document, /P\\341gina 1 de \d+/);
  assert.match(document, /P\\341gina 2 de \d+/);
  assert.match(document, /\\341|\\363/, 'Spanish accented characters should be represented in WinAnsi octal encoding');
  assert.doesNotMatch(document, /[\u0080-\uFFFF]/, 'PDF text streams should not contain raw non-ASCII characters');
  assert.match(document, /startxref[\s\S]*?%%EOF$/);
});


test('CSV export keeps a fixed project-friendly schema and includes amounts, sections and notes', () => {
  const project = {
    id: '22222222-2222-4222-8222-222222222222', name: 'Plan anual', kind: 'project',
    sections: [{ id: '33333333-3333-4333-8333-333333333333', name: 'Presupuesto', entries: [
      { id: '44444444-4444-4444-8444-444444444444', kind: 'note', title: 'Reserva de caja', description: 'Fondo de contingencia', note: 'Revisar al cierre', amount: 125000, unit: 'COP', createdAt: '2026-12-18T09:30:00.000Z' },
    ] }],
    scenarios: [{ id: '55555555-5555-4555-8555-555555555555', name: 'Escenario optimista', total: 150000, unit: 'COP', note: 'Ingresos adicionales', createdAt: '2026-12-18T10:00:00.000Z' }],
  };
  const result = service.export('projects', { projects: [project], history: [], favorites: [] }, { format: 'csv' });
  assert.equal(result.filename, 'proyectos.csv');
  const header = result.content.split('\r\n')[0];
  assert.match(header, /^\uFEFF\"Tipo\";\"Nombre\";\"Expresión\";\"Resultado\"/);
  for (const label of ['Proyecto', 'Sección', 'Importe', 'Unidad', 'Descripción', 'Nota']) assert.ok(header.includes(`\"${label}\"`));
  assert.match(result.content, /Plan anual/);
  assert.match(result.content, /Presupuesto/);
  assert.match(result.content, /125000/);
  assert.match(result.content, /Fondo de contingencia/);
  assert.match(result.content, /Revisar al cierre/);
  assert.match(result.content, /Escenario optimista/);
});

test('PDF pagination keeps every history record heading with its complete details', async () => {
  const many = Array.from({ length: 18 }, (_, index) => ({
    ...history[0], id: `66666666-6666-4666-8666-${String(index + 1).padStart(12, '0')}`,
    expression: `${index + 10} * 17`, result: String((index + 10) * 17),
    description: 'Detalle suficiente para probar la paginación sin separar la operación de sus metadatos.',
  }));
  const result = service.export('history', { history: many, favorites: [] }, { format: 'pdf' });
  const document = await result.content.text();
  const pageStreams = [...document.matchAll(/stream\n([\s\S]*?)\nendstream/g)].map((match) => match[1]);
  assert.ok(pageStreams.length > 1, 'the sample should span multiple pages');
  for (const [index, stream] of pageStreams.entries()) {
    const marker = stream.indexOf('Documento de consulta');
    const body = marker >= 0 ? stream.slice(marker) : stream;
    const operations = [...body.matchAll(/\(([^()]*(?:\\.[^()]*)*)\) Tj/g)].map((match) => match[1]);
    if (index > 0) assert.match(operations[0] || '', /^\d{3} /, 'each continuation page must begin with a new record block');
    if (operations.some((line) => /^\d{3} /.test(line))) {
      assert.ok(operations.some((line) => line.startsWith('Tipo:')), 'a page containing a record heading must include record details');
    }
  }
});

test('history export respects includeExpressions, includeDescriptions and includeDates options', () => {
  const result = service.export('history', data, { format: 'txt', includeExpressions: false, includeDescriptions: false, includeDates: false });
  assert.doesNotMatch(result.content, /Expresión:/);
  assert.doesNotMatch(result.content, /Operación científica de prueba/);
  assert.doesNotMatch(result.content, /Última modificación:/);
  assert.doesNotMatch(result.content, /Último uso:/);
});

test('project CSV includes expressions, dates and notes by default but honors explicit privacy exclusions', () => {
  const project = {
    id: '77777777-7777-4777-8777-777777777777', name: 'Proyección', kind: 'project',
    sections: [{ id: '88888888-8888-4888-8888-888888888888', name: 'Cálculos', entries: [
      { id: '99999999-9999-4999-8999-999999999999', kind: 'calculation', title: 'Margen operativo', description: 'Proyección base', note: 'Validar con finanzas', amount: 8500, unit: 'COP', createdAt: '2026-12-18T11:00:00.000Z', sourceRecord: { expression: '12000 - 3500', result: '8500' } },
    ] }], scenarios: [],
  };
  const included = service.export('projects', { projects: [project] }, { format: 'csv' });
  assert.match(included.content, /12000 - 3500/);
  assert.match(included.content, /2026-12-18T11:00:00\.000Z/);
  assert.match(included.content, /Proyección base/);
  assert.match(included.content, /Validar con finanzas/);
  const excluded = service.export('projects', { projects: [project] }, { format: 'csv', includeExpressions: false, includeDates: false, includeDescriptions: false });
  assert.doesNotMatch(excluded.content, /12000 - 3500|2026-12-18T11:00:00\.000Z|Proyección base|Validar con finanzas/);
});
