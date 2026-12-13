export interface FlattenPdfResult {
  fieldCount: number;
  bytes: Uint8Array | null;
}

export async function flattenPdfBytes(inputBytes: Uint8Array): Promise<FlattenPdfResult> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(inputBytes);
  const form = doc.getForm();
  const fields = form.getFields();
  if (fields.length === 0) {
    return { fieldCount: 0, bytes: null };
  }
  form.flatten();
  const saved = await doc.save();
  return {
    fieldCount: fields.length,
    bytes: new Uint8Array(saved),
  };
}
