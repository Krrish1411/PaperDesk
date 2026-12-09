export const CAT_COLOR_MAP: Record<string, string> = {
  office: 'var(--cat-orange)',
  pdf: 'var(--cat-coral)',
  spreadsheet: 'var(--cat-acid)',
  image: 'var(--cat-blue)',
  document: 'var(--cat-yellow)',
  design: 'var(--cat-pink)',
  business: 'var(--cat-amber)',
  social: 'var(--cat-rose)',
  utilities: 'var(--cat-teal)',
  calculator: 'var(--cat-mint)',
  developer: 'var(--cat-lavender)',
  security: 'var(--cat-cyan)',
  files: 'var(--cat-files)',
  media: 'var(--cat-magenta)',
};

export function getCategoryColor(category?: string): string {
  return (category && CAT_COLOR_MAP[category]) || 'var(--cat-blue)';
}
