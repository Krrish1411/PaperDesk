import { describe, expect, it } from 'vitest';
import {
  convertFileUniversal,
  DEFAULT_CONVERSION_OPTIONS,
  detectFileCategory,
  getCompatibleTargets,
} from '../src/lib/universalConverter';

async function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  const buf = await blob.arrayBuffer();
  return new TextDecoder('utf-8').decode(buf);
}

describe('universalConverter', () => {
  it('accurately detects file categories across video, audio, image, pdf, document, and data', () => {
    expect(detectFileCategory('clip.mp4')).toBe('video');
    expect(detectFileCategory('track.mp3')).toBe('audio');
    expect(detectFileCategory('photo.heic')).toBe('image');
    expect(detectFileCategory('contract.pdf')).toBe('pdf');
    expect(detectFileCategory('proposal.docx')).toBe('document');
    expect(detectFileCategory('ledger.xlsx')).toBe('data');
    expect(detectFileCategory('config.yaml')).toBe('data');
    expect(detectFileCategory('feed.xml')).toBe('data');
    expect(detectFileCategory('unknown.bin')).toBeNull();
  });

  it('lists compatible targets for mp4 video and excludes mp4 itself', () => {
    const targets = getCompatibleTargets('video', 'mp4', false);
    const exts = targets.map((t) => t.ext);

    expect(exts).not.toContain('mp4');
    for (const expected of ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'webm', 'gif', 'jpg', 'png']) {
      expect(exts).toContain(expected);
    }
  });

  it('converts CSV -> JSON and JSON -> CSV with CWE-1236 formula neutralization', async () => {
    const csvInput = 'name,amount,formula\nAlice,500,=SUM(A1)\nBob,750,+cmd\n';
    const csvFile = new File([csvInput], 'records.csv', { type: 'text/csv' });

    const jsonRes = await convertFileUniversal(csvFile, 'json', DEFAULT_CONVERSION_OPTIONS);
    expect(jsonRes.filename).toBe('records.json');
    const parsedJson = JSON.parse(await readBlobText(jsonRes.blob));
    expect(parsedJson).toHaveLength(2);
    expect(parsedJson[0].name).toBe('Alice');
    expect(parsedJson[0].formula).toBe('=SUM(A1)');

    const jsonFile = new File([JSON.stringify(parsedJson)], 'records.json', { type: 'application/json' });
    const csvRes = await convertFileUniversal(jsonFile, 'csv', DEFAULT_CONVERSION_OPTIONS);
    expect(csvRes.filename).toBe('records.csv');
    const csvOut = await readBlobText(csvRes.blob);
    expect(csvOut).toContain("'=SUM(A1)");
    expect(csvOut).toContain("'+cmd");
    expect(csvOut).not.toMatch(/(^|,)=SUM\(A1\)/m);
  });

  it('round-trips JSON -> YAML -> JSON cleanly', async () => {
    const sample = {
      app: 'PaperDesk',
      version: 2.3,
      offline: true,
      engines: ['ffmpeg', 'pdf-lib', 'xlsx'],
    };
    const jsonFile = new File([JSON.stringify(sample)], 'settings.json', { type: 'application/json' });
    const yamlRes = await convertFileUniversal(jsonFile, 'yaml', DEFAULT_CONVERSION_OPTIONS);
    expect(yamlRes.filename).toBe('settings.yaml');
    const yamlText = await readBlobText(yamlRes.blob);
    expect(yamlText).toContain('app: PaperDesk');

    const yamlFile = new File([yamlText], 'settings.yaml', { type: 'application/yaml' });
    const backToJson = await convertFileUniversal(yamlFile, 'json', DEFAULT_CONVERSION_OPTIONS);
    const parsedBack = JSON.parse(await readBlobText(backToJson.blob));
    expect(parsedBack).toEqual(sample);
  });

  it('converts Markdown -> HTML (sanitized) and HTML -> Markdown', async () => {
    const mdText = '# Quarterly Summary\n\n- Offline **local** build\n- Zero uploads\n';
    const mdFile = new File([mdText], 'notes.md', { type: 'text/markdown' });
    const htmlRes = await convertFileUniversal(mdFile, 'html', DEFAULT_CONVERSION_OPTIONS);
    expect(htmlRes.filename).toBe('notes.html');
    const htmlOut = await readBlobText(htmlRes.blob);
    expect(htmlOut).toContain('<h1');
    expect(htmlOut).toContain('Quarterly Summary');
    expect(htmlOut).toContain('<strong>local</strong>');

    const htmlFile = new File([htmlOut], 'notes.html', { type: 'text/html' });
    const mdRes = await convertFileUniversal(htmlFile, 'md', DEFAULT_CONVERSION_OPTIONS);
    expect(mdRes.filename).toBe('notes.md');
    const mdOut = await readBlobText(mdRes.blob);
    expect(mdOut).toContain('# Quarterly Summary');
    expect(mdOut).toContain('**local**');
  });
});
