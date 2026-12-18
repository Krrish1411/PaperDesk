// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { act, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NumericSlider } from '../src/components/NumericSlider';
import { useDebouncedValue } from '../src/hooks/useDebouncedValue';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

describe('PaperDesk v2.2 NumericSlider & Debounce Engine Guards', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    host.remove();
    vi.useRealTimers();
  });

  it('1. NumericSlider syncs number + range inputs, clamps on blur, steps 10x on Shift+Arrow, and fires onCommit', async () => {
    const commits: number[] = [];

    function Harness() {
      const [val, setVal] = useState(50);
      return (
        <NumericSlider
          label="Quality"
          unit="%"
          min={10}
          max={100}
          step={5}
          value={val}
          onChange={setVal}
          onCommit={(v) => commits.push(v)}
        />
      );
    }

    await act(async () => {
      root.render(<Harness />);
    });

    const numInput = host.querySelector('input[type="number"]') as HTMLInputElement;
    const rangeInput = host.querySelector('input[type="range"]') as HTMLInputElement;
    expect(numInput).toBeTruthy();
    expect(rangeInput).toBeTruthy();
    expect(numInput.value).toBe('50');
    expect(rangeInput.value).toBe('50');

    // Shift + ArrowUp steps by 10 * 5 = +50 (50 -> 100)
    await act(async () => {
      numInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true }));
    });
    expect(numInput.value).toBe('100');
    expect(rangeInput.value).toBe('100');
    expect(commits).toContain(100);

    // Shift + ArrowDown steps by -50 (100 -> 50)
    await act(async () => {
      numInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, bubbles: true }));
    });
    expect(numInput.value).toBe('50');

    // Typing out-of-range value clamps + snaps on blur (via focus -> input -> blur)
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      numInput.focus();
    });
    await act(async () => {
      nativeSetter.call(numInput, '999');
      numInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      numInput.blur();
    });
    expect(numInput.value).toBe('100');
    expect(commits[commits.length - 1]).toBe(100);
  });

  it('2. useDebouncedValue coalesces rapid updates and commits only the final value after delay', async () => {
    vi.useFakeTimers();
    const rendered: number[] = [];

    function Harness({ value }: { value: number }) {
      const debounced = useDebouncedValue(value, 300);
      rendered.push(debounced);
      return <span data-testid="val">{debounced}</span>;
    }

    await act(async () => {
      root.render(<Harness value={10} />);
    });
    expect(host.querySelector('[data-testid="val"]')?.textContent).toBe('10');

    await act(async () => {
      root.render(<Harness value={20} />);
    });
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    await act(async () => {
      root.render(<Harness value={30} />);
    });
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    await act(async () => {
      root.render(<Harness value={85} />);
    });
    await act(async () => {
      vi.advanceTimersByTime(250);
    });
    // Not elapsed full 300ms since last change -> still 10
    expect(host.querySelector('[data-testid="val"]')?.textContent).toBe('10');

    await act(async () => {
      vi.advanceTimersByTime(60);
    });
    expect(host.querySelector('[data-testid="val"]')?.textContent).toBe('85');
    expect(rendered).not.toContain(20);
    expect(rendered).not.toContain(30);
  });

  it('3. Zero raw <input type="range"> elements remain in src/tools/, zero native <select> in src/, and no bun.lock exists', () => {
    const toolFiles = walkFiles(path.resolve(process.cwd(), 'src/tools'));
    const rawRanges = toolFiles.filter((file) => /type=["']range["']/.test(fs.readFileSync(file, 'utf8')));
    expect(rawRanges).toEqual([]);

    const srcFiles = walkFiles(path.resolve(process.cwd(), 'src'));
    const nativeSelects = srcFiles.filter((file) => /<select[\s>]/.test(fs.readFileSync(file, 'utf8')));
    expect(nativeSelects).toEqual([]);

    expect(fs.existsSync(path.resolve(process.cwd(), 'bun.lock'))).toBe(false);
  });
});
