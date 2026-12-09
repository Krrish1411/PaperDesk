import { useEffect, useState } from 'react';

type CalcTab = 'emi' | 'sip' | 'percent' | 'unit';

export default function QuickCalcTool({ initialTab = 'emi' }: { initialTab?: CalcTab }) {
  const [tab, setTab] = useState<CalcTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // EMI
  const [principal, setPrincipal] = useState(500000);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(5);

  // SIP / Compound
  const [monthly, setMonthly] = useState(5000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(10);

  // Percentage
  const [pctA, setPctA] = useState(18);
  const [pctB, setPctB] = useState(1200);

  // Unit
  const [unitVal, setUnitVal] = useState(10);
  const [unitMode, setUnitMode] = useState<'km-mi' | 'kg-lb' | 'c-f'>('km-mi');

  const rMonthly = rate / 12 / 100;
  const nMonths = years * 12;
  const emi =
    rMonthly > 0
      ? (principal * rMonthly * Math.pow(1 + rMonthly, nMonths)) / (Math.pow(1 + rMonthly, nMonths) - 1)
      : principal / Math.max(1, nMonths);
  const totalPay = emi * nMonths;

  const sr = sipRate / 12 / 100;
  const sn = sipYears * 12;
  const sipFuture = sr > 0 ? monthly * ((Math.pow(1 + sr, sn) - 1) / sr) * (1 + sr) : monthly * sn;

  const unitOut =
    unitMode === 'km-mi'
      ? `${(unitVal * 0.621371).toFixed(3)} miles`
      : unitMode === 'kg-lb'
        ? `${(unitVal * 2.20462).toFixed(3)} lbs`
        : `${((unitVal * 9) / 5 + 32).toFixed(2)} °F`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        {[
          ['emi', 'Loan / EMI'],
          ['sip', 'Compound / SIP'],
          ['percent', 'Percentage'],
          ['unit', 'Unit Converter'],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id as CalcTab)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
              tab === id
                ? 'bg-indigo-600 text-white'
                : 'border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'emi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="space-y-3">
            <label className="block">
              <span className="text-zinc-500">Loan Amount</span>
              <input type="number" value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Annual Interest (%)</span>
              <input type="number" step="0.1" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Tenure (Years)</span>
              <input type="number" value={years} onChange={(e) => setYears(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            </label>
          </div>
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 bg-zinc-50 dark:bg-zinc-900/50 space-y-3">
            <div>
              <div className="text-zinc-500">Monthly EMI</div>
              <div className="text-2xl font-bold text-indigo-500">{Math.round(emi).toLocaleString()}</div>
            </div>
            <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span className="text-zinc-500">Total Interest</span>
              <span className="font-semibold">{Math.round(totalPay - principal).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Total Payable</span>
              <span className="font-semibold">{Math.round(totalPay).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'sip' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="space-y-3">
            <label className="block">
              <span className="text-zinc-500">Monthly Investment</span>
              <input type="number" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Expected Return (% p.a.)</span>
              <input type="number" step="0.5" value={sipRate} onChange={(e) => setSipRate(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Years</span>
              <input type="number" value={sipYears} onChange={(e) => setSipYears(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm" />
            </label>
          </div>
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 bg-zinc-50 dark:bg-zinc-900/50 space-y-3">
            <div>
              <div className="text-zinc-500">Estimated Value</div>
              <div className="text-2xl font-bold text-emerald-500">{Math.round(sipFuture).toLocaleString()}</div>
            </div>
            <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span className="text-zinc-500">Invested</span>
              <span className="font-semibold">{(monthly * sn).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Wealth Gained</span>
              <span className="font-semibold text-emerald-400">{Math.round(sipFuture - monthly * sn).toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'percent' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <input type="number" value={pctA} onChange={(e) => setPctA(Number(e.target.value))} className="w-24 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <span className="text-zinc-500">% of</span>
          <input type="number" value={pctB} onChange={(e) => setPctB(Number(e.target.value))} className="w-32 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <span className="text-zinc-500">=</span>
          <span className="text-lg font-bold text-indigo-500">{((pctA / 100) * pctB).toFixed(2)}</span>
        </div>
      )}

      {tab === 'unit' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <input type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value))} className="w-28 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2" />
          <select value={unitMode} onChange={(e) => setUnitMode(e.target.value as typeof unitMode)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2">
            <option value="km-mi">Kilometers → Miles</option>
            <option value="kg-lb">Kilograms → Pounds</option>
            <option value="c-f">Celsius → Fahrenheit</option>
          </select>
          <span className="text-lg font-bold text-teal-400">{unitOut}</span>
        </div>
      )}
    </div>
  );
}
