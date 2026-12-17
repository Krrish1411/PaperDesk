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

const FLAGSHIP_FAQS = {
  'gst-invoice': [
    {
      q: 'Does the GST Tax Invoice Builder upload my business or buyer GSTIN?',
      a: 'No. Your invoice, GSTIN, HSN/SAC codes, and totals are generated completely locally in your browser with zero server uploads.',
    },
    {
      q: 'How does CGST/SGST vs IGST calculation work?',
      a: 'Comparing the seller state and Place of Supply automatically splits tax into CGST + SGST for intra-state supply or IGST for inter-state billing.',
    },
    {
      q: 'Can I export the GST invoice directly to PDF?',
      a: 'Yes, click Export PDF to download a crisp A4 GST Tax Invoice with Indian Rupee formatting and amount in words.',
    },
  ],
  'form-photo-kb': [
    {
      q: 'Which Indian exam photo and signature presets are built in?',
      a: 'Includes SSC, UPSC, Aadhaar/PAN, IBPS, GATE, and Passport presets with exact pixel dimensions and KB file-size caps.',
    },
    {
      q: 'How does it hit an exact target KB size like 20 KB or 50 KB?',
      a: 'Binary search over JPEG compression quality guarantees the exported file sits safely below your chosen KB limit.',
    },
    {
      q: 'Can I stamp Name and Date of Photo (DOP) for SSC forms?',
      a: 'Yes, toggle the Name + Date banner to imprint a crisp white strip at the bottom of your passport photograph.',
    },
  ],
  'pdf-to-excel': [
    {
      q: 'Does PDF to Excel work on scanned bank statements?',
      a: 'Yes. Select OCR Table mode to run local Tesseract optical character recognition with English, Hindi, and European language packs.',
    },
    {
      q: 'Are formulas or data preserved across multiple PDF pages?',
      a: 'You can keep each page on its own worksheet tab or combine all detected rows into one unified Excel (.xlsx) or CSV sheet.',
    },
    {
      q: 'Is my financial PDF ever uploaded?',
      a: 'No. Both PDF.js parsing and Tesseract OCR execute 100% inside local browser RAM.',
    },
  ],
  'searchable-pdf': [
    {
      q: 'What does Searchable Scanned PDF create?',
      a: 'It embeds an invisible OCR text layer aligned behind each scanned page image so Ctrl+F search and copy-paste work in any PDF viewer.',
    },
    {
      q: 'Does it support Hindi and bilingual English + Hindi documents?',
      a: 'Yes. Choose English, Hindi, or English + Hindi bundled local OCR models to recognize mixed-language documents.',
    },
    {
      q: 'Can I send a scanned PDF straight from Document Scanner?',
      a: 'Yes. After scanning pages in Document Scanner, click Send to Searchable Scanned PDF directly.',
    },
  ],
  'doc-scanner': [
    {
      q: 'How do I straighten angled photos of documents or receipts?',
      a: 'Upload or snap a photo, drag the 4 corner handles onto the page corners, and apply perspective warp + B&W scan enhancement.',
    },
    {
      q: 'Can I combine multiple scanned pages into one PDF?',
      a: 'Yes. Add as many pages as you want, reorder them, and export a single multi-page PDF locally.',
    },
    {
      q: 'Do scanned ID cards or receipts touch any server?',
      a: 'Never. Perspective warp, image filtering, and PDF assembly run offline inside your browser.',
    },
  ],
  'pdf-verify-sign': [
    {
      q: 'What does the PDF Digital Signature Verifier inspect?',
      a: 'It parses ByteRange and PKCS#7 / CMS SignedData dictionaries to verify SHA-256/SHA-512 integrity, CMS signature math, and X.509 certificate details.',
    },
    {
      q: 'Can I check a PDF signature against my organization Root CA?',
      a: 'Yes. Upload a local .pem or .cer Root/Intermediate CA certificate to validate the certificate chain completely offline.',
    },
    {
      q: 'Why does it say Root CA Not Verified if no CA file is uploaded?',
      a: 'Browsers do not expose OS trust stores to web pages, so PaperDesk honestly distinguishes cryptographic integrity from chain verification.',
    },
  ],
};

function extractToolsFromSource(src, tools, seen) {
  const blockRe = /\{\s*id:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?description:\s*'([^']+)'/g;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    const [, id, name, category, description] = m;
    if (seen.has(id)) continue;
    seen.add(id);
    tools.push({ id, name, category, description });
  }
}

function extractAllTools() {
  const tools = [];
  const seen = new Set();

  const catalogSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/toolsCatalog.ts'), 'utf-8');
  const startIdx = catalogSrc.indexOf('export const TOOLS_CATALOG');
  const body = startIdx >= 0 ? catalogSrc.slice(startIdx) : catalogSrc;
  extractToolsFromSource(body, tools, seen);

  const batchDir = path.resolve(process.cwd(), 'src/tools/batches');
  if (fs.existsSync(batchDir)) {
    const batchFiles = fs.readdirSync(batchDir).filter((f) => f.endsWith('.ts')).sort();
    for (const file of batchFiles) {
      const batchSrc = fs.readFileSync(path.join(batchDir, file), 'utf-8');
      extractToolsFromSource(batchSrc, tools, seen);
    }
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
  const graph = [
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
  ];

  const faqs = FLAGSHIP_FAQS[id];
  if (faqs && faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graph,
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
  const tools = extractAllTools();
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
