import { FixedLoop } from './loop';
import { InputState } from './input';
import { SaveStore, memoryStorage } from './save';

export interface GameState {
  elapsed: number;
  tick: number;
}

export interface GameDeps {
  input?: InputState;
  save?: SaveStore;
  onRender?: (state: GameState, alpha: number) => void;
}

export class Game {
  readonly loop: FixedLoop;
  readonly input: InputState;
  readonly save: SaveStore;
  readonly state: GameState = { elapsed: 0, tick: 0 };
  debugVisible = true;
  private readonly onRender?: (state: GameState, alpha: number) => void;

  constructor(deps: GameDeps = {}) {
    this.input = deps.input ?? new InputState();
    this.save = deps.save ?? new SaveStore(memoryStorage());
    this.onRender = deps.onRender;

    this.loop = new FixedLoop({
      onFixed: (dt) => this.fixedUpdate(dt),
      onRender: (alpha, frameDt) => {
        this.frameUpdate(frameDt);
        this.onRender?.(this.state, alpha);
      },
    });
  }

  frameUpdate(_frameDt: number): void {
    if (this.input.wasPressed('pause')) {
      this.loop.setTimeScale(this.loop.timeScale === 0 ? 1 : 0);
    }
    if (this.input.wasPressed('toggleDebug')) {
      this.debugVisible = !this.debugVisible;
    }
    this.input.endFrame();
  }

  fixedUpdate(dt: number): void {
    this.state.tick += 1;
    this.state.elapsed += dt;
  }
}
