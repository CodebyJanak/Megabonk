# Phase 1 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the archived Phase 5 prototype with a fresh, tested TypeScript + Vite + Three.js foundation: fixed-step loop, seeded RNG, input map, versioned save/settings store, debug overlay, and a lit test scene.

**Architecture:** Pure core modules in `src/core/` have no DOM dependencies except browser adapters. `FixedLoop` advances a 60 Hz simulation and exposes render interpolation alpha. `Game` wires loop, input, save, scene, and debug HUD. Vitest runs core tests headlessly.

**Tech Stack:** TypeScript (strict), Vite, Three.js, Vitest, localStorage, requestAnimationFrame.

**Spec:** `docs/superpowers/specs/2026-12-15-hopocalypse-design.md`

## Global Constraints

- Original identity only (Hopocalypse); no Megabonk names/assets/code.
- Simulation fixed step = 1/60 s; deterministic given seed and input.
- Desktop-first, static deploy target; no backend.
- Strict TypeScript; Vitest tests; `npm run typecheck` and `npm run build` must pass.

## Review Focus

- Tab background/foreground or debugger pause must clamp large frame deltas instead of running hundreds of steps.
- Time scale 0 (pause) must freeze simulation without resetting accumulator or leaking input.
- Corrupt, missing, or unknown-version localStorage must return defaults, never throw.
- Deprecated save fields must migrate without losing valid settings/unlocks.
- Key edges during rapid press/release must not stick or duplicate `wasPressed` events.

---

### Task 1: Archive old work and scaffold fresh project

**Files:**
- Delete: old `src/`, `index.html`, `package.json`, `vite.config.js`, `docs/ASSETS.md`, old `README.md` content
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/style.css`, `README.md`

**Interfaces:**
- Produces npm scripts: `dev`, `build`, `preview`, `test`, `test:watch`, `typecheck`.

- [ ] **Step 1: Remove old product files from `main` working tree** (archive remains on `legacy/phase5` / tag `archive/phase5`).
- [ ] **Step 2: Write `package.json`** with dependencies `three`, devDependencies `vite`, `typescript`, `vitest`, `@types/three`; `"type": "module"`.
- [ ] **Step 3: Write strict `tsconfig.json`** targeting ES2022, moduleResolution Bundler, types `vite/client`, include `src`, `tests`, `vite.config.ts`.
- [ ] **Step 4: Write `vite.config.ts`** with `base: './'` and Vitest `environment: 'node'`, include `tests/**/*.test.ts`.
- [ ] **Step 5: Write `index.html`** mounting `#ui` and `<canvas id="game">`, load `/src/main.ts`.
- [ ] **Step 6: Write `README.md`** describing Hopocalypse, fresh-start status, commands, and archive branch.
- [ ] **Step 7: Run `npm install`** then `npm run typecheck` and `npm run build` (build expected to fail until main exists; re-run after Task 6).

### Task 2: Deterministic RNG

**Files:**
- Create: `src/core/rng.ts`
- Test: `tests/core/rng.test.ts`

**Interfaces:**
- Produces:
  - `export interface Rng { next(): number; int(min: number, max: number): number; range(min: number, max: number): number; chance(p: number): boolean; pick<T>(items: readonly T[]): T; fork(): Rng; get state(): number }`
  - `export function createRng(seed: number): Rng`
  - `export function hashString(text: string): number`

- [ ] **Step 1: Write failing tests** in `tests/core/rng.test.ts`: same seed gives same first 5 values; different seeds differ; `int(1, 3)` stays in range over 200 pulls; `chance(0)` false, `chance(1)` true; `fork()` reproduces same stream; `hashString("abc")` is stable and deterministic; values are in `[0, 1)`.
- [ ] **Step 2: Run `npm test`** and verify FAIL (module missing).
- [ ] **Step 3: Implement mulberry32-based `createRng`** with state capture and `fork` deriving a child seed from current state; `hashString` FNV-1a 32-bit.
- [ ] **Step 4: Run `npm test`** and verify PASS.
- [ ] **Step 5: Commit** (only when user requests commits).

### Task 3: Fixed-step loop

**Files:**
- Create: `src/core/loop.ts`
- Test: `tests/core/loop.test.ts`

**Interfaces:**
- Produces:
  - `export interface FixedLoopOptions { fixedStep?: number; maxDeltaSeconds?: number; onFixed(dt: number): void; onRender(alpha: number, frameDt: number): void }`
  - `export class FixedLoop { constructor(options: FixedLoopOptions); advance(deltaSeconds: number): void; setTimeScale(scale: number): void; reset(): void; get timeScale(): number }`
  - `export function startBrowserLoop(loop: FixedLoop, clock?: { now(): number }): () => void`

- [ ] **Step 1: Write failing tests**: default step 1/60; `advance(1/30)` calls `onFixed` twice with `1/60`; `onRender` gets alpha in `[0,1)`; `timeScale = 0` calls no fixed steps and still renders; huge delta `10s` is clamped to `maxDeltaSeconds` (default 0.25) so at most 15 fixed steps; negative/NaN delta ignored; `reset()` clears accumulator.
- [ ] **Step 2: Run `npm test`** verify FAIL.
- [ ] **Step 3: Implement `FixedLoop`** using accumulator, clamped delta, scaled delta, fixed step loop, render alpha `accumulator / fixedStep`; `startBrowserLoop` uses `requestAnimationFrame` and `performance.now`, returns stop function, guards non-finite dt.
- [ ] **Step 4: Run `npm test`** verify PASS.

