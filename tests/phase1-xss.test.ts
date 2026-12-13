// @vitest-environment jsdom
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Phase 1.3 XSS Sanitization (SVG Viewer, Office Studio, Markdown & KaTeX)', () => {
  it('removes raw dangerouslySetInnerHTML from SVG Viewer & Wave Generator and sanitizes all remaining HTML sinks', () => {
    const designSrc = fs.readFileSync('src/tools/DesignStudioTools.tsx', 'utf8');
    expect(designSrc).not.toContain('dangerouslySetInnerHTML');

    const socialSrc = fs.readFileSync('src/tools/SocialDesignTools.tsx', 'utf8');
    expect(socialSrc).not.toContain('dangerouslySetInnerHTML');

    const officeSrc = fs.readFileSync('src/tools/OfficeStudio.tsx', 'utf8');
    expect(officeSrc).toContain('sanitizeHtml');

    const proSrc = fs.readFileSync('src/tools/ProExpansionTools.tsx', 'utf8');
    expect(proSrc).toContain('sanitizeMathHtml');

    const docSrc = fs.readFileSync('src/tools/DocTextTools.tsx', 'utf8');
    expect(docSrc).toContain('sanitizeHtml');
  });

  it('strips onerror, onload, script, foreignObject, and javascript: payloads in HTML and SVG', async () => {
    const mod = await import('../src/lib/sanitize').catch(() => null);
    expect(mod, 'src/lib/sanitize.ts must exist').not.toBeNull();

    const dirtyHtml =
      '<h1>Hello</h1><p>Safe <b>text</b></p>' +
      '<img src=x onerror="window.__xss=1">' +
      '<script>window.__xss=2</script>' +
      '<a href="javascript:alert(1)" onclick="alert(2)">click</a>' +
      '<iframe src="https://evil.example"></iframe>';

    const cleanHtml = mod!.sanitizeHtml(dirtyHtml);
    expect(cleanHtml).toContain('<h1>Hello</h1>');
    expect(cleanHtml).toContain('<b>text</b>');
    expect(cleanHtml.toLowerCase()).not.toContain('onerror');
    expect(cleanHtml.toLowerCase()).not.toContain('onclick');
    expect(cleanHtml.toLowerCase()).not.toContain('<script');
    expect(cleanHtml.toLowerCase()).not.toContain('javascript:');
    expect(cleanHtml.toLowerCase()).not.toContain('<iframe');

    const dirtySvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)">' +
      '<rect width="100" height="100" fill="#3554f5"/>' +
      '<script>alert(2)</script>' +
      '<image href="x" onerror="alert(3)"/>' +
      '<foreignObject><div><img src=x onerror="alert(4)"></div></foreignObject>' +
      '</svg>';

    const cleanSvg = mod!.sanitizeSvg(dirtySvg);
    expect(cleanSvg).toContain('<svg');
    expect(cleanSvg).toContain('<rect');
    expect(cleanSvg.toLowerCase()).not.toContain('onload');
    expect(cleanSvg.toLowerCase()).not.toContain('onerror');
    expect(cleanSvg.toLowerCase()).not.toContain('<script');
    expect(cleanSvg.toLowerCase()).not.toContain('foreignobject');
  });

  it('preserves valid KaTeX math markup when sanitized', async () => {
    const mod = await import('../src/lib/sanitize');
    const katex = (await import('katex')).default;
    const raw = katex.renderToString('E = mc^2', { displayMode: true, throwOnError: false });
    const clean = mod.sanitizeMathHtml(raw);
    expect(clean).toContain('katex');
    expect(clean.toLowerCase()).not.toContain('onerror');
    expect(clean.toLowerCase()).not.toContain('<script');
  });
});
