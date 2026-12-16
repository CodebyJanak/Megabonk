import { FixedLoop } from './loop';
import { InputState } from './input';
import { SaveStore, memoryStorage } from './save';
import {
  DEFAULT_CAMERA,
  updateCameraLook,
  type CameraState,
} from '../sim/camera';
import {
  createMoveConfig,
  createPlayer,
  stepPlayer,
  type MoveConfig,
  type PlayerInput,
  type PlayerState,
} from '../sim/player';
import { createWorld } from '../world/terrain';
import type { BiomeId, World } from '../world/types';

export interface GameState {
  elapsed: number;
  tick: number;
  worldSeed: number;
  biome: BiomeId;
  player: PlayerState;
  camera: CameraState;
}

export interface GameDeps {
  input?: InputState;
  save?: SaveStore;
  world?: World;
  biome?: BiomeId;
  seed?: number;
  moveConfig?: MoveConfig;
  lookSensitivity?: number;
  onRender?: (state: GameState, alpha: number) => void;
}

export class Game {
  readonly loop: FixedLoop;
  readonly input: InputState;
  readonly save: SaveStore;
  readonly world: World;
  readonly config: MoveConfig;
  readonly state: GameState;
  debugVisible = true;
  private readonly onRender?: (state: GameState, alpha: number) => void;
  private readonly lookSensitivity?: number;
  private frameInput: PlayerInput = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    slideHeld: false,
  };
  private pendingJump = false;
  private resetRequested = false;

  constructor(deps: GameDeps = {}) {
    this.input = deps.input ?? new InputState();
    this.save = deps.save ?? new SaveStore(memoryStorage());
    this.world =
      deps.world ??
      createWorld({ seed: deps.seed ?? 1, biome: deps.biome ?? 'verdant' });
    this.config = deps.moveConfig ?? createMoveConfig();
    this.onRender = deps.onRender;
    this.lookSensitivity = deps.lookSensitivity;
    this.state = {
      elapsed: 0,
      tick: 0,
      worldSeed: this.world.seed,
      biome: this.world.biome,
      player: createPlayer(this.world, this.config),
      camera: { ...DEFAULT_CAMERA },
    };

    this.loop = new FixedLoop({
      onFrameStart: (frameDt) => this.frameUpdate(frameDt),
      onFixed: (dt) => this.fixedUpdate(dt),
      onRender: (alpha, _frameDt) => {
        this.onRender?.(this.state, alpha);
      },
    });
  }

  frameUpdate(_frameDt: number): void {
    this.state.camera = updateCameraLook(
      this.state.camera,
      this.input.mouseDX,
      this.input.mouseDY,
      this.lookSensitivity,
    );
    this.input.consumeMouseDelta();

    if (this.input.wasPressed('pause')) {
      this.loop.setTimeScale(this.loop.timeScale === 0 ? 1 : 0);
    }
    if (this.input.wasPressed('toggleDebug')) {
      this.debugVisible = !this.debugVisible;
    }
    if (this.input.wasPressed('reset')) {
      this.resetRequested = true;
    }

    this.pendingJump = this.pendingJump || this.input.wasPressed('jump');
    this.frameInput = {
      moveX: (this.input.isDown('right') ? 1 : 0) - (this.input.isDown('left') ? 1 : 0),
      moveZ: (this.input.isDown('forward') ? 1 : 0) - (this.input.isDown('back') ? 1 : 0),
      jumpPressed: false,
      slideHeld: this.input.isDown('slide'),
    };
    this.input.endFrame();
  }

  fixedUpdate(dt: number): void {
    if (this.resetRequested) {
      this.state.player = createPlayer(this.world, this.config);
      this.pendingJump = false;
      this.resetRequested = false;
    }

    const jumpPressed = this.pendingJump;
    this.pendingJump = false;

    this.state.player = stepPlayer(
      this.state.player,
      { ...this.frameInput, jumpPressed },
      this.world,
      dt,
      this.config,
      this.state.camera.yaw,
    );

    this.state.tick += 1;
    this.state.elapsed += dt;
  }
}
