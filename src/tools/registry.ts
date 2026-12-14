import { TOOLS_CATALOG } from '../data/toolsCatalog';
import { EngineConfig, ToolDefinition } from '../types/tool';

/**
 * Declarative Batch Registry:
 * Auto-discovers every `src/tools/batches/batch-*.ts` module via Vite `import.meta.glob`.
 * Micro-preset families (unit-conv, social-resize-preset, image-preset, text-preset,
 * formula, generator) are merged into 6 unified family hub tools with dropdowns,
 * while old preset IDs stay searchable and redirect with their preset pre-selected.
 */
const discoveredBatches = import.meta.glob<{
  TOOLS?: readonly ToolDefinition[];
  default?: readonly ToolDefinition[];
}>('./batches/batch-*.ts', { eager: true });

export type FamilyHubId =
  | 'unit-converter'
  | 'social-resizer'
  | 'image-compress-resize'
  | 'text-transform'
  | 'calc-suite'
  | 'gen-suite';

function familyForEngine(engine?: EngineConfig): FamilyHubId | null {
  if (!engine) return null;
  switch (engine.kind) {
    case 'unit-preset':
      return 'unit-converter';
    case 'social-resize-preset':
      return 'social-resizer';
    case 'image-preset':
      return 'image-compress-resize';
    case 'text-preset':
      return 'text-transform';
    case 'calc-formula':
    case 'calc-preset':
      return 'calc-suite';
    case 'generator-preset':
      return 'gen-suite';
    default:
      return null;
  }
}

export const TOOL_ID_REDIRECTS: Record<string, string> = {
  'conv-c-f': 'celsius-to-fahrenheit',
  'conv-f-c': 'fahrenheit-to-celsius',
  'conv-km-mi': 'km-to-miles',
  'conv-kg-lb': 'kg-to-lbs',
  'conv-l-gal': 'liters-to-gallons',
  'conv-sqm-sqft': 'sqm-to-sqft',
  'img-grayscale': 'image-grayscale',
  'img-sepia': 'image-sepia',
  'img-invert': 'image-invert',
  'img-flip-h': 'image-flip-h',
  'img-rot-90': 'image-rotate-90',
  'img-circle-avatar': 'circle-crop',
};

const toolMap = new Map<string, ToolDefinition>();
const mergedPresetsByFamily: Record<FamilyHubId, ToolDefinition[]> = {
  'unit-converter': [],
  'social-resizer': [],
  'image-compress-resize': [],
  'text-transform': [],
  'calc-suite': [],
  'gen-suite': [],
};

export const PRESET_REDIRECTS: Record<string, { familyId: FamilyHubId; presetId: string }> = {};

for (const tool of TOOLS_CATALOG) {
  toolMap.set(tool.id, tool);
}

for (const mod of Object.values(discoveredBatches)) {
  const list = mod.TOOLS ?? mod.default;
  if (Array.isArray(list)) {
    for (const tool of list) {
      const fam = familyForEngine(tool.engine);
      if (fam) {
        mergedPresetsByFamily[fam].push(tool);
        PRESET_REDIRECTS[tool.id] = { familyId: fam, presetId: tool.id };
      } else {
        toolMap.set(tool.id, tool);
      }
    }
  }
}

export const ALL_PRESET_TOOLS: ToolDefinition[] = Object.values(mergedPresetsByFamily).flat();

export function getMergedPresets(familyId: FamilyHubId): ToolDefinition[] {
  return mergedPresetsByFamily[familyId] ?? [];
}

export function resolveToolId(id: string): string {
  const deduped = TOOL_ID_REDIRECTS[id] ?? id;
  if (PRESET_REDIRECTS[deduped]) return PRESET_REDIRECTS[deduped].familyId;
  return deduped;
}

export function resolveToolTarget(
  id: string,
  tools: ToolDefinition[] = ALL_TOOLS,
): { tool: ToolDefinition; initialPresetId?: string } | undefined {
  const deduped = TOOL_ID_REDIRECTS[id] ?? id;
  const presetInfo = PRESET_REDIRECTS[deduped];
  if (presetInfo) {
    const familyTool = tools.find((t) => t.id === presetInfo.familyId);
    if (familyTool) return { tool: familyTool, initialPresetId: presetInfo.presetId };
  }
  const direct = tools.find((t) => t.id === deduped);
  return direct ? { tool: direct } : undefined;
}

export const ALL_TOOLS: ToolDefinition[] = Array.from(toolMap.values());

export function getToolById(id: string): ToolDefinition | undefined {
  return toolMap.get(resolveToolId(id));
}
