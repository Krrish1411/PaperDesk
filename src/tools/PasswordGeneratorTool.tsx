import { useMemo, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { CustomSelect } from '../components/CustomSelect';

export type PasswordToolMode = 'generator' | 'passphrase' | 'strength';

const WORD_LIST = [
  'amber', 'anchor', 'apple', 'atlas', 'autumn', 'badge', 'bamboo', 'beacon', 'berry', 'birch',
  'blanket', 'blaze', 'bloom', 'breeze', 'bridge', 'bronze', 'brook', 'cabin', 'cactus', 'candle',
  'canyon', 'cedar', 'chalk', 'cherry', 'cinder', 'citrus', 'cloud', 'clover', 'cobalt', 'coffee',
  'comet', 'copper', 'coral', 'cotton', 'crane', 'creek', 'crest', 'crimson', 'crystal', 'cypress',
  'daisy', 'dawn', 'delta', 'desert', 'diamond', 'draft', 'drift', 'dune', 'eagle', 'echo',
  'ember', 'emerald', 'fable', 'falcon', 'feather', 'fern', 'fjord', 'flame', 'flint', 'flora',
  'forest', 'fossil', 'fountain', 'frost', 'galaxy', 'garden', 'garnet', 'glacier', 'glow', 'granite',
  'harbor', 'harvest', 'haven', 'hazel', 'heather', 'horizon', 'indigo', 'iris', 'island', 'ivory',
  'jade', 'jasper', 'journal', 'juniper', 'kettle', 'kestrel', 'lagoon', 'lantern', 'larch', 'laurel',
  'lemon', 'lichen', 'linden', 'lotus', 'lunar', 'maple', 'marble', 'meadow', 'melon', 'mesa',
  'mist', 'mocha', 'monarch', 'moss', 'nectar', 'nimbus', 'oak', 'oasis', 'olive', 'opal',
  'orchid', 'otter', 'paper', 'pebble', 'pepper', 'petal', 'pine', 'planet', 'plume', 'prairie',
  'quartz', 'quill', 'rain', 'raven', 'redwood', 'reed', 'ridge', 'river', 'robin', 'saffron',
  'sage', 'sand', 'sapphire', 'sequoia', 'shadow', 'shell', 'sierra', 'silver', 'slate', 'solstice',
  'spruce', 'starlight', 'stone', 'storm', 'summit', 'sunlit', 'timber', 'topaz', 'trail', 'tulip',
  'velvet', 'verge', 'violet', 'walnut', 'whisper', 'willow', 'winter', 'wren', 'zenith', 'zephyr',
];

function randInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function estimateCrackTime(entropy: number): string {
  if (entropy < 35) return 'Seconds – Minutes';
  if (entropy < 55) return 'Hours – Days';
  if (entropy < 75) return 'Years';
  if (entropy < 100) return 'Centuries';
  return 'Millennia+';
}

export default function PasswordGeneratorTool({ mode }: { mode: PasswordToolMode }) {
  const [tab, setTab] = useState<'random' | 'words' | 'pin' | 'audit'>(
    mode === 'strength' ? 'audit' : mode === 'passphrase' ? 'words' : 'random',
  );

  // Random password options
  const [length, setLength] = useState(18);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);

  // Words passphrase options
  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState<'-' | '_' | '.' | ' ' | ''>('-');
  const [capWords, setCapWords] = useState(true);
  const [addNum, setAddNum] = useState(true);

  // PIN options
  const [pinLen, setPinLen] = useState(6);

  const [batchCount, setBatchCount] = useState(1);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [regenTick, setRegenTick] = useState(0);

  // Audit input
  const [auditInput, setAuditInput] = useState('PaperDesk#2026!');

  const generated = useMemo(() => {
    void regenTick;
    const buildOne = (): string => {
      if (tab === 'words') {
        const picked: string[] = [];
        for (let i = 0; i < wordCount; i++) {
          let w = WORD_LIST[randInt(WORD_LIST.length)];
          if (capWords) w = w[0].toUpperCase() + w.slice(1);
          picked.push(w);
        }
        let out = picked.join(separator);
        if (addNum) out += `${separator}${randInt(90) + 10}`;
        return out;
      }
      if (tab === 'pin') {
        return Array.from({ length: pinLen }, () => String(randInt(10))).join('');
      }
      let pool = '';
      const u = excludeAmbiguous ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const l = excludeAmbiguous ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
      const d = excludeAmbiguous ? '23456789' : '0123456789';
      const s = '!@#$%^&*-_=+?';
      if (upper) pool += u;
      if (lower) pool += l;
      if (digits) pool += d;
      if (symbols) pool += s;
      if (!pool) pool = l + d;
      return Array.from({ length }, () => pool[randInt(pool.length)]).join('');
    };
    return Array.from({ length: batchCount }, buildOne);
  }, [tab, length, upper, lower, digits, symbols, excludeAmbiguous, wordCount, separator, capWords, addNum, pinLen, batchCount, regenTick]);

  const activeSample = tab === 'audit' ? auditInput : generated[0] ?? '';

  const audit = useMemo(() => {
    const s = activeSample;
    const hasLower = /[a-z]/.test(s);
    const hasUpper = /[A-Z]/.test(s);
    const hasDigit = /\d/.test(s);
    const hasSym = /[^A-Za-z0-9]/.test(s);
    let charset = 0;
    if (hasLower) charset += 26;
    if (hasUpper) charset += 26;
    if (hasDigit) charset += 10;
    if (hasSym) charset += 32;
    const entropy = s.length > 0 && charset > 0 ? Math.round(s.length * Math.log2(charset)) : 0;
    const label =
      entropy < 35 ? 'Weak' : entropy < 55 ? 'Fair' : entropy < 80 ? 'Strong' : 'Very Strong';
    const pct = Math.min(100, Math.round((entropy / 110) * 100));
    const hasRepeat = /(.)\1{2,}/.test(s);
    return { entropy, label, pct, hasLower, hasUpper, hasDigit, hasSym, hasRepeat, crack: estimateCrackTime(entropy) };
  }, [activeSample]);

  const copyValue = (val: string, idx: number) => {
    navigator.clipboard?.writeText(val);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1300);
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap gap-1.5">
        {[
          ['random', 'Password'],
          ['words', 'Words Only (Passphrase)'],
          ['pin', 'PIN Code'],
          ['audit', 'Strength Checker'],
        ].map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as typeof tab)}
            className={`px-3.5 py-2 rounded-xl font-semibold transition ${
              tab === id
                ? 'btn-primary'
                : 'btn-paper bg-[var(--surface)]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'audit' ? (
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="font-semibold opacity-80">Enter any password to check offline</span>
            <input
              value={auditInput}
              onChange={(e) => setAuditInput(e.target.value)}
              placeholder="Type password to audit..."
              className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-3.5 py-2.5 font-mono text-sm"
            />
          </label>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2.5">
            {generated.map((pw, idx) => (
              <div
                key={`${idx}-${pw}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--edge-strong)] bg-[var(--paper)] px-4 py-3"
              >
                <span className="font-mono text-sm sm:text-base font-bold break-all select-all">
                  {pw}
                </span>
                <button
                  type="button"
                  onClick={() => copyValue(pw, idx)}
                  className="btn-paper px-3 py-1.5 rounded-lg bg-[var(--surface)] inline-flex items-center gap-1.5 shrink-0 font-semibold"
                >
                  {copiedIdx === idx ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRegenTick((t) => t + 1)}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Generate New
            </button>
            <button
              type="button"
              onClick={() => setBatchCount((b) => (b === 1 ? 5 : 1))}
              className="btn-paper px-3.5 py-2 rounded-xl bg-[var(--surface)] font-semibold"
            >
              {batchCount === 1 ? 'Generate 5 at once' : 'Show single result'}
            </button>
          </div>

          {tab === 'random' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              <label className="space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span>Length</span>
                  <span className="font-mono">{length} characters</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={64}
                  value={length}
                  onChange={(e) => setLength(Number(e.target.value))}
                  className="w-full accent-[var(--brand-accent)]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 font-medium">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} className="accent-[var(--brand-accent)]" />
                  Uppercase (A–Z)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={lower} onChange={(e) => setLower(e.target.checked)} className="accent-[var(--brand-accent)]" />
                  Lowercase (a–z)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={digits} onChange={(e) => setDigits(e.target.checked)} className="accent-[var(--brand-accent)]" />
                  Numbers (0–9)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={symbols} onChange={(e) => setSymbols(e.target.checked)} className="accent-[var(--brand-accent)]" />
                  Symbols (!@#$)
                </label>
                <label className="col-span-2 flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={excludeAmbiguous} onChange={(e) => setExcludeAmbiguous(e.target.checked)} className="accent-[var(--brand-accent)]" />
                  Avoid look-alike characters (0, O, l, 1, I)
                </label>
              </div>
            </div>
          )}

          {tab === 'words' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)]">
              <label className="space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span>Word Count</span>
                  <span className="font-mono">{wordCount} words</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={wordCount}
                  onChange={(e) => setWordCount(Number(e.target.value))}
                  className="w-full accent-[var(--brand-accent)]"
                />
              </label>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2 justify-between">
                  <span className="font-semibold">Separator</span>
                  <CustomSelect
                    size="sm"
                    value={separator}
                    onChange={(v) => setSeparator(v as typeof separator)}
                    aria-label="Word Separator"
                    className="min-w-[140px]"
                    options={[
                      { value: '-', label: 'Hyphen (-)' },
                      { value: '_', label: 'Underscore (_)' },
                      { value: '.', label: 'Dot (.)' },
                      { value: ' ', label: 'Space' },
                      { value: '', label: 'None' },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap gap-4 font-medium">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={capWords} onChange={(e) => setCapWords(e.target.checked)} className="accent-[var(--brand-accent)]" />
                    Capitalize words
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={addNum} onChange={(e) => setAddNum(e.target.checked)} className="accent-[var(--brand-accent)]" />
                    Include 2-digit number
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'pin' && (
            <div className="p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] max-w-sm">
              <label className="space-y-1.5 block">
                <div className="flex justify-between font-semibold">
                  <span>PIN Length</span>
                  <span className="font-mono">{pinLen} digits</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={12}
                  value={pinLen}
                  onChange={(e) => setPinLen(Number(e.target.value))}
                  className="w-full accent-[var(--brand-accent)]"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Strength & Entropy Card */}
      <div className="p-4 rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Strength: {audit.label} ({audit.entropy} bits)
          </span>
          <span className="opacity-75 font-mono">Crack estimate: {audit.crack}</span>
        </div>
        <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
          <div
            style={{ width: `${audit.pct}%` }}
            className={`h-full transition-all ${
              audit.entropy < 35 ? 'bg-rose-500' : audit.entropy < 55 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
          />
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] opacity-80">
          <span>{audit.hasUpper ? '✓' : '○'} Uppercase</span>
          <span>{audit.hasLower ? '✓' : '○'} Lowercase</span>
          <span>{audit.hasDigit ? '✓' : '○'} Numbers</span>
          <span>{audit.hasSym ? '✓' : '○'} Symbols</span>
          {audit.hasRepeat && <span className="text-amber-500">⚠ Repeated characters found</span>}
        </div>
      </div>
    </div>
  );
}
