# PaperDesk v2.1 — Live Polish Fixes, `bun.lock` Cleanup & Daily GitHub Actions Auto-Cleaner (Master Execution Prompt)

> **HOW TO USE THIS PROMPT:** Paste this entire file into your AI coding agent (Antigravity / AI Studio / Cursor / Copilot) inside the `krrish1411/PaperDesk` repository. Every task below has exact file paths, line numbers, root causes, and drop-in code so the agent can execute **zero-guesswork** without breaking `AGENTS.md` or `memory/DO_NOT_BREAK.md`.

---

## Global Rules & Constraints (Read Before Editing)

1. **Platform Scope:** PaperDesk is a **100% standalone browser web app / PWA ONLY**. Do NOT add Tauri, Electron, desktop wrappers, or Android APK configs.
2. **Hardware Target:** Optimize for **8 GB RAM PCs & mid-range mobile browsers**. Never introduce memory leaks, unrevoked `ObjectURL`s, or blocking heavy imports.
3. **Do Not Touch:**
   - Do NOT break `src/tools/OfficeStudioTool.tsx` (Alpha).
   - Do NOT remove any tool ID from `TOOLS_CATALOG` or `src/tools/batches/*` (keep `npm run check` at `0 unmapped routes, 0 missing icons`).
   - Do NOT modify `.github/workflows/deploy.yml` deployment logic.
4. **Package Manager:** This repo uses **`npm` (`package-lock.json`)** exclusively for CI (`npm ci`). Never run `bun install` or regenerate `bun.lock`.
5. **Mandatory Verification Gate:** After completing all 6 tasks, run:
   ```bash
   npm run check && npm test && npm run build
   ```
   All three commands must exit with status `0` before committing.

---

## Execution Summary

| Task | Scope | Files Modified / Added / Deleted |
| :--- | :--- | :--- |
| **Task 1** | Fix stale `pdf-verify-sign` header subtitle & workflow label | `src/tools/batches/batch-mega-pack.ts`, `src/components/WorkflowsPage.tsx` |
| **Task 2** | Fix Dark-Mode `--brand-accent` low-contrast bug (global + GST Invoice `+ Add Item`) | `src/hooks/useUiSettings.ts`, `src/index.css`, `src/tools/GstInvoiceTool.tsx` |
| **Task 3** | Unify `#tool=sql-on-csv` with 4-tab `CsvStudioTool` SQL Big-Data Studio | `src/tools/CsvStudioTool.tsx`, `src/components/ToolRouter.tsx`, `src/data/toolsCatalog.ts`, `src/lib/toolContracts.ts` |
| **Task 4** | Align tool count copy (`220+` visible tools) in HTML meta & PWA manifest | `index.html`, `public/manifest.webmanifest` |
| **Task 5** | Delete stray `bun.lock`, ignore it in `.gitignore`, & Safari-safe sample video in `VideoEditorTool` | `bun.lock` (delete), `.gitignore`, `src/tools/VideoEditorTool.tsx` |
| **Task 6** | Add Daily GitHub Actions Workflow Runs & Artifacts Auto-Cleanup YAML | `.github/workflows/cleanup-runs-artifacts.yml` (new) |

---

## Task 1 — Fix Stale `pdf-verify-sign` Catalog Subtitle & Workflow Step Label

### Problem
On `#tool=pdf-verify-sign`, the tool body already uses Web Crypto CMS/PKCS#7 signature verification (`src/lib/pdfCryptoVerify.ts`), but the catalog metadata in `src/tools/batches/batch-mega-pack.ts` (lines 259–268) still shows the old pre-v2 disclaimer: `"inspection only — does not verify PKCS#7 trust chains"`.

### Exact Changes

**1.1 Edit `src/tools/batches/batch-mega-pack.ts` (lines 259–269)**

Find this exact object:
```ts
  {
    id: 'pdf-verify-sign',
    name: 'PDF Signature Inspector & Visual Sign',
    category: 'pdf',
    description: 'Inspect embedded PDF signature metadata and SHA-256 hash, or place a visual signature annotation.',
    details: 'Checks /Sig metadata, certificate text strings, and ByteRange bounds (inspection only — does not verify PKCS#7 trust chains), computes SHA-256, and adds visual signature stamps.',
    icon: 'ShieldCheck',
    tags: ['pdf', 'signature', 'inspect', 'sha256', 'sign', 'metadata'],
    extensions: ['.pdf'],
    badges: ['SHA-256', 'Inspector', 'Beta'],
    implemented: true,
  },
```

