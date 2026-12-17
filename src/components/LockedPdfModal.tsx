import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { unlockPdfFileWithQpdf } from '../lib/pdfCryptoGuard';
import { type ToolDefinition } from '../types/tool';

export interface LockedPdfModalProps {
  prompt: { file: File; tool: ToolDefinition } | null;
  onClose: () => void;
  onUnlocked: (tool: ToolDefinition, unlockedFile: File) => void;
}

export function LockedPdfModal({ prompt, onClose, onUnlocked }: LockedPdfModalProps) {
  const [lockedPw, setLockedPw] = useState('');
  const [lockedErr, setLockedErr] = useState('');
  const [unlockingPdf, setUnlockingPdf] = useState(false);

  useEffect(() => {
    setLockedPw('');
    setLockedErr('');
    setUnlockingPdf(false);
  }, [prompt?.file]);

  if (!prompt) return null;

  const handleUnlock = async () => {
    setUnlockingPdf(true);
    setLockedErr('');
    try {
      const unlocked = await unlockPdfFileWithQpdf(prompt.file, lockedPw);
      const targetTool = prompt.tool;
      onClose();
      onUnlocked(targetTool, unlocked);
    } catch (err) {
      setLockedErr(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setUnlockingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div className="surface-paper w-full max-w-md rounded-2xl p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--edge)] pb-2.5">
          <div className="font-extrabold text-sm text-amber-600 dark:text-amber-400">Encrypted / Locked PDF Detected</div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-black/5"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs opacity-80 leading-relaxed">
          <strong>{prompt.file.name}</strong> is password-protected or encrypted. Enter its password to unlock it losslessly (preserving 100% original text &amp; layout) before opening <strong>{prompt.tool.name}</strong>.
        </p>
        <input
          type="password"
          autoFocus
          value={lockedPw}
          onChange={(e) => setLockedPw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !unlockingPdf) {
              e.preventDefault();
              void handleUnlock();
            }
          }}
          placeholder="Enter PDF password..."
          className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] text-xs font-mono"
        />
        {lockedErr && <div className="text-xs text-rose-500 font-semibold">{lockedErr}</div>}
        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={onClose} className="btn-paper px-3.5 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold">
            Cancel
          </button>
          <button
            id="pdf-guard-unlock-btn"
            type="button"
            disabled={unlockingPdf}
            onClick={() => void handleUnlock()}
            className="btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
          >
            {unlockingPdf ? 'Unlocking...' : 'Unlock & Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
