import Papa from 'papaparse';

export interface SqlTableData {
  headers: string[];
  rows: Record<string, string>[];
}

export interface SqlQueryResult {
  headers: string[];
  rows: string[][];
  columnTypes: Array<'number' | 'text'>;
  rowCount: number;
  durationMs: number;
}

export function sanitizeTableName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').toLowerCase();
  const cleaned = base.replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (!cleaned) return 'table_1';
  return /^[0-9]/.test(cleaned) ? `t_${cleaned}` : cleaned;
}

export function parseCsvTable(csvText: string): SqlTableData {
  const trimmed = csvText.trim();
  if (!trimmed) return { headers: [], rows: [] };

  const parsed = Papa.parse<string[]>(trimmed, {
    skipEmptyLines: true,
  });

  const data = parsed.data;
  if (!data || data.length === 0) return { headers: [], rows: [] };

  const rawHeaders = data[0].map((h, i) => {
    const clean = String(h ?? '').trim();
    return clean || `col_${i + 1}`;
  });

  // Deduplicate header names gently if repeated
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const key = h.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rows = data.slice(1).map((r) => {
    const rec: Record<string, string> = {};
    headers.forEach((h, i) => {
      rec[h] = String(r[i] ?? '').trim();
    });
    return rec;
  });

  return { headers, rows };
}

function stripSqlCommentsAndSemicolon(sql: string): string {
  let out = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (!inSingle && !inDouble && ch === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      out += ' ';
      continue;
    }
    if (!inSingle && !inDouble && ch === '/' && next === '*') {
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
      i++;
      out += ' ';
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    }
    out += ch;
  }
  return out.trim().replace(/;+\s*$/, '').trim();
}

function splitTopLevel(str: string, delimiter = ','): string[] {
  const parts: string[] = [];
  let cur = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && str[i + 1] === "'") {
        cur += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (!inSingle && !inDouble) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === delimiter && depth === 0) {
        parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim() !== '') parts.push(cur.trim());
  return parts;
}

/**
 * Find the earliest top-level match of any SQL keyword outside parentheses/quotes.
 */
