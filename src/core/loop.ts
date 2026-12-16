export interface FixedLoopOptions {
  fixedStep?: number;
  maxDeltaSeconds?: number;
  onFrameStart?(frameDt: number): void;
  onFixed(dt: number): void;
  onRender(alpha: number, frameDt: number): void;
}

export class FixedLoop {
  readonly fixedStep: number;
  readonly maxDeltaSeconds: number;
  private readonly onFrameStart?: (frameDt: number) => void;
  private readonly onFixed: (dt: number) => void;
  private readonly onRender: (alpha: number, frameDt: number) => void;
  private accumulator = 0;
  private _timeScale = 1;

  constructor(options: FixedLoopOptions) {
    this.fixedStep = options.fixedStep ?? 1 / 60;
    this.maxDeltaSeconds = options.maxDeltaSeconds ?? 0.25;
    this.onFrameStart = options.onFrameStart;
    this.onFixed = options.onFixed;
    this.onRender = options.onRender;
  }

  get timeScale(): number {
    return this._timeScale;
  }

  setTimeScale(scale: number): void {
    this._timeScale = Number.isFinite(scale) ? Math.max(0, scale) : 1;
  }

  advance(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
      return;
    }

    this.onFrameStart?.(deltaSeconds);
    const clamped = Math.min(deltaSeconds, this.maxDeltaSeconds);
    this.accumulator += clamped * this._timeScale;

    while (this.accumulator >= this.fixedStep) {
      this.onFixed(this.fixedStep);
      this.accumulator -= this.fixedStep;
    }

    this.onRender(this.accumulator / this.fixedStep, deltaSeconds);
  }

  reset(): void {
    this.accumulator = 0;
  }
}

export function startBrowserLoop(
  loop: FixedLoop,
  clock: { now(): number } = performance,
): () => void {
  let last = clock.now();
  let running = true;
  let rafId = 0;

  const frame = (time: number): void => {
    if (!running) {
      return;
    }
    const now = typeof time === 'number' && Number.isFinite(time) ? time : clock.now();
    const deltaSeconds = (now - last) / 1000;
    last = now;
    loop.advance(deltaSeconds);
    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);

  return () => {
    running = false;
    cancelAnimationFrame(rafId);
  };
}
