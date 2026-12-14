import { describe, expect, it, vi } from 'vitest';
import { publishOutput, registerOutputSink, setActiveToolSource } from '../src/lib/publishOutput';
import { triggerDownload } from '../src/lib/pdfToExcelEngine';

describe('T5: Every tool output publishes to the File Tray sink', () => {
  it('routes publishOutput and triggerDownload for merge, compress, image, and video results into registered tray sink', () => {
    const received: Array<{ name: string; size: number; sourceToolId?: string }> = [];
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();

    const unsub = registerOutputSink((blob, filename, sourceToolId) => {
      received.push({ name: filename, size: blob.size, sourceToolId });
    });

    try {
      setActiveToolSource('pdf-merge');
      triggerDownload(new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' }), 'merged.pdf');

      setActiveToolSource('pdf-compress');
      publishOutput(new Blob([new Uint8Array([4, 5])], { type: 'application/pdf' }), 'compressed.pdf');

      setActiveToolSource('image-compress');
      triggerDownload(new Blob([new Uint8Array([6, 7, 8, 9])], { type: 'image/webp' }), 'photo.webp');

      setActiveToolSource('video-compress');
      triggerDownload(new Blob([new Uint8Array([10, 11])], { type: 'video/mp4' }), 'clip.mp4');
    } finally {
      unsub();
      setActiveToolSource(null);
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }

    expect(received).toEqual([
      { name: 'merged.pdf', size: 3, sourceToolId: 'pdf-merge' },
      { name: 'compressed.pdf', size: 2, sourceToolId: 'pdf-compress' },
      { name: 'photo.webp', size: 4, sourceToolId: 'image-compress' },
      { name: 'clip.mp4', size: 2, sourceToolId: 'video-compress' },
    ]);
  });
});