Replace it with:
```ts
  {
    id: 'pdf-verify-sign',
    name: 'PDF Cryptographic Signature Verifier & Visual Sign',
    category: 'pdf',
    description: 'Verify embedded CMS / PKCS#7 PDF signatures, ByteRange SHA-256 integrity, and X.509 certificate chains locally via Web Crypto — or place a visual signature stamp.',
    details: 'Parses /ByteRange and PKCS#7 /Contents locally via Web Crypto, detects post-signing tampering, validates optional custom Root CA (.pem/.cer) chains, computes SHA-256, and adds visual signature stamps.',
    icon: 'ShieldCheck',
    tags: ['pdf', 'signature', 'verify', 'pkcs7', 'cms', 'x509', 'dsc', 'sha256', 'sign'],
    extensions: ['.pdf'],
    badges: ['Web Crypto', 'PKCS#7', 'SHA-256'],
    implemented: true,
  },
```

**1.2 Edit `src/components/WorkflowsPage.tsx` (line 78)**

Find:
```ts
      { label: '3. Inspect Signature / Visual Sign', toolId: 'pdf-verify-sign' },
```

Replace with:
```ts
      { label: '3. Verify PKCS#7 Signature / Visual Sign', toolId: 'pdf-verify-sign' },
```

---

## Task 2 — Fix Global Dark-Mode `--brand-accent` Contrast Bug + GST Invoice `+ Add Item`

### Root Cause
In `src/hooks/useUiSettings.ts` (lines 66–68), `root.style.setProperty('--brand-accent', acc.primary)` writes an **inline** CSS custom property (`#3554f5`) directly onto `<html>`. Inline styles have higher specificity than `.dark { --brand-accent: #8ea2ff; }` in `src/index.css`, so Dark Mode silently loses its bright accent color everywhere — causing dark indigo text (`#3554f5`) on dark `#1e1d1b` surfaces (failing WCAG AA 4.5:1 contrast), most visibly on the `+ Add Item` button in `#tool=gst-invoice`.

### Exact Changes

**2.1 Edit `src/hooks/useUiSettings.ts` (lines 37–72)**

1. Delete the `ACCENT_HEX` constant (lines 37–43).
2. Inside the `useEffect` (lines 64–72), replace:
```ts
    const root = document.documentElement;
    const acc = ACCENT_HEX[settings.accent];
    root.style.setProperty('--brand-accent', acc.primary);
    root.style.setProperty('--brand-accent-hover', acc.hover);
    root.style.setProperty('--card-radius', RADIUS_PX[settings.radius]);
```
with:
```ts
    const root = document.documentElement;
    root.style.removeProperty('--brand-accent');
    root.style.removeProperty('--brand-accent-hover');
    root.dataset.accent = settings.accent;
    root.style.setProperty('--card-radius', RADIUS_PX[settings.radius]);
```

**2.2 Edit `src/index.css` (right after the closing `}` of `.dark { ... }` around line 80)**

Add light and dark WCAG AA-compliant `[data-accent]` theme tokens immediately after `.dark { ... }` inside `@layer base`:

```css
  [data-accent="indigo"] {
    --brand-accent: #3554f5;
    --brand-accent-hover: #2744dc;
  }
  .dark[data-accent="indigo"] {
    --brand-accent: #8ea2ff;
    --brand-accent-hover: #a5b5ff;
  }

  [data-accent="amber"] {
    --brand-accent: #b45309;
    --brand-accent-hover: #92400e;
  }
  .dark[data-accent="amber"] {
    --brand-accent: #fbbf24;
    --brand-accent-hover: #fcd34d;
  }

  [data-accent="emerald"] {
    --brand-accent: #12804a;
    --brand-accent-hover: #0e663b;
  }
  .dark[data-accent="emerald"] {
    --brand-accent: #34d399;
    --brand-accent-hover: #6ee7b7;
  }

  [data-accent="rose"] {
    --brand-accent: #d4291b;
    --brand-accent-hover: #b52115;
  }
  .dark[data-accent="rose"] {
    --brand-accent: #fb7185;
    --brand-accent-hover: #fda4af;
  }

  [data-accent="cyan"] {
    --brand-accent: #0891b2;
    --brand-accent-hover: #0e7490;
  }
  .dark[data-accent="cyan"] {
    --brand-accent: #22d3ee;
    --brand-accent-hover: #67e8f9;
  }
```

