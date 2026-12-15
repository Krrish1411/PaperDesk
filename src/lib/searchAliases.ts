/**
 * Natural-language & Hinglish search aliases so users find tools by describing their task.
 */

export const NATURAL_SEARCH_ALIASES: Record<string, string[]> = {
  'pdf-compress': ['pdf chhota karo', 'pdf chhota', 'reduce pdf size', 'make pdf smaller', 'shrink pdf', 'pdf size kam'],
  'image-compress-resize': ['photo ka size kam', 'photo chhota karo', 'image chhota', 'reduce photo size', 'resize photo', 'compress photo'],
  'pdf-merge': ['pdf jodna', 'pdf jodo', 'combine pdf', 'join pdfs', 'merge files'],
  'pdf-split': ['pdf todo', 'pdf alag karo', 'separate pdf pages', 'extract pages'],
  'pdf-protect': ['pdf password lagao', 'lock pdf', 'password protect pdf', 'pdf lock karo'],
  'pdf-unlock': ['pdf lock kholo', 'unlock pdf', 'remove pdf password', 'password hatao'],
  'pdf-redact': ['hide text in pdf', 'blackout pdf', 'mask pdf', 'aadhaar hide', 'pan mask'],
  'heic-to-jpg': ['heic se jpg', 'iphone photo jpg', 'convert heic', 'heic convert'],
  'bg-remover': ['background hatao', 'remove bg', 'transparent background', 'plain background'],
  'pdf-to-excel': ['pdf se excel', 'bank statement excel', 'extract table', 'scan to excel'],
  'excel-to-pdf': ['excel se pdf', 'sheet to pdf', 'spreadsheet pdf'],
  'invoice-gen': ['bill banao', 'gst bill', 'tax invoice', 'invoice maker'],
  'receipt-gen': ['rasid banao', 'payment receipt', 'cash receipt'],
  'quote-po-maker': ['quotation banao', 'estimate maker', 'quote', 'po maker'],
  'video-compress': ['video chhota karo', 'video size kam', 'shrink video', 'reduce video'],
  'video-to-gif': ['video se gif', 'make gif', 'gif creator'],
  'extract-audio': ['video se audio', 'extract mp3', 'rip audio'],
  'image-ocr': ['photo se text', 'scan text', 'read text from image', 'ocr hindi'],
  'qr-generator': ['qr banao', 'upi qr', 'make qr code'],
  'zip-archive': ['zip banao', 'folder zip', 'pack files'],
  'gst-invoice': ['gst invoice', 'gst tax invoice', 'cgst sgst', 'igst bill', 'hsn bill', 'gst bill banao'],
  'form-photo-kb': ['ssc photo', 'upsc photo', 'signature 20kb', 'photo 20kb', 'photo 50kb', 'exact kb', 'exam photo', 'pan photo'],
  'pdf-form-filler': ['fill pdf form', 'pdf form bharo', 'acroform', 'pdf checkbox'],
  'doc-scanner': ['camscanner', 'document scan', 'scan bill', 'photo to scan pdf', 'perspective crop', 'deskew document'],
  'searchable-pdf': ['searchable pdf', 'ocr pdf', 'scanned pdf search', 'ctrl f pdf', 'make pdf searchable'],
  'bulk-rename': ['bulk rename', 'batch rename', 'rename many files', 'file renamer', 'rename zip'],
};

export function scoreSearchAlias(toolId: string, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 0;
  const aliases = NATURAL_SEARCH_ALIASES[toolId];
  if (!aliases) return 0;
  for (const alias of aliases) {
    if (alias === q) return 100;
    if (alias.includes(q) || q.includes(alias)) return 75;
    const words = q.split(/\s+/).filter((w) => w.length >= 3);
    if (words.length >= 2 && words.every((w) => alias.includes(w))) return 55;
  }
  return 0;
}

export function matchesSearchAlias(toolId: string, rawQuery: string): boolean {
  return scoreSearchAlias(toolId, rawQuery) > 0;
}