function findTopLevelKeyword(sql: string, keywords: string[], startIndex = 0): { keyword: string; index: number } | null {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = startIndex; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inDouble) {
      if (inSingle && sql[i + 1] === "'") {
        i++;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (ch === '(') {
      depth++;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;

    // Must be at word boundary before
    if (i > 0 && /[A-Za-z0-9_.]/.test(sql[i - 1])) continue;

    const rest = sql.slice(i);
    for (const kw of keywords) {
      const rx = new RegExp(`^(${kw.replace(/\s+/g, '\\s+')})(?=\\s|$|\\()`, 'i');
      const m = rx.exec(rest);
      if (m) {
        return { keyword: kw.toUpperCase(), index: i };
      }
    }
  }
  return null;
}

type CondToken =
  | { type: 'LP' }
  | { type: 'RP' }
  | { type: 'AND' }
  | { type: 'OR' }
  | { type: 'NOT' }
  | { type: 'IS_NULL' }
  | { type: 'IS_NOT_NULL' }
  | { type: 'IN' }
  | { type: 'NOT_IN' }
  | { type: 'LIKE' }
  | { type: 'NOT_LIKE' }
  | { type: 'ILIKE' }
  | { type: 'OP'; value: string }
  | { type: 'STR'; value: string }
  | { type: 'NUM'; value: number }
  | { type: 'IDENT'; value: string }
  | { type: 'COMMA' };

function tokenizeCondition(expr: string): CondToken[] {
  const tokens: CondToken[] = [];
  let i = 0;
  const s = expr.trim();

  while (i < s.length) {
    if (/\s/.test(s[i])) {
      i++;
      continue;
    }
    if (s[i] === '(') {
      tokens.push({ type: 'LP' });
      i++;
      continue;
    }
    if (s[i] === ')') {
      tokens.push({ type: 'RP' });
      i++;
      continue;
    }
    if (s[i] === ',') {
      tokens.push({ type: 'COMMA' });
      i++;
      continue;
    }
    if (s[i] === "'" || s[i] === '"') {
      const quote = s[i];
      i++;
      let val = '';
      while (i < s.length) {
        if (s[i] === quote) {
          if (s[i + 1] === quote) {
            val += quote;
            i += 2;
            continue;
          }
          i++;
          break;
        }
        val += s[i];
        i++;
      }
      tokens.push({ type: quote === '"' && tokens.length === 0 ? 'IDENT' : 'STR', value: val });
      continue;
    }

    const twoChar = s.slice(i, i + 2);
    if (twoChar === '!=' || twoChar === '<>' || twoChar === '>=' || twoChar === '<=') {
      tokens.push({ type: 'OP', value: twoChar === '<>' ? '!=' : twoChar });
      i += 2;
      continue;
    }
    if (s[i] === '=' || s[i] === '>' || s[i] === '<') {
      tokens.push({ type: 'OP', value: s[i] });
      i++;
      continue;
    }

    // Number (including negative numbers when not preceded by IDENT/NUM/RP)
    const prev = tokens[tokens.length - 1];
    const allowNeg = !prev || prev.type === 'LP' || prev.type === 'OP' || prev.type === 'COMMA' || prev.type === 'AND' || prev.type === 'OR';
    const numMatch = allowNeg ? /^-?\d+(?:\.\d+)?(?=\s|$|\)|,)/.exec(s.slice(i)) : /^\d+(?:\.\d+)?(?=\s|$|\)|,)/.exec(s.slice(i));
    if (numMatch) {
      tokens.push({ type: 'NUM', value: Number(numMatch[0]) });
      i += numMatch[0].length;
      continue;
    }

    // Compound multi-word SQL keywords
    const rest = s.slice(i);
    const isNotNull = /^IS\s+NOT\s+NULL\b/i.exec(rest);
    if (isNotNull) {
      tokens.push({ type: 'IS_NOT_NULL' });
      i += isNotNull[0].length;
      continue;
    }
    const isNull = /^IS\s+NULL\b/i.exec(rest);
    if (isNull) {
      tokens.push({ type: 'IS_NULL' });
      i += isNull[0].length;
      continue;
    }
    const notIn = /^NOT\s+IN\b/i.exec(rest);
    if (notIn) {
      tokens.push({ type: 'NOT_IN' });
      i += notIn[0].length;
      continue;
    }
    const notLike = /^NOT\s+(?:I?LIKE)\b/i.exec(rest);
    if (notLike) {
      tokens.push({ type: 'NOT_LIKE' });
      i += notLike[0].length;
      continue;
    }

    // Identifiers / aggregate calls like COUNT(*) or SUM(salary) or table.col
    const aggIdent = /^(?:COUNT\(\*\)|(?:COUNT|SUM|AVG|MIN|MAX)\(\s*(?:DISTINCT\s+)?[A-Za-z0-9_.*]+\s*\))/i.exec(rest);
    if (aggIdent) {
      tokens.push({ type: 'IDENT', value: aggIdent[0].replace(/\s+/g, ' ').trim() });
      i += aggIdent[0].length;
      continue;
    }

    const wordMatch = /^[A-Za-z_][A-Za-z0-9_.*]*/.exec(rest);
    if (wordMatch) {
      const w = wordMatch[0];
      const upper = w.toUpperCase();
      if (upper === 'AND') tokens.push({ type: 'AND' });
      else if (upper === 'OR') tokens.push({ type: 'OR' });
      else if (upper === 'NOT') tokens.push({ type: 'NOT' });
      else if (upper === 'IN') tokens.push({ type: 'IN' });
      else if (upper === 'LIKE') tokens.push({ type: 'LIKE' });
      else if (upper === 'ILIKE') tokens.push({ type: 'ILIKE' });
      else tokens.push({ type: 'IDENT', value: w });
      i += w.length;
      continue;
    }

    throw new Error(`Unexpected token near "${s.slice(i, i + 16)}" in SQL condition.`);
  }

  return tokens;
}

type CellResolver = (ident: string) => string | undefined;

