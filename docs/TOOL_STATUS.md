# PaperDesk Tool Status Audit (T0–T13)

Automated verification across **29 Vitest files (93 tests)** and `npm run build` (`tsc -b`, `check-catalog.mjs`, `vite build`, `prerender-seo.mjs`).
Browser UI rendering is marked `not verified in browser` (no browser automation installed per plan rules).

| Tool ID | Name | Category | Status | Proving Test(s) & Notes |
|---|---|---|---|---|
| `office-studio` | Office File Viewer & Editor (Alpha) | office | **Working** | tests/t2-excel-preserve.test.ts, tests/phase1-xss.test.ts, tests/all-tools.test.ts |
| `pdf-to-excel` | PDF to Excel (Dual Engine + OCR) | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `excel-to-pdf` | Excel to PDF (Dual Engine) | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-merge` | PDF Merge | pdf | **Working** | tests/phase1-fixtures.test.ts, tests/t5-file-tray-publish.test.ts, tests/t6-send-to-output.test.ts, tests/all-tools.test.ts |
| `pdf-split` | PDF Split & Extract | pdf | **Working** | tests/phase1-fixtures.test.ts, tests/all-tools.test.ts |
| `pdf-sign` | PDF Sign & Watermark | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-compress` | PDF Compress | pdf | **Working** | tests/phase1-pdf-compress.test.ts, tests/t5-file-tray-publish.test.ts, tests/all-tools.test.ts |
| `pdf-rotate-reorder` | PDF Reorder & Rotate | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-page-numbers` | PDF Page Numbers | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-protect` | PDF Password Protect | pdf | **Working** | tests/phase1-pdf-protect.test.ts, tests/all-tools.test.ts |
| `pdf-unlock` | PDF Unlock | pdf | **Working** | tests/phase1-fixtures.test.ts, tests/all-tools.test.ts |
| `pdf-to-images` | PDF to Images | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `images-to-pdf` | Images to PDF | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-to-text` | PDF to Text | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-metadata` | PDF Metadata Editor & Stripper | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-crop` | PDF Crop Margins | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-flatten` | PDF Flatten Forms | pdf | **Working** | tests/phase1-pdf-flatten.test.ts, tests/all-tools.test.ts |
| `pdf-redact` | PDF Redact | pdf | **Working** | tests/phase1-pdf-redact.test.ts, tests/all-tools.test.ts |
| `pdf-nup` | PDF N-Up Booklet | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pdf-compare` | PDF Visual Compare | pdf | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `xlsx-viewer` | Excel Quick Viewer & Editor | spreadsheet | **Working** | tests/phase1-fixtures.test.ts, tests/phase1-deps.test.ts, tests/all-tools.test.ts |
| `csv-xlsx-convert` | CSV ↔ Excel Converter | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-json-convert` | CSV ↔ JSON Converter | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `json-yaml-xml` | JSON ↔ YAML / TOML / XML | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-cleaner` | CSV Cleaner & Deduplicator | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-merge-split` | CSV Merge & Row Splitter | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-chart` | CSV / Excel Quick Chart | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `sql-on-csv` | SQL Query on CSV / JSON | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `markdown-table` | Markdown Table Generator | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `html-table-csv` | HTML Table to CSV / Excel | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `json-formatter` | JSON Formatter & Validator | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `json-diff` | JSON Diff & Compare | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `mock-data` | Mock Data Generator (CSV/JSON) | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `base64-file` | Base64 ↔ File / Data URI | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `photo-editor` | Photo Editor | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `image-compress-resize` | Image Resize, Compress & Convert | image | **Working** | tests/t9-merged-families.test.ts, tests/t4-small-outputs.test.ts, tests/t5-file-tray-publish.test.ts, tests/all-tools.test.ts |
| `image-crop-rotate` | Image Crop, Rotate & Flip | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `svg-optimizer` | SVG Optimizer & SVG → PNG | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `bg-remover` | Plain Background Remover | image | **Partial** | tests/phase1-image.test.ts (Beta/Limited: keys out top-left corner pixel color only) |
| `image-watermark` | Batch Image Watermark | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `exif-stripper` | EXIF Viewer & Privacy Stripper | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `color-palette` | Image Color Picker & Palette | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `image-censor` | Photo Blur & Pixelate Censor | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `screenshot-mockup` | Screenshot Frame Beautifier | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `image-grid-split` | Image Grid & Carousel Splitter | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `image-collage` | Image Merge & Sprite Sheet | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `favicon-gen` | Favicon Pack Generator | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `qr-generator` | QR Code Generator | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `qr-scanner` | QR & Barcode Scanner | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `barcode-gen` | Barcode Generator | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `image-ocr` | Image OCR (Image → Text) | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `heic-to-jpg` | HEIC / AVIF to JPG / PNG | image | **Working** | tests/phase1-image.test.ts, tests/all-tools.test.ts |
| `meme-maker` | Caption & Meme Editor | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `markdown-editor` | Markdown Editor → HTML / PDF | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `docx-converter` | DOCX Viewer & Converter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `word-counter` | Word, Char & Reading Time | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `case-converter` | Text Case Converter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `text-diff` | Text Diff & Compare | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `regex-replace` | Find & Replace (Regex) | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `line-tools` | Dedupe, Sort & Clean Lines | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `lorem-ipsum` | Lorem Ipsum & Placeholder Gen | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `richtext-markdown` | Rich Text ↔ Markdown | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `speech-to-text` | Voice Dictation (Speech → Text) | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `text-to-speech` | Text-to-Speech Reader | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `invoice-gen` | Invoice Generator | business | **Working** | tests/t1-rupee-pdf.test.ts, tests/all-tools.test.ts |
| `resume-builder` | Minimal Resume / CV Builder | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `scratchpad` | Offline Scratchpad & Snippets | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `typing-test` | Minimal Typing Speed Test | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `video-trim` | Video Trimmer / Cutter | media | **Partial** | tests/phase1-video.test.ts (arg builder tested; live WASM trim not run in Node) |
| `video-compress` | Video Compressor | media | **Partial** | tests/phase1-video.test.ts (arg builder + size summary tested; live WASM transcode not run in Node) |
| `video-convert` | Video Format Converter | media | **Partial** | tests/phase1-video.test.ts (arg builder tested; live WASM convert not run in Node) |
| `video-to-gif` | Video to GIF / Animated WebP | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `extract-audio` | Extract Audio from Video | media | **Partial** | tests/phase1-video.test.ts, tests/t4-small-outputs.test.ts |
| `video-mute` | Remove Audio from Video | media | **Partial** | tests/phase1-video.test.ts (arg builder tested; live WASM mute not run in Node) |
| `audio-trim` | Audio Trimmer & Ringtone Maker | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `audio-convert` | Audio Format Converter | media | **Partial** | tests/t4-small-outputs.test.ts (MP3/M4A/WAV wired; live WASM encode not run in Node) |
| `audio-merge` | Audio Merger / Joiner | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `screen-recorder` | Screen & Webcam Recorder | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `voice-recorder` | Voice Memo Recorder | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `subtitle-editor` | Subtitle (SRT / VTT) Shifter | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `finance-unit-calc` | All-in-One Calculator Suite | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `scientific-calc` | Scientific & Expression Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `percentage-calc` | Percentage & Margin Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `loan-emi` | Loan / EMI / Mortgage Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `compound-sip` | Compound Interest & SIP | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `gst-vat-calc` | GST / VAT / Sales Tax Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `salary-calc` | Salary / Hourly Estimator | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `tip-splitter` | Bill & Tip Splitter | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `date-age-calc` | Age & Date Duration Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `timezone-planner` | Timezone & Meeting Planner | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `bmi-bmr-calc` | BMI, BMR & Calorie Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `unit-converter` | Universal Unit Converter | calculator | **Working** | tests/t9-merged-families.test.ts, tests/t8-dedupe-redirects.test.ts, tests/all-tools.test.ts |
| `data-size-calc` | Data Size & Bandwidth Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `fuel-cost-calc` | Fuel & EV Trip Cost Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `aspect-ppi-calc` | Aspect Ratio & PPI/DPI Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `regex-tester` | Regex Tester & Debugger | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `jwt-decoder` | JWT Decoder & Inspector | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `url-encoder` | URL Encoder & Query Parser | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `code-minify` | HTML / CSS / JS Beautifier | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `hash-uuid-suite` | Hash & HMAC Generator | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `uuid-generator` | UUID Generator (v4 & v7) | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `unix-timestamp` | Unix Timestamp Converter | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `cron-parser` | Cron Expression Explainer | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `color-contrast` | Color Converter & WCAG Contrast | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `css-playground` | CSS Gradient & Shadow Studio | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `html-entities` | HTML Entity Encoder / Decoder | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `cidr-calc` | IP / CIDR Subnet Calculator | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `chmod-calc` | Linux Chmod Calculator | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `number-base` | Number Base Converter | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `browser-info` | Device, Viewport & UA Inspector | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `svg-to-jsx` | SVG to React JSX Converter | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `password-generator` | Password Generator | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `passphrase-generator` | Passphrase Generator (Words) | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `zip-archive` | ZIP Creator & Extractor | files | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `password-strength` | Password Strength Checker | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `file-encrypt` | AES-256 File Encrypt / Decrypt | security | **Working** | tests/phase1-fixtures.test.ts, tests/all-tools.test.ts |
| `checksum-verify` | File Checksum Verifier | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `image-stego` | PNG Steganography Hider | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `random-wheel` | Random Picker / Wheel / Dice | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pomodoro-timer` | Minimal Focus & Pomodoro Timer | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pwa-offline-check` | Local Storage & Cache Manager | files | **Partial** | tests/phase1-offline-cdn.test.ts (Workbox SW + offline groups tested; browser reload pending) |
| `latex-editor` | LaTeX Math Studio (KaTeX) | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `sql-formatter` | SQL Query Formatter | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `curl-converter` | cURL → Fetch Converter | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `http-status-ref` | HTTP Status Code Reference | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `descriptive-stats` | Dataset Statistics Calculator | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `ascii-unicode-table` | ASCII & Hex Code Explorer | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `totp-authenticator` | Offline 2FA TOTP Generator | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `keypair-gen` | RSA-2048 Keypair Generator | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pii-redactor` | PII Text Redactor | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `hex-viewer` | File Hex & ASCII Inspector | files | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `magic-bytes` | Magic-Byte File Type Detector | files | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `margin-roi-calc` | Margin, ROI & ROAS Calculator | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `quote-po-maker` | Quote / Estimate Generator | business | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `color-blindness` | Color-Blindness Simulator | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `social-resizer` | Social Canvas & OG Card Maker | image | **Working** | tests/t9-merged-families.test.ts, tests/t4-small-outputs.test.ts, tests/all-tools.test.ts |
| `thread-splitter` | Social Thread Splitter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `morse-nato` | Morse & NATO Phonetic Translator | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `slugify-reverse` | URL Slugifier & Text Reverser | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `text-transform` | Text Transform Suite | document | **Working** | tests/t9-merged-families.test.ts, tests/t3-amount-words.test.ts, tests/all-tools.test.ts |
| `calc-suite` | Calculator Suite | calculator | **Working** | tests/t9-merged-families.test.ts, tests/t11-india-mobile.test.ts, tests/all-tools.test.ts |
| `gen-suite` | Generator Suite | security | **Working** | tests/t9-merged-families.test.ts, tests/all-tools.test.ts |
| `hourly-rate-calc` | Freelance Hourly & Day Rate Calc | business | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `markup-margin-calc` | Markup vs Gross Margin Calculator | business | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `meeting-cost-calc` | Meeting Cost Calculator | business | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `download-time-calc` | Download & Transfer Time Calc | utilities | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `electricity-cost-calc` | Watts & Electricity Cost Calc | utilities | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `speed-converter` | Speed Converter (km/h · mph · knots) | utilities | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pressure-converter` | Pressure Converter (PSI · Bar · kPa) | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `secret-scanner` | API Key & Secret Leak Scanner | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csp-header-gen` | CSP Security Header Builder | security | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `folder-tree-gen` | ASCII Folder Tree Generator | files | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `metronome-tap` | BPM Tap Tempo & Metronome | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `pitch-tone-gen` | Audio Frequency Tone Generator | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `cagr-calculator` | CAGR Investment Calculator | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `breakeven-calculator` | Break-Even Point Calculator | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `cpc-cpm-calculator` | CPC, CPM & CTR Ad Calculator | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `commission-calculator` | Sales Commission Calculator | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `conversion-rate-calc` | Conversion Rate & AOV Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `discount-tax-calc` | Discount & Sales Tax Calc | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `amount-in-words` | Number to Words (Checks/Invoices) | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `celsius-to-fahrenheit` | Celsius → Fahrenheit Converter | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `fahrenheit-to-celsius` | Fahrenheit → Celsius Converter | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `km-to-miles` | Kilometers → Miles Converter | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `kg-to-lbs` | Kilograms → Pounds Converter | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `liters-to-gallons` | Liters → US Gallons Converter | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `sqm-to-sqft` | Square Meters → Sq Feet | calculator | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `extract-emails` | Extract Emails from Text | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `extract-urls` | Extract URLs & Links | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `extract-hashtags` | Extract Hashtags & @Mentions | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `gif-frames` | GIF Frame Extractor (PNG ZIP) | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `font-pairing` | Typography & Font Pairing Studio | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `expense-report` | Expense Report PDF Builder | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `binaural-beats` | Binaural Beats & Focus Synth | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `duplicate-finder` | Duplicate File Finder (SHA-256) | files | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `contact-sheet` | Image Contact Sheet Builder | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `audio-waveform` | Audio Waveform & Peak Inspector | media | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-missing` | CSV Missing-Value Inspector | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-delimiter` | CSV Delimiter Converter | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `base32-encoder` | Base32 Encoder / Decoder | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `graphql-formatter` | GraphQL Query Formatter | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `json-schema-validator` | JSON Schema Validator | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `css-button-gen` | CSS Tactile Button Studio | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `credit-note` | Credit Note Generator | business | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `md-to-pdf` | Markdown to PDF Exporter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `social-char-counter` | Social Character & Limit Counter | social | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `caption-formatter` | Instagram & LinkedIn Caption Formatter | social | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `utm-builder` | UTM Campaign Link Builder | social | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `url-cleaner` | Tracking Link Cleaner | social | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `box-shadow-gen` | CSS Box Shadow Builder | design | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `glassmorphism-gen` | Glassmorphism UI Card Builder | design | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `svg-wave-gen` | SVG Wave Section Divider | image | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `mesh-gradient-gen` | CSS Gradient Studio | design | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `camel-case` | camelCase Converter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `snake-case` | snake_case Converter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `kebab-case` | kebab-case Converter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `constant-case` | CONSTANT_CASE Converter | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `rot13-cipher` | ROT13 Cipher Encoder/Decoder | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `strip-html-tags` | Strip HTML Tags to Plain Text | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `word-frequency` | Word Frequency Analyzer | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `unicode-bold-text` | Unicode Bold Text Generator | document | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `csv-to-sql` | CSV to SQL INSERT Generator | spreadsheet | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `css-blob-generator` | CSS Organic Blob Generator | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `css-clamp-generator` | CSS Fluid clamp() Font Calc | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `css-pattern-generator` | CSS Dot-Grid Pattern Maker | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `code-to-image` | Code Snippet to Image (PNG) | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
| `conventional-commit` | Conventional Commit Builder | developer | **Untested** | tests/all-tools.test.ts (SSR mount & non-empty UI verified) |
