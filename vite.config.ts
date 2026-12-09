import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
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
