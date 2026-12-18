import type { ToolDataKind, ToolDefinition } from '../types/tool';

export interface ToolContract {
  accepts: ToolDataKind[];
  produces: ToolDataKind[];
}

const EXPLICIT_CONTRACTS: Record<string, ToolContract> = {
  'pdf-to-excel': { accepts: ['pdf'], produces: ['spreadsheet'] },
  'excel-to-pdf': { accepts: ['spreadsheet'], produces: ['pdf'] },
  'pdf-merge': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-split': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-compress': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-protect': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-unlock': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-redact': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-flatten': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-sign': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-verify-sign': { accepts: ['pdf'], produces: ['pdf'] },
  'pdf-studio': { accepts: ['pdf'], produces: ['pdf'] },
  'office-studio': { accepts: ['spreadsheet', 'document', 'text'], produces: ['spreadsheet', 'document', 'pdf'] },
  'xlsx-viewer': { accepts: ['spreadsheet'], produces: ['spreadsheet'] },
  'docx-converter': { accepts: ['document'], produces: ['document', 'pdf', 'text'] },
  'csv-studio': { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet', 'json', 'text'] },
  'sql-on-csv': { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet', 'json', 'text'] },
  'csv-json-convert': { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet', 'json', 'text'] },
  'heic-to-jpg': { accepts: ['image'], produces: ['image'] },
  'bg-remover': { accepts: ['image'], produces: ['image'] },
  'image-ocr': { accepts: ['image'], produces: ['text'] },
  'exif-stripper': { accepts: ['image'], produces: ['image'] },
  'image-compress-resize': { accepts: ['image'], produces: ['image'] },
  'zip-archive': { accepts: ['any-file', 'image', 'pdf', 'document', 'spreadsheet'], produces: ['archive'] },
  'file-encrypt': { accepts: ['any-file', 'pdf', 'image', 'document', 'spreadsheet', 'archive'], produces: ['any-file'] },
  'video-compress': { accepts: ['video'], produces: ['video'] },
  'video-trim': { accepts: ['video'], produces: ['video'] },
  'video-convert': { accepts: ['video'], produces: ['video'] },
  'video-mute': { accepts: ['video'], produces: ['video'] },
  'video-to-gif': { accepts: ['video'], produces: ['image'] },
  'extract-audio': { accepts: ['video'], produces: ['audio'] },
  'audio-trim': { accepts: ['audio'], produces: ['audio'] },
  'audio-convert': { accepts: ['audio'], produces: ['audio'] },
  'audio-merge': { accepts: ['audio'], produces: ['audio'] },
  'invoice-gen': { accepts: ['none'], produces: ['pdf', 'spreadsheet'] },
  'gst-invoice': { accepts: ['none'], produces: ['pdf', 'spreadsheet'] },
  'quote-po-maker': { accepts: ['none'], produces: ['pdf', 'spreadsheet'] },
  'receipt-gen': { accepts: ['none'], produces: ['pdf', 'spreadsheet'] },
  'form-photo-kb': { accepts: ['image'], produces: ['image'] },
  'pdf-form-filler': { accepts: ['pdf'], produces: ['pdf'] },
  'doc-scanner': { accepts: ['image'], produces: ['image', 'pdf'] },
  'searchable-pdf': { accepts: ['pdf'], produces: ['pdf'] },
  'bulk-rename': { accepts: ['any-file', 'image', 'pdf', 'document', 'spreadsheet', 'audio', 'video'], produces: ['archive'] },
  'universal-converter': {
    accepts: ['pdf', 'image', 'spreadsheet', 'document', 'audio', 'video', 'json', 'text'],
    produces: ['pdf', 'image', 'spreadsheet', 'document', 'audio', 'video', 'json', 'text'],
  },
};

export function inferKindsFromExtensions(extensions?: string[]): ToolDataKind[] {
  if (!extensions || extensions.length === 0) return [];
  const kinds = new Set<ToolDataKind>();
  for (const raw of extensions) {
    const ext = raw.toLowerCase();
    if (ext === '.pdf') kinds.add('pdf');
    else if (/\.(png|jpe?g|webp|gif|svg|heic|heif|avif|bmp|ico)$/.test(ext)) kinds.add('image');
    else if (/\.(xlsx?|csv|tsv|ods)$/.test(ext)) kinds.add('spreadsheet');
    else if (/\.(docx?|odt|rtf)$/.test(ext)) kinds.add('document');
    else if (/\.(mp4|webm|mov|mkv|avi)$/.test(ext)) kinds.add('video');
    else if (/\.(mp3|wav|m4a|ogg|flac|aac)$/.test(ext)) kinds.add('audio');
    else if (/\.(zip|tar|gz|7z)$/.test(ext)) kinds.add('archive');
    else if (/\.(json)$/.test(ext)) kinds.add('json');
    else if (/\.(txt|md|srt|vtt|log)$/.test(ext)) kinds.add('text');
  }
  return Array.from(kinds);
}

export function detectFileDataKind(file: { name: string; type?: string }): ToolDataKind {
  const mime = (file.type || '').toLowerCase();
  const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
  if (mime === 'application/pdf' || ext === '.pdf') return 'pdf';
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|heic|heif|avif|bmp)$/.test(ext)) return 'image';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi)$/.test(ext)) return 'video';
  if (mime.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac)$/.test(ext)) return 'audio';
  if (/\.(xlsx?|csv|tsv|ods)$/.test(ext) || mime.includes('spreadsheet') || mime === 'text/csv') return 'spreadsheet';
  if (/\.(docx?|odt|rtf)$/.test(ext) || mime.includes('wordprocessingml')) return 'document';
  if (ext === '.json' || mime === 'application/json') return 'json';
  if (/\.(zip|tar|gz|7z)$/.test(ext) || mime.includes('zip')) return 'archive';
  if (mime.startsWith('text/') || /\.(txt|md|srt|vtt|log|xml|yaml|yml)$/.test(ext)) return 'text';
  return 'any-file';
}

