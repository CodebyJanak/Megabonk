export type Action =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'jump'
  | 'slide'
  | 'interact'
  | 'pause'
  | 'reset'
  | 'toggleDebug'
  | 'card1'
  | 'card2'
  | 'card3';

export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  slide: ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'KeyC'],
  interact: ['KeyE'],
  pause: ['Escape'],
  reset: ['KeyR'],
  toggleDebug: ['Backquote'],
  card1: ['Digit1', 'Numpad1'],
  card2: ['Digit2', 'Numpad2'],
  card3: ['Digit3', 'Numpad3'],
};

const ACTIONS = Object.keys(DEFAULT_BINDINGS) as Action[];

function actionForCode(code: string): Action | null {
  for (const action of ACTIONS) {
    if (DEFAULT_BINDINGS[action].includes(code)) {
      return action;
    }
  }
  return null;
}

export class InputState {
  protected readonly downCodes = new Set<string>();
  protected readonly pressedCodes = new Set<string>();
  private _mouseDX = 0;
  private _mouseDY = 0;

  press(code: string): void {
    if (!this.downCodes.has(code)) {
      this.downCodes.add(code);
      this.pressedCodes.add(code);
    }
  }

  release(code: string): void {
    this.downCodes.delete(code);
  }

  isDown(action: Action): boolean {
    return DEFAULT_BINDINGS[action].some((code) => this.downCodes.has(code));
  }

  wasPressed(action: Action): boolean {
    return DEFAULT_BINDINGS[action].some((code) => this.pressedCodes.has(code));
  }

  endFrame(): void {
    this.pressedCodes.clear();
  }

  get mouseDX(): number {
    return this._mouseDX;
  }

  get mouseDY(): number {
    return this._mouseDY;
  }

  addMouseDelta(dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
      return;
    }
    this._mouseDX += dx;
    this._mouseDY += dy;
  }

  consumeMouseDelta(): void {
    this._mouseDX = 0;
    this._mouseDY = 0;
  }
}

export class InputManager extends InputState {
  private readonly target: Window | null;
  private attached = false;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) {
      return;
    }
    if (actionForCode(event.code) !== null) {
      event.preventDefault();
    }
    this.press(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.release(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (this.target?.document.pointerLockElement) {
      this.addMouseDelta(event.movementX, event.movementY);
    }
  };

  constructor(target: Window | null = typeof window !== 'undefined' ? window : null) {
    super();
    this.target = target;
  }

  attach(): void {
    if (!this.target || this.attached) {
      return;
    }
    this.attached = true;
    this.target.addEventListener('keydown', this.onKeyDown);
    this.target.addEventListener('keyup', this.onKeyUp);
    this.target.addEventListener('mousemove', this.onMouseMove);
  }

  detach(): void {
    if (!this.target || !this.attached) {
      return;
    }
    this.attached = false;
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('mousemove', this.onMouseMove);
  }
}
