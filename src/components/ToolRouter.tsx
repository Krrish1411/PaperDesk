import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { ToolDefinition } from '../types/tool';
import { ToolErrorBoundary } from './ToolErrorBoundary';

const OfficeStudio = lazy(() => import('../tools/OfficeStudio'));
const PdfToExcelTool = lazy(() => import('../tools/PdfToExcelTool'));
const ExcelToPdfTool = lazy(() => import('../tools/ExcelToPdfTool'));
const PdfMergeSplitTool = lazy(() => import('../tools/PdfMergeSplitTool'));
const PdfSignTool = lazy(() => import('../tools/PdfSignTool'));
const PdfProTools = lazy(() => import('../tools/PdfProTools'));
const PdfExtendedTools = lazy(() => import('../tools/PdfExtendedTools'));
const SpreadsheetExtendedTools = lazy(() => import('../tools/SpreadsheetExtendedTools'));
const ImageTools = lazy(() => import('../tools/ImageTools'));
const PhotoEditorTool = lazy(() => import('../tools/PhotoEditorTool'));
const ImageDesignTools = lazy(() => import('../tools/ImageDesignTools'));
const ImageOcrZipTools = lazy(() => import('../tools/ImageOcrZipTools'));
const JsonFormatterTool = lazy(() => import('../tools/JsonFormatterTool'));
const QrGeneratorTool = lazy(() => import('../tools/QrGeneratorTool'));
const QuickCalcTool = lazy(() => import('../tools/QuickCalcTool'));
const CalculatorsSuite = lazy(() => import('../tools/CalculatorsSuite'));
const HashUuidTool = lazy(() => import('../tools/HashUuidTool'));
const PasswordGeneratorTool = lazy(() => import('../tools/PasswordGeneratorTool'));
const UuidGeneratorTool = lazy(() => import('../tools/UuidGeneratorTool'));
const DataDevTools = lazy(() => import('../tools/DataDevTools'));
const DevExtendedTools = lazy(() => import('../tools/DevExtendedTools'));
const DocTextTools = lazy(() => import('../tools/DocTextTools'));
const DocExtendedTools = lazy(() => import('../tools/DocExtendedTools'));
const SecurityExtendedTools = lazy(() => import('../tools/SecurityExtendedTools'));
const MediaStudioTools = lazy(() => import('../tools/MediaStudioTools'));
const ProExpansionTools = lazy(() => import('../tools/ProExpansionTools'));
const HighUtilityTools = lazy(() => import('../tools/HighUtilityTools'));
const ExtractorFontTools = lazy(() => import('../tools/ExtractorFontTools'));
const ParameterizedEngines = lazy(() => import('../tools/ParameterizedEngines'));
const SocialDesignTools = lazy(() => import('../tools/SocialDesignTools'));
const BusinessUtilityTools = lazy(() => import('../tools/BusinessUtilityTools'));
const VideoEditorTool = lazy(() => import('../tools/VideoEditorTool'));
const InvoiceStudioTool = lazy(() => import('../tools/InvoiceStudioTool'));
const UtilitiesStudioTools = lazy(() => import('../tools/UtilitiesStudioTools'));
const DesignStudioTools = lazy(() => import('../tools/DesignStudioTools'));
const ScreenshotStudioTool = lazy(() => import('../tools/ScreenshotStudioTool'));
const CsvStudioTool = lazy(() => import('../tools/CsvStudioTool'));
const PdfStudioTool = lazy(() => import('../tools/PdfStudioTool'));
const DevStudioTools = lazy(() => import('../tools/DevStudioTools'));
const PdfVerifySignTool = lazy(() => import('../tools/PdfVerifySignTool'));
const GstInvoiceTool = lazy(() => import('../tools/GstInvoiceTool'));
const FormPhotoKbTool = lazy(() => import('../tools/FormPhotoKbTool'));
const PdfFormFillerTool = lazy(() => import('../tools/PdfFormFillerTool'));
const DocScannerTool = lazy(() => import('../tools/DocScannerTool'));
const SearchablePdfTool = lazy(() => import('../tools/SearchablePdfTool'));
const BulkRenamerTool = lazy(() => import('../tools/BulkRenamerTool'));
const UniversalConverterTool = lazy(() => import('../tools/UniversalConverterTool'));

