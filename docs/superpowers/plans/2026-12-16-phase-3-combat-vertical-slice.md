# Phase 3 Combat Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a complete, playable 10-minute Verdant Reach run with Vesper, seven auto-attacking weapons, eight passives, four enemy types, two minibosses, a final boss, XP/card leveling, combat HUD, primitive VFX, and synthesized audio.

**Architecture:** Pure deterministic combat lives in `src/sim`; content definitions live in `src/data`; `Game` owns the fixed simulation and phase machine; Three.js and DOM only read simulation state. Simulation modules never import Three.js. Four fixed weapon slots use `Cinderbolt` as the starting weapon.

**Tech Stack:** TypeScript strict, Vite, Three.js, Vitest, Web Audio API.

**Spec:** `docs/superpowers/specs/2026-12-15-hopocalypse-design.md`

## Global Constraints

- Original identity only; no Megabonk names, assets, copy, or code.
- Fixed 60 Hz simulation with seeded deterministic RNG.
- No new npm dependencies.
- Vesper only; four weapon slots; full Phase 3 roster.
- Base stats: damage 1, attack speed 1, crit chance 0.01, crit damage 1, armor 0, evasion 0.01, max HP 100, pickup range 5, move speed 1.
- Stat formula: `(base + flat) * (1 + additive) * multiplicative`.
- Crit: guaranteed `floor(chance)` plus one leftover roll; multipliers 0→1, 1→2, n≥2→`(1+n/2)^2`, multiplied by crit damage.
- Armor block: `A/(A+0.75)*0.999`; evasion dodge: `E/(E+1)*0.999`; damage taken minimum 1.
- XP to next: `min(9999, 5 + 5.325 * level^1.065)`.
- Weapon hit: `(8 + playerLevel) * power * finalDamage`.
- Boss armor effectiveness 0.5.
- Active enemy cap 300, enemy pool capacity 600.
- Player damage invulnerability 0.5 seconds.
- Defer Vesper's luck passive to Phase 4 (no rarity/loot system in this slice).
- Keep the existing movement controller, world, camera, save schema, and CI.

## Review Focus

- Dense swarms must stay within the 300/600 caps and never NaN, duplicate entity IDs, or leave stale render meshes.
- Damage, crit, evasion, and proc math must be deterministic for a fixed seed.
- Level-up, pause, death, and win must freeze simulation without losing buffered card input.
- A 10-minute run must always reach the boss or a loss without softlocking; no valid cards must auto-skip.
- Weapon/projectile loops must terminate and must not damage the same enemy repeatedly in one hit.

---

### Task 1: Content, stats, and run data foundation

**Files:**
- Create: `src/data/{types,characters,weapons,enemies,cards,stages}.ts`
- Create: `src/sim/stats.ts`
- Create: `docs/content-matrix.md`
- Test: `tests/data/content.test.ts`, `tests/sim/stats.test.ts`

**Interfaces:**
- Produces: `StatBlock`, `WeaponDef`, `EnemyDef`, `PassiveDef`, `StageDef`, `WeaponId`, `PassiveId`, `EnemyId`.
- Produces: `BASE_STATS`, `VESPER`, `WEAPONS`, `PASSIVES`, `ENEMIES`, `STAGE_VERDANT_T1`.
- Produces: `computeStats(base, mods)`, `xpToNext(level)`, `critMultiplier(crits)`, `rollCrits(rng, chance)`, `armorReduction(armor)`, `evasionChance(evasion)`, `procChance(max, copies, perCopy, k)`, `damageAfterDefense(raw, armor, boss)`.

- [ ] Write failing tests for exact stat formula, crit table, XP curve, armor/evasion, proc curves, and content counts.
- [ ] Implement data definitions, formulas, and the content matrix.
- [ ] Run `npm test -- tests/data/content.test.ts tests/sim/stats.test.ts` and commit.

### Task 2: Spatial hash, enemy pool, and swarm steering

**Files:**
- Create: `src/sim/spatialHash.ts`
- Create: `src/sim/enemies.ts`
- Test: `tests/sim/spatialHash.test.ts`, `tests/sim/enemies.test.ts`

**Interfaces:**
- Produces: `SpatialHash<T>` with `clear`, `insert`, `queryCircle`.
- Produces: `EnemyState`, `EnemyPool` with capped `spawn`, `active`, `forEachActive`, `clear`.
- Produces: `stepEnemyMovement(enemy, target, neighbors, dt, world)`.

- [ ] Write failing tests for cross-cell queries, duplicate suppression, pool cap/reuse, separation, and bounds.
- [ ] Implement the spatial hash, enemy state/pool, and deterministic steering.
- [ ] Run focused tests and commit.

### Task 3: Damage, statuses, and enemy AI

**Files:**
- Create: `src/sim/damage.ts`
- Create: `src/sim/status.ts`
- Extend: `src/sim/enemies.ts`
- Test: `tests/sim/damage.test.ts`, `tests/sim/status.test.ts`, `tests/sim/enemies.test.ts`

**Interfaces:**
- Produces: `damageEnemy(run, enemy, raw, options)`, `damagePlayer(run, player, raw)`.
- Produces: `applyBurn`, `applyStun`, `tickStatuses`.
- Produces: chase/ranged/brute/miniboss behaviors and contact damage.

