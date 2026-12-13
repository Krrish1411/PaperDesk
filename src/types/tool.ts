export type ToolCategory =
  | 'office'
  | 'pdf'
  | 'spreadsheet'
  | 'image'
  | 'document'
  | 'design'
  | 'business'
  | 'social'
  | 'utilities'
  | 'media'
  | 'calculator'
  | 'developer'
  | 'security'
  | 'files';

export type EngineConfig =
  | {
      kind: 'image-preset';
      toMime: 'image/png' | 'image/jpeg' | 'image/webp';
      quality?: number;
      circleMask?: boolean;
      filter?: 'grayscale(1)' | 'sepia(1)' | 'invert(1)';
      flip?: 'horizontal' | 'vertical';
      rotateDeg?: number;
    }
  | {
      kind: 'unit-preset';
      fromLabel: string;
      toLabel: string;
      factor: number;
      /** Optional custom expression mode for non-linear units like C <-> F */
      special?: 'c-to-f' | 'f-to-c' | 'k-to-c';
    }
  | {
      kind: 'text-transform';
      transform:
        | 'camel'
        | 'snake'
        | 'kebab'
        | 'constant'
        | 'title'
        | 'rot13'
        | 'strip-html'
        | 'reverse-words'
        | 'word-freq'
        | 'bold-unicode'
        | 'amount-words'
        | 'csv-to-sql';
    }
  | {
      kind: 'calc-preset';
      preset: 'cagr' | 'breakeven' | 'cpc-cpm' | 'commission' | 'conversion' | 'discount';
    }
  | {
      kind: 'css-gen';
      preset: 'blob' | 'clamp' | 'pattern';
    }
  | {
      kind: 'code-image';
    }
  | {
      kind: 'batch-rename';
    }
  | {
      kind: 'conventional-commit';
    }
  | {
      kind: 'social-resize-preset';
      width: number;
      height: number;
      platform: string;
    }
  | {
      kind: 'calc-formula';
      formula: string;
      inputs: { key: string; label: string; defaultVal: number; step?: number; unit?: string }[];
      resultLabel: string;
      resultUnit?: string;
      precision?: number;
    }
  | {
      kind: 'text-preset';
      preset: string;
    }
  | {
      kind: 'generator-preset';
      gen: string;
    };

export type ToolDataKind =
  | 'pdf'
  | 'image'
  | 'spreadsheet'
  | 'document'
  | 'video'
  | 'audio'
  | 'text'
  | 'json'
  | 'code'
  | 'archive'
  | 'any-file'
  | 'none';

export interface ToolDefinition {
  id: string;
  name: string;
  category: ToolCategory;
  description: string;
  details: string;
  icon: string;
  tags: string[];
  extensions?: string[];
  badges?: string[];
  implemented?: boolean;
  /** Optional declarative parameterized engine config */
  engine?: EngineConfig;
  /** Explicit input data contract (falls back to inferred contract via getToolContract) */
  accepts?: ToolDataKind[];
  /** Explicit output data contract (falls back to inferred contract via getToolContract) */
  produces?: ToolDataKind[];
}

export interface CategoryMeta {
  id: ToolCategory;
  label: string;
  description: string;
  icon: string;
  accent: string;
  /** Solid flat color background for 3D icon tiles (zero gradients) */
  tileBg: string;
  /** Archival CSS variable color e.g. var(--cat-blue) */
  catColor?: string;
}
