import { TOOLS_CATALOG } from '../data/toolsCatalog';
import { ToolDefinition } from '../types/tool';

/**
 * Declarative Batch Registry:
 * Auto-discovers every `src/tools/batches/batch-*.ts` module via Vite `import.meta.glob`
 * and merges them with core tools into a unified, O(1) lookup Map.
 */
const discoveredBatches = import.meta.glob<{
  TOOLS?: readonly ToolDefinition[];
  default?: readonly ToolDefinition[];
}>('./batches/batch-*.ts', { eager: true });

const toolMap = new Map<string, ToolDefinition>();

for (const tool of TOOLS_CATALOG) {
  toolMap.set(tool.id, tool);
}

for (const mod of Object.values(discoveredBatches)) {
  const list = mod.TOOLS ?? mod.default;
  if (Array.isArray(list)) {
    for (const tool of list) {
      toolMap.set(tool.id, tool);
    }
  }
}

export const ALL_TOOLS: ToolDefinition[] = Array.from(toolMap.values());

export function getToolById(id: string): ToolDefinition | undefined {
  return toolMap.get(id);
}