- [ ] Write failing tests for boss armor reduction, damage minimum, crit application, burn ticks, stun, contact i-frames, and ranged attacks.
- [ ] Implement damage/status/AI changes.
- [ ] Run focused tests and commit.

### Task 4: Seven weapon behaviors and projectile systems

**Files:**
- Create: `src/sim/projectiles.ts`
- Create: `src/sim/weapons.ts`
- Test: `tests/sim/weapons.test.ts`, `tests/sim/projectiles.test.ts`

**Interfaces:**
- Produces: `WeaponSlot`, `ProjectileState`, `HazardState`.
- Produces: `stepWeapons(run, player, dt, world)`, `stepProjectiles`, `stepHazards`.
- Consumes: enemy spatial hash, damage functions, weapon definitions.

- [ ] Write failing tests for fireball AoE, melee arc, chain jumps, trail ticks, orbit hits, bounce retargets, and pierce limits.
- [ ] Implement all seven behaviors with pooled/limited projectiles.
- [ ] Run focused tests and commit.

### Task 5: Run, XP, level-up, and cards

**Files:**
- Create: `src/sim/run.ts`
- Create: `src/sim/xp.ts`
- Create: `src/sim/cards.ts`
- Test: `tests/sim/run.test.ts`, `tests/sim/cards.test.ts`

**Interfaces:**
- Produces: `RunState`, `RunPhase`, `createRun`, `stepRun`, `restartRun`.
- Produces: `addXp`, `spawnGem`, `updateGems`, `generateOffers`, `chooseCard`.
- Consumes: stats, weapons, enemies, damage, director from Tasks 1–6.

- [ ] Write failing tests for gem pickup, XP thresholds, queued levels, distinct offers, four-slot filter, upgrades, max stacks, and no-offer auto-skip.
- [ ] Implement run state, XP, cards, and passives.
- [ ] Run focused tests and commit.

### Task 6: Stage director, minibosses, and boss

**Files:**
- Create: `src/sim/spawner.ts`
- Create: `src/sim/director.ts`
- Create: `src/sim/boss.ts`
- Test: `tests/sim/director.test.ts`, `tests/sim/boss.test.ts`

**Interfaces:**
- Produces: `DirectorState`, `stepDirector`.
- Produces: `stepBoss`, telegraph/slam/volley/summon/enrage logic.
- Consumes: stage definitions, enemy pool, run events, player.

- [ ] Write failing tests for timeline events, elite gating, caps, boss spawn at 600s, enrage, win, and death precedence.
- [ ] Implement director and boss behavior.
- [ ] Run focused tests and commit.

### Task 7: Game integration and phase machine

**Files:**
- Modify: `src/core/game.ts`, `src/core/input.ts`, `src/sim/player.ts`
- Test: `tests/core/game.test.ts`

**Interfaces:**
- Produces: `GameState.run`, `Game.drainEvents`, `Game.chooseCard`, `Game.restart`.
- Adds actions: `card1`, `card2`, `card3`.
- Fixed order: player movement → director → weapons → projectiles/hazards → AI → contact → pickups → death/win.

- [ ] Write failing tests for level-up freeze, card input, pause freeze, death, restart, event drain, and sync health.
- [ ] Implement phase machine and integration without breaking Phase 2 tests.
- [ ] Run `npm test` and commit.

### Task 8: Combat HUD, card picker, summary, damage numbers

**Files:**
- Create: `src/ui/{hud,cards,summary,damageNumbers,viewModel}.ts`
- Modify: `src/style.css`, `src/main.ts`
- Test: `tests/ui/viewModel.test.ts`

**Interfaces:**
- Produces: pure formatting helpers and DOM HUD managers.
- Consumes: `GameState`, offers, run events, camera projection.

- [ ] Write failing tests for timer, health, XP, and card formatting.
- [ ] Implement HUD, card picker, summary, damage numbers, and styles.
- [ ] Run focused tests/build and commit.

### Task 9: Entity rendering and synthesized audio

**Files:**
- Create: `src/render/entityView.ts`
- Create: `src/audio/sfx.ts`
- Modify: `src/render/gameScene.ts`, `src/main.ts`, `src/style.css`

**Interfaces:**
- Produces: `createEntityView(scene)` with `sync(state)`, `project(position)`, `dispose`.
- Produces: `createSfx(settings)` with `unlock`, `setVolumes`, `playEvents`.

- [ ] Implement pooled primitive meshes, boss telegraph, hit flashes, and event audio.
- [ ] Run `npm run typecheck`, `npm test`, `npm run build` and commit.

### Task 10: Full-run integration, tuning, docs, and QA

**Files:**
- Create: `tests/sim/fullRun.test.ts`
- Modify: `README.md`, `docs/content-matrix.md`
- Test command: `npm run typecheck && npm test && npm run build`

- [ ] Write a headless accelerated full-run test through boss/win.
- [ ] Tune spawn pacing, boss damage, XP, and card saturation.
- [ ] Update README controls/run description and content matrix status.
- [ ] Run full verification, commit, push, and verify CI.

## Exit Criteria

- `npm run typecheck`, `npm test`, and `npm run build` pass.
- A seeded 10-minute run reaches minibosses, boss, and a terminal win/loss state.
- Four slots, 7 weapons, 8 passives, 4 enemies, 2 minibosses, and boss are data-driven.
- HUD, card picker, summary, damage feedback, and audio hooks are wired.
- No new dependencies; simulation remains Three.js-free and deterministic.
