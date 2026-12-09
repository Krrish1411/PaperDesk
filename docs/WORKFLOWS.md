# PaperDesk Workflows & Automation Pipelines

## 1. In-Browser Document & Data Pipelines

Because every tool runs inside the same browser app, users can chain tools cleanly with zero cloud exposure:

1. **Scanned Financial PDF → Editable Excel → Vector PDF Report**
   - `PDF → Excel (Dual Engine + OCR)` → `Office Studio (Excel Sheet)` for formulas/filtering → `Excel → PDF (Vector Engine)`.
2. **Contract Assembly & Secure Delivery**
   - `PDF Merge` → `PDF Sign & Watermark` → `AES-256 File Encrypt`.
3. **Privacy-Safe Media Sharing**
   - `EXIF Privacy Stripper` → `Image Resize, Compress & Convert (WebP)` → `ZIP Creator & Extractor`.
4. **Offline Developer Debug Loop**
   - `JWT Decoder` → `JSON Formatter` → `Regex Tester` → `Hash & UUID Suite`.

## 2. Suggested Future Browser Workflows (Roadmap Candidates)

- **One-Click Pipeline Runner:** Allow saving a custom multi-step preset (e.g., *Strip EXIF → Resize 1200px → Convert WebP → Download ZIP*) that runs sequentially in one dropzone without opening 3 separate tools.
- **Local DuckDB SQL Workspace:** Drop `.csv`/`.parquet`/`.xlsx` files and run SQL joins with chart export (`@duckdb/duckdb-wasm`).
- **Offline FFmpeg Media Studio:** Trim/compress screen recordings and convert MP4 → GIF/MP3 in browser (`@ffmpeg/ffmpeg` + `coi-serviceworker` for GitHub Pages).
- **PWA Offline Install (`vite-plugin-pwa`):** Pre-cache all chunks so PaperDesk installs as a desktop app and works on flights with zero internet.

## 3. GitHub CI/CD Workflow (`.github/workflows/deploy.yml`)

- Triggers on push to `main` (and manual `workflow_dispatch`).
- Runs `npm ci` → `npm run build` (`tsc -b && vite build`).
- Uploads `./dist` via `actions/upload-pages-artifact@v3` and deploys via `actions/deploy-pages@v4`.
