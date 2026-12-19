import test from 'node:test';
import assert from 'node:assert/strict';
import { ProjectModel, PROJECT_LIMITS } from '../../src/models/ProjectModel.js';
import { ProjectService } from '../../src/services/ProjectService.js';

const calculation = () => ({
  id: crypto.randomUUID(), recordType: 'calculation', expression: '12 * 4', result: '48',
  mode: 'standard', angleMode: null, createdAt: new Date().toISOString(),
});

test('a workbook groups independent calculation snapshots and notes by section', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Remodelación', description: 'Presupuesto de habitación' });
  const materials = model.addSection(project.id, 'Materiales');
  const record = calculation();
  const entry = model.addEntry(project.id, materials.id, {
    kind: 'calculation', title: 'Superficie del piso', description: 'Medidas interiores',
    recordId: record.id, sourceRecord: record, amount: 48, unit: 'm²', includeInSummary: true,
  });
  const note = model.addEntry(project.id, project.sections[0].id, { kind: 'note', title: 'Pendiente', note: 'Confirmar zócalos' });
  assert.equal(project.sections.length, 2);
  assert.equal(entry.sourceRecord.expression, '12 * 4');
  assert.equal(note.kind, 'note');
  assert.equal(model.summary(project).calculations, 1);
  assert.equal(model.summary(project).notes, 1);
  assert.equal(model.summary(project).referenceTotals[0].total, 48);
});

test('entries can be edited, moved and removed without deleting calculation source snapshots', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Trabajo' });
  const source = calculation();
  const entry = model.addEntry(project.id, project.sections[0].id, { kind: 'calculation', title: 'Área', sourceRecord: source, recordId: source.id });
  const section = model.addSection(project.id, 'Costos');
  assert.equal(model.updateEntry(project.id, entry.id, { note: 'Revisar medición', amount: 1200, unit: 'COP', includeInSummary: true }).note, 'Revisar medición');
  assert.equal(model.moveEntry(project.id, entry.id, section.id), true);
  assert.equal(project.sections[1].entries[0].sourceRecord.id, source.id);
  assert.equal(model.removeEntry(project.id, entry.id), true);
  assert.equal(model.summary(project).entries, 0);
});

test('renaming and removing a section preserves and relocates its entries', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Proyecto' });
  const first = project.sections[0];
  const second = model.addSection(project.id, 'Antigua');
  model.addEntry(project.id, second.id, { kind: 'note', title: 'Nota', note: 'No perder' });
  model.renameSection(project.id, second.id, 'Nueva');
  assert.equal(second.name, 'Nueva');
  assert.equal(model.removeSection(project.id, second.id), true);
  assert.equal(project.sections.length, 1);
  assert.equal(first.entries[0].note, 'No perder');
  assert.throws(() => model.removeSection(project.id, first.id), /al menos una sección/);
});

test('projects can be duplicated and converted to reusable independent templates', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Presupuesto' });
  const record = calculation();
  const entry = model.addEntry(project.id, project.sections[0].id, { kind: 'calculation', title: 'Cantidad', sourceRecord: record, recordId: record.id });
  const duplicate = model.duplicate(project.id);
  assert.notEqual(duplicate.id, project.id);
  assert.notEqual(duplicate.sections[0].id, project.sections[0].id);
  assert.notEqual(duplicate.sections[0].entries[0].id, entry.id);
  assert.equal(duplicate.sections[0].entries[0].sourceRecord.expression, record.expression);
  const template = model.saveAsTemplate(project.id, 'Presupuesto base');
  assert.equal(model.filter, 'templates');
  assert.equal(model.selectedId, template.id);
  const created = model.instantiateTemplate(template.id);
  assert.equal(created.kind, 'project');
  assert.notEqual(created.sections[0].id, template.sections[0].id);
  assert.equal(created.sections[0].entries[0].recordId, null);
  assert.equal(created.sections[0].entries[0].sourceRecord.id, record.id);
});

test('scenario comparison only compares amounts with matching units', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Alternativas' });
  model.addScenario(project.id, { name: 'Básico', total: 1000, unit: 'COP' });
  model.addScenario(project.id, { name: 'Premium', total: 1350, unit: 'cop' });
  const result = model.compareScenarios(project);
  assert.equal(result.difference, 350);
  assert.equal(result.percent, 35);
  const other = model.create({ name: 'Unidades no coincidentes' });
  model.addScenario(other.id, { name: 'A', total: 10, unit: 'kg' });
  model.addScenario(other.id, { name: 'B', total: 20, unit: 'm²' });
  assert.equal(model.compareScenarios(other).incompatible, true);
});

test('project limits are enforced and loaded entries are capped across all sections', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Límites' });
  for (let index = 0; index < PROJECT_LIMITS.MAX_ENTRIES; index += 1) model.addEntry(project.id, project.sections[0].id, { kind: 'note', title: `Nota ${index}` });
  assert.throws(() => model.addEntry(project.id, project.sections[0].id, { kind: 'note', title: 'Exceso' }), /hasta 100 elementos/);
  assert.equal(model.normalize({ name: 'Carga', sections: Array.from({ length: 20 }, (_, index) => ({ id: crypto.randomUUID(), name: `S${index}`, entries: Array.from({ length: 100 }, (_, item) => ({ id: crypto.randomUUID(), kind: 'note', title: `N${item}` })) })) }).sections.flatMap((section) => section.entries).length, 100);
});

test('CSV export includes sections and scenarios and neutralizes spreadsheet formulas', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Exportar' });
  model.addEntry(project.id, project.sections[0].id, { kind: 'note', title: '=HYPERLINK("https://bad")', note: '+CMD' });
  model.addScenario(project.id, { name: 'Opción A', total: 125, unit: 'COP', note: 'Inicial' });
  const csv = new ProjectService().toCSV(project);
  assert.match(csv, /Escenarios/);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(csv, /'\+CMD/);
  assert.match(new ProjectService().toJSON(project, model), /calculadora-project/);
});


test('calculation entries require a recoverable snapshot and invalid reference amounts are not summarized', () => {
  const model = new ProjectModel();
  const project = model.create({ name: 'Snapshot obligatorio' });
  assert.throws(() => model.addEntry(project.id, project.sections[0].id, { kind: 'calculation', title: 'Sin instantánea' }), /no es válido/);
  const record = calculation();
  const entry = model.addEntry(project.id, project.sections[0].id, { kind: 'calculation', title: 'Área', sourceRecord: record, recordId: 'not-the-source-id', amount: 1e20, unit: 'm²', includeInSummary: true });
  assert.equal(entry.recordId, record.id);
  assert.equal(entry.amount, null);
  assert.equal(model.summary(project).referenceTotals.length, 0);
});
