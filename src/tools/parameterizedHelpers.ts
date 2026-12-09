const UPSIDE_DOWN_MAP: Record<string, string> = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ',
  n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: '𐐒', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: 'פ', H: 'H', I: 'I', J: 'ſ', K: 'ʞ', L: '˥', M: 'W',
  N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '┴', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0',
  '.': '˙', ',': '\'', '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[',
};

const SMALL_CAPS_MAP: Record<string, string> = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
  n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.', ' ': '/',
};

const NATO_MAP: Record<string, string> = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel',
  I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa',
  Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey',
  X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
};

const LEET_MAP: Record<string, string> = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7', b: '8', g: '9' };

export function runFormula(formula: string, v: Record<string, number>): number {
  const a = v.a ?? 0;
  const b = v.b ?? 0;
  const c = v.c ?? 0;
  switch (formula) {
    case 'profit-margin': return a ? ((a - b) / a) * 100 : 0;
    case 'roi': return b ? ((a - b) / b) * 100 : 0;
    case 'roas': return b ? a / b : 0;
    case 'cac': return b ? a / b : 0;
    case 'ltv': return a * b * c;
    case 'churn': return a ? (b / a) * 100 : 0;
    case 'mrr-arr': return a * 12;
    case 'runway': return b ? a / b : 0;
    case 'rule72': return a ? 72 / a : 0;
    case 'simple-interest': return a * (b / 100) * c;
    case 'compound-interest': return a * Math.pow(1 + b / 100, c);
    case 'discount-price': return a * (1 - b / 100);
    case 'sales-tax': return a * (1 + b / 100);
    case 'vat-reverse': return a / (1 + b / 100);
    case 'salary-to-hourly': return b && c ? a / (b * c) : 0;
    case 'hourly-to-annual': return a * b * c;
    case 'day-rate': return a * b;
    case 'bmi': return b ? a / Math.pow(b / 100, 2) : 0;
    case 'bmr-male': return 10 * a + 6.25 * b - 5 * c + 5;
    case 'bmr-female': return 10 * a + 6.25 * b - 5 * c - 161;
    case 'water-intake': return a * 0.033;
    case 'pace-min-km': return b ? a / b : 0;
    case 'fuel-cost': return c ? (a / b) * c : 0;
    case 'ev-charge': return a * b;
    case 'split-bill': return b ? (a * (1 + c / 100)) / b : 0;
    case 'dog-years': return a <= 2 ? a * 10.5 : 21 + (a - 2) * 4;
    case 'ppi': return c ? Math.sqrt(a * a + b * b) / c : 0;
    case 'aspect-ratio': {
      const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
      const g = gcd(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)));
      return Math.round(a) / g;
    }
    case 'aspect-ratio-b': {
      const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
      const g = gcd(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)));
      return Math.round(b) / g;
    }
    case 'print-width-in': return b ? a / b : 0;
    case 'room-area': return a * b;
    case 'paint-liters': return c ? (a * b) / c : 0;
    case 'tile-count': return b && c ? Math.ceil((a * 1.1) / ((b / 100) * (c / 100))) : 0;
    case 'ohms-voltage': return a * b;
    case 'ohms-current': return b ? a / b : 0;
    case 'watts': return a * b;
    case 'battery-hours': return b ? (a * 0.85) / b : 0;
    case 'solar-kwh': return (a * b * 0.8) / 1000;
    case 'video-size-mb': return ((a + b) * c) / 8 / 1000;
    case 'pct-of': return (a / 100) * b;
    case 'pct-change': return a ? ((b - a) / a) * 100 : 0;
    case 'triangle-area': return 0.5 * a * b;
    case 'circle-area': return Math.PI * a * a;
    case 'cylinder-vol': return Math.PI * a * a * b;
    case 'sphere-vol': return (4 / 3) * Math.PI * a * a * a;
    case 'pythagoras': return Math.sqrt(a * a + b * b);
    default: return a + b;
  }
}

