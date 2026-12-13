/**
 * Single-file JSON backup export and import for all PaperDesk localStorage preferences & data.
 */

export interface PaperDeskBackup {
  app: 'PaperDesk';
  version: 1;
  exportedAt: string;
  entries: Record<string, string>;
}

const PREFIXES = ['paperdesk_', 'paperdesk-'];

export function createBackupPayload(storage: Storage = localStorage): PaperDeskBackup {
  const entries: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key) continue;
    if (PREFIXES.some((p) => key.startsWith(p))) {
      const val = storage.getItem(key);
      if (val !== null) entries[key] = val;
    }
  }
  return {
    app: 'PaperDesk',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries,
  };
}

export function parseBackupPayload(jsonText: string): PaperDeskBackup {
  const parsed = JSON.parse(jsonText) as Partial<PaperDeskBackup>;
  if (parsed?.app !== 'PaperDesk' || !parsed.entries || typeof parsed.entries !== 'object') {
    throw new Error('Invalid backup file: not a PaperDesk backup JSON.');
  }
  return {
    app: 'PaperDesk',
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    entries: parsed.entries,
  };
}

export function restoreBackupPayload(
  backup: PaperDeskBackup,
  storage: Storage = localStorage
): number {
  let count = 0;
  for (const [key, val] of Object.entries(backup.entries)) {
    if (typeof val === 'string' && PREFIXES.some((p) => key.startsWith(p))) {
      storage.setItem(key, val);
      count++;
    }
  }
  return count;
}
