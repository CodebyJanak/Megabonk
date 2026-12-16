# Hopocalypse

A browser 3D third-person roguelite survivors game inspired by movement-first swarm survival: bunny-hop momentum, slope slides, auto-attacking weapons, level-up cards, bosses, and meta unlocks — with an original world, cast, and identity.

Built with TypeScript, Vite, and Three.js.

> Fan-inspired clean-room project. No third-party game code, models, textures, audio, or names are used.

## Status

Phase 2 — World + Movement. The earlier Phase 5 prototype is archived on branch `legacy/phase5` and tag `archive/phase5`.

Current build includes:

- Deterministic seeded terrain and prop layout for Verdant Reach, Sunscar Dunes, and Mourning Hollow.
- Third-person camera with mouse look, terrain-aware pullback, and pointer lock.
- Momentum controller: run, jump, coyote time, jump buffer, air strafe, slide, slope acceleration, fall damage with slide/wall-hug cancel, extra jumps, wall climb, and momentum shift.
- Movement gym with a wall, downhill ramp, water, and mud.

## Run

```bash
npm install
npm run dev
```

Controls: `WASD` move, mouse look, `Space` jump, `Shift` slide, `R` reset, `Esc` pause, `Backquote` debug.

Dev routes:

- `?map=gym` — movement gym
- `?map=verdant`, `?map=sunscar`, `?map=mourning` — biome worlds
- `?seed=1234` — deterministic world seed
- `?traits=climb,shift&jumps=1` — enable wall climb, momentum shift, and extra jumps

Checks:

```bash
npm run typecheck
npm test
npm run build
```

## Docs

- Design: `docs/superpowers/specs/2026-12-15-hopocalypse-design.md`
- Roadmap: `docs/superpowers/plans/2026-12-15-hopocalypse-roadmap.md`
- Phase 1 plan: `docs/superpowers/plans/2026-12-15-phase-1-foundation.md`
- Phase 2 plan: `docs/superpowers/plans/2026-12-15-phase-2-world-movement.md`
