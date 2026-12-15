import { useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { loadMyDetails, saveMyDetails, type MyBusinessDetails } from '../lib/myDetailsStore';
import { createBackupPayload, parseBackupPayload, restoreBackupPayload } from '../lib/backupManager';
import { triggerDownload } from '../lib/pdfToExcelEngine';
import { CustomSelect } from './CustomSelect';

export function MyDetailsCard() {
  const [details, setDetails] = useState<MyBusinessDetails>(loadMyDetails);
  const [savedNotice, setSavedNotice] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientGstin, setClientGstin] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');

  const update = (patch: Partial<MyBusinessDetails>) => {
    setDetails((prev) => {
      const next = { ...prev, ...patch };
      saveMyDetails(next);
      return next;
    });
    setSavedNotice('Saved locally.');
    window.setTimeout(() => setSavedNotice(''), 1800);
  };

  const addClient = () => {
    if (!clientName.trim()) return;
    update({
      clients: [
        ...details.clients,
        {
          id: `cl-${Date.now()}`,
          name: clientName.trim(),
          gstin: clientGstin.trim(),
          address: '',
          email: '',
        },
      ],
    });
    setClientName('');
    setClientGstin('');
  };

  const removeClient = (id: string) => {
    update({ clients: details.clients.filter((c) => c.id !== id) });
  };

  const exportBackup = () => {
    const payload = createBackupPayload();
    triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `paperdesk-backup-${new Date().toISOString().slice(0, 10)}.json`
    );
    setBackupErr('');
    setBackupMsg(`Exported ${Object.keys(payload.entries).length} local preference/data entries.`);
  };

  const importBackup = async (file: File) => {
    setBackupMsg('');
    setBackupErr('');
    try {
      const parsed = parseBackupPayload(await file.text());
      const count = restoreBackupPayload(parsed);
      setDetails(loadMyDetails());
      setBackupMsg(`Restored ${count} entries. Reload the page to apply theme/shortcut changes.`);
    } catch (err) {
      setBackupErr(err instanceof Error ? err.message : 'Invalid backup file.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="font-semibold opacity-80">Business / Your Name</span>
          <input
            value={details.businessName}
            onChange={(e) => update({ businessName: e.target.value })}
            placeholder="e.g. Patel Consulting"
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold opacity-80">GSTIN / Tax ID</span>
          <input
            value={details.gstin}
            onChange={(e) => update({ gstin: e.target.value })}
            placeholder="e.g. 24ABCDE1234F1Z5"
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2 font-mono"
          />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold opacity-80">Address</span>
          <input
            value={details.address}
            onChange={(e) => update({ address: e.target.value })}
            placeholder="Street, City, State, PIN"
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold opacity-80">Bank / UPI Details</span>
          <input
            value={details.bankUpiText}
            onChange={(e) => update({ bankUpiText: e.target.value })}
            placeholder="UPI ID or Account / IFSC"
            className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-2"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <span className="block font-semibold opacity-80">Currency</span>
            <CustomSelect
              value={details.defaultCurrency}
              onChange={(val) => update({ defaultCurrency: val as MyBusinessDetails['defaultCurrency'] })}
              aria-label="Default Currency"
              className="w-full"
              options={[
                { value: '₹', label: '₹ (INR)' },
                { value: '$', label: '$ (USD)' },
                { value: '€', label: '€ (EUR)' },
                { value: '£', label: '£ (GBP)' },
                { value: 'AED ', label: 'AED' },
              ]}
            />
          </div>
          <label className="space-y-1">
            <span className="font-semibold opacity-80">Default GST %</span>
            <input
              type="number"
              min={0}
              max={28}
              value={details.defaultGstPct}
              onChange={(e) => update({ defaultGstPct: Number(e.target.value) })}
              className="w-full rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-2.5 py-2"
            />
          </label>
        </div>
      </div>

      {/* Saved Clients */}
      <div className="space-y-2 pt-2 border-t border-[var(--edge)]">
        <div className="font-semibold opacity-85">Saved Clients ({details.clients.length})</div>
        <div className="flex flex-wrap gap-2">
          <input
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Client name"
            className="rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-1.5"
          />
          <input
            value={clientGstin}
            onChange={(e) => setClientGstin(e.target.value)}
            placeholder="Client GSTIN (optional)"
            className="rounded-xl border border-[var(--edge-strong)] bg-[var(--surface)] px-3 py-1.5 font-mono"
          />
          <button
            type="button"
            onClick={addClient}
            className="btn-paper inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold bg-[var(--surface)]"
          >
            <Plus className="w-3.5 h-3.5" /> Add Client
          </button>
        </div>
        {details.clients.length > 0 && (
          <div className="space-y-1">
            {details.clients.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between px-3 py-1.5 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)]"
              >
                <span>
                  <strong>{c.name}</strong> {c.gstin ? `· ${c.gstin}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => removeClient(c.id)}
                  className="text-rose-500 p-1"
                  aria-label={`Remove client ${c.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Backup Export / Import */}
      <div className="space-y-2 pt-2 border-t border-[var(--edge)]">
        <div className="font-semibold opacity-85">Backup &amp; Restore</div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportBackup}
            className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold bg-[var(--surface)]"
          >
            <Download className="w-3.5 h-3.5" /> Export Backup (.json)
          </button>
          <label className="btn-paper inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold bg-[var(--surface)] cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import Backup
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && void importBackup(e.target.files[0])}
            />
          </label>
        </div>
        {backupMsg && <p className="text-emerald-600 dark:text-emerald-400 font-medium">{backupMsg}</p>}
        {backupErr && <p className="text-rose-500 font-medium">{backupErr}</p>}
      </div>

      {savedNotice && <p className="text-emerald-600 dark:text-emerald-400 font-medium">{savedNotice}</p>}
    </div>
  );
}
