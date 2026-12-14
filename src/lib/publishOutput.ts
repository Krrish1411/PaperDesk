export type OutputSink = (blob: Blob, filename: string, sourceToolId?: string) => void;

const sinks = new Set<OutputSink>();
let currentToolId: string | undefined;

export function setActiveToolSource(toolId: string | null) {
  currentToolId = toolId ?? undefined;
}

export function registerOutputSink(listener: OutputSink): () => void {
  sinks.add(listener);
  return () => {
    sinks.delete(listener);
  };
}

/**
 * Shared "publish output" helper: notifies registered sinks (File Tray + Send-to
 * chain) and triggers the browser download.
 */
export function publishOutput(blob: Blob, filename: string, sourceToolId?: string): void {
  const toolId = sourceToolId ?? currentToolId;
  for (const sink of sinks) {
    try {
      sink(blob, filename, toolId);
    } catch {
      // Never block download if a tray listener throws
    }
  }

  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
