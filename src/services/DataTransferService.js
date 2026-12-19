import { createId } from '../utils/format.js';

const MAX_IMPORT_BYTES = 8 * 1024 * 1024;
const MAX_HISTORY = 500;
const MAX_FAVORITES = 500;
const MAX_COLLECTIONS = 100;
const MAX_TEMPLATES = 200;
const MAX_PROJECTS = 100;
const MAX_GRAPHS = 100;
const MAX_ANALYSES = 100;
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RECORD_TYPES = new Set(['calculation', 'conversion', 'finance', 'template', 'solution', 'graph']);
const DATE_KEYS = new Set(['createdAt', 'updatedAt', 'lastUsedAt', 'created_at', 'updated_at', 'last_used_at']);

function deepClone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
function cleanText(value, max = 500) { return String(value ?? '').slice(0, max); }
function validDate(value) { return typeof value === 'string' && Number.isFinite(Date.parse(value)); }
function normalizedTimestamp(value, fallback = new Date().toISOString()) { return validDate(value) ? value : fallback; }
function exportPreferences(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const result = {};
  if (['system', 'light', 'dark'].includes(source.theme)) result.theme = source.theme;
  if (Number.isInteger(source.precision) && source.precision >= 6 && source.precision <= 24) result.precision = source.precision;
  if (['DEG', 'RAD'].includes(source.angleMode)) result.angleMode = source.angleMode;
  if (['standard', 'scientific'].includes(source.defaultMode)) result.defaultMode = source.defaultMode;
  if (['auto', 'plain'].includes(source.numberFormat)) result.numberFormat = source.numberFormat;
  // Account synchronization is a device/account decision, never imported from a backup.
  return result;
}
function normalizeRecord(record, { favorite = false } = {}) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Un registro del archivo no tiene un formato válido.');
  const expression = cleanText(record.expression, 512).trim();
  const result = cleanText(record.result, 256).trim();
  const mode = record.mode === 'scientific' ? 'scientific' : 'standard';
  const recordType = RECORD_TYPES.has(record.recordType) ? record.recordType : 'calculation';
  if (!expression || !result) throw new Error('Cada operación importada debe conservar una expresión y un resultado.');
  if (record.mode && !['standard', 'scientific'].includes(record.mode)) throw new Error('Un registro contiene un modo de calculadora no válido.');
  if (mode === 'scientific' && !['DEG', 'RAD'].includes(record.angleMode)) throw new Error('Un registro científico tiene una unidad angular no válida.');
  const tags = Array.isArray(record.tags) ? [...new Set(record.tags.map((tag) => cleanText(tag, 32).trim()).filter(Boolean))].slice(0, 12) : [];
  const createdAt = validDate(record.createdAt) ? record.createdAt : new Date().toISOString();
  const lastUsedAt = validDate(record.lastUsedAt) ? record.lastUsedAt : null;
  const normalized = {
    ...deepClone(record),
    id: ID_PATTERN.test(String(record.id || '')) ? record.id : createId(),
    expression,
    result,
    mode,
    angleMode: mode === 'scientific' ? record.angleMode : null,
    approximate: record.approximate === true,
    recordType,
    tags,
    usageCount: Number.isInteger(record.usageCount) ? Math.max(0, Math.min(100000, record.usageCount)) : 0,
    createdAt,
    lastUsedAt,
  };
  delete normalized.metadata;
  if (favorite) {
    normalized.name = cleanText(record.name || expression.slice(0, 40), 80).trim() || expression.slice(0, 40);
    normalized.description = cleanText(record.description, 500);
  }
  return normalized;
}

function numericResult(value) {
  const text = String(value ?? '').trim();
  if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
    const number = Number(text);
    if (Number.isFinite(number)) return number;
  }
  return value ?? '';
}

