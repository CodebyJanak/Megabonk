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
import { chooseCard, createRun, stepRun, type RunState } from '../sim/run';
import type { GameEvent } from '../sim/events';
import { createWorld } from '../world/terrain';
import type { BiomeId, World } from '../world/types';

export interface GameState {
  elapsed: number;
  tick: number;
  worldSeed: number;
  biome: BiomeId;
  player: PlayerState;
  camera: CameraState;
  run: RunState;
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
  private pendingCard: number | null = null;
  private paused = false;
  private readonly runSeed: number;

  constructor(deps: GameDeps = {}) {
    this.input = deps.input ?? new InputState();
    this.save = deps.save ?? new SaveStore(memoryStorage());
    this.world =
      deps.world ??
      createWorld({ seed: deps.seed ?? 1, biome: deps.biome ?? 'verdant' });
    this.config = deps.moveConfig ?? createMoveConfig();
    this.onRender = deps.onRender;
    this.lookSensitivity = deps.lookSensitivity;
    this.runSeed = deps.seed ?? this.world.seed;
    const player = createPlayer(this.world, this.config);
    this.state = {
      elapsed: 0,
      tick: 0,
      worldSeed: this.world.seed,
      biome: this.world.biome,
      player,
      camera: { ...DEFAULT_CAMERA },
      run: createRun(this.runSeed, player),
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
      this.paused = !this.paused;
      this.pendingCard = null;
    }
    if (this.input.wasPressed('toggleDebug')) {
      this.debugVisible = !this.debugVisible;
    }
    if (this.input.wasPressed('reset')) {
      this.restart();
    }

    let selectedCard: number | null = null;
    if (this.input.wasPressed('card1')) {
      selectedCard = 0;
    } else if (this.input.wasPressed('card2')) {
      selectedCard = 1;
    } else if (this.input.wasPressed('card3')) {
      selectedCard = 2;
    }
    if (selectedCard !== null) {
      if (this.state.run.phase === 'levelup') {
        this.chooseCard(selectedCard);
      } else if (this.state.run.phase === 'playing' && !this.paused) {
        this.pendingCard = selectedCard;
      }
    }

    if (
      this.state.run.phase === 'playing' &&
      !this.paused &&
      this.input.wasPressed('jump')
    ) {
      this.pendingJump = true;
    }
    this.frameInput = {
      moveX: (this.input.isDown('right') ? 1 : 0) - (this.input.isDown('left') ? 1 : 0),
      moveZ: (this.input.isDown('forward') ? 1 : 0) - (this.input.isDown('back') ? 1 : 0),
      jumpPressed: false,
      slideHeld: this.input.isDown('slide'),
    };
    this.syncTimeScale();
    this.input.endFrame();
  }

  fixedUpdate(dt: number): void {
    if (this.state.run.phase !== 'playing') {
      this.syncTimeScale();
      return;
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

    stepRun(this.state.run, this.state.player, dt, this.world);
    this.state.tick = this.state.run.tick;
    this.state.elapsed = this.state.run.elapsed;

    if (this.pendingCard !== null) {
      const selected = this.pendingCard;
      this.pendingCard = null;
      this.chooseCard(selected);
    }

    this.syncTimeScale();
  }

  chooseCard(index: number): boolean {
    if (!chooseCard(this.state.run, this.state.player, index)) {
      return false;
    }
    this.pendingCard = null;
    this.syncTimeScale();
    return true;
  }

  drainEvents(): GameEvent[] {
    const events = [...this.state.run.events];
    this.state.run.events.length = 0;
    return events;
  }

  restart(): void {
    this.state.player = createPlayer(this.world, this.config);
    this.state.run = createRun(this.runSeed, this.state.player);
    this.state.tick = 0;
    this.state.elapsed = 0;
    this.pendingJump = false;
    this.pendingCard = null;
    this.paused = false;
    this.loop.reset();
    this.loop.setTimeScale(1);
  }

  private syncTimeScale(): void {
    this.loop.setTimeScale(
      this.paused || this.state.run.phase !== 'playing' ? 0 : 1,
    );
  }
}
