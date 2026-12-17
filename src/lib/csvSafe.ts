const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return FORMULA_PREFIX.test(str) ? `'${str}` : str;
}

export function neutralizeCsvRows(rows: string[][]): string[][] {
  return rows.map((row) => row.map((cell) => neutralizeCsvCell(cell)));
}
