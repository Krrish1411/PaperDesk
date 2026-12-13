import { describe, expect, it } from 'vitest';

describe('Phase 1 Bug #5: Video Compress & Media Studio ffmpeg command builders', () => {
  it('preserves audio and never silently shrinks resolution in video-compress args', async () => {
    const { buildVideoCompressArgs } = await import('../src/lib/ffmpegEngine');

    const orig = buildVideoCompressArgs({
      inputName: 'input.mp4',
      outputName: 'output.mp4',
      crf: 28,
      maxHeight: 'original',
    });
    expect(orig).not.toContain('-an');
    expect(orig).toContain('aac');
    // Must not contain a silent scale filter when keeping original resolution
    expect(orig.join(' ')).not.toMatch(/scale=/);

    const scaled = buildVideoCompressArgs({
      inputName: 'input.mp4',
      outputName: 'output.mp4',
      crf: 26,
      maxHeight: 720,
    });
    expect(scaled.join(' ')).toContain('scale=');
    expect(scaled.join(' ')).toContain('720');
    expect(scaled).toContain('aac');
  });

  it('builds stream-copy mute and trim args that preserve quality and audio where appropriate', async () => {
    const { buildVideoMuteArgs, buildVideoTrimArgs, buildExtractAudioArgs } = await import(
      '../src/lib/ffmpegEngine'
    );

    const mute = buildVideoMuteArgs({ inputName: 'in.mp4', outputName: 'out.mp4' });
    expect(mute).toContain('-an');
    expect(mute).toContain('copy');

    const trim = buildVideoTrimArgs({
      inputName: 'in.mp4',
      outputName: 'out.mp4',
      startSec: 2,
      endSec: 8,
    });
    expect(trim).toContain('-ss');
    expect(trim).toContain('-to');
    expect(trim).not.toContain('-an');

    const audio = buildExtractAudioArgs({
      inputName: 'in.mp4',
      outputName: 'out.mp3',
      format: 'mp3',
    });
    expect(audio).toContain('-vn');
  });

  it('warns honestly when compressed output is not smaller than input', async () => {
    const { summarizeSizeChange } = await import('../src/lib/ffmpegEngine');
    const grew = summarizeSizeChange(1_000_000, 1_200_000);
    expect(grew.isSmaller).toBe(false);
    expect(grew.deltaPct).toBeGreaterThan(0);

    const shrank = summarizeSizeChange(1_000_000, 600_000);
    expect(shrank.isSmaller).toBe(true);
    expect(shrank.deltaPct).toBe(-40);
  });
});
