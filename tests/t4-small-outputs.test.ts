import { describe, expect, it } from 'vitest';
import { formatCompressionDelta } from '../src/tools/ImageTools';
import { shouldExportPngPreset } from '../src/tools/ParameterizedEngines';
import { buildExtractAudioArgs } from '../src/lib/ffmpegEngine';

describe('T4: Small wrong output fixes', () => {
  it('reports X% larger instead of negative saved when image output grows', () => {
    expect(formatCompressionDelta(1000, 1210)).toEqual({
      text: '21% larger',
      isSmaller: false,
    });
    expect(formatCompressionDelta(1000, 650)).toEqual({
      text: '35% saved',
      isSmaller: true,
    });
  });

  it('exports PNG for favicon, Apple touch, PWA, and server-icon presets and JPEG for photos', () => {
    expect(shouldExportPngPreset('PWA Icon / Favicon (512×512)')).toBe(true);
    expect(shouldExportPngPreset('Apple Touch Icon (180×180)')).toBe(true);
    expect(shouldExportPngPreset('Discord Server Icon (512×512)')).toBe(true);
    expect(shouldExportPngPreset('Instagram Post (1080×1080)')).toBe(false);
  });

  it('builds real MP3, M4A, and WAV args via ffmpegEngine for audio conversion', () => {
    expect(buildExtractAudioArgs({ inputName: 'in.wav', outputName: 'out.mp3', format: 'mp3' })).toContain('libmp3lame');
    expect(buildExtractAudioArgs({ inputName: 'in.wav', outputName: 'out.m4a', format: 'm4a' })).toContain('aac');
    expect(buildExtractAudioArgs({ inputName: 'in.mp3', outputName: 'out.wav', format: 'wav' })).toContain('pcm_s16le');
  });
});