export function runTextPreset(preset: string, input: string): string {
  switch (preset) {
    case 'upside-down':
      return input.split('').reverse().map((ch) => UPSIDE_DOWN_MAP[ch] ?? ch).join('');
    case 'mirror':
      return input.split('\n').map((l) => l.split('').reverse().join('')).join('\n');
    case 'vaporwave':
      return input.split('').map((ch) => {
        const code = ch.charCodeAt(0);
        if (code === 32) return '\u3000';
        return code >= 33 && code <= 126 ? String.fromCharCode(code + 0xfee0) : ch;
      }).join('');
    case 'zalgo':
      return input.split('').map((ch) => ch + '\u030d\u0315\u0300').join('');
    case 'strikethrough':
      return input.split('').map((ch) => (ch === '\n' ? ch : ch + '\u0336')).join('');
    case 'underline':
      return input.split('').map((ch) => (ch === '\n' ? ch : ch + '\u0332')).join('');
    case 'small-caps':
      return input.toLowerCase().split('').map((ch) => SMALL_CAPS_MAP[ch] ?? ch).join('');
    case 'morse-encode':
      return input.toUpperCase().split('').map((ch) => MORSE_MAP[ch] ?? ch).join(' ');
    case 'morse-decode': {
      const rev = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));
      return input.trim().split(/\s+/).map((tok) => rev[tok] ?? tok).join('');
    }
    case 'nato-phonetic':
      return input.toUpperCase().split('').map((ch) => NATO_MAP[ch] ?? (ch === ' ' ? '·' : ch)).join(' ');
    case 'binary-encode':
      return input.split('').map((ch) => ch.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');
    case 'binary-decode':
      return input.trim().split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2) || 32)).join('');
    case 'hex-encode':
      return input.split('').map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join(' ');
    case 'hex-decode':
      return input.trim().split(/\s+/).map((h) => String.fromCharCode(parseInt(h, 16) || 32)).join('');
    case 'leet':
      return input.split('').map((ch) => LEET_MAP[ch.toLowerCase()] ?? ch).join('');
    case 'mocking':
      return input.split('').map((ch, i) => (i % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase())).join('');
    case 'pig-latin':
      return input.replace(/\b([a-zA-Z]+)\b/g, (w) => {
        const idx = w.search(/[aeiouAEIOU]/);
        if (idx <= 0) return w + 'way';
        return w.slice(idx) + w.slice(0, idx) + 'ay';
      });
    case 'slugify':
      return input.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
    case 'extract-numbers':
      return (input.match(/-?\d+(\.\d+)?/g) ?? []).join('\n') || '(No numbers found)';
    case 'extract-ipv4':
      return (input.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? []).join('\n') || '(No IPv4 addresses found)';
    case 'extract-hex':
      return (input.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).join('\n') || '(No hex colors found)';
    case 'extract-dates':
      return (input.match(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g) ?? []).join('\n') || '(No dates found)';
    case 'sort-length':
      return input.split('\n').sort((a, b) => a.length - b.length).join('\n');
    case 'reverse-lines':
      return input.split('\n').reverse().join('\n');
    case 'number-lines':
      return input.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n');
    case 'strip-line-numbers':
      return input.split('\n').map((l) => l.replace(/^\s*\d+[.):\-\s]+/, '')).join('\n');
    case 'wrap-80':
      return input.replace(/(.{1,80})(\s+|$)/g, '$1\n').trim();
    case 'indent-2':
      return input.split('\n').map((l) => `  ${l}`).join('\n');
    case 'unindent':
      return input.split('\n').map((l) => l.replace(/^ {1,4}|\t/, '')).join('\n');
    case 'csv-to-md-table': {
      const rows = input.trim().split('\n').map((r) => r.split(',').map((c) => c.trim()));
      if (rows.length === 0) return '';
      const head = `| ${rows[0].join(' | ')} |`;
      const sep = `| ${rows[0].map(() => '---').join(' | ')} |`;
      const body = rows.slice(1).map((r) => `| ${r.join(' | ')} |`).join('\n');
      return [head, sep, body].filter(Boolean).join('\n');
    }
    case 'csv-to-html-table': {
      const rows = input.trim().split('\n').map((r) => r.split(',').map((c) => c.trim()));
      if (rows.length === 0) return '';
      const th = `  <thead><tr>${rows[0].map((c) => `<th>${c}</th>`).join('')}</tr></thead>`;
      const tb = `  <tbody>\n${rows.slice(1).map((r) => `    <tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}\n  </tbody>`;
      return `<table>\n${th}\n${tb}\n</table>`;
    }
    case 'json-to-ts': {
      try {
        const obj = JSON.parse(input);
        const lines = Object.entries(obj).map(([k, val]) => `  ${k}: ${Array.isArray(val) ? 'unknown[]' : typeof val};`);
        return `export interface GeneratedModel {\n${lines.join('\n')}\n}`;
      } catch {
        return '// Enter valid JSON object e.g. {"id":1,"name":"PaperDesk"}';
      }
    }
    case 'json-to-go': {
      try {
        const obj = JSON.parse(input);
        const lines = Object.entries(obj).map(([k, val]) => {
          const goT = typeof val === 'number' ? 'float64' : typeof val === 'boolean' ? 'bool' : 'string';
          const cap = k.charAt(0).toUpperCase() + k.slice(1);
          return `\t${cap} ${goT} \`json:"${k}"\``;
        });
        return `type GeneratedModel struct {\n${lines.join('\n')}\n}`;
      } catch {
        return '// Enter valid JSON object';
      }
    }
    case 'json-to-python': {
      try {
        const obj = JSON.parse(input);
        const lines = Object.entries(obj).map(([k, val]) => {
          const pyT = typeof val === 'number' ? 'float' : typeof val === 'boolean' ? 'bool' : 'str';
          return `    ${k}: ${pyT}`;
        });
        return `from typing import TypedDict\n\nclass GeneratedModel(TypedDict):\n${lines.join('\n')}`;
      } catch {
        return '# Enter valid JSON object';
      }
    }
    case 'qs-to-json': {
      const q = input.includes('?') ? input.split('?')[1] : input;
      const params = new URLSearchParams(q.trim());
      return JSON.stringify(Object.fromEntries(params.entries()), null, 2);
    }
    case 'json-to-qs': {
      try {
        const obj = JSON.parse(input) as Record<string, unknown>;
        return new URLSearchParams(Object.entries(obj).map(([k, v]) => [k, String(v)])).toString();
      } catch {
        return 'Enter valid flat JSON object';
      }
    }
    default:
      return input;
  }
}