function buildConditionEvaluator(expr: string): (resolve: CellResolver) => boolean {
  const tokens = tokenizeCondition(expr);
  if (tokens.length === 0) return () => true;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const resolveOperand = (tok: CondToken, resolve: CellResolver): { val: string; isLiteral: boolean } => {
    if (tok.type === 'STR') return { val: tok.value, isLiteral: true };
    if (tok.type === 'NUM') return { val: String(tok.value), isLiteral: true };
    if (tok.type === 'IDENT') {
      const looked = resolve(tok.value);
      if (looked !== undefined) return { val: looked, isLiteral: false };
      return { val: '', isLiteral: false };
    }
    throw new Error('Invalid operand in WHERE/HAVING expression.');
  };

  const compareVals = (a: string, op: string, b: string): boolean => {
    const an = a === '' ? NaN : Number(a);
    const bn = b === '' ? NaN : Number(b);
    const bothNumeric = a.trim() !== '' && b.trim() !== '' && Number.isFinite(an) && Number.isFinite(bn);
    switch (op) {
      case '=':
        return bothNumeric ? an === bn : a.toLowerCase() === b.toLowerCase();
      case '!=':
        return bothNumeric ? an !== bn : a.toLowerCase() !== b.toLowerCase();
      case '>':
        return bothNumeric ? an > bn : a.localeCompare(b) > 0;
      case '<':
        return bothNumeric ? an < bn : a.localeCompare(b) < 0;
      case '>=':
        return bothNumeric ? an >= bn : a.localeCompare(b) >= 0;
      case '<=':
        return bothNumeric ? an <= bn : a.localeCompare(b) <= 0;
      default:
        return false;
    }
  };

  const parsePrimary = (): ((resolve: CellResolver) => boolean) => {
    const t = peek();
    if (!t) throw new Error('Unexpected end of WHERE/HAVING expression.');

    if (t.type === 'NOT') {
      consume();
      const inner = parsePrimary();
      return (resolve) => !inner(resolve);
    }

    if (t.type === 'LP') {
      consume();
      const inner = parseOr();
      const close = consume();
      if (!close || close.type !== 'RP') {
        throw new Error('Unmatched "(" in WHERE/HAVING expression.');
      }
      return inner;
    }

    const leftTok = consume();
    const next = peek();
    if (!next) {
      throw new Error('Incomplete comparison in WHERE/HAVING expression.');
    }

    if (next.type === 'IS_NULL' || next.type === 'IS_NOT_NULL') {
      consume();
      const wantNull = next.type === 'IS_NULL';
      return (resolve) => {
        const v = resolveOperand(leftTok, resolve).val;
        const isEmpty = v === '' || v.toLowerCase() === 'null';
        return wantNull ? isEmpty : !isEmpty;
      };
    }

    if (next.type === 'IN' || next.type === 'NOT_IN') {
      consume();
      const negate = next.type === 'NOT_IN';
      const lp = consume();
      if (!lp || lp.type !== 'LP') throw new Error('Expected "(" after IN.');
      const items: string[] = [];
      while (peek() && peek()!.type !== 'RP') {
        const item = consume();
        if (item.type === 'STR') items.push(item.value.toLowerCase());
        else if (item.type === 'NUM') items.push(String(item.value).toLowerCase());
        else if (item.type === 'IDENT') items.push(item.value.toLowerCase());
        if (peek()?.type === 'COMMA') consume();
      }
      const rp = consume();
      if (!rp || rp.type !== 'RP') throw new Error('Expected ")" closing IN list.');
      return (resolve) => {
        const lv = resolveOperand(leftTok, resolve).val.toLowerCase();
        const found = items.includes(lv);
        return negate ? !found : found;
      };
    }

    if (next.type === 'LIKE' || next.type === 'ILIKE' || next.type === 'NOT_LIKE') {
      consume();
      const negate = next.type === 'NOT_LIKE';
      const patTok = consume();
      const rawPat = patTok.type === 'STR' || patTok.type === 'IDENT' ? patTok.value : patTok.type === 'NUM' ? String(patTok.value) : '';
      const escaped = rawPat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
      const rx = new RegExp(`^${escaped}$`, 'i');
      return (resolve) => {
        const lv = resolveOperand(leftTok, resolve).val;
        const hit = rx.test(lv);
        return negate ? !hit : hit;
      };
    }

    if (next.type === 'OP') {
      consume();
      const rightTok = consume();
      if (!rightTok) throw new Error(`Missing value after "${next.value}".`);
      const op = next.value;
      return (resolve) => {
        const lv = resolveOperand(leftTok, resolve).val;
        const rv = resolveOperand(rightTok, resolve).val;
        return compareVals(lv, op, rv);
      };
    }

    throw new Error('Expected comparison operator (=, !=, >, <, LIKE, IN, IS NULL).');
  };

  const parseAnd = (): ((resolve: CellResolver) => boolean) => {
    let left = parsePrimary();
    while (peek()?.type === 'AND') {
      consume();
      const right = parsePrimary();
      const prevLeft = left;
      left = (resolve) => prevLeft(resolve) && right(resolve);
    }
    return left;
  };

  const parseOr = (): ((resolve: CellResolver) => boolean) => {
    let left = parseAnd();
    while (peek()?.type === 'OR') {
      consume();
      const right = parseAnd();
      const prevLeft = left;
      left = (resolve) => prevLeft(resolve) || right(resolve);
    }
    return left;
  };

  const fn = parseOr();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing tokens in WHERE/HAVING clause.');
  }
  return fn;
}

