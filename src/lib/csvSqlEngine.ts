export interface SqlQueryResult {
  headers: string[];
  rows: string[][];
}

/**
 * Pure-TS in-browser SQL runner over CSV tables.
 * Supports: SELECT (* | cols | COUNT(*) | SUM(col) | AVG(col) | MIN(col) | MAX(col)),
 * WHERE (col = | != | > | < | >= | <= | LIKE), GROUP BY col, ORDER BY col [ASC|DESC], LIMIT n.
 */
export function runCsvSql(csvText: string, sql: string): SqlQueryResult {
  const rawLines = csvText
    .trim()
    .split('\n')
    .map((l) => l.split(',').map((c) => c.trim()));
  if (rawLines.length === 0) return { headers: [], rows: [] };

  const headers = rawLines[0];
  let records = rawLines.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, i) => {
      rec[h] = r[i] ?? '';
    });
    return rec;
  });

  // WHERE clause
  const whereMatch = /\bWHERE\s+(.+?)(?=\s+\bGROUP\b|\s+\bORDER\b|\s+\bLIMIT\b|$)/i.exec(sql);
  if (whereMatch) {
    const cond = whereMatch[1].trim();
    const cmp = /^(\w+)\s*(=|!=|>=|<=|>|<|LIKE)\s*['"]?([^'"]+)['"]?$/i.exec(cond);
    if (cmp) {
      const [, col, op, val] = cmp;
      records = records.filter((rec) => {
        const cell = rec[col] ?? '';
        const cn = parseFloat(cell);
        const vn = parseFloat(val);
        switch (op.toUpperCase()) {
          case '=':
            return cell.toLowerCase() === val.toLowerCase();
          case '!=':
            return cell.toLowerCase() !== val.toLowerCase();
          case '>':
            return Number.isFinite(cn) && Number.isFinite(vn) && cn > vn;
          case '<':
            return Number.isFinite(cn) && Number.isFinite(vn) && cn < vn;
          case '>=':
            return Number.isFinite(cn) && Number.isFinite(vn) && cn >= vn;
          case '<=':
            return Number.isFinite(cn) && Number.isFinite(vn) && cn <= vn;
          case 'LIKE': {
            const pat = val.replace(/%/g, '.*');
            return new RegExp(`^${pat}$`, 'i').test(cell);
          }
          default:
            return true;
        }
      });
    }
  }

  // SELECT expressions
  const selMatch = /\bSELECT\s+(.+?)\s+\bFROM\b/i.exec(sql);
  const selectList = selMatch
    ? selMatch[1].split(',').map((s) => s.trim())
    : ['*'];

  // GROUP BY
  const grpMatch = /\bGROUP\s+BY\s+(\w+)/i.exec(sql);
  let outHeaders: string[] = [];
  let outRows: string[][] = [];

  const evalAgg = (expr: string, list: Record<string, string>[]): { label: string; value: string } => {
    const aliasMatch = /^(.+?)\s+AS\s+(\w+)$/i.exec(expr);
    const core = aliasMatch ? aliasMatch[1].trim() : expr.trim();
    const label = aliasMatch ? aliasMatch[2].trim() : core;

    if (/^COUNT\(\*\)$/i.test(core)) return { label, value: String(list.length) };
    const aggFn = /^(SUM|AVG|MIN|MAX)\((\w+)\)$/i.exec(core);
    if (aggFn) {
      const fn = aggFn[1].toUpperCase();
      const col = aggFn[2];
      const nums = list.map((r) => parseFloat(r[col] ?? '')).filter(Number.isFinite);
      if (nums.length === 0) return { label, value: '0' };
      if (fn === 'SUM') return { label, value: String(Number(nums.reduce((a, b) => a + b, 0).toFixed(4))) };
      if (fn === 'AVG') return { label, value: String(Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4))) };
      if (fn === 'MIN') return { label, value: String(Math.min(...nums)) };
      if (fn === 'MAX') return { label, value: String(Math.max(...nums)) };
    }
    return { label, value: list[0]?.[core] ?? '' };
  };

  if (grpMatch) {
    const grpCol = grpMatch[1];
    const groups = new Map<string, Record<string, string>[]>();
    for (const r of records) {
      const key = r[grpCol] ?? '';
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    const items = selectList[0] === '*' ? [grpCol, 'COUNT(*)'] : selectList;
    outHeaders = items.map((it) => {
      const am = /\s+AS\s+(\w+)$/i.exec(it);
      return am ? am[1] : it;
    });
    outRows = Array.from(groups.values()).map((grpList) => items.map((it) => evalAgg(it, grpList).value));
  } else {
    const cols = selectList[0] === '*' ? headers : selectList;
    outHeaders = cols.map((c) => {
      const am = /\s+AS\s+(\w+)$/i.exec(c);
      return am ? am[1] : c;
    });
    outRows = records.map((rec) =>
      cols.map((c) => {
        const core = c.replace(/\s+AS\s+\w+$/i, '').trim();
        return rec[core] ?? '';
      }),
    );
  }

  // ORDER BY
  const ordMatch = /\bORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?/i.exec(sql);
  if (ordMatch) {
    const ordCol = ordMatch[1];
    const desc = ordMatch[2]?.toUpperCase() === 'DESC';
    const colIdx = outHeaders.findIndex((h) => h.toLowerCase() === ordCol.toLowerCase());
    if (colIdx >= 0) {
      outRows.sort((a, b) => {
        const an = parseFloat(a[colIdx]);
        const bn = parseFloat(b[colIdx]);
        const cmp = Number.isFinite(an) && Number.isFinite(bn) ? an - bn : a[colIdx].localeCompare(b[colIdx]);
        return desc ? -cmp : cmp;
      });
    }
  }

  // LIMIT
  const limMatch = /\bLIMIT\s+(\d+)/i.exec(sql);
  if (limMatch) {
    outRows = outRows.slice(0, parseInt(limMatch[1], 10));
  }

  return { headers: outHeaders, rows: outRows };
}
