function csvCell(value) {
  let text = String(value ?? '');
  // Prevent spreadsheet formula injection when a CSV is opened in Excel/LibreOffice.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export class ProjectService {
  buildExport(project, model) {
    const summary = model.summary(project);
    return {
      format: 'calculadora-project',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      summary,
      project,
    };
  }

  toJSON(project, model) {
    return JSON.stringify(this.buildExport(project, model), null, 2);
  }

  toCSV(project) {
    const rows = [['Sección', 'Tipo', 'Título', 'Descripción', 'Expresión', 'Resultado', 'Nota', 'Importe', 'Unidad']];
    for (const section of project.sections) {
      for (const entry of section.entries) {
        rows.push([
          section.name,
          entry.kind === 'calculation' ? (entry.sourceRecord?.recordType || 'calculation') : 'note',
          entry.title,
          entry.description,
          entry.sourceRecord?.expression || '',
          entry.sourceRecord?.result || '',
          entry.note,
          entry.amount ?? '',
          entry.unit,
        ]);
      }
    }
    for (const scenario of project.scenarios || []) {
      rows.push(['Escenarios', 'scenario', scenario.name, 'Alternativa del proyecto', '', '', scenario.note || '', scenario.total ?? '', scenario.unit || '']);
    }
    return `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
  }

  download(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  exportJSON(project, model) {
    const filename = `${this.slug(project.name)}.calculadora.json`;
    this.download(filename, this.toJSON(project, model), 'application/json;charset=utf-8');
  }

  exportCSV(project) {
    const filename = `${this.slug(project.name)}.csv`;
    this.download(filename, this.toCSV(project), 'text/csv;charset=utf-8');
  }

  slug(value) {
    return String(value || 'proyecto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'proyecto';
  }
}
