import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CloudSyncService } from '../../src/services/CloudSyncService.js';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const id = '10000000-0000-4000-8000-000000000001';
const sectionId = '10000000-0000-4000-8000-000000000002';
const entryId = '10000000-0000-4000-8000-000000000003';
const recordId = '10000000-0000-4000-8000-000000000004';
const sourceProject = () => ({
  id, name: 'Remodelación', description: 'Trabajo', kind: 'project',
  sections: [{ id: sectionId, name: 'Materiales', entries: [{
    id: entryId, kind: 'calculation', title: 'Área', description: 'Superficie', note: 'Medidas verificadas',
    recordId, sourceRecord: { id: recordId, recordType: 'calculation', expression: '4 * 5', result: '20', mode: 'standard', angleMode: null },
    amount: 20, unit: 'm²', includeInSummary: true, createdAt: '2026-12-14T00:00:00.000Z',
  }] }],
  scenarios: [{ id: '10000000-0000-4000-8000-000000000005', name: 'Inicial', total: 100, unit: 'COP', note: '', createdAt: '2026-12-14T00:00:00.000Z' }],
  createdAt: '2026-12-14T00:00:00.000Z', updatedAt: '2026-12-14T00:00:00.000Z', lastUsedAt: null, originTemplateId: null,
});

test('cloud sync sends project content, snapshots, scenarios and deletion tombstones', async () => {
  let payload;
  const api = { request: async (_name, body) => { payload = body; return { history: [], favorites: [], templates: [], graphs: [], savedAnalyses: [], projects: [sourceProject()] }; } };
  const service = new CloudSyncService(api);
  const result = await service.syncAll({ history: [], favorites: [], preferences: {}, projects: [sourceProject()], deletedProjectIds: [id] });
  assert.equal(payload.action, 'sync');
  assert.equal(payload.projects[0].sections[0].entries[0].sourceRecord.expression, '4 * 5');
  assert.equal(payload.projects[0].scenarios[0].total, 100);
  assert.deepEqual(payload.deletedProjectIds, [id]);
  assert.equal(result.projects[0].id, id);
  assert.equal(result.projects[0].sections[0].entries[0].note, 'Medidas verificadas');
});

test('fetch normalizer preserves reusable workbook data and template origin', async () => {
  const project = sourceProject();
  const service = new CloudSyncService({ request: async () => ({ projects: [{ ...project, kind: 'template', originTemplateId: id }] }) });
  const data = await service.fetchAll();
  assert.equal(data.projects[0].kind, 'template');
  assert.equal(data.projects[0].sections[0].entries[0].recordId, recordId);
  assert.equal(data.projects[0].originTemplateId, id);
});

test('private Edge Function validates nested project data and scopes queries and deletions to the session user', async () => {
  const edge = await read('../../supabase/functions/cloud-data/index.ts');
  assert.match(edge, /function normalizeSavedProjects\(items: unknown\)/);
  assert.match(edge, /project\.sections\.length > 20/);
  assert.match(edge, /totalEntries > 10000/);
  assert.match(edge, /projectEntryCount > 100/);
  assert.match(edge, /PROJECTS_PAYLOAD_LIMIT/);
  assert.match(edge, /db\.from\('saved_projects'\)[\s\S]*?\.eq\('user_id', userId\)/);
  assert.match(edge, /db\.from\('saved_projects'\)\.delete\(\)\.eq\('user_id', identity\.userId\)/);
  assert.match(edge, /db\.from\('saved_projects'\)\.upsert\(rows, \{ onConflict: 'user_id,client_id' \}\)/);
  assert.match(edge, /authenticate\(req\)/);
  assert.match(edge, /body\.deletedProjectIds/);
  assert.match(edge, /origin_template_id/);
  assert.doesNotMatch(edge, /auth\.getUser|auth\.uid\(\)/);
});
