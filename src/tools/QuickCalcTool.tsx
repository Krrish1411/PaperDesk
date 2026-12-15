import { useEffect, useState } from 'react';
import { CustomSelect } from '../components/CustomSelect';

type CalcTab = 'emi' | 'sip' | 'percent' | 'unit';
type UnitMode =
  | 'km-mi'
  | 'mi-km'
  | 'kg-lb'
  | 'lb-kg'
  | 'c-f'
  | 'f-c'
  | 'cm-in'
  | 'in-cm'
  | 'sqm-sqft'
  | 'l-gal';

export default function QuickCalcTool({ initialTab = 'emi' }: { initialTab?: CalcTab }) {
  const [tab, setTab] = useState<CalcTab>(initialTab);
  const [currency, setCurrency] = useState<'₹' | '$' | '€' | '£'>('₹');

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
  const [unitMode, setUnitMode] = useState<UnitMode>('km-mi');

  const fmtMoney = (n: number) =>
    `${currency}${Math.round(Number.isFinite(n) ? n : 0).toLocaleString(currency === '₹' ? 'en-IN' : 'en-US')}`;

  const safePrincipal = Math.max(0, principal);
  const safeYears = Math.max(0.25, years);
  const rMonthly = Math.max(0, rate) / 12 / 100;
  const nMonths = Math.max(1, Math.round(safeYears * 12));
  const emi =
    rMonthly > 0
      ? (safePrincipal * rMonthly * Math.pow(1 + rMonthly, nMonths)) / (Math.pow(1 + rMonthly, nMonths) - 1)
      : safePrincipal / nMonths;
  const totalPay = emi * nMonths;

  const safeMonthly = Math.max(0, monthly);
  const safeSipYears = Math.max(0.25, sipYears);
  const sr = Math.max(0, sipRate) / 12 / 100;
  const sn = Math.max(1, Math.round(safeSipYears * 12));
  const sipFuture = sr > 0 ? safeMonthly * ((Math.pow(1 + sr, sn) - 1) / sr) * (1 + sr) : safeMonthly * sn;

  const unitOut = (() => {
    switch (unitMode) {
      case 'km-mi': return `${(unitVal * 0.621371).toFixed(3)} miles`;
      case 'mi-km': return `${(unitVal * 1.60934).toFixed(3)} km`;
      case 'kg-lb': return `${(unitVal * 2.20462).toFixed(3)} lbs`;
      case 'lb-kg': return `${(unitVal * 0.453592).toFixed(3)} kg`;
      case 'c-f': return `${((unitVal * 9) / 5 + 32).toFixed(2)} °F`;
      case 'f-c': return `${(((unitVal - 32) * 5) / 9).toFixed(2)} °C`;
      case 'cm-in': return `${(unitVal / 2.54).toFixed(3)} inches`;
      case 'in-cm': return `${(unitVal * 2.54).toFixed(3)} cm`;
      case 'sqm-sqft': return `${(unitVal * 10.7639).toFixed(2)} sq ft`;
      case 'l-gal': return `${(unitVal * 0.264172).toFixed(3)} US gal`;
    }
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            ['emi', 'Loan / EMI'],
            ['sip', 'Compound / SIP'],
            ['percent', 'Percentage'],
            ['unit', 'Unit Converter'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as CalcTab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                tab === id
                  ? 'btn-primary'
                  : 'border border-[var(--edge)] bg-[var(--surface)] opacity-75 hover:opacity-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {(tab === 'emi' || tab === 'sip') && (
          <CustomSelect
            size="sm"
            value={currency}
            onChange={(v) => setCurrency(v as '₹' | '$' | '€' | '£')}
            aria-label="Calculator Currency"
            options={[
              { value: '₹', label: 'INR (₹)' },
              { value: '$', label: 'USD ($)' },
              { value: '€', label: 'EUR (€)' },
              { value: '£', label: 'GBP (£)' },
            ]}
          />
        )}
      </div>

      {tab === 'emi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="space-y-3">
            <label className="block">
              <span className="text-zinc-500">Loan Amount ({currency})</span>
              <input type="number" min={0} value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Annual Interest (%)</span>
              <input type="number" min={0} step="0.1" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Tenure (Years)</span>
              <input type="number" min={0.5} step="0.5" value={years} onChange={(e) => setYears(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono" />
            </label>
          </div>
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 bg-zinc-50 dark:bg-zinc-900/50 space-y-3">
            <div>
              <div className="text-zinc-500">Monthly EMI ({nMonths} months)</div>
              <div className="text-2xl font-bold font-mono text-[var(--brand-accent)]">{fmtMoney(emi)}</div>
            </div>
            <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span className="text-zinc-500">Total Interest</span>
              <span className="font-semibold font-mono">{fmtMoney(Math.max(0, totalPay - safePrincipal))}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Total Payable</span>
              <span className="font-semibold font-mono">{fmtMoney(totalPay)}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'sip' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="space-y-3">
            <label className="block">
              <span className="text-zinc-500">Monthly Investment ({currency})</span>
              <input type="number" min={0} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Expected Return (% p.a.)</span>
              <input type="number" min={0} step="0.5" value={sipRate} onChange={(e) => setSipRate(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono" />
            </label>
            <label className="block">
              <span className="text-zinc-500">Years</span>
              <input type="number" min={0.5} step="0.5" value={sipYears} onChange={(e) => setSipYears(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm font-mono" />
            </label>
          </div>
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 bg-zinc-50 dark:bg-zinc-900/50 space-y-3">
            <div>
              <div className="text-zinc-500">Estimated Value</div>
              <div className="text-2xl font-bold font-mono text-emerald-500">{fmtMoney(sipFuture)}</div>
            </div>
            <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span className="text-zinc-500">Invested</span>
              <span className="font-semibold font-mono">{fmtMoney(safeMonthly * sn)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Wealth Gained</span>
              <span className="font-semibold font-mono text-emerald-500">{fmtMoney(Math.max(0, sipFuture - safeMonthly * sn))}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'percent' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <input type="number" value={pctA} onChange={(e) => setPctA(Number(e.target.value))} className="w-24 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono" />
          <span className="text-zinc-500">% of</span>
          <input type="number" value={pctB} onChange={(e) => setPctB(Number(e.target.value))} className="w-32 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono" />
          <span className="text-zinc-500">=</span>
          <span className="text-lg font-bold font-mono text-[var(--brand-accent)]">{((pctA / 100) * pctB).toFixed(2)}</span>
        </div>
      )}

      {tab === 'unit' && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <input type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value))} className="w-28 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono" />
          <CustomSelect
            value={unitMode}
            onChange={(v) => setUnitMode(v as UnitMode)}
            aria-label="Unit Conversion"
            className="min-w-[210px]"
            options={[
              { value: 'km-mi', label: 'Kilometers → Miles' },
              { value: 'mi-km', label: 'Miles → Kilometers' },
              { value: 'kg-lb', label: 'Kilograms → Pounds' },
              { value: 'lb-kg', label: 'Pounds → Kilograms' },
              { value: 'c-f', label: 'Celsius → Fahrenheit' },
              { value: 'f-c', label: 'Fahrenheit → Celsius' },
              { value: 'cm-in', label: 'Centimeters → Inches' },
              { value: 'in-cm', label: 'Inches → Centimeters' },
              { value: 'sqm-sqft', label: 'Square Meters → Sq Feet' },
              { value: 'l-gal', label: 'Liters → US Gallons' },
            ]}
          />
          <span className="text-lg font-bold font-mono text-teal-600 dark:text-teal-400">{unitOut}</span>
        </div>
      )}
    </div>
  );
}
