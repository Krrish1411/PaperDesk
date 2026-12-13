import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function copyFfmpegCorePlugin(): Plugin {
  const srcDir = path.resolve(__dirname, 'node_modules/@ffmpeg/core/dist/esm');
  const files = ['ffmpeg-core.js', 'ffmpeg-core.wasm'];

  return {
    name: 'copy-ffmpeg-core',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        const match = files.find((f) => url.endsWith(`/ffmpeg/${f}`));
        if (!match) return next();
        const filePath = path.join(srcDir, match);
        if (!fs.existsSync(filePath)) return next();
        res.setHeader(
          'Content-Type',
          match.endsWith('.wasm') ? 'application/wasm' : 'application/javascript'
        );
        fs.createReadStream(filePath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir || path.resolve(__dirname, 'dist');
      const targetDir = path.join(outDir, 'ffmpeg');
      fs.mkdirSync(targetDir, { recursive: true });
      for (const f of files) {
        const src = path.join(srcDir, f);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(targetDir, f));
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), copyFfmpegCorePlugin()],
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
      'exifr',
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
        },
      },
    },
  },
});
