import { useEffect, useMemo, useState } from 'react';
import { KeyRound, SearchCode, ShieldCheck } from 'lucide-react';
import { CopyIconButton } from '../components/CopyIconButton';

const REGEX_PRESETS = [
  { label: 'Email', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', flags: 'g' },
  { label: 'URL', pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', flags: 'gi' },
  { label: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
  { label: 'Hex Color', pattern: '#[0-9a-fA-F]{3,8}\\b', flags: 'g' },
  { label: 'ISO Date', pattern: '\\b(\\d{4})-(\\d{2})-(\\d{2})\\b', flags: 'g' },
];

export default function DevStudioTools({
  mode,
  initialText,
}: {
  mode: 'regex' | 'jwt';
  initialText?: string | null;
}) {
  // Regex Studio
  const [pattern, setPattern] = useState('\\b(\\d{4})-(\\d{2})-(\\d{2})\\b');
  const [flags, setFlags] = useState('g');
  const [testText, setTestText] = useState(
    'Release 2026-12-09: PaperDesk v2.0 shipped!\nPrevious build: 2026-11-18.\nContact support@paperdesk.app or visit https://paperdesk.app.',
  );
  const [replaceWith, setReplaceWith] = useState('$3/$2/$1');
  const [showReplace, setShowReplace] = useState(false);

  // JWT Studio
  const [token, setToken] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlBhcGVyRGVzayBVc2VyIiwiaXNzIjoicGFwZXJkZXNrLmFwcCIsImlhdCI6MTczMzcwMDAwMCwiZXhwIjoxODkxMzgwMDAwfQ.demo_signature',
  );
  const [hmacSecret, setHmacSecret] = useState('');
  const [sigValid, setSigValid] = useState<'idle' | 'valid' | 'invalid'>('idle');

  useEffect(() => {
    if (mode === 'jwt' && initialText) {
      setToken(initialText);
      setSigValid('idle');
    }
  }, [mode, initialText]);

  const regexAnalysis = useMemo(() => {
    if (mode !== 'regex') return null;
    try {
      const safeFlags = flags.includes('g') ? flags : flags + 'g';
      const re = new RegExp(pattern, safeFlags);
      const matches = Array.from(testText.matchAll(re));
      const segments: { text: string; hit: boolean }[] = [];
      let cursor = 0;
      for (const m of matches) {
        const idx = m.index ?? 0;
        if (idx > cursor) segments.push({ text: testText.slice(cursor, idx), hit: false });
        if (m[0].length > 0) segments.push({ text: m[0], hit: true });
        cursor = idx + m[0].length;
      }
      if (cursor < testText.length) segments.push({ text: testText.slice(cursor), hit: false });
      const replaced = testText.replace(new RegExp(pattern, flags), replaceWith);
      return { error: '', matches, segments, replaced };
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : 'Invalid regular expression',
        matches: [],
        segments: [{ text: testText, hit: false }],
        replaced: testText,
      };
    }
  }, [mode, pattern, flags, testText, replaceWith]);

  const jwtParsed = useMemo(() => {
    if (mode !== 'jwt') return null;
    const parts = token.trim().split('.');
    if (parts.length !== 3) return { error: 'JWT must have 3 dot-separated parts (Header.Payload.Signature)', parts };
    try {
      const decode = (b64: string) =>
        JSON.parse(atob(b64.replace(/-/g, '+').replace(/_/g, '/')));
      const header = decode(parts[0]) as Record<string, unknown>;
      const payload = decode(parts[1]) as Record<string, unknown>;
      return { error: '', header, payload, parts };
    } catch {
      return { error: 'Unable to decode Base64Url JSON payload.', parts };
    }
  }, [mode, token]);

  const verifyHmac = async () => {
    if (!hmacSecret || !jwtParsed || jwtParsed.error) return;
    try {
      const [h, p, s] = jwtParsed.parts;
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(hmacSecret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
      );
      const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${h}.${p}`));
      const b64 = btoa(String.fromCharCode(...new Uint8Array(sig)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      setSigValid(b64 === s ? 'valid' : 'invalid');
    } catch {
      setSigValid('invalid');
    }
  };

  if (mode === 'regex' && regexAnalysis) {
    const toggleFlag = (f: string) =>
      setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));

    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="opacity-65 font-semibold mr-1">Presets:</span>
          {REGEX_PRESETS.map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => {
                setPattern(pr.pattern);
                setFlags(pr.flags);
              }}
              className="btn-paper px-2.5 py-1 rounded-lg bg-[var(--surface)] font-semibold"
            >
              {pr.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex-1 min-w-[220px] flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono">
            <SearchCode className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
            <span className="opacity-45">/</span>
            <input value={pattern} onChange={(e) => setPattern(e.target.value)} className="w-full bg-transparent outline-none font-bold" />
            <span className="opacity-45">/{flags}</span>
          </div>
          <div className="flex gap-1">
            {['g', 'i', 'm', 's'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => toggleFlag(f)}
                className={`w-8 h-8 rounded-xl border font-mono font-bold ${
                  flags.includes(f) ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]' : 'border-[var(--edge)] bg-[var(--surface)]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setShowReplace((s) => !s)} className="btn-paper px-3 py-2 rounded-xl bg-[var(--surface)] font-semibold">
            {showReplace ? 'Hide Replace' : 'Replace Mode'}
          </button>
        </div>

        {regexAnalysis.error && (
          <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 font-mono">
            {regexAnalysis.error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="font-bold opacity-75 block">Test String</span>
            <textarea rows={9} value={testText} onChange={(e) => setTestText(e.target.value)} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono" />
            {showReplace && (
              <div className="space-y-1.5">
                <span className="font-bold opacity-75 block">Substitution Pattern (supports $1, $2...)</span>
                <input value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono" />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center gap-2">
              <span className="font-bold opacity-75">{showReplace ? 'Replaced Output' : 'Highlighted Matches'}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[var(--brand-accent)] tabular-nums-fluid">
                  {regexAnalysis.matches.length} match(es)
                </span>
                {(showReplace || regexAnalysis.matches.length > 0) && (
                  <CopyIconButton
                    text={
                      showReplace
                        ? regexAnalysis.replaced
                        : regexAnalysis.matches.map((m) => m[0]).join('\n')
                    }
                    label={showReplace ? 'Copy Output' : 'Copy Matches'}
                    copiedLabel="Copied"
                  />
                )}
              </div>
            </div>
            {showReplace ? (
              <pre className="p-3.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono whitespace-pre-wrap min-h-[160px]">
                {regexAnalysis.replaced}
              </pre>
            ) : (
              <div className="p-3.5 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] font-mono whitespace-pre-wrap min-h-[160px] leading-relaxed">
                {regexAnalysis.segments.map((seg, i) =>
                  seg.hit ? (
                    <mark key={i} className="px-1 py-0.5 rounded bg-amber-300 text-zinc-950 font-bold">
                      {seg.text}
                    </mark>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  ),
                )}
              </div>
            )}

            {regexAnalysis.matches.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1">
                {regexAnalysis.matches.slice(0, 25).map((m, idx) => (
                  <div key={idx} className="px-3 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--surface)] font-mono flex flex-wrap gap-2">
                    <span className="opacity-50">#{idx + 1}</span>
                    <span className="font-bold">{m[0]}</span>
                    {m.slice(1).map((g, gi) => (
                      <span key={gi} className="px-1.5 rounded bg-[var(--paper-2)] text-[11px]">
                        ${gi + 1}: {g ?? '—'}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // JWT Studio
  const expTs = typeof jwtParsed?.payload?.exp === 'number' ? jwtParsed.payload.exp * 1000 : null;
  const expired = expTs !== null ? expTs < Date.now() : false;

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <span className="font-bold inline-flex items-center gap-1.5"><KeyRound className="w-3.5 h-3.5 text-[var(--brand-accent)]" /> Encoded JWT Token</span>
          <CopyIconButton text={token} label="Copy Token" copiedLabel="Copied" />
        </div>
        <textarea rows={3} value={token} onChange={(e) => { setToken(e.target.value); setSigValid('idle'); }} className="w-full rounded-xl border border-[var(--edge)] bg-[var(--surface)] p-3 font-mono break-all" />
      </div>

      {jwtParsed?.error ? (
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 font-semibold">{jwtParsed.error}</div>
      ) : jwtParsed && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2">
              <div className="font-bold text-rose-500 uppercase text-[10px]">Header (Algorithm &amp; Type)</div>
              <pre className="font-mono whitespace-pre-wrap">{JSON.stringify(jwtParsed.header, null, 2)}</pre>
            </div>
            <div className="p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sky-500 uppercase text-[10px]">Payload (Claims)</span>
                {expTs !== null && (
                  <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${expired ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`}>
                    {expired ? `Expired (${new Date(expTs).toLocaleDateString()})` : `Valid until ${new Date(expTs).toLocaleDateString()}`}
                  </span>
                )}
              </div>
              <pre className="font-mono whitespace-pre-wrap">{JSON.stringify(jwtParsed.payload, null, 2)}</pre>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--edge)] bg-[var(--paper-2)] flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--brand-accent)] shrink-0" />
            <input
              type="text"
              value={hmacSecret}
              onChange={(e) => { setHmacSecret(e.target.value); setSigValid('idle'); }}
              placeholder="Optional HS256 secret to verify signature locally..."
              className="flex-1 min-w-[220px] px-3 py-1.5 rounded-xl border border-[var(--edge)] bg-[var(--surface)] font-mono"
            />
            <button type="button" onClick={verifyHmac} className="btn-primary px-4 py-1.5 rounded-xl font-bold">
              Verify HS256
            </button>
            {sigValid !== 'idle' && (
              <span className={`font-bold ${sigValid === 'valid' ? 'text-emerald-500' : 'text-rose-500'}`}>
                {sigValid === 'valid' ? '✓ Signature Verified' : '✗ Signature Mismatch'}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
