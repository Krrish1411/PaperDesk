import { useCallback, useEffect, useState } from 'react';

export interface ToolCollection {
  id: string;
  name: string;
  toolIds: string[];
  createdAt: number;
}

export const TOOL_COLLECTIONS_KEY = 'paperdesk_collections_v1';

const DEFAULT_COLLECTIONS: ToolCollection[] = [
  {
    id: 'col-ca-pack',
    name: 'Daily CA & GST Pack',
    toolIds: ['gst-invoice', 'pdf-to-excel', 'excel-to-pdf', 'office-studio', 'pdf-protect'],
    createdAt: 1,
  },
  {
    id: 'col-exam-forms',
    name: 'Exam & Govt Forms',
    toolIds: ['form-photo-kb', 'doc-scanner', 'pdf-merge', 'pdf-compress', 'pdf-form-filler'],
    createdAt: 2,
  },
];

export function loadToolCollections(): ToolCollection[] {
  try {
    const raw = localStorage.getItem(TOOL_COLLECTIONS_KEY);
    if (!raw) return DEFAULT_COLLECTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_COLLECTIONS;
    return parsed.filter(
      (c): c is ToolCollection =>
        Boolean(c && typeof c.id === 'string' && typeof c.name === 'string' && Array.isArray(c.toolIds)),
    );
  } catch {
    return DEFAULT_COLLECTIONS;
  }
}

export function saveToolCollections(collections: ToolCollection[]): void {
  try {
    localStorage.setItem(TOOL_COLLECTIONS_KEY, JSON.stringify(collections));
  } catch {
    // ignore storage quota errors
  }
}

export function useToolCollections() {
  const [collections, setCollections] = useState<ToolCollection[]>(() => loadToolCollections());

  useEffect(() => {
    saveToolCollections(collections);
  }, [collections]);

  const createCollection = useCallback((name: string, initialToolIds: string[] = []): ToolCollection | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const col: ToolCollection = {
      id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      toolIds: Array.from(new Set(initialToolIds)),
      createdAt: Date.now(),
    };
    setCollections((prev) => [col, ...prev]);
    return col;
  }, []);

  const deleteCollection = useCallback((id: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const renameCollection = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCollections((prev) => prev.map((c) => (c.id === id ? { ...c, name: trimmed } : c)));
  }, []);

  const toggleToolInCollection = useCallback((collectionId: string, toolId: string) => {
    setCollections((prev) =>
      prev.map((c) => {
        if (c.id !== collectionId) return c;
        const exists = c.toolIds.includes(toolId);
        return {
          ...c,
          toolIds: exists ? c.toolIds.filter((id) => id !== toolId) : [...c.toolIds, toolId],
        };
      }),
    );
  }, []);

  const getCollectionsForTool = useCallback(
    (toolId: string) => collections.filter((c) => c.toolIds.includes(toolId)),
    [collections],
  );

  return {
    collections,
    createCollection,
    deleteCollection,
    renameCollection,
    toggleToolInCollection,
    getCollectionsForTool,
  };
}
