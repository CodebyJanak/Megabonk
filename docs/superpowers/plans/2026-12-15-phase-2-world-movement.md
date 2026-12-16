# Phase 2 World + Movement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a seeded three-biome world, third-person camera, and a deterministic momentum character controller with bunny hops, slides, fall damage, wall climbing, and momentum shifts, plus a playable movement gym.

**Architecture:** `src/world` owns terrain/config/prop data and collision shapes. `src/sim` owns pure deterministic player, collision, and camera math. `src/core/Game` snapshots frame input before fixed steps and advances the player at 60 Hz. `src/render/gameScene.ts` draws simulation state with Three.js. No Three.js imports in simulation modules.

**Tech Stack:** TypeScript, Three.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-hopocalypse-design.md`

## Global Constraints

- Fixed 60 Hz simulation, seeded deterministic world.
- Camera-relative movement; mouse look with pointer lock.
- All movement tech available: run, jump, extra jumps, coyote time, jump buffer, air strafe, bhop retention, slide, slope acceleration, fall damage/cancel, wall hug, wall climb, momentum shift.
- Skill-heavy tuning with slide forgiveness.
- No physics engine.

## Tasks

1. Extend `FixedLoop` with `onFrameStart`, add `reset` action, and keep input edges buffered across zero-step frames.
2. Create `src/world/types.ts`, `biomes.ts`, `terrain.ts`, `gym.ts`: heightfield, normals, surfaces, props, colliders, spawn, deterministic generation.
3. Create `src/sim/collision.ts`: circle/AABB horizontal collision resolution.
4. Create `src/sim/player.ts`: `PlayerState`, `MoveConfig`, `createPlayer`, `stepPlayer`; movement, slope, slide, jump, fall, wall, and shift logic.
5. Create `src/sim/camera.ts`: yaw/pitch clamping, camera-relative forward/right, obstruction-aware desired position.
6. Integrate into `Game`: frame input snapshot, pending jump buffer, reset, camera look, player step, state fields.
7. Create `src/render/gameScene.ts`: terrain mesh, vertex colors, water, props, capsule, camera rig, speed readout.
8. Create the gym map and scripted route tests.
9. Update main, HUD, README; run typecheck/tests/build; commit and push.

## Exit Criteria

- `npm run typecheck`, `npm test`, `npm run build` pass.
- Tests cover jump height, extra jumps, coyote/buffer, bhop retention, slide gain, fall damage/cancel, wall climb, momentum shift, collision, camera clamps, and terrain determinism.
- Manual: movement gym playable with mouse look, reset, speed HUD.
