import { describe, expect, it, vi } from 'vitest';
import { FixedLoop, startBrowserLoop } from '../../src/core/loop';

describe('FixedLoop', () => {
  it('runs two fixed steps for 1/30 seconds at default 1/60 step', () => {
    const onFixed = vi.fn();
    const onRender = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender });
    loop.advance(1 / 30);
    expect(onFixed).toHaveBeenCalledTimes(2);
    expect(onFixed).toHaveBeenNthCalledWith(1, 1 / 60);
    expect(onFixed).toHaveBeenNthCalledWith(2, 1 / 60);
  });

  it('passes render interpolation alpha in [0, 1)', () => {
    const onFixed = vi.fn();
    const onRender = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender });
    loop.advance(1 / 120);
    expect(onFixed).toHaveBeenCalledTimes(0);
    expect(onRender).toHaveBeenCalledTimes(1);
    const alpha = onRender.mock.calls[0]?.[0] as number;
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
  });

  it('freezes simulation at timeScale 0 but still renders', () => {
    const onFixed = vi.fn();
    const onRender = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender });
    loop.setTimeScale(0);
    loop.advance(1);
    expect(onFixed).not.toHaveBeenCalled();
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('clamps huge frame deltas to maxDeltaSeconds', () => {
    const onFixed = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender: vi.fn() });
    loop.advance(10);
    expect(onFixed).toHaveBeenCalledTimes(15);
  });

  it('ignores negative and non-finite deltas', () => {
    const onFixed = vi.fn();
    const onRender = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender });
    loop.advance(-1);
    loop.advance(Number.NaN);
    loop.advance(Number.POSITIVE_INFINITY);
    expect(onFixed).not.toHaveBeenCalled();
    expect(onRender).not.toHaveBeenCalled();
  });

  it('clears the accumulator on reset', () => {
    const onFixed = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender: vi.fn() });
    loop.advance(0.5 / 60);
    loop.reset();
    loop.advance(0.5 / 60);
    expect(onFixed).not.toHaveBeenCalled();
  });

  it('calls onFrameStart once per frame before fixed steps', () => {
    const order: string[] = [];
    const onFrameStart = vi.fn(() => order.push('frame'));
    const onFixed = vi.fn(() => order.push('fixed'));
    const loop = new FixedLoop({ onFrameStart, onFixed, onRender: vi.fn() });
    loop.advance(1 / 30);
    expect(onFrameStart).toHaveBeenCalledTimes(1);
    expect(onFrameStart).toHaveBeenCalledWith(1 / 30);
    expect(order).toEqual(['frame', 'fixed', 'fixed']);
  });

  it('does not call onFrameStart for invalid deltas', () => {
    const onFrameStart = vi.fn();
    const loop = new FixedLoop({ onFrameStart, onFixed: vi.fn(), onRender: vi.fn() });
    loop.advance(-1);
    loop.advance(Number.NaN);
    expect(onFrameStart).not.toHaveBeenCalled();
  });

  it('supports custom step and speed', () => {
    const onFixed = vi.fn();
    const loop = new FixedLoop({ onFixed, onRender: vi.fn(), fixedStep: 0.1 });
    loop.setTimeScale(2);
    loop.advance(0.1);
    expect(onFixed).toHaveBeenCalledTimes(2);
    expect(onFixed).toHaveBeenCalledWith(0.1);
  });
});

describe('startBrowserLoop', () => {
  it('steps using requestAnimationFrame and stops cleanly', () => {
    let callback: FrameRequestCallback | null = null;
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      callback = fn;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    let now = 0;
    const onFixed = vi.fn();
    const loop = new FixedLoop({
      onFixed,
      onRender: vi.fn(),
      fixedStep: 0.1,
    });
    const stop = startBrowserLoop(loop, { now: () => now });
    const raf = (ms: number) => {
      now = ms;
      callback?.(ms);
    };

    raf(0);
    raf(100);
    raf(200);
    expect(onFixed).toHaveBeenCalledTimes(2);
    stop();
    expect(globalThis.cancelAnimationFrame).toHaveBeenCalled();

    vi.unstubAllGlobals();
  });
});
