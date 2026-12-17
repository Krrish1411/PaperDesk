import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

const TESSERACT_LANGS = ['eng', 'hin', 'spa', 'fra', 'deu'];

interface StaticAssetEntry {
  urlPath: string;
  srcPath: string;
  contentType: string;
}

function getLocalEngineAssets(): StaticAssetEntry[] {
  const root = __dirname;
  const entries: StaticAssetEntry[] = [
    {
      urlPath: 'ffmpeg/ffmpeg-core.js',
      srcPath: path.resolve(root, 'node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js'),
      contentType: 'application/javascript',
    },
    {
      urlPath: 'ffmpeg/ffmpeg-core.wasm',
      srcPath: path.resolve(root, 'node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm'),
      contentType: 'application/wasm',
    },
    {
      urlPath: 'tesseract/worker.min.js',
      srcPath: path.resolve(root, 'node_modules/tesseract.js/dist/worker.min.js'),
      contentType: 'application/javascript',
    },
    {
      urlPath: 'tesseract/tesseract-core-lstm.wasm.js',
      srcPath: path.resolve(root, 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js'),
      contentType: 'application/javascript',
    },
    {
      urlPath: 'tesseract/tesseract-core-simd-lstm.wasm.js',
      srcPath: path.resolve(root, 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js'),
      contentType: 'application/javascript',
    },
  ];

  for (const lang of TESSERACT_LANGS) {
    entries.push({
      urlPath: `tesseract/lang/${lang}.traineddata.gz`,
      srcPath: path.resolve(root, `node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`),
      contentType: 'application/gzip',
    });
  }
  return entries;
}

function copyLocalEnginesPlugin(): Plugin {
  const assets = getLocalEngineAssets();

  return {
    name: 'copy-local-engines',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        const match = assets.find((a) => url.endsWith(`/${a.urlPath}`));
        if (!match || !fs.existsSync(match.srcPath)) return next();
        res.setHeader('Content-Type', match.contentType);
        fs.createReadStream(match.srcPath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir || path.resolve(__dirname, 'dist');
      for (const a of assets) {
        if (!fs.existsSync(a.srcPath)) continue;
        const dest = path.join(outDir, a.urlPath);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(a.srcPath, dest);
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    copyLocalEnginesPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      manifest: false,
      workbox: {
        importScripts: ['sw-share.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: [
          'ffmpeg/**',
          'tesseract/**',
          'qpdf/**',
          'fonts/**',
          '**/wasm-bundle-*.js',
          '**/engine-*.js',
          '**/katex-*.js',
          '**/html2canvas*.js',
          '**/jsQR-*.js',
          '**/esm-*.js',
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            urlPattern: /\/(ffmpeg|tesseract|qpdf|fonts)\/|\/assets\/(wasm-bundle|engine-|katex|html2canvas|jsQR|esm-)/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'paperdesk-heavy-engines-v1',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    // Pre-bundle all lazy tool dependencies upfront so opening a tool in dev never
    // discovers unoptimized packages and forces a full-page browser reload.
    include: [
      'lucide-react',
      'pdf-lib',
      'pdfjs-dist',
      'xlsx',
      'jspdf',
      'jspdf-autotable',
      'mammoth',
      'marked',
      'turndown',
      'dompurify',
      'diff',
      'fast-xml-parser',
      'gifenc',
      'js-yaml',
      'jsbarcode',
      'jsqr',
      'jszip',
      'katex',
      'papaparse',
      'qrcode',
      'sql-formatter',
      'upng-js',
    ],
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-icons': ['lucide-react'],
          'engine-pdf-lib': ['pdf-lib'],
          'engine-pdfjs': ['pdfjs-dist'],
          'engine-xlsx': ['xlsx'],
          'engine-jspdf': ['jspdf', 'jspdf-autotable'],
          'engine-ocr': ['tesseract.js'],
          'engine-docx': ['mammoth'],
          'engine-pki': ['pkijs', 'asn1js'],
        },
      },
    },
  },
});
