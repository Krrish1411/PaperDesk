import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('T12: Built /tools/<slug>/ pages load SPA without window.location.replace redirect', () => {
  it('verifies built tool pages have no redirect, valid H1, canonical, and relative ../../assets paths', () => {
    const slugs = ['pdf-merge', 'invoice-gen', 'text-transform', 'calc-suite', 'gen-suite'];
    const distRoot = join(process.cwd(), 'dist');

    // Only assert on dist/ when built; npm run build runs prerender-seo.mjs
    if (!existsSync(join(distRoot, 'tools', 'pdf-merge', 'index.html'))) {
      return;
    }

    for (const slug of slugs) {
      const html = readFileSync(join(distRoot, 'tools', slug, 'index.html'), 'utf8');
      expect(html).not.toContain('window.location.replace');
      expect(html).toContain('<h1>');
      expect(html).toContain(`rel="canonical" href="https://krrish1411.github.io/PaperDesk/tools/${slug}/"`);
      expect(html).toContain('../../assets/');
      expect(html).toContain(`window.__PAPERDESK_INITIAL_TOOL__="${slug}"`);
    }

    const sitemap = readFileSync(join(distRoot, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('/tools/text-transform/');
    expect(sitemap).toContain('/tools/calc-suite/');
    expect(sitemap).toContain('/tools/gen-suite/');
  });
});
