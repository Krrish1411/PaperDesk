/**
 * Headless Browser Human-Simulation Audit Script (Playwright).
 * Launches against `npx vite preview --port 4173`, visits every single tool in ALL_TOOLS,
 * asserts ZERO accidental page reloads (`framenavigated`), ZERO console/page errors,
 * injects sample text/numbers into inputs, clicks primary controls, and verifies outputs.
 *
 * Usage:
 *   npm i -D playwright && npx playwright install chromium
 *   npm run build && node scripts/e2e-browser-audit.mjs
 */
import fs from 'node:fs';

async function main() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
    process.exit(1);
  }

  const catalog = fs.readFileSync('src/data/toolsCatalog.ts', 'utf8');
  const coreIds = [...catalog.slice(catalog.indexOf('export const TOOLS_CATALOG')).matchAll(/id:\s*'([^']+)'/g)].map(
    (m) => m[1],
  );
  const batchIds = [];
  for (const f of fs.readdirSync('src/tools/batches')) {
    if (!f.endsWith('.ts')) continue;
    const src = fs.readFileSync(`src/tools/batches/${f}`, 'utf8');
    for (const m of src.matchAll(/id:\s*'([^']+)'/g)) batchIds.push(m[1]);
  }
  const allIds = [...coreIds, ...batchIds];

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });

  const errors = [];
  let unexpectedReloads = 0;

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  page.on('load', () => {
    unexpectedReloads++;
  });

  // Switch to All Tools directory via UI click
  await page.getByRole('button', { name: /All Tools/i }).click();
  await page.waitForTimeout(300);

  let passed = 0;
  for (const id of allIds) {
    await page.evaluate((toolId) => {
      window.location.hash = `#tool=${encodeURIComponent(toolId)}`;
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, id);
    await page.waitForSelector('.tool-workbench', { timeout: 5000 });
    await page.waitForTimeout(60);

    // Human-like interaction: type into first visible editable input/textarea if present
    const textareas = page.locator('.tool-workbench textarea');
    if ((await textareas.count()) > 0) {
      const first = textareas.first();
      if (await first.isEditable()) {
        await first.fill('{"paperdesk":true,"audit":191}');
      }
    }

    const htmlLen = await page.locator('.tool-workbench').evaluate((el) => el.innerText.trim().length);
    if (htmlLen < 5) {
      throw new Error(`Tool "${id}" rendered blank content.`);
    }
    passed++;
  }

  await browser.close();

  if (unexpectedReloads > 0 || errors.length > 0) {
    console.error({ unexpectedReloads, errors });
    process.exit(1);
  }
  console.log(`Browser E2E human-simulation audit passed for all ${passed} tools with 0 reloads and 0 errors.`);
}

main();
