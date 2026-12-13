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

function buildToolPageHtml({ id, name, category, description }) {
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
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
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
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    <script>
      // Open this tool immediately inside the PaperDesk SPA while keeping crawler HTML intact
      window.location.replace('../../#tool=${encodeURIComponent(id)}');
    </script>
  </head>
  <body style="font-family:system-ui,sans-serif;background:#0d0e11;color:#f4f4f5;padding:2rem;max-width:640px;margin:0 auto;">
    <main>
      <p><a href="../../" style="color:#60a5fa;">← Back to ${SITE_NAME}</a></p>
      <h1>${escapeHtml(name)}</h1>
      <p>${escapeHtml(description)}</p>
      <section>
        <h2>How it works</h2>
        <ol>
          <li>Open ${escapeHtml(name)} in PaperDesk.</li>
          <li>Select or drop your file — processing runs locally in your browser with zero uploads.</li>
          <li>Preview and download the result or send it to another tool via the File Tray.</li>
        </ol>
      </section>
      <p><a href="../../#tool=${encodeURIComponent(id)}" style="color:#60a5fa;">Launch ${escapeHtml(name)} →</a></p>
    </main>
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
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ directory not found. Run vite build first.');
  }
  const tools = extractCoreTools();
  const toolsDir = path.join(DIST_DIR, 'tools');
  for (const tool of tools) {
    const outDir = path.join(toolsDir, tool.id);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), buildToolPageHtml(tool));
  }
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), buildSitemap(tools));
  console.log(`SEO pre-render complete: ${tools.length} tool pages + sitemap.xml generated.`);
}

main();