**2.3 Edit `src/tools/GstInvoiceTool.tsx` (line 545)**

Find:
```tsx
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--brand-accent)]/12 text-[var(--brand-accent)] text-xs font-semibold hover:bg-[var(--brand-accent)]/20 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
```

Replace with:
```tsx
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--brand-accent)]/35 bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] text-xs font-semibold hover:bg-[var(--brand-accent)]/25 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
```

---

## Task 3 — Unify `#tool=sql-on-csv` with `CsvStudioTool` (4-Tab SQL Big-Data Studio)

### Problem
Searching "SQL" opens `#tool=sql-on-csv`, which currently routes in `src/components/ToolRouter.tsx:137-138` to the simpler `<SpreadsheetExtendedTools mode="sql-csv" />` (missing the `Table Explorer` and `Column Profiler` tabs). Meanwhile, the full 4-tab SQL Big-Data Studio (`CsvStudioTool.tsx`) is only reachable via `#tool=csv-json-convert`.

### Exact Changes

**3.1 Edit `src/tools/CsvStudioTool.tsx` (lines 72–89)**

Find:
```tsx
export default function CsvStudioTool({ initialFile }: { initialFile?: File | null }) {
```
and line 88:
```tsx
  const [tab, setTab] = useState<'sql' | 'table' | 'profile' | 'export'>('sql');
```

Replace with:
```tsx
export default function CsvStudioTool({
  initialFile,
  initialTab = 'sql',
}: {
  initialFile?: File | null;
  initialTab?: 'sql' | 'table' | 'profile' | 'export';
}) {
```
and:
```tsx
  const [tab, setTab] = useState<'sql' | 'table' | 'profile' | 'export'>(initialTab);
```

Also, add a `useEffect` right after `const [tab, setTab] = ...` so switching between `sql-on-csv` and `csv-json-convert` updates the active tab:
```tsx
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
```

**3.2 Edit `src/components/ToolRouter.tsx` (lines 137–151)**

Find:
```tsx
      case 'sql-on-csv':
        return <SpreadsheetExtendedTools mode="sql-csv" initialFile={droppedFile} />;
```

Replace with:
```tsx
      case 'sql-on-csv':
        return <CsvStudioTool initialFile={droppedFile} initialTab="sql" />;
```

And on line 149–150 (`csv-json-convert`), keep:
```tsx
      case 'csv-json-convert':
        return <CsvStudioTool initialFile={droppedFile} initialTab="table" />;
```

**3.3 Edit `src/data/toolsCatalog.ts` (lines 424–431)**

Find:
```ts
  {
    id: 'sql-on-csv',
    name: 'SQL Query on CSV / JSON',
    category: 'spreadsheet',
    description: 'Run full SQL SELECT, JOIN, and GROUP BY queries over local CSV/JSON files.',
    details: 'Filter, group, sort, and summarize spreadsheet rows using familiar SQL commands without uploading data.',
    icon: 'Database',
    tags: ['sql', 'csv', 'json', 'query', 'duckdb'],
    implemented: true,
  },
```

Replace with:
```ts
  {
    id: 'sql-on-csv',
    name: 'SQL Big-Data Studio (CSV / JSON)',
    category: 'spreadsheet',
    description: 'Run multi-table SQL SELECT, JOIN, GROUP BY, and HAVING queries over local CSV/JSON files with Table Explorer & Column Profiler.',
    details: 'Load multiple CSV/JSON tables, inspect column min/max/median/nulls, paginate large datasets, and export formula-safe CSV or JSON without uploading data.',
    icon: 'Database',
    tags: ['sql', 'csv', 'json', 'query', 'duckdb', 'profiler', 'join', 'big data'],
    implemented: true,
  },
```

**3.4 Edit `src/lib/toolContracts.ts` (near line 24)**

Right next to `'csv-studio'`, ensure `'sql-on-csv'` and `'csv-json-convert'` are explicitly registered in `EXPLICIT_CONTRACTS` so `InlineNextStepBar` chains seamlessly:
```ts
  'csv-studio': { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet', 'json', 'text'] },
  'sql-on-csv': { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet', 'json', 'text'] },
  'csv-json-convert': { accepts: ['spreadsheet', 'text'], produces: ['spreadsheet', 'json', 'text'] },
```

---

## Task 4 — Align Tool Count Copy (`220+` Visible Tools)

