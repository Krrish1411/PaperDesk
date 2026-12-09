import fs from 'node:fs';
import path from 'node:path';

const catalog = fs.readFileSync('src/data/toolsCatalog.ts', 'utf8');
const router = fs.readFileSync('src/components/ToolRouter.tsx', 'utf8');
const icons = fs.readFileSync('src/components/DynamicIcon.tsx', 'utf8');

const toolSection = catalog.slice(catalog.indexOf('export const TOOLS_CATALOG'));
const coreIds = [...toolSection.matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
const iconRefs = [...catalog.matchAll(/icon:\s*'([^']+)'/g)].map((m) => m[1]);

const batchDir = 'src/tools/batches';
const batchIds = [];
if (fs.existsSync(batchDir)) {
  for (const file of fs.readdirSync(batchDir)) {
    if (!file.endsWith('.ts')) continue;
    const src = fs.readFileSync(path.join(batchDir, file), 'utf8');
    for (const m of src.matchAll(/id:\s*'([^']+)'/g)) batchIds.push(m[1]);
    for (const m of src.matchAll(/icon:\s*'([^']+)'/g)) iconRefs.push(m[1]);
  }
}

const allIds = [...coreIds, ...batchIds];
const seen = new Set();
const dupes = allIds.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
const unmappedCore = coreIds.filter((id) => !router.includes(`'${id}'`));
const missingIcons = [...new Set(iconRefs)].filter((ic) => !icons.includes(ic));

if (dupes.length || unmappedCore.length || missingIcons.length) {
  console.error({ dupes, unmappedCore, missingIcons });
  process.exit(1);
}

console.log(
  `Registry check passed: ${allIds.length} unique tools (${coreIds.length} core + ${batchIds.length} declarative batch tools), 0 unmapped routes, 0 missing icons.`,
);