function ToolLoader() {
  return (
    <div className="py-20 flex flex-col items-center justify-center text-xs text-zinc-500 gap-2.5">
      <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
      <span>Initializing local engine...</span>
    </div>
  );
}

export function ToolRouter({
  tool,
  droppedFile,
  pastedText,
  initialPresetId,
  onBack,
}: {
  tool: ToolDefinition;
  droppedFile?: File | null;
  pastedText?: string | null;
  initialPresetId?: string;
  onBack?: () => void;
}) {
  const renderEngine = () => {
    if (tool.engine) {
      return <ParameterizedEngines config={tool.engine} />;
    }
    switch (tool.id) {
      // Office
      case 'office-studio':
      case 'xlsx-viewer':
      case 'docx-converter':
        return <OfficeStudio initialFile={droppedFile} />;

      // PDF
      case 'pdf-to-excel':
        return <PdfToExcelTool initialFile={droppedFile} />;
      case 'excel-to-pdf':
        return <ExcelToPdfTool initialFile={droppedFile} />;
      case 'pdf-merge':
        return <PdfMergeSplitTool initialTab="merge" initialFile={droppedFile} />;
      case 'pdf-split':
        return <PdfMergeSplitTool initialTab="split" initialFile={droppedFile} />;
      case 'pdf-sign':
        return <PdfSignTool initialFile={droppedFile} />;
      case 'pdf-rotate-reorder':
        return <PdfProTools mode="rotate" initialFile={droppedFile} />;
      case 'pdf-to-images':
        return <PdfProTools mode="pdf-to-img" initialFile={droppedFile} />;
      case 'images-to-pdf':
        return <PdfProTools mode="img-to-pdf" initialFile={droppedFile} />;
      case 'pdf-to-text':
        return <PdfProTools mode="pdf-to-text" initialFile={droppedFile} />;
      case 'pdf-metadata':
        return <PdfProTools mode="metadata" initialFile={droppedFile} />;
      case 'pdf-compress':
        return <PdfExtendedTools mode="compress" initialFile={droppedFile} />;
      case 'pdf-page-numbers':
        return <PdfExtendedTools mode="page-numbers" initialFile={droppedFile} />;
      case 'pdf-protect':
        return <PdfExtendedTools mode="protect" initialFile={droppedFile} />;
      case 'pdf-unlock':
        return <PdfExtendedTools mode="unlock" initialFile={droppedFile} />;
      case 'pdf-crop':
        return <PdfExtendedTools mode="crop" initialFile={droppedFile} />;
      case 'pdf-flatten':
        return <PdfExtendedTools mode="flatten" initialFile={droppedFile} />;
      case 'pdf-redact':
        return <PdfExtendedTools mode="redact" initialFile={droppedFile} />;
      case 'pdf-nup':
        return <PdfExtendedTools mode="nup" initialFile={droppedFile} />;
      case 'pdf-compare':
        return <PdfExtendedTools mode="compare" initialFile={droppedFile} />;

      // Spreadsheet & Data
      case 'csv-xlsx-convert':
        return <SpreadsheetExtendedTools mode="csv-xlsx" initialFile={droppedFile} />;
      case 'json-yaml-xml':
        return <SpreadsheetExtendedTools mode="json-yaml-xml" initialFile={droppedFile} />;
      case 'csv-cleaner':
        return <SpreadsheetExtendedTools mode="csv-cleaner" initialFile={droppedFile} />;
      case 'csv-merge-split':
        return <SpreadsheetExtendedTools mode="csv-merge-split" initialFile={droppedFile} />;
      case 'csv-chart':
        return <SpreadsheetExtendedTools mode="csv-chart" initialFile={droppedFile} />;
      case 'sql-on-csv':
        return <CsvStudioTool initialFile={droppedFile} initialTab="sql" />;
      case 'markdown-table':
        return <SpreadsheetExtendedTools mode="md-table" initialFile={droppedFile} />;
      case 'html-table-csv':
        return <SpreadsheetExtendedTools mode="html-table" initialFile={droppedFile} />;
      case 'json-diff':
        return <SpreadsheetExtendedTools mode="json-diff" initialFile={droppedFile} />;
      case 'mock-data':
        return <SpreadsheetExtendedTools mode="mock-data" />;
      case 'json-formatter':
        return <JsonFormatterTool initialFile={droppedFile} initialText={pastedText} />;
      case 'csv-json-convert':
        return <CsvStudioTool initialFile={droppedFile} initialTab="table" />;
      case 'base64-file':
        return <DataDevTools mode="base64" />;

      // Image & OCR
      case 'photo-editor':
        return <PhotoEditorTool initialFile={droppedFile} />;
      case 'image-compress-resize':
        if (initialPresetId) {
          return <ParameterizedEngines familyId="image-compress-resize" initialPresetId={initialPresetId} familyName="Image Converter" />;
        }
        return <ImageTools initialMode="compress" initialFile={droppedFile} />;
      case 'image-crop-rotate':
        return <ImageTools initialMode="crop-rotate" initialFile={droppedFile} />;
      case 'image-ocr':
        return <ImageOcrZipTools mode="ocr" initialFile={droppedFile} />;
      case 'exif-stripper':
        return <ImageOcrZipTools mode="exif-strip" initialFile={droppedFile} />;
      case 'qr-generator':
        return <QrGeneratorTool />;
      case 'svg-optimizer':
        return <ImageDesignTools mode="svg-opt" initialFile={droppedFile} />;
      case 'bg-remover':
        return <ImageDesignTools mode="bg-remove" initialFile={droppedFile} />;
      case 'image-watermark':
        return <ImageDesignTools mode="watermark" initialFile={droppedFile} />;
      case 'color-palette':
        return <ImageDesignTools mode="palette" initialFile={droppedFile} />;
      case 'image-censor':
        return <ImageDesignTools mode="censor" initialFile={droppedFile} />;
      case 'screenshot-mockup':
        return <ScreenshotStudioTool mode="screenshot" initialFile={droppedFile} />;
      case 'image-grid-split':
        return <ImageDesignTools mode="grid-split" initialFile={droppedFile} />;
      case 'image-collage':
        return <ImageDesignTools mode="collage" initialFile={droppedFile} />;
      case 'favicon-gen':
        return <DesignStudioTools mode="favicon-gen" />;
      case 'qr-scanner':
        return <ImageDesignTools mode="qr-scan" initialFile={droppedFile} />;
      case 'barcode-gen':
        return <ImageDesignTools mode="barcode" />;
      case 'heic-to-jpg':
        return <ImageDesignTools mode="heic-convert" initialFile={droppedFile} />;
      case 'meme-maker':
        return <ImageDesignTools mode="meme" initialFile={droppedFile} />;

      // Docs & Text
      case 'word-counter':
        return <DocTextTools mode="text-studio" subFocus="counter" />;
      case 'case-converter':
        return <DocTextTools mode="text-studio" subFocus="case" />;
      case 'line-tools':
        return <DocTextTools mode="text-studio" subFocus="lines" />;
      case 'text-diff':
        return <DocTextTools mode="diff" />;
      case 'markdown-editor':
        return <DocTextTools mode="markdown" />;
      case 'invoice-gen':
        return <InvoiceStudioTool docType="invoice" />;
      case 'regex-replace':
        return <DocExtendedTools mode="regex-replace" />;
      case 'lorem-ipsum':
        return <DocExtendedTools mode="lorem" />;
      case 'richtext-markdown':
        return <DocExtendedTools mode="richtext-md" />;
      case 'speech-to-text':
        return <DocExtendedTools mode="stt" />;
      case 'text-to-speech':
        return <DocExtendedTools mode="tts" />;
      case 'resume-builder':
        return <DocExtendedTools mode="resume" />;
      case 'scratchpad':
        return <DocExtendedTools mode="scratchpad" />;
      case 'typing-test':
        return <DocExtendedTools mode="typing" />;

      // Media
      case 'video-trim':
        return <MediaStudioTools mode="video-trim" initialFile={droppedFile} />;
      case 'video-compress':
        return <MediaStudioTools mode="video-compress" initialFile={droppedFile} />;
      case 'video-convert':
        return <MediaStudioTools mode="video-convert" initialFile={droppedFile} />;
      case 'video-to-gif':
        return <MediaStudioTools mode="video-gif" initialFile={droppedFile} />;
      case 'extract-audio':
        return <MediaStudioTools mode="extract-audio" initialFile={droppedFile} />;
      case 'video-mute':
        return <MediaStudioTools mode="video-mute" initialFile={droppedFile} />;
      case 'audio-trim':
        return <MediaStudioTools mode="audio-trim" initialFile={droppedFile} />;
      case 'audio-convert':
        return <MediaStudioTools mode="audio-convert" initialFile={droppedFile} />;
      case 'audio-merge':
        return <MediaStudioTools mode="audio-merge" initialFile={droppedFile} />;
      case 'screen-recorder':
        return <MediaStudioTools mode="screen-rec" />;
      case 'voice-recorder':
        return <MediaStudioTools mode="voice-rec" />;
      case 'subtitle-editor':
        return <MediaStudioTools mode="subtitles" />;

      // Calculators
      case 'finance-unit-calc':
      case 'loan-emi':
        return <QuickCalcTool initialTab="emi" />;
      case 'percentage-calc':
        return <QuickCalcTool initialTab="percent" />;
      case 'compound-sip':
        return <QuickCalcTool initialTab="sip" />;
      case 'text-transform':
        return <ParameterizedEngines familyId="text-transform" initialPresetId={initialPresetId} familyName="Text Transform" />;
      case 'calc-suite':
        return <ParameterizedEngines familyId="calc-suite" initialPresetId={initialPresetId} familyName="Calculator" />;
      case 'gen-suite':
        return <ParameterizedEngines familyId="gen-suite" initialPresetId={initialPresetId} familyName="Generator" />;
      case 'unit-converter':
        if (initialPresetId) {
          return <ParameterizedEngines familyId="unit-converter" initialPresetId={initialPresetId} familyName="Unit Converter" />;
        }
        return <QuickCalcTool initialTab="unit" />;
      case 'scientific-calc':
        return <CalculatorsSuite mode="scientific" />;
      case 'gst-vat-calc':
        return <CalculatorsSuite mode="gst" />;
      case 'salary-calc':
        return <CalculatorsSuite mode="salary" />;
      case 'tip-splitter':
        return <CalculatorsSuite mode="tip" />;
      case 'date-age-calc':
        return <CalculatorsSuite mode="date-age" />;
      case 'timezone-planner':
        return <CalculatorsSuite mode="timezone" />;
      case 'bmi-bmr-calc':
        return <CalculatorsSuite mode="bmi" />;
      case 'data-size-calc':
        return <CalculatorsSuite mode="data-size" />;
      case 'fuel-cost-calc':
        return <CalculatorsSuite mode="fuel" />;
      case 'aspect-ppi-calc':
        return <CalculatorsSuite mode="aspect-ppi" />;

      // Developer
      case 'regex-tester':
        return <DevStudioTools mode="regex" />;
      case 'jwt-decoder':
        return <DevStudioTools mode="jwt" initialText={pastedText} />;
      case 'url-encoder':
        return <DataDevTools mode="url" />;
      case 'unix-timestamp':
        return <DataDevTools mode="timestamp" />;
      case 'chmod-calc':
        return <DataDevTools mode="chmod" />;
      case 'number-base':
        return <DataDevTools mode="base" />;
      case 'hash-uuid-suite':
        return <HashUuidTool />;
      case 'uuid-generator':
        return <UuidGeneratorTool />;
      case 'password-generator':
        return <PasswordGeneratorTool mode="generator" />;
      case 'passphrase-generator':
        return <PasswordGeneratorTool mode="passphrase" />;
      case 'password-strength':
        return <PasswordGeneratorTool mode="strength" />;
      case 'code-minify':
        return <DevExtendedTools mode="code-minify" />;
      case 'cron-parser':
        return <DevExtendedTools mode="cron" />;
      case 'color-contrast':
        return <DevExtendedTools mode="color-contrast" />;
      case 'css-playground':
        return <DevExtendedTools mode="css-playground" />;
      case 'html-entities':
        return <DevExtendedTools mode="html-entities" />;
      case 'cidr-calc':
        return <DevExtendedTools mode="cidr" />;
      case 'browser-info':
        return <DevExtendedTools mode="browser-info" />;
      case 'svg-to-jsx':
        return <DevExtendedTools mode="svg-to-jsx" />;

      // Archive & Privacy
      case 'zip-archive':
        return <ImageOcrZipTools mode="zip" initialFile={droppedFile} />;
      case 'file-encrypt':
        return <ImageOcrZipTools mode="encrypt" initialFile={droppedFile} />;
      case 'pomodoro-timer':
        return <UtilitiesStudioTools mode="pomodoro" />;
      case 'checksum-verify':
        return <SecurityExtendedTools mode="checksum" />;
      case 'image-stego':
        return <SecurityExtendedTools mode="stego" />;
      case 'random-wheel':
        return <SecurityExtendedTools mode="random" />;
      case 'latex-editor':
        return <ProExpansionTools mode="latex" />;
      case 'sql-formatter':
        return <ProExpansionTools mode="sql-fmt" />;
      case 'curl-converter':
        return <ProExpansionTools mode="curl-conv" />;
      case 'http-status-ref':
        return <ProExpansionTools mode="http-status" />;
      case 'descriptive-stats':
        return <ProExpansionTools mode="stats" />;
      case 'ascii-unicode-table':
        return <ProExpansionTools mode="ascii" />;
      case 'totp-authenticator':
        return <ProExpansionTools mode="totp" />;
      case 'keypair-gen':
        return <ProExpansionTools mode="keypair" />;
      case 'pii-redactor':
        return <ProExpansionTools mode="pii-redact" />;
      case 'hex-viewer':
        return <ProExpansionTools mode="hex-view" />;
      case 'magic-bytes':
        return <ProExpansionTools mode="magic-bytes" />;
      case 'margin-roi-calc':
        return <ProExpansionTools mode="roi-margin" />;
      case 'quote-po-maker':
        return <InvoiceStudioTool docType="quote" />;
      case 'color-blindness':
        return <ProExpansionTools mode="color-blind" />;
      case 'social-resizer':
        if (initialPresetId) {
          return <ParameterizedEngines familyId="social-resizer" initialPresetId={initialPresetId} familyName="Social & Icon Resizer" />;
        }
        return <ScreenshotStudioTool mode="social" initialFile={droppedFile} />;
      case 'thread-splitter':
        return <ProExpansionTools mode="thread-split" />;
      case 'morse-nato':
        return <ProExpansionTools mode="morse-nato" />;
      case 'slugify-reverse':
        return <ProExpansionTools mode="slugify" />;
      case 'binaural-beats':
        return <HighUtilityTools mode="binaural" />;
      case 'duplicate-finder':
        return <HighUtilityTools mode="dup-finder" />;
      case 'contact-sheet':
        return <HighUtilityTools mode="contact-sheet" />;
      case 'audio-waveform':
        return <HighUtilityTools mode="waveform" />;
      case 'csv-missing':
        return <HighUtilityTools mode="csv-missing" />;
      case 'csv-delimiter':
        return <HighUtilityTools mode="csv-delim" />;
      case 'base32-encoder':
        return <HighUtilityTools mode="base32" />;
      case 'graphql-formatter':
        return <HighUtilityTools mode="graphql" />;
      case 'json-schema-validator':
        return <HighUtilityTools mode="json-schema" />;
      case 'css-button-gen':
        return <HighUtilityTools mode="css-btn" />;
      case 'credit-note':
        return <InvoiceStudioTool docType="credit-note" />;
      case 'md-to-pdf':
        return <HighUtilityTools mode="md-pdf" />;
      case 'extract-emails':
        return <ExtractorFontTools mode="extract-emails" />;
      case 'extract-urls':
        return <ExtractorFontTools mode="extract-urls" />;
      case 'extract-hashtags':
        return <ExtractorFontTools mode="extract-hashtags" />;
      case 'gif-frames':
        return <ExtractorFontTools mode="gif-frames" initialFile={droppedFile} />;
      case 'font-pairing':
        return <ExtractorFontTools mode="font-pairing" />;
      case 'expense-report':
        return <ExtractorFontTools mode="expense-report" />;
      case 'social-char-counter':
        return <SocialDesignTools mode="social-char" />;
      case 'caption-formatter':
        return <SocialDesignTools mode="caption-fmt" />;
      case 'utm-builder':
        return <SocialDesignTools mode="utm" />;
      case 'url-cleaner':
        return <SocialDesignTools mode="url-clean" />;
      case 'box-shadow-gen':
        return <SocialDesignTools mode="box-shadow" />;
      case 'glassmorphism-gen':
        return <SocialDesignTools mode="glass" />;
      case 'svg-wave-gen':
        return <SocialDesignTools mode="svg-wave" />;
      case 'mesh-gradient-gen':
        return <SocialDesignTools mode="mesh-grad" />;
      case 'hourly-rate-calc':
        return <BusinessUtilityTools mode="hourly-rate" />;
      case 'markup-margin-calc':
        return <BusinessUtilityTools mode="markup-margin" />;
      case 'meeting-cost-calc':
        return <BusinessUtilityTools mode="meeting-cost" />;
      case 'download-time-calc':
        return <BusinessUtilityTools mode="download-time" />;
      case 'electricity-cost-calc':
        return <BusinessUtilityTools mode="electricity" />;
      case 'speed-converter':
        return <BusinessUtilityTools mode="speed" />;
      case 'pressure-converter':
        return <BusinessUtilityTools mode="pressure" />;
      case 'secret-scanner':
        return <BusinessUtilityTools mode="secret-scan" />;
      case 'csp-header-gen':
        return <BusinessUtilityTools mode="csp-gen" />;
      case 'folder-tree-gen':
        return <BusinessUtilityTools mode="folder-tree" />;
      case 'metronome-tap':
        return <BusinessUtilityTools mode="metronome" />;
      case 'pitch-tone-gen':
        return <BusinessUtilityTools mode="tone-gen" />;
      case 'pdf-studio':
        return <PdfStudioTool initialFile={droppedFile} />;
      case 'pdf-verify-sign':
        return <PdfVerifySignTool initialFile={droppedFile} />;
      case 'video-editor':
        return <VideoEditorTool initialFile={droppedFile} />;
      case 'receipt-gen':
        return <InvoiceStudioTool docType="receipt" />;
      case 'packing-slip':
        return <InvoiceStudioTool docType="packing-slip" />;
      case 'stopwatch-timer':
        return <UtilitiesStudioTools mode="stopwatch" />;
      case 'countdown-timer':
        return <UtilitiesStudioTools mode="countdown" />;
      case 'spin-wheel':
        return <UtilitiesStudioTools mode="spin-wheel" />;
      case 'wifi-qr-gen':
        return <UtilitiesStudioTools mode="wifi-qr" />;
      case 'vcard-qr-gen':
        return <UtilitiesStudioTools mode="vcard-qr" />;
      case 'signature-extractor':
        return <UtilitiesStudioTools mode="signature-extract" initialFile={droppedFile} />;
      case 'text-redactor':
        return <UtilitiesStudioTools mode="text-redactor" />;
      case 'svg-viewer-opt':
        return <DesignStudioTools mode="svg-viewer-opt" initialFile={droppedFile} />;
      case 'type-scale-gen':
        return <DesignStudioTools mode="type-scale-gen" />;
      case 'neumorphism-gen':
        return <DesignStudioTools mode="neumorphism-gen" />;
      case 'noise-gen':
        return <DesignStudioTools mode="noise-gen" />;
      case 'audio-inspector':
        return <DesignStudioTools mode="audio-inspector" initialFile={droppedFile} />;
      case 'webcam-photo':
        return <DesignStudioTools mode="webcam-photo" />;
      case 'gst-invoice':
        return <GstInvoiceTool />;
      case 'form-photo-kb':
        return <FormPhotoKbTool initialFile={droppedFile} />;
      case 'pdf-form-filler':
        return <PdfFormFillerTool initialFile={droppedFile} />;
      case 'doc-scanner':
        return <DocScannerTool initialFile={droppedFile} />;
      case 'searchable-pdf':
        return <SearchablePdfTool initialFile={droppedFile} />;
      case 'bulk-rename':
        return <BulkRenamerTool initialFile={droppedFile} />;
      case 'universal-converter':
        return <UniversalConverterTool initialFile={droppedFile} />;
      case 'pwa-offline-check':
      default:
        return <SecurityExtendedTools mode="storage" />;
    }
  };

  return (
    <ToolErrorBoundary toolKey={tool.id} toolName={tool.name} onBack={onBack}>
      <Suspense fallback={<ToolLoader />}>{renderEngine()}</Suspense>
    </ToolErrorBoundary>
  );
}