function csvCell(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  let text = String(value ?? '');
  // Neutralize spreadsheet formulas in exported text values, including formulas after leading spaces.
  const numericLiteral = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(text.trim());
  if (typeof value === 'string' && !numericLiteral && /^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function detectCSVDelimiter(input) {
  let commas = 0;
  let semicolons = 0;
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && (char === '\r' || char === '\n')) break;
    else if (!quoted && char === ',') commas += 1;
    else if (!quoted && char === ';') semicolons += 1;
  }
  return semicolons >= commas ? ';' : ',';
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const input = String(text).replace(/^\uFEFF/, '');
  const delimiter = detectCSVDelimiter(input);
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === delimiter) { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field); field = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new Error('El CSV contiene un campo entre comillas sin cerrar.');
  row.push(field);
  if (row.some((cell) => cell !== '')) rows.push(row);
  if (rows.length < 2) throw new Error('El CSV no contiene operaciones para importar.');
  const headers = rows.shift().map((value) => value.trim().toLocaleLowerCase('es-CO').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const find = (...names) => headers.findIndex((header) => names.includes(header));
  const expressionIndex = find('expresion', 'expression');
  const resultIndex = find('resultado', 'result');
  if (expressionIndex < 0 || resultIndex < 0) throw new Error('El CSV debe incluir columnas «Expresión» y «Resultado».');
  const get = (cells, ...names) => { const index = find(...names); return index < 0 ? '' : String(cells[index] ?? ''); };
  const history = [];
  for (const cells of rows.slice(0, MAX_HISTORY * 2)) {
    const expression = String(cells[expressionIndex] ?? '').trim();
    const result = String(cells[resultIndex] ?? '').trim();
    if (!expression || !result) continue;
    const rawMode = get(cells, 'modo', 'mode').toLocaleLowerCase('es-CO').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const mode = rawMode === 'cientifico' || rawMode === 'scientific' ? 'scientific' : 'standard';
    const rawApproximate = get(cells, 'aproximado', 'approximate').toLocaleLowerCase('es-CO');
    const tags = get(cells, 'etiquetas', 'tags').split(/[,|]/).map((tag) => tag.trim()).filter(Boolean);
    const rawCreatedAt = get(cells, 'fecha', 'date', 'createdat');
    const createdAt = validDate(rawCreatedAt) ? rawCreatedAt : new Date().toISOString();
    const rawType = get(cells, 'tipo', 'type', 'recordtype').toLocaleLowerCase('es-CO').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    // CSV is a flat interchange format: only ordinary arithmetic rows can be restored as executable history.
    // Typed conversions, finance tools, graphs and statistical procedures require the lossless JSON backup.
    if (rawType && !['calculation', 'calculo', 'operacion', 'operation'].includes(rawType)) continue;
    history.push({
      id: createId(),
      expression: expression.slice(0, 512),
      result: result.slice(0, 256),
      mode,
      angleMode: mode === 'scientific' && get(cells, 'angulo', 'anglemode').toUpperCase() === 'RAD' ? 'RAD' : mode === 'scientific' ? 'DEG' : null,
      approximate: ['si', 'sí', 'true', '1', 'aproximado'].includes(rawApproximate),
      recordType: 'calculation',
      tags: tags.slice(0, 12),
      usageCount: 0,
      createdAt,
      lastUsedAt: null,
      description: [get(cells, 'descripcion', 'description'), rawType && rawType !== 'calculation' ? `Origen: ${rawType}` : ''].filter(Boolean).join(' · ').slice(0, 500),
    });
  }
  if (!history.length) throw new Error('No se encontraron filas con expresión y resultado.');
  return { format: 'csv', contents: { history }, counts: { history: history.length } };
}

function stripOptionalFields(value, options, parentKey = '') {
  if (Array.isArray(value)) return value.map((item) => stripOptionalFields(item, options, parentKey));
  if (!value || typeof value !== 'object') return value;
  const output = {};
  for (const [key, child] of Object.entries(value)) {
    if (!options.includeDates && DATE_KEYS.has(key)) continue;
    if (!options.includeDescriptions && ['description', 'note'].includes(key)) continue;
    output[key] = stripOptionalFields(child, options, key);
  }
  return output;
}

function getRecords(scope, data, targetId, selectedRecords) {
  if (scope === 'history') return data.history || [];
  if (scope === 'favorites') return data.favorites || [];
  if (scope === 'all') {
    const byId = new Map((data.history || []).map((item) => [item.id, item]));
    for (const item of data.favorites || []) if (!byId.has(item.id)) byId.set(item.id, item);
    return [...byId.values()];
  }
  if (scope === 'collection') {
    const collection = (data.favoriteCollections || []).find((item) => item.id === targetId);
    if (!collection) throw new Error('No se encontró la colección seleccionada.');
    const ids = new Set(collection.favoriteIds || []);
    return (data.favorites || []).filter((item) => ids.has(item.id));
  }
  if (scope === 'selected') return Array.isArray(selectedRecords) ? selectedRecords : [];
  return [];
}

function projectRows(project, options) {
  const rows = [];
  for (const section of project.sections || []) {
    for (const entry of section.entries || []) {
      const source = entry.sourceRecord || {};
      rows.push({
        tipo: entry.kind === 'note' ? 'Nota' : 'Cálculo',
        nombre: entry.title,
        expresion: options.includeExpressions === false ? '' : source.expression || '',
        resultado: source.result || '',
        fecha: options.includeDates === false ? '' : entry.createdAt || '',
        descripcion: options.includeDescriptions === false ? '' : entry.description || '',
        nota: options.includeDescriptions === false ? '' : entry.note || '',
        proyecto: project.name,
        seccion: section.name,
        importe: entry.amount ?? '',
        unidad: entry.unit || '',
      });
    }
  }
  for (const scenario of project.scenarios || []) rows.push({ tipo: 'Escenario', nombre: scenario.name, resultado: scenario.total ?? '', unidad: scenario.unit || '', fecha: options.includeDates === false ? '' : scenario.createdAt || '', nota: options.includeDescriptions === false ? '' : scenario.note || '', proyecto: project.name, seccion: 'Escenarios' });
  return rows;
}

