import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('projects have a dedicated route, collection, workspace and accessible forms', async () => {
  const html = await read('../../index.html');
  const main = await read('../../src/main.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  for (const id of ['view-projects', 'projects-count', 'projects-collection', 'projects-collection-count', 'project-workspace', 'project-create', 'project-editor-form', 'project-entry-form', 'project-entry-title-caption', 'project-section-form', 'project-scenario-form', 'add-current-to-project']) {
    assert.match(html, new RegExp(`id=["']${id}["']`), `Missing ${id}`);
  }
  assert.match(html, /data-view="projects"/);
  assert.match(main, /new ProjectModel\(\)/);
  assert.match(main, /new ProjectService\(\)/);
  assert.match(main, /new ProjectView\(\)/);
  for (const marker of ['renderProjects()', 'submitProjectEntry(event)', 'addCurrentCalculationToProject()', 'openProjectCalculation(entry)', 'save-template', 'use-template', 'export-json', 'export-csv']) assert.ok(controller.includes(marker), marker);
  assert.match(controller, /projectFilter: this\.projectModel\?\.filter/);
});

test('project templates are read-only previews and sections can be organized', async () => {
  const view = await read('../../src/views/ProjectView.js');
  const model = await read('../../src/models/ProjectModel.js');
  const controller = await read('../../src/controllers/CalculatorController.js');
  assert.match(view, /project\.kind === 'project' \? `.*project-section-actions/s);
  assert.match(view, /delete-template/);
  assert.match(view, /kindSelect\.disabled = Boolean\(entry\)/);
  assert.match(view, /project\.kind === 'project' \? `<div class="project-entry-actions"/);
  assert.match(model, /renameSection\(/);
  assert.match(model, /removeSection\(/);
  assert.match(model, /destination\.entries\.push\(\.\.\.removed\.entries\)/);
  assert.match(controller, /projectModel\.renameSection/);
  assert.match(controller, /projectModel\.removeSection/);
});

test('project styles, service worker cache and offline shell include the project modules', async () => {
  const mainCss = await read('../../src/styles/main.css');
  const css = await read('../../src/styles/projects.css');
  const worker = await read('../../sw.js');
  assert.match(mainCss, /projects\.css/);
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /var\(--surface\)/);
  assert.match(worker, /calculadora-static-v36/);
  for (const file of ['ProjectModel.js', 'ProjectService.js', 'ProjectView.js', 'projects.css']) assert.match(worker, new RegExp(file.replace('.', '\\.')));
});