type JoinedRow = Record<string, string>;

function findTable(tables: Record<string, SqlTableData>, rawName: string): { key: string; table: SqlTableData } {
  const target = rawName.replace(/^["`]|["`]$/g, '').trim();
  const exact = Object.entries(tables).find(([k]) => k.toLowerCase() === target.toLowerCase());
  if (exact) return { key: exact[0], table: exact[1] };

  const clean = sanitizeTableName(target);
  const bySanitized = Object.entries(tables).find(([k]) => sanitizeTableName(k) === clean);
  if (bySanitized) return { key: bySanitized[0], table: bySanitized[1] };

  const available = Object.keys(tables).join(', ') || 'none';
  throw new Error(`Unknown table "${target}". Available tables: ${available}.`);
}

function getColumnCi(rec: Record<string, string>, colName: string): string | undefined {
  if (colName in rec) return rec[colName];
  const lower = colName.toLowerCase();
  for (const k of Object.keys(rec)) {
    if (k.toLowerCase() === lower) return rec[k];
  }
  return undefined;
}

function makeColumnResolver(
  row: JoinedRow,
  aliasToCols: Map<string, Set<string>>,
): (ident: string) => string | undefined {
  return (ident: string): string | undefined => {
    const clean = ident.replace(/^["`]|["`]$/g, '').trim();
    if (clean.includes('.')) {
      const direct = getColumnCi(row, clean);
      if (direct !== undefined) return direct;
      const [tblAlias, col] = clean.split('.', 2);
      const exactKey = `${tblAlias.toLowerCase()}.${col.toLowerCase()}`;
      for (const k of Object.keys(row)) {
        if (k.toLowerCase() === exactKey) return row[k];
      }
      if (aliasToCols.has(tblAlias.toLowerCase())) {
        return '';
      }
      return undefined;
    }

    // Unqualified column name: look for direct match or unique prefixed match
    const lower = clean.toLowerCase();
    for (const k of Object.keys(row)) {
      const dotIdx = k.indexOf('.');
      const short = dotIdx >= 0 ? k.slice(dotIdx + 1) : k;
      if (short.toLowerCase() === lower) return row[k];
    }
    return undefined;
  };
}

interface ParsedSelectExpr {
  raw: string;
  core: string;
  alias: string;
}

function parseSelectItem(item: string): ParsedSelectExpr {
  const m = /^(.+?)\s+AS\s+(?:"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*))$/i.exec(item.trim());
  if (m) {
    const core = m[1].trim();
    const alias = (m[2] ?? m[3]).trim();
    return { raw: item, core, alias };
  }
  const clean = item.trim();
  const short = clean.includes('.') && !clean.includes('(') ? clean.split('.')[1] : clean;
  return { raw: item, core: clean, alias: short };
}

function isAggregateExpr(core: string): boolean {
  return /^(COUNT|SUM|AVG|MIN|MAX)\(/i.test(core.trim());
}

function evaluateAggregateExpr(
  core: string,
  groupRows: JoinedRow[],
  resolveRow: (r: JoinedRow, ident: string) => string | undefined,
): string {
  const clean = core.trim();
  if (/^COUNT\(\s*\*\s*\)$/i.test(clean)) {
    return String(groupRows.length);
  }

  const distinctCountMatch = /^COUNT\(\s*DISTINCT\s+([A-Za-z0-9_.]+)\s*\)$/i.exec(clean);
  if (distinctCountMatch) {
    const col = distinctCountMatch[1];
    const set = new Set(
      groupRows
        .map((r) => resolveRow(r, col) ?? '')
        .filter((v) => v !== '' && v.toLowerCase() !== 'null'),
    );
    return String(set.size);
  }

  const aggMatch = /^(COUNT|SUM|AVG|MIN|MAX)\(\s*([A-Za-z0-9_.]+)\s*\)$/i.exec(clean);
  if (aggMatch) {
    const fn = aggMatch[1].toUpperCase();
    const col = aggMatch[2];
    const vals = groupRows
      .map((r) => resolveRow(r, col) ?? '')
      .filter((v) => v !== '' && v.toLowerCase() !== 'null');
    if (fn === 'COUNT') return String(vals.length);

    const nums = vals.map(Number).filter(Number.isFinite);
    if (nums.length === 0) return fn === 'SUM' || fn === 'AVG' ? '0' : '';
    if (fn === 'SUM') return String(Number(nums.reduce((a, b) => a + b, 0).toFixed(4)));
    if (fn === 'AVG') return String(Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(4)));
    if (fn === 'MIN') return String(Math.min(...nums));
    if (fn === 'MAX') return String(Math.max(...nums));
  }

  return resolveRow(groupRows[0] ?? {}, clean) ?? '';
}

export function runMultiTableSql(tables: Record<string, SqlTableData>, rawSql: string): SqlQueryResult {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const sql = stripSqlCommentsAndSemicolon(rawSql);
  if (!sql) {
    throw new Error('Enter a SQL query to run.');
  }

  const selectHead = /^\s*SELECT\s+/i.exec(sql);
  if (!selectHead) {
    throw new Error('Query must begin with SELECT.');
  }

  const fromKw = findTopLevelKeyword(sql, ['FROM'], selectHead[0].length);
  if (!fromKw) {
    throw new Error('Query must include a FROM <table> clause.');
  }

  let selectPart = sql.slice(selectHead[0].length, fromKw.index).trim();
  let isDistinct = false;
  if (/^DISTINCT\s+/i.test(selectPart)) {
    isDistinct = true;
    selectPart = selectPart.replace(/^DISTINCT\s+/i, '').trim();
  }
  if (!selectPart) {
    throw new Error('SELECT clause cannot be empty.');
  }

  // Locate optional major clauses after FROM
  const clauseNames = ['WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET'];
  const boundaries: Array<{ keyword: string; index: number }> = [];
  let scanFrom = fromKw.index + 4;
  while (scanFrom < sql.length) {
    const next = findTopLevelKeyword(sql, clauseNames, scanFrom);
    if (!next) break;
    boundaries.push(next);
    scanFrom = next.index + next.keyword.length;
  }

  const getClauseSlice = (name: string, startAfterFrom = false): string | null => {
    if (startAfterFrom) {
      const end = boundaries[0]?.index ?? sql.length;
      return sql.slice(fromKw.index + 4, end).trim();
    }
    const idx = boundaries.findIndex((b) => b.keyword === name);
    if (idx === -1) return null;
    const start = boundaries[idx].index + boundaries[idx].keyword.length;
    const end = boundaries[idx + 1]?.index ?? sql.length;
    return sql.slice(start, end).trim();
  };

  const fromSegment = getClauseSlice('FROM', true) ?? '';
  if (!fromSegment) {
    throw new Error('FROM clause requires a table name.');
  }

  // Parse FROM <baseTable> [AS alias] followed by zero or more [INNER|LEFT [OUTER]] JOIN ... ON ...
  const joinRx = /\b(INNER\s+JOIN|LEFT\s+(?:OUTER\s+)?JOIN|JOIN)\s+/gi;
  const joinMatches = Array.from(fromSegment.matchAll(joinRx));

  const baseSpec = (joinMatches.length > 0 ? fromSegment.slice(0, joinMatches[0].index) : fromSegment).trim();
  const baseParts = baseSpec.split(/\s+/);
  const baseTableName = baseParts[0];
  const baseAlias =
    baseParts.length >= 3 && baseParts[1].toUpperCase() === 'AS'
      ? baseParts[2]
      : baseParts.length >= 2
      ? baseParts[1]
      : baseTableName;

  const { table: baseTable } = findTable(tables, baseTableName);
  const aliasToCols = new Map<string, Set<string>>();
  const orderedHeaders: string[] = [];

  const registerAlias = (alias: string, tbl: SqlTableData) => {
    const aLower = alias.toLowerCase();
    const set = new Set<string>(tbl.headers);
    aliasToCols.set(aLower, set);
    for (const h of tbl.headers) {
      orderedHeaders.push(`${alias}.${h}`);
    }
  };
  registerAlias(baseAlias, baseTable);

  let workingRows: JoinedRow[] = baseTable.rows.map((r) => {
    const out: JoinedRow = {};
    for (const h of baseTable.headers) {
      out[`${baseAlias}.${h}`] = r[h] ?? '';
    }
    return out;
  });

  // Process JOINs sequentially
  for (let ji = 0; ji < joinMatches.length; ji++) {
    const jm = joinMatches[ji];
    const joinType = jm[1].toUpperCase().includes('LEFT') ? 'LEFT' : 'INNER';
    const bodyStart = (jm.index ?? 0) + jm[0].length;
    const bodyEnd = ji + 1 < joinMatches.length ? (joinMatches[ji + 1].index ?? fromSegment.length) : fromSegment.length;
    const joinBody = fromSegment.slice(bodyStart, bodyEnd).trim();

    const onSplit = /\s+ON\s+/i.exec(joinBody);
    if (!onSplit) {
      throw new Error(`JOIN clause "${joinBody}" must include ON <left_col> = <right_col>.`);
    }
    const rightSpec = joinBody.slice(0, onSplit.index).trim();
    const onClause = joinBody.slice(onSplit.index + onSplit[0].length).trim();

    const rParts = rightSpec.split(/\s+/);
    const rightTableName = rParts[0];
    const rightAlias =
      rParts.length >= 3 && rParts[1].toUpperCase() === 'AS'
        ? rParts[2]
        : rParts.length >= 2
        ? rParts[1]
        : rightTableName;

    const { table: rightTable } = findTable(tables, rightTableName);
    registerAlias(rightAlias, rightTable);

    const onEq = /^([A-Za-z0-9_.]+)\s*=\s*([A-Za-z0-9_.]+)$/.exec(onClause);
    if (!onEq) {
      throw new Error(`JOIN ON condition "${onClause}" must be in the form colA = colB.`);
    }
    const [, sideA, sideB] = onEq;

    // Identify which side belongs to left (existing workingRows) vs rightTable
    const isRightSide = (colRef: string): boolean => {
      if (colRef.includes('.')) {
        const [prefix] = colRef.split('.', 2);
        return prefix.toLowerCase() === rightAlias.toLowerCase() || prefix.toLowerCase() === rightTableName.toLowerCase();
      }
      return rightTable.headers.some((h) => h.toLowerCase() === colRef.toLowerCase());
    };

    const leftExpr = isRightSide(sideA) && !isRightSide(sideB) ? sideB : sideA;
    const rightExpr = leftExpr === sideA ? sideB : sideA;
    const rightColName = rightExpr.includes('.') ? rightExpr.split('.', 2)[1] : rightExpr;

    // Index rightTable by normalized join key for O(N + M) hash join
    const rightIndex = new Map<string, Record<string, string>[]>();
    for (const rr of rightTable.rows) {
      const val = (getColumnCi(rr, rightColName) ?? '').toLowerCase();
      const bucket = rightIndex.get(val);
      if (bucket) bucket.push(rr);
      else rightIndex.set(val, [rr]);
    }

    const nextRows: JoinedRow[] = [];
    for (const lr of workingRows) {
      const resolver = makeColumnResolver(lr, aliasToCols);
      const lVal = (resolver(leftExpr) ?? '').toLowerCase();
      const matches = lVal !== '' ? rightIndex.get(lVal) : undefined;

      if (matches && matches.length > 0) {
        for (const rr of matches) {
          const merged: JoinedRow = { ...lr };
          for (const h of rightTable.headers) {
            merged[`${rightAlias}.${h}`] = rr[h] ?? '';
          }
          nextRows.push(merged);
        }
      } else if (joinType === 'LEFT') {
        const merged: JoinedRow = { ...lr };
        for (const h of rightTable.headers) {
          merged[`${rightAlias}.${h}`] = '';
        }
        nextRows.push(merged);
      }
    }
    workingRows = nextRows;
  }

  const resolveJoinedCell = (row: JoinedRow, ident: string): string | undefined => {
    return makeColumnResolver(row, aliasToCols)(ident);
  };

  // WHERE
  const whereClause = getClauseSlice('WHERE');
  if (whereClause) {
    const predicate = buildConditionEvaluator(whereClause);
    workingRows = workingRows.filter((row) => predicate((ident) => resolveJoinedCell(row, ident)));
  }

  // SELECT expressions
  const rawSelectItems = splitTopLevel(selectPart, ',');
  const expandWildcard = (item: string): string[] => {
    const clean = item.trim();
    if (clean === '*') {
      return joinMatches.length === 0
        ? baseTable.headers
        : orderedHeaders;
    }
    const tblStar = /^([A-Za-z_][A-Za-z0-9_]*)\.\*$/.exec(clean);
    if (tblStar) {
      const alias = tblStar[1];
      const cols = aliasToCols.get(alias.toLowerCase());
      if (!cols) throw new Error(`Unknown table alias "${alias}" in SELECT ${clean}.`);
      return Array.from(cols).map((c) => `${alias}.${c}`);
    }
    return [clean];
  };

  const expandedSelects = rawSelectItems.flatMap(expandWildcard).map(parseSelectItem);
  const groupByClause = getClauseSlice('GROUP BY');
  const havingClause = getClauseSlice('HAVING');
  const hasAggregates = expandedSelects.some((s) => isAggregateExpr(s.core));

  let outHeaders = expandedSelects.map((s) => s.alias);
  let outRecords: Array<{ cells: string[]; evalIdent: (ident: string) => string | undefined }> = [];

  if (groupByClause || hasAggregates) {
    const groupCols = groupByClause
      ? splitTopLevel(groupByClause, ',').map((c) => c.trim())
      : [];

    const groups = new Map<string, JoinedRow[]>();
    if (groupCols.length === 0) {
      groups.set('__all__', workingRows);
    } else {
      for (const r of workingRows) {
        const keyParts = groupCols.map((gc) => resolveJoinedCell(r, gc) ?? '');
        const mapKey = JSON.stringify(keyParts);
        const list = groups.get(mapKey);
        if (list) list.push(r);
        else groups.set(mapKey, [r]);
      }
    }

    const havingPred = havingClause ? buildConditionEvaluator(havingClause) : null;

    for (const grpRows of groups.values()) {
      const cells = expandedSelects.map((sel) => evaluateAggregateExpr(sel.core, grpRows, resolveJoinedCell));
      const evalIdent = (ident: string): string | undefined => {
        // Match SELECT alias first
        const clean = ident.replace(/^["`]|["`]$/g, '').trim();
        const aliasIdx = expandedSelects.findIndex((s) => s.alias.toLowerCase() === clean.toLowerCase());
        if (aliasIdx >= 0) return cells[aliasIdx];
        if (isAggregateExpr(clean)) {
          return evaluateAggregateExpr(clean, grpRows, resolveJoinedCell);
        }
        return grpRows[0] ? resolveJoinedCell(grpRows[0], clean) : '';
      };

      if (havingPred && !havingPred(evalIdent)) {
        continue;
      }
      outRecords.push({ cells, evalIdent });
    }
  } else {
    outRecords = workingRows.map((row) => {
      const cells = expandedSelects.map((sel) => resolveJoinedCell(row, sel.core) ?? '');
      const evalIdent = (ident: string): string | undefined => {
        const clean = ident.replace(/^["`]|["`]$/g, '').trim();
        const aliasIdx = expandedSelects.findIndex((s) => s.alias.toLowerCase() === clean.toLowerCase());
        if (aliasIdx >= 0) return cells[aliasIdx];
        return resolveJoinedCell(row, clean);
      };
      return { cells, evalIdent };
    });
  }

  // DISTINCT
  if (isDistinct) {
    const seen = new Set<string>();
    outRecords = outRecords.filter((rec) => {
      const key = JSON.stringify(rec.cells);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // ORDER BY
  const orderByClause = getClauseSlice('ORDER BY');
  if (orderByClause) {
    const specs = splitTopLevel(orderByClause, ',').map((part) => {
      const m = /^(.+?)\s+(ASC|DESC)$/i.exec(part.trim());
      return {
        expr: (m ? m[1] : part).trim(),
        desc: m ? m[2].toUpperCase() === 'DESC' : false,
      };
    });

    outRecords.sort((a, b) => {
      for (const sp of specs) {
        const av = a.evalIdent(sp.expr) ?? '';
        const bv = b.evalIdent(sp.expr) ?? '';
        const an = av.trim() === '' ? NaN : Number(av);
        const bn = bv.trim() === '' ? NaN : Number(bv);
        const cmp =
          Number.isFinite(an) && Number.isFinite(bn)
            ? an - bn
            : av.localeCompare(bv);
        if (cmp !== 0) return sp.desc ? -cmp : cmp;
      }
      return 0;
    });
  }

  // LIMIT & OFFSET
  const limitClause = getClauseSlice('LIMIT');
  const offsetClause = getClauseSlice('OFFSET');
  let offset = offsetClause ? Math.max(0, parseInt(offsetClause, 10) || 0) : 0;
  let limit: number | null = null;

  if (limitClause) {
    // Support LIMIT n OFFSET m OR LIMIT offset, count OR LIMIT n
    const inlineOff = /^(\d+)\s+OFFSET\s+(\d+)$/i.exec(limitClause);
    const commaPair = /^(\d+)\s*,\s*(\d+)$/.exec(limitClause);
    if (inlineOff) {
      limit = parseInt(inlineOff[1], 10);
      offset = parseInt(inlineOff[2], 10);
    } else if (commaPair) {
      offset = parseInt(commaPair[1], 10);
      limit = parseInt(commaPair[2], 10);
    } else {
      limit = Math.max(0, parseInt(limitClause, 10) || 0);
    }
  }

  if (offset > 0 || limit !== null) {
    outRecords = outRecords.slice(offset, limit !== null ? offset + limit : undefined);
  }

  const outRows = outRecords.map((r) => r.cells);
  const columnTypes = outHeaders.map((_, ci) => {
    const sample = outRows
      .slice(0, 100)
      .map((r) => r[ci] ?? '')
      .filter((v) => v !== '');
    if (sample.length === 0) return 'text';
    return sample.every((v) => Number.isFinite(Number(v))) ? 'number' : 'text';
  });

  const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    headers: outHeaders,
    rows: outRows,
    columnTypes,
    rowCount: outRows.length,
    durationMs: Math.max(0.1, Number((endedAt - startedAt).toFixed(1))),
  };
}

/**
 * Pure-TS in-browser SQL runner over a single CSV table (`FROM data` or any table name).
 * Backward-compatible entrypoint preserving `{ headers, rows }` + adding `columnTypes`, `rowCount`, `durationMs`.
 */
export function runCsvSql(csvText: string, sql: string): SqlQueryResult {
  const table = parseCsvTable(csvText);
  if (table.headers.length === 0) {
    return { headers: [], rows: [], columnTypes: [], rowCount: 0, durationMs: 0 };
  }

  // Extract single FROM identifier if user used a custom table alias so single-CSV callers work seamlessly
  const fromMatch = /\bFROM\s+([A-Za-z_][A-Za-z0-9_]*)/i.exec(sql);
  const tableKey = fromMatch ? fromMatch[1] : 'data';
  return runMultiTableSql({ [tableKey]: table, data: table }, sql);
}
