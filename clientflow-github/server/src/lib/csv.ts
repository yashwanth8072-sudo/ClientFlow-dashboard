/**
 * RFC-4180 CSV builder with formula-injection protection and UTF-8 BOM for Excel.
 */
function sanitizeCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str =
    value instanceof Date ? value.toISOString().slice(0, 10) : String(value);

  // Guard against CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

export function buildCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const headerLine = columns.map((col) => sanitizeCell(col.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => sanitizeCell(col.value(row))).join(',')
  );
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}