### Problem
The live UI renders **220** visible tools (22 merged micro-presets redirect into the 6 family hubs, totaling 242 catalog IDs), while `index.html` and `public/manifest.webmanifest` hardcode `242`. Use `220+` so public metadata always matches the visible UI count accurately.

### Exact Changes

**4.1 Edit `index.html` (lines 12 & 18)**

Replace `242` with `220+` in both meta tags:
```html
    <meta
      name="description"
      content="PaperDesk — Private in-browser Office Studio (Alpha), Dual-Engine PDF ↔ Excel + OCR, and 220+ zero-upload client-side tools."
    />
```
and:
```html
    <meta
      property="og:description"
      content="220+ zero-upload document, PDF, spreadsheet, image, media, and developer tools running locally in your browser."
    />
```

**4.2 Edit `public/manifest.webmanifest` (line 8)**

Replace `242` with `220+`:
```json
  "description": "Private in-browser Office Studio (Alpha), Dual-Engine PDF ↔ Excel + OCR, and 220+ client-side tools with zero server uploads.",
```

---

## Task 5 — Delete `bun.lock` + Safari-Safe Sample Video in `VideoEditorTool.tsx`

### Exact Changes

**5.1 Remove `bun.lock` and ignore it**

1. Delete `bun.lock` from git:
   ```bash
   git rm bun.lock
   ```
2. Append `bun.lock` and `bun.lockb` to `.gitignore`:
   ```gitignore
   node_modules
   dist
   .DS_Store
   *.local
   tsconfig.tsbuildinfo
   bun.lock
   bun.lockb
   ```

**5.2 Edit `src/tools/VideoEditorTool.tsx` (line 507)**

Find inside `createSampleVideo`:
```ts
      const stream = c.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
```

Replace with Safari-safe MIME detection:
```ts
      const stream = c.captureStream(30);
      const preferredMime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(
        (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m),
      );
      const rec = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
```

---

## Task 6 — Add Daily GitHub Actions Auto-Cleanup Workflow (Old Workflow Runs & Artifacts)

### Goal
Create `.github/workflows/cleanup-runs-artifacts.yml` so GitHub Actions **automatically runs every day** (and can also be triggered manually via **Actions → Daily Cleanup → Run workflow**) to:
1. Delete old/expired **Artifacts** (freeing GitHub Actions storage quota).
2. Delete old **Workflow Runs** across all workflows while strictly protecting:
   - The **currently executing** cleanup run (`context.runId`).
   - Any **`in_progress`, `queued`, or `waiting`** workflow runs.
   - The **latest `keep_runs` (default: `3`) completed runs per workflow** (so recent GitHub Pages deployment logs remain inspectable).
3. Uses only GitHub's official `actions/github-script@v7` (zero third-party unverified marketplace actions) with least-privilege `permissions: actions: write`.

### Exact File to Create: `.github/workflows/cleanup-runs-artifacts.yml`

Create this exact file verbatim:

```yaml
name: Daily Cleanup (Workflow Runs & Artifacts)

on:
  schedule:
    # Runs every day at 02:30 UTC (08:00 AM IST)
    - cron: '30 2 * * *'
  workflow_dispatch:
    inputs:
      keep_runs:
        description: 'Number of latest completed runs to keep per workflow'
        required: false
        default: '3'
        type: string
      older_than_days:
        description: 'Delete completed runs & artifacts older than N days (0 = delete all beyond keep_runs)'
        required: false
        default: '1'
        type: string

permissions:
  actions: write

concurrency:
  group: 'daily-actions-cleanup'
  cancel-in-progress: true

jobs:
  cleanup:
    name: Clean old workflow runs and artifacts
    runs-on: ubuntu-latest
    steps:
      - name: Delete old artifacts and workflow runs
        uses: actions/github-script@v7
        with:
          script: |
            const owner = context.repo.owner;
            const repo = context.repo.repo;
            const currentRunId = context.runId;

            const keepRuns = Math.max(
              1,
              parseInt('${{ github.event.inputs.keep_runs || 3 }}', 10) || 3
            );
            const olderThanDays = Math.max(
              0,
              parseInt('${{ github.event.inputs.older_than_days || 1 }}', 10) || 0
            );
            const cutoffMs = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;

            let deletedArtifacts = 0;
            let skippedArtifacts = 0;
            let deletedRuns = 0;
            let keptRuns = 0;
            let failedDeletes = 0;

            // 1. Delete old or expired artifacts
            const artifacts = await github.paginate(
              github.rest.actions.listArtifactsForRepo,
              { owner, repo, per_page: 100 }
            );

            for (const artifact of artifacts) {
              const createdMs = new Date(artifact.created_at).getTime();
              if (artifact.expired || createdMs < cutoffMs) {
                try {
                  await github.rest.actions.deleteArtifact({
                    owner,
                    repo,
                    artifact_id: artifact.id,
                  });
                  deletedArtifacts++;
                } catch (err) {
                  core.warning(`Failed to delete artifact ${artifact.id} (${artifact.name}): ${err.message}`);
                  failedDeletes++;
                }
              } else {
                skippedArtifacts++;
              }
            }

            // 2. Delete old completed workflow runs (keeping latest `keepRuns` per workflow)
            const runs = await github.paginate(
              github.rest.actions.listWorkflowRunsForRepo,
              { owner, repo, per_page: 100 }
            );

            // Group runs by workflow_id
            const byWorkflow = new Map();
            for (const run of runs) {
              const key = run.workflow_id ?? 'unknown';
              if (!byWorkflow.has(key)) byWorkflow.set(key, []);
              byWorkflow.get(key).push(run);
            }

            for (const [workflowId, wfRuns] of byWorkflow.entries()) {
              // Sort newest first
              wfRuns.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

              let completedKept = 0;
              for (const run of wfRuns) {
                // Never delete the currently executing cleanup run or active runs
                if (run.id === currentRunId || run.status !== 'completed') {
                  keptRuns++;
                  continue;
                }

                // Always preserve the latest `keepRuns` completed runs per workflow
                if (completedKept < keepRuns) {
                  completedKept++;
                  keptRuns++;
                  continue;
                }

                // Respect age cutoff
                const createdMs = new Date(run.created_at).getTime();
                if (olderThanDays > 0 && createdMs >= cutoffMs) {
                  keptRuns++;
                  continue;
                }

                try {
                  await github.rest.actions.deleteWorkflowRun({
                    owner,
                    repo,
                    run_id: run.id,
                  });
                  deletedRuns++;
                } catch (err) {
                  core.warning(`Failed to delete run ${run.id} (workflow ${workflowId}): ${err.message}`);
                  failedDeletes++;
                }
              }
            }

            await core.summary
              .addHeading('PaperDesk Daily Actions Cleanup')
              .addTable([
                [
                  { data: 'Metric', header: true },
                  { data: 'Count', header: true },
                ],
                ['Artifacts Deleted', String(deletedArtifacts)],
                ['Artifacts Kept', String(skippedArtifacts)],
                ['Workflow Runs Deleted', String(deletedRuns)],
                ['Workflow Runs Kept', String(keptRuns)],
                ['Errors / Skipped', String(failedDeletes)],
              ])
              .addRaw(`\nConfig: \`keep_runs=${keepRuns}\`, \`older_than_days=${olderThanDays}\`.\n`)
              .write();

            core.info(
              `Cleanup finished: deleted ${deletedArtifacts} artifacts, ${deletedRuns} runs (kept ${keptRuns} runs, ${failedDeletes} errors).`
            );
```

---

## Final Verification & Commit Checklist

Run all checks in order:

```bash
# 1. Verify bun.lock is removed
test ! -f bun.lock && echo "OK: bun.lock removed"

# 2. Verify TypeScript + Catalog Registry integrity
npm run check

# 3. Run unit tests
npm test

# 4. Run production Vite build
npm run build

# 5. Validate YAML syntax of the new workflow (if python3 + pyyaml or node is available)
python3 -c "import yaml; yaml.safe_load(open('.github/workflows/cleanup-runs-artifacts.yml')); print('YAML valid')" 2>/dev/null || echo "Skip local YAML parse check"
```

### Suggested Commit Message
```bash
git add -A
git commit -m "fix(ui,ci): polish dark-mode accents, unify SQL studio, update PDF verifier copy, remove bun.lock, and add daily Actions cleanup workflow"
```

### Post-Push Check (Manual One-Time Test on GitHub)
1. Open **GitHub → Repo → Actions → Daily Cleanup (Workflow Runs & Artifacts)**.
2. Click **Run workflow** once (with defaults `keep_runs=3`, `older_than_days=1`) to confirm it runs cleanly and posts the summary table.
3. From tomorrow onward, it will automatically clean old runs and artifacts every day at **08:00 AM IST (02:30 UTC)**.