### Task 4: Versioned save/settings store

**Files:**
- Create: `src/core/save.ts`
- Test: `tests/core/save.test.ts`

**Interfaces:**
- Produces:
  - `export interface StorageAdapter { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }`
  - `export interface Settings { masterVolume: number; musicVolume: number; sfxVolume: number; screenShake: boolean; showSpeed: boolean; holdToSlide: boolean }`
  - `export interface SaveData { version: number; settings: Settings; silver: number; unlockedCharacters: string[]; unlockedWeapons: string[]; upgrades: Record<string, number>; bestRuns: Record<string, number> }`
  - `export const SAVE_VERSION = 1`
  - `export function defaultSave(): SaveData`
  - `export class SaveStore { constructor(storage: StorageAdapter, key?: string); load(): SaveData; save(data: SaveData): void; update(updater: (draft: SaveData) => void): SaveData }`

- [ ] **Step 1: Write failing tests**: missing key returns defaults; corrupt JSON returns defaults without throwing; `version: 999` returns defaults; `update` mutates and writes back; partial old data merges defaults (settings preserved, invalid arrays replaced); `localStorage` unavailable adapter fallback works; save then load round-trips.
- [ ] **Step 2: Run `npm test`** verify FAIL.
- [ ] **Step 3: Implement** `defaultSave`, validation/sanitization, `memoryStorage()` helper export, `SaveStore` with injected adapter (uses `globalThis.localStorage` when available else memory). Clamp volumes to 0..1, unknown version returns defaults.
- [ ] **Step 4: Run `npm test`** verify PASS.

### Task 5: Input action map

**Files:**
- Create: `src/core/input.ts`
- Test: `tests/core/input.test.ts`

**Interfaces:**
- Produces:
  - `export type Action = 'forward' | 'back' | 'left' | 'right' | 'jump' | 'slide' | 'interact' | 'pause' | 'toggleDebug'`
  - `export const DEFAULT_BINDINGS: Record<Action, string[]>`
  - `export class InputState { press(code: string): void; release(code: string): void; isDown(action: Action): boolean; wasPressed(action: Action): boolean; endFrame(): void; get mouseDX(): number; get mouseDY(): number; addMouseDelta(dx: number, dy: number): void; consumeMouseDelta(): void }`
  - `export class InputManager extends InputState { constructor(target?: Window); attach(): void; detach(): void }`

- [ ] **Step 1: Write failing tests**: default WASD/Space/Shift/KeyE/Escape/Backquote bindings; press/release updates `isDown`; `wasPressed` true only on first frame then cleared by `endFrame()`; holding key does not retrigger `wasPressed`; multiple keys for same action; mouse delta accumulates and resets with `consumeMouseDelta()`; release unknown key is safe; `detach` removes listeners.
- [ ] **Step 2: Run `npm test`** verify FAIL.
- [ ] **Step 3: Implement** pure `InputState` and DOM `InputManager` with keydown/keyup (ignore repeated keydown for edge flag? actually set pressed only on first transition), mousemove accumulation; attach/detach idempotent; gamepad poll stub method `pollGamepad()` later phase.
- [ ] **Step 4: Run `npm test`** verify PASS.

### Task 6: Game shell, Three.js test scene, debug HUD

**Files:**
- Create: `src/core/game.ts`, `src/render/scene.ts`, `src/ui/debug.ts`, `src/main.ts`, `src/style.css`
- Test: `tests/core/game.test.ts` (headless phase stepping only)

**Interfaces:**
- Produces:
  - `export interface GameState { elapsed: number; tick: number }`
  - `export class Game { readonly loop: FixedLoop; readonly input: InputState; readonly save: SaveStore; readonly state: GameState; constructor(deps?: { input?: InputState; save?: SaveStore; onRender?: (state: GameState, alpha: number) => void }); fixedUpdate(dt: number): void }`
  - `createTestScene(canvas: HTMLCanvasElement): { render(state: GameState, alpha: number): void; setSpeedVisible(visible: boolean): void; dispose(): void }`

- [ ] **Step 1: Write failing tests** for `Game`: fixed update increments tick and elapsed; pause action toggles timeScale 0/1 on edge only; debug action toggles debug flag; render callback invoked by loop.
- [ ] **Step 2: Run `npm test`** verify FAIL.
- [ ] **Step 3: Implement `Game`**, debug HUD DOM (tick, elapsed, time scale, FPS), Three.js scene (hemisphere + directional light, procedural green ground plane/height bumps, capsule placeholder, grid, camera), main.ts bootstraps and starts browser loop, handles resize and pointer lock click.
- [ ] **Step 4: Run `npm test`, `npm run typecheck`, `npm run build`** verify PASS.

### Task 7: CI and README

**Files:**
- Modify/Create: `.github/workflows/ci.yml`
- Modify: `README.md`

- [ ] **Step 1: Add CI workflow** running `npm ci`, `npm run typecheck`, `npm test`, `npm run build` on push/PR.
- [ ] **Step 2: Finalize README** with project overview, commands, archive branch note, roadmap link.
- [ ] **Step 3: Verify** `npm run typecheck && npm test && npm run build`.