function historyReportText(rows) {
  const now = new Date();
  const approximate = rows.filter((row) => row.aproximado === 'Sí').length;
  const exact = rows.length - approximate;
  const favorites = rows.filter((row) => row.favorito === 'Sí').length;
  const scientific = rows.filter((row) => String(row.modo || '').toLowerCase() === 'scientific').length;
  const lines = [
    'HISTORIAL DE CÁLCULOS',
    'Informe generado por Calculadora',
    `Fecha de exportación: ${now.toLocaleString('es-CO')}`,
    `Registros incluidos: ${rows.length}`,
    `Resultados exactos: ${exact} | Aproximados: ${approximate} | Favoritos: ${favorites}`,
    `Modo científico: ${scientific} | Modo estándar: ${rows.length - scientific}`,
    '',
    'DETALLE DE OPERACIONES',
    '═'.repeat(72),
    '',
  ];
  rows.forEach((row, index) => {
    lines.push(`${String(index + 1).padStart(3, '0')} · ${row.nombre || 'Operación'}`);
    lines.push(`Tipo: ${row.tipo || 'Cálculo'} | Modo: ${row.modo === 'scientific' ? 'Científico' : 'Estándar'} | Resultado: ${row.aproximado === 'Sí' ? 'Aproximado' : 'Exacto'}`);
    if (row.expresion) lines.push(`Expresión: ${row.expresion}`);
    if (row.resultado !== undefined && row.resultado !== '') lines.push(`Resultado: ${row.resultado}`);
    if (row.fecha) lines.push(`Creado: ${row.fecha}`);
    if (row.modificacion) lines.push(`Última modificación: ${row.modificacion}`);
    if (row.ultimoUso) lines.push(`Último uso: ${row.ultimoUso}`);
    if (row.angulo) lines.push(`Unidad angular: ${row.angulo}`);
    if (row.etiquetas) lines.push(`Etiquetas: ${row.etiquetas}`);
    if (row.favorito) lines.push(`Favorito: ${row.favorito}`);
    if (row.uso !== undefined) lines.push(`Veces utilizado: ${row.uso}`);
    if (row.descripcion) lines.push(`Descripción: ${row.descripcion}`);
    lines.push('─'.repeat(72), '');
  });
  lines.push('FIN DEL INFORME', 'Los resultados se exportan tal como están almacenados en el historial.');
  return lines;
}

function plainTextFromRows(title, rows) {
  const generated = new Date();
  const separator = '═'.repeat(76);
  const lines = [
    'CALCULADORA',
    title.toLocaleUpperCase('es-CO'),
    separator,
    `Generado: ${generated.toLocaleString('es-CO')}`,
    `Registros incluidos: ${rows.length}`,
    'Documento de consulta · Los datos corresponden a las copias almacenadas en esta aplicación.',
    '',
    'DETALLE',
    separator,
    '',
  ];
  rows.forEach((row, index) => {
    const heading = `${String(index + 1).padStart(3, '0')}  ${row.nombre || row.tipo || 'Registro'}`;
    lines.push(heading, `Tipo: ${row.tipo || 'Registro'}`);
    if (row.proyecto) lines.push(`Proyecto: ${row.proyecto}`);
    if (row.seccion) lines.push(`Sección: ${row.seccion}`);
    if (row.expresion) lines.push(`Expresión: ${row.expresion}`);
    if (row.resultado !== undefined && row.resultado !== '') lines.push(`Resultado: ${row.resultado}`);
    if (row.modo) lines.push(`Modo: ${row.modo === 'scientific' ? 'Científico' : 'Estándar'}`);
    if (row.angulo) lines.push(`Unidad angular: ${row.angulo}`);
    if (row.fecha) lines.push(`Fecha: ${row.fecha}`);
    if (row.modificacion) lines.push(`Modificación: ${row.modificacion}`);
    if (row.ultimoUso) lines.push(`Último uso: ${row.ultimoUso}`);
    if (row.aproximado) lines.push(`Resultado aproximado: ${row.aproximado}`);
    if (row.favorito) lines.push(`Favorito: ${row.favorito}`);
    if (row.uso !== undefined) lines.push(`Usos: ${row.uso}`);
    if (row.etiquetas) lines.push(`Etiquetas: ${row.etiquetas}`);
    if (row.importe !== undefined && row.importe !== '') lines.push(`Importe: ${row.importe} ${row.unidad || ''}`.trim());
    else if (row.unidad) lines.push(`Unidad: ${row.unidad}`);
    if (row.descripcion) lines.push(`Descripción: ${row.descripcion}`);
    if (row.nota) lines.push(`Nota: ${row.nota}`);
    lines.push('', '─'.repeat(76), '');
  });
  lines.push('FIN DEL DOCUMENTO', 'Este archivo es una exportación de consulta; para restaurar información utiliza el respaldo JSON.');
  return lines;
}

