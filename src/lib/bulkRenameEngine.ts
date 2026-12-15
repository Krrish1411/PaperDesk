export type CaseTransform = 'keep' | 'lower' | 'upper' | 'title' | 'kebab' | 'snake';
export type NumberPosition = 'none' | 'prefix' | 'suffix' | 'replace';

export interface BulkRenameOptions {
  prefix: string;
  suffix: string;
  find: string;
  replace: string;
  useRegex: boolean;
  caseInsensitive: boolean;
  caseTransform: CaseTransform;
  numberPosition: NumberPosition;
  numberStart: number;
  numberPad: number;
  numberSeparator: string;
  addDateStamp: boolean;
  dateStamp?: string;
  lowercaseExtension: boolean;
  cleanSpecialChars: boolean;
}

export interface RenamePreviewItem {
  original: string;
  renamed: string;
  changed: boolean;
  deduplicated: boolean;
}

export const DEFAULT_BULK_RENAME_OPTIONS: BulkRenameOptions = {
  prefix: '',
  suffix: '',
  find: '',
  replace: '',
  useRegex: false,
  caseInsensitive: true,
  caseTransform: 'keep',
  numberPosition: 'none',
  numberStart: 1,
  numberPad: 3,
  numberSeparator: '_',
  addDateStamp: false,
  lowercaseExtension: true,
  cleanSpecialChars: false,
};

function splitBaseAndExt(filename: string): { base: string; ext: string } {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) {
    return { base: filename, ext: '' };
  }
  return {
    base: filename.slice(0, lastDot),
    ext: filename.slice(lastDot),
  };
}

function applyCaseTransform(text: string, mode: CaseTransform): string {
  switch (mode) {
    case 'lower':
      return text.toLowerCase();
    case 'upper':
      return text.toUpperCase();
    case 'title':
      return text
        .toLowerCase()
        .replace(/(^|[\s_-]+)([a-z])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
    case 'kebab':
      return text
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, '-')
        .replace(/[^a-z0-9-]/g, '')
        .replace(/-+/g, '-');
    case 'snake':
      return text
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_')
        .replace(/[^a-z0-9_]/g, '')
        .replace(/_+/g, '_');
    case 'keep':
    default:
      return text;
  }
}

function sanitizeFilenameSegment(name: string): string {
  // Never allow path traversal or illegal OS filename chars
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '');
}

/**
 * Computes deterministic, collision-free renamed filenames for a batch of files.
 */
export function computeBulkRenames(
  filenames: string[],
  opts: BulkRenameOptions
): { items: RenamePreviewItem[]; regexError: string | null } {
  let regex: RegExp | null = null;
  let regexError: string | null = null;

  if (opts.find) {
    try {
      if (opts.useRegex) {
        regex = new RegExp(opts.find, opts.caseInsensitive ? 'gi' : 'g');
      } else {
        const escaped = opts.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        regex = new RegExp(escaped, opts.caseInsensitive ? 'gi' : 'g');
      }
    } catch (e) {
      regexError = e instanceof Error ? e.message : 'Invalid regular expression';
    }
  }

  const stamp = opts.dateStamp || new Date().toISOString().slice(0, 10);
  const seen = new Map<string, number>();

  const items: RenamePreviewItem[] = filenames.map((original, idx) => {
    const { base: rawBase, ext: rawExt } = splitBaseAndExt(original);
    let base = rawBase;

    if (regex) {
      base = base.replace(regex, opts.replace);
    }

    if (opts.cleanSpecialChars) {
      base = base.replace(/[^a-zA-Z0-9\s._-]/g, '').replace(/\s+/g, ' ').trim();
    }

    base = applyCaseTransform(base, opts.caseTransform);

    const seqNum = String(opts.numberStart + idx).padStart(Math.max(1, opts.numberPad), '0');
    const sep = opts.numberSeparator ?? '_';

    if (opts.numberPosition === 'replace') {
      base = `${opts.prefix}${seqNum}${opts.suffix}`;
    } else {
      base = `${opts.prefix}${base}${opts.suffix}`;
      if (opts.numberPosition === 'prefix') {
        base = `${seqNum}${sep}${base}`;
      } else if (opts.numberPosition === 'suffix') {
        base = `${base}${sep}${seqNum}`;
      }
    }

    if (opts.addDateStamp) {
      base = `${stamp}_${base}`;
    }

    base = sanitizeFilenameSegment(base).trim() || `file_${idx + 1}`;
    const ext = opts.lowercaseExtension ? rawExt.toLowerCase() : rawExt;

    let candidate = `${base}${ext}`;
    const lowerKey = candidate.toLowerCase();
    let deduplicated = false;

    if (seen.has(lowerKey)) {
      let counter = seen.get(lowerKey)!;
      do {
        counter += 1;
        candidate = `${base} (${counter})${ext}`;
      } while (seen.has(candidate.toLowerCase()));
      seen.set(lowerKey, counter);
      seen.set(candidate.toLowerCase(), 1);
      deduplicated = true;
    } else {
      seen.set(lowerKey, 1);
    }

    return {
      original,
      renamed: candidate,
      changed: candidate !== original,
      deduplicated,
    };
  });

  return { items, regexError };
}
