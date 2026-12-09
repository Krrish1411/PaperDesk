import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';

async function digestHex(algo: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512', text: string, hmacKey?: string) {
  const enc = new TextEncoder();
  const data = enc.encode(text);
  if (hmacKey && hmacKey.length > 0) {
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(hmacKey),
      { name: 'HMAC', hash: algo },
      false,
      ['sign'],
    );
    const sig = await crypto.subtle.sign('HMAC', key, data);
    return Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  const digest = await crypto.subtle.digest(algo, data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function HashUuidTool() {
  const [text, setText] = useState('hello paperdesk');
  const [hmacSecret, setHmacSecret] = useState('');
  const [uppercase, setUppercase] = useState(false);
  const [hashes, setHashes] = useState<Record<string, string>>({
    'SHA-1': '',
    'SHA-256': '',
    'SHA-384': '',
    'SHA-512': '',
  });
  const [copiedAlgo, setCopiedAlgo] = useState('');

  useEffect(() => {
    let active = true;
    const algos: ('SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512')[] = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
    Promise.all(algos.map((a) => digestHex(a, text, hmacSecret))).then((vals) => {
      if (!active) return;
      const next: Record<string, string> = {};
      algos.forEach((a, i) => {
        next[a] = uppercase ? vals[i].toUpperCase() : vals[i];
      });
      setHashes(next);
    });
    return () => {
      active = false;
    };
  }, [text, hmacSecret, uppercase]);

  const copyDigest = (algo: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedAlgo(algo);
    setTimeout(() => setCopiedAlgo(''), 1200);
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="space-y-1.5 block">
          <span className="font-semibold opacity-80">Input Text</span>
          <textarea
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] p-3 font-mono text-sm"
          />
        </label>
        <div className="space-y-3">
          <label className="space-y-1.5 block">
            <span className="font-semibold opacity-80">Optional HMAC Secret Key (leave blank for standard hash)</span>
            <input
              value={hmacSecret}
              onChange={(e) => setHmacSecret(e.target.value)}
              placeholder="Optional secret key for HMAC..."
              className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3 py-2 font-mono text-sm"
            />
          </label>
          <label className="flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={uppercase}
              onChange={(e) => setUppercase(e.target.checked)}
              className="accent-[var(--brand-accent)]"
            />
            Uppercase hex output
          </label>
        </div>
      </div>

      <div className="space-y-2.5">
        {Object.entries(hashes).map(([algo, val]) => (
          <div
            key={algo}
            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-bold opacity-75">
                {hmacSecret ? `HMAC-${algo}` : algo}
              </div>
              <div className="font-mono text-[11px] break-all select-all">{val}</div>
            </div>
            <button
              type="button"
              onClick={() => copyDigest(algo, val)}
              className="btn-paper px-3 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1 shrink-0 font-semibold"
            >
              {copiedAlgo === algo ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedAlgo === algo ? 'Copied' : 'Copy'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