const WIN_ANSI_SPECIAL = new Map([
  [0x20ac,0x80],[0x201a,0x82],[0x0192,0x83],[0x201e,0x84],[0x2026,0x85],[0x2020,0x86],[0x2021,0x87],[0x02c6,0x88],[0x2030,0x89],
  [0x0160,0x8a],[0x2039,0x8b],[0x0152,0x8c],[0x017d,0x8e],[0x2018,0x91],[0x2019,0x92],[0x201c,0x93],[0x201d,0x94],[0x2022,0x95],
  [0x2013,0x96],[0x2014,0x97],[0x02dc,0x98],[0x2122,0x99],[0x0161,0x9a],[0x203a,0x9b],[0x0153,0x9c],[0x017e,0x9e],[0x0178,0x9f],
]);
function pdfCompatibleText(value) {
  return String(value ?? '').replace(/[×✕]/g, 'x').replace(/[÷]/g, '/').replace(/[→↔⇒]/g, '->')
    .replace(/[π]/g, 'pi').replace(/[²]/g, '^2').replace(/[³]/g, '^3').replace(/[═─]/g, '-');
}
function pdfEscape(value) {
  return [...pdfCompatibleText(value)].map((character) => {
    const code = character.codePointAt(0);
    let byte = code <= 0x7f ? code : (WIN_ANSI_SPECIAL.get(code) ?? (code >= 0xa0 && code <= 0xff ? code : 0x3f));
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) return `\\${String.fromCharCode(byte)}`;
    if (byte < 0x20 || byte > 0x7e) return `\\${byte.toString(8).padStart(3, '0')}`;
    return String.fromCharCode(byte);
  }).join('');
}
function buildPDF(lines, { title = 'Informe de Calculadora' } = {}) {
  const logicalLines = lines.flatMap((line) => {
    const value = pdfCompatibleText(line);
    if (!value) return [''];
    const wrapped = [];
    let rest = value;
    while (rest.length > 92) {
      let split = rest.lastIndexOf(' ', 92);
      if (split < 42) split = 92;
      wrapped.push(rest.slice(0, split));
      rest = rest.slice(split).trimStart();
    }
    wrapped.push(rest);
    return wrapped;
  });
  // Keep each record block together. A line-by-line page break can strand the
  // first line of a record at the bottom of one page and its details on the next.
  const blocks = [];
  let block = [];
  for (const line of logicalLines) {
    const isRecordHeading = /^\d{1,3}\s{1,3}·/.test(line.trim());
    const isRule = /^[─═-]{8,}$/.test(line.trim());
    if (isRecordHeading && block.length) { blocks.push(block); block = []; }
    block.push(line);
    if (isRule) { blocks.push(block); block = []; }
  }
  if (block.length) blocks.push(block);

  const visualLineHeight = (line) => {
    if (!line.trim()) return 6;
    if (/^[─═-]{8,}$/.test(line.trim())) return 8;
    if (/^[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 ·:_-]{4,}$/.test(line.trim()) && !line.includes(':')) return 16;
    if (/^\d{1,3}\s{1,3}·/.test(line.trim())) return 18;
    return 13;
  };
  const pages = [];
  let page = [];
  let usedHeight = 0;
  const maxPageHeight = 600;
  for (const currentBlock of blocks) {
    const blockHeight = currentBlock.reduce((total, line) => total + visualLineHeight(line), 0);
    if (page.length && usedHeight + blockHeight > maxPageHeight) {
      pages.push(page);
      page = [];
      usedHeight = 0;
    }
    page.push(...currentBlock);
    usedHeight += blockHeight;
  }
  if (page.length || !pages.length) pages.push(page);

  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const pageIds = [];
  pages.forEach((pageLines, pageIndex) => {
    const pageId = 5 + pageIndex * 2;
    const streamId = pageId + 1;
    pageIds.push(`${pageId} 0 R`);
    const commands = [
      // Branded masthead with a restrained indigo background and clear document hierarchy.
      '0.10 0.15 0.29 rg', '0 728 595 114 re f',
      'BT', '/F2 21 Tf', '1 1 1 rg', '48 794 Td', `(${pdfEscape('Calculadora')}) Tj`,
      '0 -30 Td', '/F2 14 Tf', `(${pdfEscape(title)}) Tj`,
      '0 -22 Td', '/F1 8 Tf', `(${pdfEscape(`Informe exportado · ${new Date().toLocaleString('es-CO')}`)}) Tj`, 'ET',
      // Body canvas and a compact metadata strip.
      '0.96 0.97 0.99 rg', '42 693 511 24 re f',
      'BT', '/F2 8 Tf', '0.20 0.27 0.42 rg', '54 702 Td',
      `(${pdfEscape(`Página ${pageIndex + 1} de ${pages.length} · Documento de consulta`)}) Tj`, 'ET',
    ];
    let y = 670;
    for (const rawLine of pageLines) {
      const line = pdfCompatibleText(rawLine);
      if (!line.trim()) { y -= 6; continue; }
      if (/^[─═-]{8,}$/.test(line.trim())) {
        commands.push('0.83 0.86 0.91 RG', '0.6 w', `48 ${y + 3} m 547 ${y + 3} l S`);
        y -= 8;
        continue;
      }
      const isHeading = /^[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 ·:_-]{4,}$/.test(line.trim()) && !line.includes(':');
      const isRecord = /^\d{1,3}\s{1,3}·/.test(line.trim());
      if (isHeading) {
        commands.push('BT', '/F2 9 Tf', '0.18 0.28 0.48 rg', `48 ${y} Td`, `(${pdfEscape(line.slice(0, 100))}) Tj`, 'ET');
        y -= 16;
      } else if (isRecord) {
        commands.push('0.94 0.96 0.99 rg', `45 ${y - 4} 505 15 re f`, 'BT', '/F2 8.5 Tf', '0.14 0.20 0.34 rg', `53 ${y} Td`, `(${pdfEscape(line.slice(0, 96))}) Tj`, 'ET');
        y -= 18;
      } else {
        commands.push('BT', '/F1 8 Tf', '0.22 0.26 0.33 rg', `54 ${y} Td`, `(${pdfEscape(line.slice(0, 100))}) Tj`, 'ET');
        y -= 13;
      }
    }
    // Consistent footer and page number on every page.
    commands.push('0.91 0.93 0.96 rg', '42 42 511 1 re f', 'BT', '/F1 7 Tf', '0.42 0.47 0.56 rg',
      '48 28 Td', `(${pdfEscape(`Calculadora · Exportación local · ${new Date().toLocaleDateString('es-CO')}`)}) Tj`,
      '430 0 Td', `(${pdfEscape(`${pageIndex + 1} / ${pages.length}`)}) Tj`, 'ET');
    const stream = commands.join('\n');
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamId} 0 R >>`;
    objects[streamId] = `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`;
  });
  objects[2] = `<< /Type /Pages /Kids [${pageIds.join(' ')}] /Count ${pageIds.length} >>`;
  let document = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 1; index < objects.length; index += 1) {
    offsets[index] = new TextEncoder().encode(document).length;
    document += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = new TextEncoder().encode(document).length;
  document += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let index = 1; index < objects.length; index += 1) document += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  document += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(document);
}

function safeScopeName(scope, target) {
  const base = target?.name || ({ all: 'respaldo-completo', history: 'historial', favorites: 'favoritos', collection: 'coleccion', projects: 'proyectos', project: 'proyecto', selected: 'seleccion' }[scope] || 'calculadora');
  return String(base).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'calculadora';
}

function validateProjectImport(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item) || !ID_PATTERN.test(String(item.id || ''))
    || !cleanText(item.name, 80).trim() || !['project', 'template'].includes(item.kind)
    || !Array.isArray(item.sections) || item.sections.length < 1 || item.sections.length > 20
    || !Array.isArray(item.scenarios || []) || (item.scenarios || []).length > 20) {
    throw new Error('Un proyecto no cumple los requisitos de estructura.');
  }
  const sectionIds = new Set();
  const entryIds = new Set();
  let totalEntries = 0;
  for (const section of item.sections) {
    if (!section || !ID_PATTERN.test(String(section.id || '')) || sectionIds.has(section.id)
      || !cleanText(section.name, 60).trim() || !Array.isArray(section.entries)) {
      throw new Error('Una sección del proyecto no cumple los requisitos.');
    }
    sectionIds.add(section.id);
    totalEntries += section.entries.length;
    if (totalEntries > 100) throw new Error('Un proyecto admite hasta 100 elementos.');
    for (const entry of section.entries) {
      const snapshot = entry?.sourceRecord;
      const invalidCalculation = entry?.kind === 'calculation' && (!snapshot || !ID_PATTERN.test(String(snapshot.id || ''))
        || (snapshot && (!cleanText(snapshot.expression, 512).trim() || !cleanText(snapshot.result, 256).trim()
          || !['standard', 'scientific'].includes(snapshot.mode)
          || (snapshot.mode === 'scientific' && !['DEG', 'RAD'].includes(snapshot.angleMode)))));
      const amountIsValid = entry?.amount === null || entry?.amount === undefined || entry?.amount === ''
        || (typeof entry.amount === 'number' && Number.isFinite(entry.amount) && Math.abs(entry.amount) <= 1e12);
      if (!entry || !ID_PATTERN.test(String(entry.id || '')) || entryIds.has(entry.id)
        || !['calculation', 'note'].includes(entry.kind) || !cleanText(entry.title, 80).trim() || !amountIsValid
        || (entry.includeInSummary !== undefined && typeof entry.includeInSummary !== 'boolean') || invalidCalculation) {
        throw new Error('Un elemento del proyecto no conserva una instantánea válida.');
      }
      entryIds.add(entry.id);
    }
  }
  const scenarioIds = new Set();
  for (const scenario of item.scenarios || []) {
    if (!scenario || !ID_PATTERN.test(String(scenario.id || '')) || scenarioIds.has(scenario.id)
      || !cleanText(scenario.name, 60).trim()
      || (scenario.total !== null && scenario.total !== undefined && (!Number.isFinite(Number(scenario.total)) || Math.abs(Number(scenario.total)) > 1e12))) {
      throw new Error('Un escenario del proyecto no cumple los requisitos.');
    }
    scenarioIds.add(scenario.id);
  }
  if (item.originTemplateId && !ID_PATTERN.test(String(item.originTemplateId))) throw new Error('La referencia a la plantilla de origen no es válida.');
  return deepClone(item);
}

function validateSavedGraphImport(item) {
  if (!item || typeof item !== 'object' || !ID_PATTERN.test(String(item.id || '')) || !cleanText(item.name, 80).trim()
    || !Array.isArray(item.functions) || item.functions.length !== 3 || !item.viewport
    || !['DEG', 'RAD'].includes(item.angleMode || 'DEG')) throw new Error('Una gráfica guardada no cumple los requisitos.');
  const expected = ['f', 'g', 'h'];
  item.functions.forEach((fn, index) => {
    if (!fn || fn.id !== expected[index] || !cleanText(fn.label, 8).trim() || typeof fn.expression !== 'string'
      || fn.expression.length > 256 || typeof fn.visible !== 'boolean') throw new Error('Una función guardada no cumple los requisitos.');
  });
  const viewport = item.viewport;
  const limits = ['xMin', 'xMax', 'yMin', 'yMax'].map((key) => Number(viewport[key]));
  if (!limits.every(Number.isFinite) || Math.max(...limits.map(Math.abs)) > 1_000_000
    || !(limits[1] > limits[0]) || !(limits[3] > limits[2]) || limits[1] - limits[0] > 20_000
    || limits[3] - limits[2] > 20_000 || typeof viewport.autoY !== 'boolean'
    || !item.functions.some((fn) => fn.visible && fn.expression.trim())) throw new Error('El intervalo de la gráfica no es válido.');
  const normalized = deepClone(item);
  normalized.createdAt = normalizedTimestamp(normalized.createdAt);
  normalized.updatedAt = normalizedTimestamp(normalized.updatedAt, normalized.createdAt);
  normalized.lastUsedAt = validDate(normalized.lastUsedAt) ? normalized.lastUsedAt : null;
  return normalized;
}

function validateAnalysisImport(item) {
  if (!item || typeof item !== 'object' || !ID_PATTERN.test(String(item.id || '')) || !cleanText(item.name, 80).trim()
    || !['descriptive', 'frequency', 'regression', 'comparison'].includes(item.analysisType)
    || !item.datasets || typeof item.datasets !== 'object' || Array.isArray(item.datasets)) throw new Error('Un análisis estadístico no cumple los requisitos.');
  const dataset = item.datasets;
  const arrays = item.analysisType === 'regression' ? [dataset.xValues, dataset.yValues]
    : item.analysisType === 'comparison' ? [dataset.values, dataset.compareValues] : [dataset.values];
  if (arrays.some((values) => !Array.isArray(values) || values.length < (item.analysisType === 'regression' ? 2 : 1) || values.length > 5000
    || values.some((number) => typeof number !== 'number' || !Number.isFinite(number) || Math.abs(number) > 1e12))) throw new Error('Un conjunto estadístico contiene valores no válidos.');
  if (item.analysisType === 'regression' && dataset.xValues.length !== dataset.yValues.length) throw new Error('Los conjuntos X e Y de regresión deben tener igual longitud.');
  if (item.options !== undefined && (!item.options || typeof item.options !== 'object' || Array.isArray(item.options))) throw new Error('Las opciones de un análisis no son válidas.');
  const options = item.options || {};
  if (!['sample', 'population'].includes(options.varianceMode || 'sample')) throw new Error('La opción de varianza de un análisis no es válida.');
  const binCount = options.binCount ?? '';
  if (binCount !== '' && (!Number.isInteger(Number(binCount)) || Number(binCount) < 2 || Number(binCount) > 40)) throw new Error('El número de intervalos de frecuencia no es válido.');
  const normalized = deepClone(item);
  normalized.createdAt = normalizedTimestamp(normalized.createdAt);
  normalized.updatedAt = normalizedTimestamp(normalized.updatedAt, normalized.createdAt);
  normalized.lastUsedAt = validDate(normalized.lastUsedAt) ? normalized.lastUsedAt : null;
  return normalized;
}

export class DataTransferService {
  download(filename, content, mimeType) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  createBackup(scope, data, options = {}, { targetId = null, selectedRecords = [] } = {}) {
    const contents = {};
    const clone = (value) => deepClone(value || []);
    if (scope === 'all') {
      for (const key of ['history', 'favorites', 'favoriteCollections', 'templates', 'projects', 'graphs', 'savedAnalyses']) contents[key] = clone(data[key]);
      contents.preferences = exportPreferences(data.preferences);
    } else if (scope === 'history') contents.history = clone(data.history);
    else if (scope === 'favorites') { contents.favorites = clone(data.favorites); contents.favoriteCollections = clone(data.favoriteCollections); }
    else if (scope === 'collection') {
      const collection = (data.favoriteCollections || []).find((item) => item.id === targetId);
      if (!collection) throw new Error('No se encontró la colección que deseas exportar.');
      contents.favoriteCollections = [deepClone(collection)];
      contents.favorites = getRecords('collection', data, targetId).map(deepClone);
    } else if (scope === 'projects') contents.projects = clone(data.projects);
    else if (scope === 'project') {
      const project = (data.projects || []).find((item) => item.id === targetId);
      if (!project) throw new Error('No se encontró el proyecto que deseas exportar.');
      contents.projects = [deepClone(project)];
    } else if (scope === 'selected') {
      contents.history = clone(selectedRecords);
      contents.favorites = clone(selectedRecords.filter((item) => (data.favorites || []).some((favorite) => favorite.id === item.id)));
    } else throw new Error('El alcance de exportación no es válido.');
    // A JSON backup is deliberately lossless for expressions: removing formulas would make restored projects unusable.
    const selectedOptions = { includeDates: options.includeDates !== false, includeDescriptions: options.includeDescriptions !== false };
    const sanitized = stripOptionalFields(contents, selectedOptions);
    return {
      format: 'calculadora-data-backup',
      schemaVersion: 1,
      scope,
      exportedAt: options.includeDates === false ? null : new Date().toISOString(),
      contents: sanitized,
      notes: ['No incluye contraseñas, sesiones, claves ni datos de autenticación.', 'Las expresiones se conservan para que el respaldo pueda restaurarse.'],
    };
  }

  collectRows(scope, data, options = {}, { targetId = null, selectedRecords = [] } = {}) {
    const rows = [];
    const records = getRecords(scope, data, targetId, selectedRecords);
    const favoritesById = new Map((data.favorites || []).map((favorite) => [favorite.id, favorite]));
    for (const item of records) {
      const favorite = favoritesById.get(item.id);
      const tags = [...new Set([...(item.tags || []), ...(favorite?.tags || [])])];
      rows.push({
        tipo: item.recordType || favorite?.recordType || 'calculation',
        nombre: item.name || favorite?.name || '',
        expresion: options.includeExpressions === false ? '' : item.expression || '',
        resultado: numericResult(item.result),
        modo: item.mode || '',
        angulo: item.angleMode || '',
        fecha: options.includeDates === false ? '' : item.createdAt || '',
        modificacion: options.includeDates === false ? '' : item.updatedAt || item.createdAt || '',
        ultimoUso: options.includeDates === false ? '' : item.lastUsedAt || favorite?.lastUsedAt || '',
        aproximado: item.approximate ? 'Sí' : 'No',
        favorito: favorite ? 'Sí' : 'No',
        uso: Math.max(item.usageCount || 0, favorite?.usageCount || 0),
        etiquetas: tags.join(', '),
        descripcion: options.includeDescriptions === false ? '' : item.description || favorite?.description || '',
      });
    }
    const projects = scope === 'project'
      ? (data.projects || []).filter((item) => item.id === targetId)
      : scope === 'projects' || scope === 'all' ? (data.projects || []) : [];
    for (const project of projects) rows.push(...projectRows(project, options));
    if (scope === 'all') {
      for (const collection of data.favoriteCollections || []) rows.push({ tipo: 'colección', nombre: collection.name, fecha: options.includeDates === false ? '' : collection.createdAt || '', descripcion: options.includeDescriptions === false ? '' : collection.description || '', resultado: `${(collection.favoriteIds || []).length} favoritos` });
      for (const template of data.templates || []) rows.push({ tipo: 'plantilla', nombre: template.name, fecha: options.includeDates === false ? '' : template.createdAt || '', expresion: options.includeExpressions === false ? '' : template.expression, descripcion: options.includeDescriptions === false ? '' : template.description || '' });
      for (const graph of data.graphs || []) rows.push({ tipo: 'gráfica', nombre: graph.name, fecha: options.includeDates === false ? '' : graph.createdAt || '', expresion: options.includeExpressions === false ? '' : (graph.functions || []).map((fn) => `${fn.label}=${fn.expression}`).join(' ; '), descripcion: options.includeDescriptions === false ? '' : graph.description || '' });
      for (const analysis of data.savedAnalyses || []) rows.push({ tipo: 'estadística', nombre: analysis.name, fecha: options.includeDates === false ? '' : analysis.createdAt || '', descripcion: options.includeDescriptions === false ? '' : analysis.description || '', resultado: analysis.analysisType });
    }
    return rows;
  }

  export(scope, data, options = {}, context = {}) {
    const format = options.format || 'json';
    const target = scope === 'project' ? (data.projects || []).find((item) => item.id === context.targetId) : scope === 'collection' ? (data.favoriteCollections || []).find((item) => item.id === context.targetId) : null;
    const name = safeScopeName(scope, target);
    if (format === 'json') {
      const backup = this.createBackup(scope, data, options, context);
      return { filename: `${name}.calculadora.json`, mimeType: 'application/json;charset=utf-8', content: `${JSON.stringify(backup, null, 2)}\n`, count: Object.values(backup.contents).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : value && typeof value === 'object' ? 1 : 0), 0) };
    }
    const rows = this.collectRows(scope, data, options, context);
    if (!rows.length) throw new Error('No hay información para exportar en el alcance seleccionado.');
    if (format === 'csv') {
      const columns = [
        ['tipo', 'Tipo'], ['nombre', 'Nombre'], ['expresion', 'Expresión'], ['resultado', 'Resultado'],
        ['modo', 'Modo'], ['angulo', 'Ángulo'], ['fecha', 'Fecha'], ['modificacion', 'Última modificación'],
        ['ultimoUso', 'Último uso'], ['aproximado', 'Aproximado'], ['favorito', 'Favorito'], ['uso', 'Usos'],
        ['etiquetas', 'Etiquetas'], ['proyecto', 'Proyecto'], ['seccion', 'Sección'], ['importe', 'Importe'],
        ['unidad', 'Unidad'], ['descripcion', 'Descripción'], ['nota', 'Nota'],
      ];
      const lines = [columns.map(([, label]) => label), ...rows.map((row) => columns.map(([key]) => row[key] ?? ''))];
      const csv = `\uFEFF${lines.map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`;
      return { filename: `${name}.csv`, mimeType: 'text/csv;charset=utf-8', content: csv, count: rows.length };
    }
    const historyScope = scope === 'history';
    const title = historyScope ? 'Historial de cálculos · Calculadora' : `Calculadora · ${name.replaceAll('-', ' ')}`;
    const lines = historyScope ? historyReportText(rows) : plainTextFromRows(title, rows);
    if (format === 'txt') return { filename: `${name}.txt`, mimeType: 'text/plain;charset=utf-8', content: `${lines.join('\r\n')}\r\n`, count: rows.length };
    if (format === 'pdf') return { filename: `${name}.pdf`, mimeType: 'application/pdf', content: new Blob([buildPDF(lines, { title })], { type: 'application/pdf' }), count: rows.length };
    throw new Error('El formato de exportación seleccionado no está disponible.');
  }

  parseImport(text, filename = '') {
    const input = String(text ?? '');
    const bytes = new TextEncoder().encode(input).byteLength;
    if (!input.trim()) throw new Error('El archivo está vacío.');
    if (bytes > MAX_IMPORT_BYTES) throw new Error('El archivo supera el límite de 8 MB.');
    const trimmed = input.replace(/^\uFEFF/, '').trim();
    if (trimmed.startsWith('{') || /\.json$/i.test(filename)) {
      let parsed;
      try { parsed = JSON.parse(trimmed); } catch { throw new Error('El archivo JSON está dañado o no tiene sintaxis válida.'); }
      let contents;
      if (parsed?.format === 'calculadora-project' && parsed.schemaVersion === 1 && parsed.project) contents = { projects: [parsed.project] };
      else if (parsed?.format === 'calculadora-data-backup' && parsed.schemaVersion === 1 && parsed.contents && typeof parsed.contents === 'object' && !Array.isArray(parsed.contents)) contents = parsed.contents;
      else throw new Error('El archivo no es un respaldo compatible de Calculadora (formato o versión desconocidos).');
      const limits = { history: MAX_HISTORY, favorites: MAX_FAVORITES, favoriteCollections: MAX_COLLECTIONS, templates: MAX_TEMPLATES, projects: MAX_PROJECTS, graphs: MAX_GRAPHS, savedAnalyses: MAX_ANALYSES };
      for (const [key, max] of Object.entries(limits)) {
        if (contents[key] !== undefined && (!Array.isArray(contents[key]) || contents[key].length > max)) throw new Error(`La sección «${key}» excede el límite o no es válida.`);
      }
      const normalized = {};
      if (contents.history) normalized.history = contents.history.map((item) => normalizeRecord(item));
      if (contents.favorites) normalized.favorites = contents.favorites.map((item) => normalizeRecord(item, { favorite: true }));
      if (contents.favoriteCollections) normalized.favoriteCollections = contents.favoriteCollections.map((item) => {
        if (!item || !ID_PATTERN.test(String(item.id || '')) || !cleanText(item.name, 64).trim() || !/^#[0-9a-f]{6}$/i.test(String(item.color || '#64748b')) || !Array.isArray(item.favoriteIds) || item.favoriteIds.length > 500 || item.favoriteIds.some((id) => !ID_PATTERN.test(String(id)))) throw new Error('Una colección del archivo no cumple los requisitos.');
        return { ...deepClone(item), description: cleanText(item.description, 240), favoriteIds: [...new Set(item.favoriteIds)] };
      });
      if (contents.templates) normalized.templates = contents.templates.map((item) => {
        if (!item || !ID_PATTERN.test(String(item.id || '')) || !cleanText(item.name, 80).trim() || !cleanText(item.expression, 512).trim() || !Array.isArray(item.variables)) throw new Error('Una plantilla no cumple los requisitos.');
        return deepClone(item);
      });
      if (contents.projects) normalized.projects = contents.projects.map(validateProjectImport);
      if (contents.graphs) normalized.graphs = contents.graphs.map(validateSavedGraphImport);
      if (contents.savedAnalyses) {
        const analyses = contents.savedAnalyses.map(validateAnalysisImport);
        const totalValues = analyses.reduce((sum, item) => sum + Object.values(item.datasets).reduce((subtotal, values) => subtotal + (Array.isArray(values) ? values.length : 0), 0), 0);
        if (totalValues > 30000) throw new Error('Los análisis superan el límite de 30.000 observaciones por respaldo.');
        normalized.savedAnalyses = analyses;
      }
      if (contents.preferences && typeof contents.preferences === 'object' && !Array.isArray(contents.preferences)) {
        const preferences = exportPreferences(contents.preferences);
        if (Object.keys(preferences).length) normalized.preferences = preferences;
      }
      const counts = Object.fromEntries(Object.entries(normalized).map(([key, value]) => [key, Array.isArray(value) ? value.length : 1]));
      return { format: 'json', contents: normalized, counts, exportedAt: parsed.exportedAt || null };
    }
    if (/\.csv$/i.test(filename) || trimmed.includes(';') || trimmed.includes(',')) return parseCSV(trimmed);
    throw new Error('Formato no compatible. Selecciona un respaldo JSON o un CSV de operaciones.');
  }

  encodeShare(record, options = {}) {
    const expression = cleanText(record?.expression, 512).trim();
    if (!expression) throw new Error('No hay una expresión para compartir.');
    const payload = {
      schemaVersion: 1,
      type: 'calculadora-expression',
      expression,
      mode: record.mode === 'scientific' ? 'scientific' : 'standard',
      angleMode: record.mode === 'scientific' && record.angleMode === 'RAD' ? 'RAD' : 'DEG',
      approximate: record.approximate === true,
    };
    if (options.includeResult !== false && record.result) payload.result = cleanText(record.result, 256);
    if (options.includeDate === true && validDate(record.createdAt)) payload.createdAt = record.createdAt;
    if (options.includeDescription === true && record.description) payload.description = cleanText(record.description, 240);
    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    let binary = '';
    for (const byte of encoded) binary += String.fromCharCode(byte);
    const token = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    if (token.length > 6000) throw new Error('La información que deseas compartir es demasiado extensa.');
    return token;
  }

  decodeShare(token) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{20,6000}$/.test(token)) throw new Error('El enlace compartido no es válido.');
    const normalized = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - token.length % 4) % 4);
    let parsed;
    try {
      const binary = atob(normalized);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch { throw new Error('No se pudo leer el contenido del enlace compartido.'); }
    if (!parsed || parsed.schemaVersion !== 1 || parsed.type !== 'calculadora-expression'
      || typeof parsed.expression !== 'string' || !cleanText(parsed.expression, 512).trim() || parsed.expression.length > 512
      || !['standard', 'scientific'].includes(parsed.mode)
      || (parsed.mode === 'scientific' && !['DEG', 'RAD'].includes(parsed.angleMode))) throw new Error('El enlace no contiene una expresión compatible.');
    return {
      expression: parsed.expression,
      result: typeof parsed.result === 'string' ? cleanText(parsed.result, 256) : '',
      mode: parsed.mode,
      angleMode: parsed.mode === 'scientific' ? parsed.angleMode : 'DEG',
      approximate: parsed.approximate === true,
      createdAt: validDate(parsed.createdAt) ? parsed.createdAt : null,
      description: cleanText(parsed.description, 240),
    };
  }

  createShareURL(baseURL, token) {
    const url = new URL(baseURL);
    url.search = '';
    url.hash = `share=${token}`;
    return url.toString();
  }

  readShareHash(hash = '') {
    const value = String(hash || '').replace(/^#/, '');
    return new URLSearchParams(value).get('share') || '';
  }
}

export const dataTransferLimits = Object.freeze({ maxImportBytes: MAX_IMPORT_BYTES, maxHistory: MAX_HISTORY, maxFavorites: MAX_FAVORITES, maxCollections: MAX_COLLECTIONS });
