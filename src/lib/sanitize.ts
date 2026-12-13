import DOMPurify from 'dompurify';

const FORBID_DANGEROUS_TAGS = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'foreignObject'];

function hasDomPurify(): boolean {
  return typeof DOMPurify?.sanitize === 'function';
}

function ssrFallbackStrip(raw: string): string {
  return raw
    .replace(/<(script|style|iframe|object|embed|foreignObject)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|foreignObject)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:xlink:)?href\s*=\s*["']\s*javascript:[^"']*["']/gi, '');
}

export function sanitizeHtml(rawHtml: string): string {
  if (!hasDomPurify()) return ssrFallbackStrip(rawHtml);
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: FORBID_DANGEROUS_TAGS,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });
}

export function sanitizeSvg(rawSvg: string): string {
  if (!hasDomPurify()) return ssrFallbackStrip(rawSvg);
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'a'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });
}

export function sanitizeMathHtml(rawHtml: string): string {
  if (!hasDomPurify()) return ssrFallbackStrip(rawHtml);
  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true, mathMl: true, svg: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
