import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://krrish1411.github.io/PaperDesk';
const SITE_NAME = 'PaperDesk';
const DIST_DIR = path.resolve(process.cwd(), 'dist');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function extractCoreTools() {
  const catalogSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/toolsCatalog.ts'), 'utf-8');
  const startIdx = catalogSrc.indexOf('export const TOOLS_CATALOG');
  const body = startIdx >= 0 ? catalogSrc.slice(startIdx) : catalogSrc;
  const tools = [];
  const seen = new Set();

  const blockRe = /\{\s*id:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?description:\s*'([^']+)'/g;
  let m;
  while ((m = blockRe.exec(body)) !== null) {
    const [, id, name, category, description] = m;
    if (seen.has(id)) continue;
    seen.add(id);
    tools.push({ id, name, category, description });
  }
  return tools;
}

function extractBuiltHeadAssets(distHtml) {
  const tags = [];
  const tagRe = /<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["'][^>]*>(?:<\/script>)?/gi;
  let m;
  while ((m = tagRe.exec(distHtml)) !== null) {
    const full = m[0];
    const ref = m[1];
    if (ref.includes('favicon.svg') || ref.includes('manifest.webmanifest')) continue;
    // Rewrite ./assets/... or /assets/... -> ../../assets/... for /tools/<slug>/index.html
    const fixedRef = ref.replace(/^(\.\/|\/|\/PaperDesk\/)/, '../../');
    tags.push(full.replace(ref, fixedRef));
  }
  return tags.join('\n    ');
}

function buildToolPageHtml({ id, name, category, description }, headAssetsHtml) {
  const url = `${SITE_URL}/tools/${id}/`;
  const title = `${name} — Free Zero-Upload Tool | ${SITE_NAME}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: `${name} — ${SITE_NAME}`,
        url,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any (modern web browser)',
        description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: category, item: `${SITE_URL}/#${category}` },
          { '@type': 'ListItem', position: 3, name, item: url },
        ],
      },
    ],
  };

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self';"
    />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(url)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(url)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <link rel="icon" type="image/svg+xml" href="../../favicon.svg" />
    <link rel="manifest" href="../../manifest.webmanifest" />
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    <script>window.__PAPERDESK_INITIAL_TOOL__=${JSON.stringify(id)};</script>
    ${headAssetsHtml}
    <script>(function(){try{var t=localStorage.getItem('paperdesk_theme')||localStorage.getItem('localbox_theme');var d=t?t==='dark':!window.matchMedia('(prefers-color-scheme: light)').matches;if(d)document.documentElement.classList.add('dark');}catch(e){document.documentElement.classList.add('dark');}})();</script>
  </head>
  <body class="antialiased selection:bg-amber-300/40 selection:text-zinc-900 dark:selection:bg-indigo-400/30 dark:selection:text-white">
    <div id="root">
      <main style="font-family:system-ui,sans-serif;padding:2rem;max-width:640px;margin:0 auto;">
        <p><a href="../../">← Back to ${SITE_NAME}</a></p>
        <h1>${escapeHtml(name)}</h1>
        <p>${escapeHtml(description)}</p>
      </main>
    </div>
  </body>
</html>
`;
}

function buildSitemap(tools) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${today}</lastmod>\n    <priority>1.0</priority>\n  </url>`,
    ...tools.map(
      (t) =>
        `  <url>\n    <loc>${SITE_URL}/tools/${t.id}/</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.8</priority>\n  </url>`
    ),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function main() {
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }
  const distHtml = fs.readFileSync(distIndexPath, 'utf-8');
  const headAssetsHtml = extractBuiltHeadAssets(distHtml);
  const tools = extractCoreTools();
  const toolsDir = path.join(DIST_DIR, 'tools');
  for (const tool of tools) {
    const outDir = path.join(toolsDir, tool.id);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), buildToolPageHtml(tool, headAssetsHtml));
  }
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), buildSitemap(tools));
  console.log(`SEO pre-render complete: ${tools.length} tool pages + sitemap.xml generated.`);
}

main();
