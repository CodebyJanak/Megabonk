# Hopocalypse

**A browser-based 3D roguelite survivors game built around momentum.**

Bunny-hop across cursed biomes, slide down slopes, and shred swarms of monsters with auto-attacking weapons. Level up, stack passives, and topple multi-phase bosses in a ten-minute run that plays entirely in your browser.

[**Play the latest build →**](https://codebyjanak.github.io/Megabonk/)

Built with TypeScript, Vite, and Three.js. No game engine, no installs.

> Fan-inspired, clean-room project. No third-party game code, models, textures, audio, or names are used.

## Features

- **Movement-first combat** — momentum-based bunny hopping, slope slides, coyote time, jump buffering, air strafing, wall climbing, momentum shifts, and fall damage you can cancel with a well-timed slide.
- **Survivors-style runs** — survive a 10-minute Verdant Reach run as swarms ramp up, minibosses interrupt the grind, and a multi-phase boss closes the stage.
- **Weapons that play themselves** — Cinderbolt, Verdict Arc, Stormchain, Ember Wake, Stone Halo, Rattle Skip, and Thornshot, each with distinct behavior and three levels.
- **Eight stackable passives** — damage, attack speed, crit chance, crit damage, health, armor, move speed, and pickup range.
- **Deterministic worlds** — seeded terrain, props, and spawns across Verdant Reach, Sunscar Dunes, and Mourning Hollow.
- **Juicy feedback** — floating damage numbers, boss telegraphs, hit flashes, pooled entity rendering, and synthesized Web Audio cues.
- **Runs anywhere** — fixed 60 Hz simulation, render interpolation, keyboard + mouse controls, pointer lock, and `localStorage` saves.

## Controls

| Input | Action |
| --- | --- |
| `WASD` | Move |
| Mouse | Look |
| `Space` | Jump |
| `Shift` | Slide |
| `1`–`3` | Choose a level-up card |
| `R` | Restart run |
| `Esc` | Pause |
| `` ` `` | Toggle debug HUD |

Audio unlocks on your first click or key press. Click the canvas to lock the pointer.

## Run Locally

```bash
git clone https://github.com/CodebyJanak/Megabonk.git
cd Megabonk
npm install
npm run dev
```

Open the printed local URL and click the canvas to play.

### Checks

```bash
npm run typecheck   # TypeScript
npm test            # Vitest suite (simulation, combat, world, UI)
npm run build       # production bundle
```

### Dev Routes

Append query parameters to the local URL to jump into specific scenarios:

| URL | What it does |
| --- | --- |
| `?map=gym` | Movement gym with a wall, downhill ramp, water, and mud |
| `?map=verdant` \| `sunscar` \| `mourning` | Pick a biome |
| `?seed=1234` | Deterministic world seed |
| `?traits=climb,shift&jumps=1` | Enable wall climb, momentum shift, and extra jumps |

## Project Structure

```
src/
  core/     game loop, input, RNG, saves
  sim/      fixed-step simulation: player, enemies, weapons, boss, cards
  render/   Three.js scene and entity rendering
  world/    procedural terrain, biomes, movement gym
  data/     characters, weapons, passives, enemies, stages
  ui/       HUD, card picker, summary, damage numbers, debug
  audio/    synthesized Web Audio effects
tests/      Vitest coverage mirroring src/
docs/       design spec, roadmap, phase plans, content matrix
```

The simulation is fully decoupled from rendering: `src/sim` is headless and deterministic, which is what makes seeded runs and full-run tests possible.

## Status

**Phase 3 — Combat Vertical Slice.**

The current build includes a complete playable Verdant Reach Tier 1 run: Vesper with Cinderbolt and four weapon slots, four standard enemy types, two Hollow Warden minibosses, the Rootbound Colossus boss, XP gems, card level-ups, and a win/loss summary.

The earlier Phase 5 prototype is archived on branch `legacy/phase5` and tag `archive/phase5`.

### Roadmap

- **Phase 4** — full roster (21 characters, 29 weapons), tomes, items, rarities, shrines, chests, secrets, quests, and meta progression.
- **Phase 5** — Sunscar Dunes and Mourning Hollow stages, full enemy rosters, multi-stage routes.
- **Later** — original models, animation, final VFX, music, and UI skin.

See [`docs/content-matrix.md`](docs/content-matrix.md) for the full content backlog.

## Docs

- [Design spec](docs/superpowers/specs/2026-12-15-hopocalypse-design.md)
- [Roadmap](docs/superpowers/plans/2026-12-15-hopocalypse-roadmap.md)
- [Phase 1 — Foundation](docs/superpowers/plans/2026-12-15-phase-1-foundation.md)
- [Phase 2 — World & Movement](docs/superpowers/plans/2026-12-15-phase-2-world-movement.md)
- [Phase 3 — Combat Vertical Slice](docs/superpowers/plans/2026-12-16-phase-3-combat-vertical-slice.md)
- [Content matrix](docs/content-matrix.md)

## Deployment

Pushes to `main` build and deploy to GitHub Pages via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). CI runs typecheck, tests, and build on pull requests.