export function getToolContract(tool: ToolDefinition): ToolContract {
  if (tool.accepts && tool.produces) {
    return { accepts: tool.accepts, produces: tool.produces };
  }
  const explicit = EXPLICIT_CONTRACTS[tool.id];
  if (explicit) return explicit;

  const fromExt = inferKindsFromExtensions(tool.extensions);
  if (fromExt.length > 0) {
    return { accepts: fromExt, produces: fromExt };
  }

  switch (tool.category) {
    case 'pdf':
      return { accepts: ['pdf'], produces: ['pdf'] };
    case 'spreadsheet':
      return { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet'] };
    case 'image':
    case 'social':
    case 'design':
      return { accepts: ['image'], produces: ['image'] };
    case 'media':
      return { accepts: ['video', 'audio'], produces: ['video', 'audio'] };
    case 'document':
    case 'office':
      return { accepts: ['document', 'text'], produces: ['document', 'text'] };
    case 'developer':
      return { accepts: ['text', 'json', 'code'], produces: ['text', 'json', 'code'] };
    case 'security':
    case 'files':
      return { accepts: ['any-file', 'text'], produces: ['any-file', 'text'] };
    case 'calculator':
    case 'utilities':
      return { accepts: ['none'], produces: ['none'] };
    default:
      return { accepts: ['none'], produces: ['none'] };
  }
}

export function isGeneratorOrCalculator(tool: ToolDefinition): boolean {
  if (tool.category === 'calculator' || tool.category === 'utilities') return true;
  if (/(^|-)(gen|generator|maker|calc|calculator)(-|$)/i.test(tool.id)) return true;
  return false;
}

export function getSendToSuggestionsForOutput(
  sourceTool: ToolDefinition,
  outputFile: File | null | undefined,
  tools: ToolDefinition[],
  limit = 3,
): ToolDefinition[] {
  if (!outputFile) return [];
  if (isGeneratorOrCalculator(sourceTool)) return [];
  const sourceContract = getToolContract(sourceTool);
  if (sourceContract.produces.every((k) => k === 'none')) return [];

  const fileKind = detectFileDataKind(outputFile);
  const candidates = getCompatibleToolsForKind(fileKind, tools, sourceTool.id).filter((t) => {
    if (isGeneratorOrCalculator(t)) return false;
    const c = getToolContract(t);
    return c.accepts.length > 0 && !c.accepts.includes('none');
  });

  // Prioritize explicit contract tools (e.g. pdf-sign, pdf-compress, pdf-verify-sign)
  const prioritized = [...candidates].sort((a, b) => {
    const aExp = a.id in EXPLICIT_CONTRACTS ? 0 : 1;
    const bExp = b.id in EXPLICIT_CONTRACTS ? 0 : 1;
    return aExp - bExp;
  });

  return prioritized.slice(0, Math.min(limit, 3));
}

export function getCompatibleToolsForKind(
  kind: ToolDataKind,
  tools: ToolDefinition[],
  excludeId?: string
): ToolDefinition[] {
  return tools.filter((t) => {
    if (excludeId && t.id === excludeId) return false;
    const c = getToolContract(t);
    if (c.accepts.includes('none')) return false;
    if (kind === 'any-file') return c.accepts.includes('any-file');
    return c.accepts.includes(kind) || c.accepts.includes('any-file');
  });
}

export function getNextToolsFor(
  tool: ToolDefinition,
  tools: ToolDefinition[],
  limit = 3
): { primary: ToolDefinition[]; more: ToolDefinition[] } {
  const contract = getToolContract(tool);
  const produced = contract.produces.filter((k) => k !== 'none');
  if (produced.length === 0) return { primary: [], more: [] };

  const seen = new Set<string>();
  const matches: ToolDefinition[] = [];
  for (const kind of produced) {
    for (const candidate of getCompatibleToolsForKind(kind, tools, tool.id)) {
      if (!seen.has(candidate.id)) {
        seen.add(candidate.id);
        matches.push(candidate);
      }
    }
  }
  return {
    primary: matches.slice(0, limit),
    more: matches.slice(limit, limit + 12),
  };
}
