import { useMemo, useState } from 'react';
import { Delete, Equal } from 'lucide-react';

export type CalcToolMode =
  | 'scientific'
  | 'gst'
  | 'salary'
  | 'tip'
  | 'date-age'
  | 'timezone'
  | 'bmi'
  | 'data-size'
  | 'fuel'
  | 'aspect-ppi';

function safeEvalMath(expr: string): string {
  const sanitized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\^/g, '**')
    .replace(/π/g, 'Math.PI')
    .replace(/\be\b/g, 'Math.E')
    .replace(/\bsin\(/g, 'Math.sin(')
    .replace(/\bcos\(/g, 'Math.cos(')
    .replace(/\btan\(/g, 'Math.tan(')
    .replace(/\bsqrt\(/g, 'Math.sqrt(')
    .replace(/\blog\(/g, 'Math.log10(')
    .replace(/\bln\(/g, 'Math.log(')
    .replace(/\babs\(/g, 'Math.abs(');
  if (!/^[0-9+\-*/().,\sMathPIEsincotaqrlgdb*]+$/.test(sanitized)) return 'Syntax Error';
  try {
    const val = Function(`"use strict"; return (${sanitized});`)();
    return typeof val === 'number' && Number.isFinite(val) ? String(Number(val.toFixed(10))) : 'Error';
  } catch {
    return 'Error';
  }
}

export default function CalculatorsSuite({ mode }: { mode: CalcToolMode }) {
  // Scientific
  const [expr, setExpr] = useState('sin(1.0472) + sqrt(144)');
  const [history, setHistory] = useState<string[]>([]);

  // GST / VAT
  const [taxBase, setTaxBase] = useState(1000);
  const [taxRate, setTaxRate] = useState(18);
  const [taxInclusive, setTaxInclusive] = useState(false);

  // Salary
  const [hourly, setHourly] = useState(45);
  const [hrsPerWeek, setHrsPerWeek] = useState(40);

  // Tip
  const [bill, setBill] = useState(120);
  const [tipPct, setTipPct] = useState(15);
  const [people, setPeople] = useState(4);

  // Date/Age
  const [dateA, setDateA] = useState('1998-06-15');
  const [dateB, setDateB] = useState(() => new Date().toISOString().slice(0, 10));

  // Timezone
  const [tzHour, setTzHour] = useState(14);

  // BMI
  const [weightKg, setWeightKg] = useState(70);
  const [heightCm, setHeightCm] = useState(175);
  const [ageYrs, setAgeYrs] = useState(28);

  // Data size
  const [mbVal, setMbVal] = useState(1024);
  const [mbps, setMbps] = useState(100);

  // Fuel
  const [distKm, setDistKm] = useState(320);
  const [kmPerL, setKmPerL] = useState(16);
  const [fuelPrice, setFuelPrice] = useState(1.45);

  // Aspect & PPI
  const [resW, setResW] = useState(2560);
  const [resH, setResH] = useState(1440);
  const [diagIn, setDiagIn] = useState(27);

  if (mode === 'scientific') {
    const keys = [
      'sin(', 'cos(', 'tan(', 'sqrt(', 'log(', 'ln(', '(', ')',
      '7', '8', '9', '÷', '4', '5', '6', '×',
      '1', '2', '3', '-', '0', '.', '^', '+',
      'π', 'e', 'C', 'DEL',
    ];
    const evaluate = () => {
      const res = safeEvalMath(expr);
      setHistory((h) => [`${expr} = ${res}`, ...h.slice(0, 9)]);
      if (res !== 'Error' && res !== 'Syntax Error') setExpr(res);
    };
    return (
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 max-w-3xl">
        <div className="md:col-span-7 space-y-3">
          <div className="flex gap-2">
            <input
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && evaluate()}
              className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3.5 py-3 font-mono text-base outline-none focus:border-indigo-500"
            />
            <button onClick={evaluate} className="px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold">
              <Equal className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {keys.map((k) => (
              <button
                key={k}
                onClick={() => {
                  if (k === 'C') setExpr('');
                  else if (k === 'DEL') setExpr((p) => p.slice(0, -1));
                  else setExpr((p) => p + k);
                }}
                className="py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-indigo-500/10 font-mono text-xs font-semibold transition flex items-center justify-center"
              >
                {k === 'DEL' ? <Delete className="w-4 h-4" /> : k}
              </button>
            ))}
          </div>
        </div>
        <div className="md:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 text-xs space-y-2">
          <div className="font-semibold text-zinc-500 uppercase tracking-wider text-[10px]">Tape History</div>
          {history.length === 0 ? (
            <p className="text-zinc-400">Press = or Enter to evaluate</p>
          ) : (
            history.map((item, i) => (
              <div key={i} className="font-mono py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                {item}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'gst') {
    const net = taxInclusive ? taxBase / (1 + taxRate / 100) : taxBase;
    const tax = net * (taxRate / 100);
    const gross = net + tax;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl text-xs">
        <div className="space-y-3">
          <label className="block"><span className="text-zinc-500">Amount</span>
            <input type="number" value={taxBase} onChange={(e) => setTaxBase(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          </label>
          <div className="flex gap-1.5">
            {[5, 12, 18, 28].map((r) => (
              <button key={r} onClick={() => setTaxRate(r)} className={`px-3 py-1.5 rounded-lg border ${taxRate === r ? 'bg-indigo-600 text-white border-indigo-600' : 'border-zinc-300 dark:border-zinc-700'}`}>{r}%</button>
            ))}
            <input type="number" value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className="w-20 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2" />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={taxInclusive} onChange={(e) => setTaxInclusive(e.target.checked)} className="accent-indigo-500" />
            <span>Amount is Tax-Inclusive (Extract Tax)</span>
          </label>
        </div>
        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex justify-between"><span className="text-zinc-500">Net Price</span><strong>{net.toFixed(2)}</strong></div>
          <div className="flex justify-between"><span className="text-zinc-500">Tax ({taxRate}%)</span><strong className="text-amber-500">{tax.toFixed(2)}</strong></div>
          <div className="flex justify-between text-base pt-2 border-t border-zinc-200 dark:border-zinc-800"><span>Total</span><strong className="text-indigo-500">{gross.toFixed(2)}</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'salary') {
    const annual = hourly * hrsPerWeek * 52;
    return (
      <div className="space-y-4 max-w-xl text-xs">
        <div className="grid grid-cols-2 gap-3">
          <label><span className="text-zinc-500">Hourly Rate ($)</span>
            <input type="number" value={hourly} onChange={(e) => setHourly(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          </label>
          <label><span className="text-zinc-500">Hours / Week</span>
            <input type="number" value={hrsPerWeek} onChange={(e) => setHrsPerWeek(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ['Daily', (hourly * hrsPerWeek) / 5],
            ['Weekly', hourly * hrsPerWeek],
            ['Monthly', annual / 12],
            ['Annual', annual],
          ].map(([lbl, val]) => (
            <div key={String(lbl)} className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <div className="text-zinc-500">{lbl}</div>
              <div className="text-base font-bold text-emerald-500">${Math.round(Number(val)).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'tip') {
    const tipAmt = bill * (tipPct / 100);
    const total = bill + tipAmt;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl text-xs">
        <div className="space-y-3">
          <label className="block"><span className="text-zinc-500">Bill Subtotal</span>
            <input type="number" value={bill} onChange={(e) => setBill(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          </label>
          <label className="block"><span className="text-zinc-500">Tip ({tipPct}%)</span>
            <input type="range" min={0} max={35} value={tipPct} onChange={(e) => setTipPct(Number(e.target.value))} className="w-full accent-indigo-500" />
          </label>
          <label className="block"><span className="text-zinc-500">Split Between (People)</span>
            <input type="number" min={1} value={people} onChange={(e) => setPeople(Math.max(1, Number(e.target.value)))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          </label>
        </div>
        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2.5">
          <div className="flex justify-between"><span className="text-zinc-500">Tip Amount</span><strong>${tipAmt.toFixed(2)}</strong></div>
          <div className="flex justify-between"><span className="text-zinc-500">Total Bill</span><strong>${total.toFixed(2)}</strong></div>
          <div className="flex justify-between text-base pt-2 border-t border-zinc-200 dark:border-zinc-800"><span>Per Person</span><strong className="text-indigo-500">${(total / people).toFixed(2)}</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'date-age') {
    const d1 = new Date(dateA);
    const d2 = new Date(dateB);
    const diffMs = Math.abs(d2.getTime() - d1.getTime());
    const days = Math.floor(diffMs / 86400000);
    const years = (days / 365.2425).toFixed(2);
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <div className="grid grid-cols-2 gap-3">
          <input type="date" value={dateA} onChange={(e) => setDateA(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
          <input type="date" value={dateB} onChange={(e) => setDateB(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
        </div>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1.5 text-sm">
          <div>Total Days: <strong className="text-indigo-500">{days.toLocaleString()} days</strong></div>
          <div>Weeks: <strong>{(days / 7).toFixed(1)} weeks</strong></div>
          <div>Approximate Years: <strong>{years} years</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'timezone') {
    const cities = [
      { name: 'UTC', offset: 0 },
      { name: 'New York (EST)', offset: -5 },
      { name: 'London (GMT)', offset: 0 },
      { name: 'India (IST)', offset: 5.5 },
      { name: 'Tokyo (JST)', offset: 9 },
      { name: 'San Francisco (PST)', offset: -8 },
    ];
    return (
      <div className="space-y-4 max-w-xl text-xs">
        <label className="block">
          <span className="text-zinc-500">UTC Reference Hour ({String(tzHour).padStart(2, '0')}:00 UTC)</span>
          <input type="range" min={0} max={23} value={tzHour} onChange={(e) => setTzHour(Number(e.target.value))} className="w-full accent-indigo-500 mt-1" />
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {cities.map((c) => {
            const totalMin = (tzHour * 60 + c.offset * 60 + 1440) % 1440;
            const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
            const mm = String(totalMin % 60).padStart(2, '0');
            const work = totalMin >= 9 * 60 && totalMin <= 18 * 60;
            return (
              <div key={c.name} className={`p-3 rounded-xl border ${work ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-zinc-200 dark:border-zinc-800'}`}>
                <div className="text-zinc-500">{c.name}</div>
                <div className="text-lg font-mono font-bold mt-0.5">{hh}:{mm}</div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === 'bmi') {
    const bmi = weightKg / Math.pow(heightCm / 100, 2);
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * ageYrs + 5;
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-2xl text-xs">
        <div className="space-y-3">
          <label className="block"><span className="text-zinc-500">Weight (kg)</span><input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" /></label>
          <label className="block"><span className="text-zinc-500">Height (cm)</span><input type="number" value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" /></label>
          <label className="block"><span className="text-zinc-500">Age</span><input type="number" value={ageYrs} onChange={(e) => setAgeYrs(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2.5 text-sm">
          <div>BMI: <strong className="text-indigo-500 text-xl">{bmi.toFixed(1)}</strong></div>
          <div>Basal Metabolic Rate (BMR): <strong>{Math.round(bmr)} kcal/day</strong></div>
          <div>Moderate Active TDEE: <strong>{Math.round(bmr * 1.55)} kcal/day</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'data-size') {
    const sec = (mbVal * 8) / Math.max(1, mbps);
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <div className="grid grid-cols-2 gap-3">
          <label><span className="text-zinc-500">Size (MB)</span><input type="number" value={mbVal} onChange={(e) => setMbVal(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" /></label>
          <label><span className="text-zinc-500">Speed (Mbps)</span><input type="number" value={mbps} onChange={(e) => setMbps(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" /></label>
        </div>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-1.5 font-mono">
          <div>Bytes: {(mbVal * 1024 * 1024).toLocaleString()}</div>
          <div>Gigabytes (GiB): {(mbVal / 1024).toFixed(4)}</div>
          <div>Estimated Transfer Time: <strong className="text-indigo-400">{sec.toFixed(1)} seconds</strong></div>
        </div>
      </div>
    );
  }

  if (mode === 'fuel') {
    const liters = distKm / Math.max(0.1, kmPerL);
    return (
      <div className="space-y-4 max-w-lg text-xs">
        <div className="grid grid-cols-3 gap-3">
          <label><span className="text-zinc-500">Distance (km)</span><input type="number" value={distKm} onChange={(e) => setDistKm(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" /></label>
          <label><span className="text-zinc-500">Efficiency (km/L)</span><input type="number" value={kmPerL} onChange={(e) => setKmPerL(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" /></label>
          <label><span className="text-zinc-500">Fuel Price / L</span><input type="number" step="0.1" value={fuelPrice} onChange={(e) => setFuelPrice(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" /></label>
        </div>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm space-y-1">
          <div>Fuel Needed: <strong>{liters.toFixed(2)} L</strong></div>
          <div>Trip Cost: <strong className="text-emerald-500">{(liters * fuelPrice).toFixed(2)}</strong></div>
        </div>
      </div>
    );
  }

  // Aspect & PPI
  const gcd = useMemo(() => {
    const fn = (a: number, b: number): number => (b === 0 ? a : fn(b, a % b));
    return fn(Math.max(1, resW), Math.max(1, resH));
  }, [resW, resH]);
  const ppi = Math.sqrt(resW * resW + resH * resH) / Math.max(1, diagIn);

  return (
    <div className="space-y-4 max-w-lg text-xs">
      <div className="grid grid-cols-3 gap-3">
        <label><span className="text-zinc-500">Width (px)</span><input type="number" value={resW} onChange={(e) => setResW(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" /></label>
        <label><span className="text-zinc-500">Height (px)</span><input type="number" value={resH} onChange={(e) => setResH(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" /></label>
        <label><span className="text-zinc-500">Screen (in)</span><input type="number" step="0.1" value={diagIn} onChange={(e) => setDiagIn(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" /></label>
      </div>
      <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm space-y-1 font-mono">
        <div>Aspect Ratio: <strong className="text-indigo-400">{resW / gcd}:{resH / gcd}</strong></div>
        <div>Pixel Density: <strong className="text-emerald-400">{ppi.toFixed(1)} PPI</strong></div>
        <div>Total Pixels: {(resW * resH).toLocaleString()}</div>
      </div>
    </div>
  );
}
