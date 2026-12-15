# Hopocalypse Development Roadmap

> **For agentic workers:** Each phase should have its own task-level plan before implementation. Use superpowers:subagent-driven-development or superpowers:executing-plans per phase.

**Goal:** Ship a complete, original-identity browser 3D roguelite survivors game from fresh scaffold to public deployment.

**Architecture:** TypeScript + Vite + Three.js. Pure deterministic fixed-step simulation, data-driven content definitions, Three.js render adapter, WebAudio, localStorage persistence.

**Tech Stack:** TypeScript, Vite, Three.js, Vitest, Web Audio API, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-15-hopocalypse-design.md`

## Global Constraints

- Original identity, names, art, audio, and copy only. No assets/code from Megabonk.
- Fixed 60 Hz simulation; seeded RNG; headless-testable simulation.
- Static hosting target; no backend required for v1.
- TypeScript strict mode; tests with Vitest.
- Controls: keyboard + mouse, gamepad, touch.

## Review Focus

- Rapid direction reversal / zero-input frames must not NaN or tunnel the player through terrain.
- Pausing or backgrounding the tab must not fast-forward simulation or corrupt save data.
- Mobile browsers with no pointer lock or touch gestures must remain fully playable.
- Corrupt or old localStorage saves must fail safe and migrate, never brick the menu.
- Huge swarms/low-end GPUs must degrade gracefully without breaking simulation determinism.

---

## Phase 0 — Discovery and spec

**Deliverables**
- Design doc approved.
- Content matrix (`docs/content-matrix.md`) listing 21 characters, 29 weapons, tomes/items, enemies, bosses, biomes, quests/challenges with original names, mechanics, unlock conditions, and source notes.
- Movement reference table: character speeds/jump heights/airtime, bhop/slide tuning targets.
- Parity checklist (`docs/parity-checklist.md`).

**Exit criteria**
- Every system in the spec maps to a phase task.
- Original naming sheet exists for all player-facing content.

## Phase 1 — Foundation

**Deliverables**
- Fresh TypeScript + Vite + Three.js project replacing old `src/`.
- Fixed 60 Hz simulation loop with render interpolation and time-scale/pause guards.
- Seeded deterministic PRNG module.
- Input manager with action map for keyboard/mouse and placeholder gamepad/touch bindings.
- Versioned save/settings store with localStorage adapter and safe fallback.
- Debug HUD and blank lit test scene.
- Vitest unit tests and `npm run build` CI.

**Exit criteria**
- `npm test`, `npm run build` pass.
- Test scene boots, loop is stable, debug overlay reflects real sim state.
- Detailed plan: `docs/superpowers/plans/2026-12-15-phase-1-foundation.md`.

## Phase 2 — World and movement

**Deliverables**
- Heightfield terrain generator for three biomes; water/mud zones; props and collision queries.
- Third-person orbit camera with obstruction handling.
- Character controller with run, jump, extra jumps, air strafe acceleration, bhop momentum, slide, slope acceleration, fall damage, wall hug, wall climb, momentum shift.
- Movement gym scene with measurable test routes.
- Placeholder capsule character with speedometer.

**Exit criteria**
- Automated physics tests cover jump heights, slope slide gain, fall damage cancel, bhop retention, wall climb.
- Manual movement route timings meet tuning targets.

## Phase 3 — Combat vertical slice

**Deliverables**
- Spatial hash grid and enemy pool.
- Enemy spawning, swarm steering, separation, knockback, elite flags.
- 7 core weapon archetypes (melee sweep, fireball, chain lightning, fire trail, orbiters, bounce projectiles, piercing arrows).
- Damage/stat/proc pipeline with crit/overcrit, armor/evasion, statuses.
- XP gems, pickup radius, level-up card picker, passives, HUD, damage numbers, hit VFX.
- One stage timeline with miniboss and boss; win/lose and run summary.

**Exit criteria**
- Playable 10-minute Verdant Reach Tier 1 run from start to boss/defeat with one character and multiple builds.
- Unit tests cover stat formula, crit table, armor/evasion, proc curves, XP curve.

## Phase 4 — Content systems

**Deliverables**
- Typed data definitions for 21 characters, 29 weapons, all tomes and items, rarities, shrines, chests, pots, monoliths, secrets.
- Full upgrade/level scaling for weapons, passives, and character kits.
- Quest/challenge framework; unlock conditions; Sparks economy; Silver shop; permanent upgrades.
- Level-up card rarity/luck/reroll behavior; inventory/stat screen.

**Exit criteria**
- Every content entry instantiable through data; unlock conditions testable and surfaced in UI.
- Deterministic simulation tests for content selection and drop rates.

## Phase 5 — Biomes, enemies, bosses, progression

**Deliverables**
- Full enemy rosters and elites for three biomes.
- All minibosses and final bosses with attack patterns and phases.
- Stage scripts/timers, minute-based enemy pool growth, swarm events, tier scaling, portals.
- Sunscar sandstorms and tumbleweeds; Mourning Hollow crypt keys, rooms, 16-minute route.
- Full unlock chains between biomes/tiers.

**Exit criteria**
- Complete run paths for Verdant 1–3, Sunscar 1–3, Mourning Hollow.
- Boss fights beatable with expected builds; no softlocks.

## Phase 6 — UX, meta UI, controls

**Deliverables**
- Title screen, character select, biome/tier select, shop, quest log, stats, bestiary, settings, run summary, pause/death/win screens.
- Gamepad and touch controls with remapping and on-screen buttons.
- Save schema v2+, migration from earlier versions, import/export.
- Accessibility: UI scale, reduced shake, colorblind rarity cues, volume controls.

**Exit criteria**
- Full menu → run → meta → unlock loop works on desktop and touch.
- Keyboard/mouse, gamepad, and touch each complete a smoke run.

## Phase 7 — Art, audio, game feel

**Deliverables**
- Original low-poly character/enemy/boss models with rigs and core animations.
- Biome props, lighting, sky/fog/weather, post-processing.
- VFX for all weapons/statuses/bosses; damage feedback, hit-stop, screen shake tuning.
- Original/CC0 SFX and layered music; adaptive intensity.
- Final UI skin and icon set.

**Exit criteria**
- No placeholder primitives in core play paths.
- Audio/VFX settings work and don't leak memory.

## Phase 8 — Balance, QA, performance

**Deliverables**
- Headless balance bots and run-time telemetry (local/optional).
- Balance pass across tiers, weapons, characters, economy.
- Performance work: instancing, pooling, adaptive actor budget, LOD/culling.
- Automated sim tests, regression suite, playtest bug bash.

**Exit criteria**
- Parity checklist signed off.
- 60 FPS desktop with 1,000+ active enemies; 30–60 FPS mobile; fast first load.
- No P0/P1 bugs.

## Phase 9 — Deployment and launch

**Deliverables**
- Production build with correct base path; GitHub Actions deploy workflow.
- PWA/service worker and versioned saves.
- Release checklist: README, license/IP disclaimer, favicon/social card, changelog.
- Optional privacy-friendly feedback/telemetry link.

**Exit criteria**
- Public URL live and auto-deployed from `main`.
- Rollback and save-migration plan verified.