export function runGenerator(gen: string): string {
  const randHex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  switch (gen) {
    case 'nanoid': {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
      return Array.from({ length: 21 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    }
    case 'ulid': {
      const crock = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
      const t = Date.now().toString(32).toUpperCase().padStart(10, '0');
      const r = Array.from({ length: 16 }, () => crock[Math.floor(Math.random() * 32)]).join('');
      return t + r;
    }
    case 'mac-address':
      return Array.from({ length: 6 }, () => randHex(2).toUpperCase()).join(':');
    case 'random-ipv4':
      return Array.from({ length: 4 }, () => Math.floor(Math.random() * 254) + 1).join('.');
    case 'random-ipv6':
      return Array.from({ length: 8 }, () => randHex(4)).join(':');
    case 'hex-color':
      return `#${randHex(6).toUpperCase()}`;
    case 'coin-flip':
      return Math.random() < 0.5 ? 'Heads' : 'Tails';
    case 'dice-d6':
      return `Rolled D6: ${Math.floor(Math.random() * 6) + 1}`;
    case 'dice-d20':
      return `Rolled D20: ${Math.floor(Math.random() * 20) + 1}`;
    case 'dice-d100':
      return `Rolled D100: ${Math.floor(Math.random() * 100) + 1}`;
    case 'yes-no': {
      const answers = ['Yes — definitely!', 'No — skip it.', 'Likely yes.', 'Ask again in 5 minutes.', '100% Yes!'];
      return answers[Math.floor(Math.random() * answers.length)];
    }
    case 'rps': {
      const picks = ['Rock', 'Paper', 'Scissors'];
      return picks[Math.floor(Math.random() * picks.length)];
    }
    case 'fake-profile': {
      const first = ['Aarav', 'Maya', 'Liam', 'Sophia', 'Noah', 'Priya', 'Ethan', 'Zara'][Math.floor(Math.random() * 8)];
      const last = ['Patel', 'Rivera', 'Chen', 'Walker', 'Sharma', 'Kim', 'Brooks'][Math.floor(Math.random() * 7)];
      return `${first} ${last}\n${first.toLowerCase()}.${last.toLowerCase()}@example.com\n+1-555-${Math.floor(100 + Math.random() * 899)}-${Math.floor(1000 + Math.random() * 8999)}`;
    }
    case 'luhn-card': {
      const digits = [4, 5, 3, 2, ...Array.from({ length: 11 }, () => Math.floor(Math.random() * 10))];
      let sum = 0;
      for (let i = 0; i < digits.length; i++) {
        let d = digits[digits.length - 1 - i];
        if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
      }
      digits.push((10 - (sum % 10)) % 10);
      return digits.join('').replace(/(.{4})/g, '$1 ').trim();
    }
    case 'object-id':
      return Math.floor(Date.now() / 1000).toString(16) + randHex(16);
    case 'api-key':
      return `pk_live_${randHex(24)}`;
    default:
      return crypto.randomUUID();
  }
}
