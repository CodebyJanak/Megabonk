# Hopocalypse

Hopocalypse is a 3D roguelite survivors game that runs in the browser. You hop and slide through a cursed forest while your weapons fire on their own, collecting XP and stacking upgrades until a boss shows up at the ten-minute mark. There's nothing to install.

[Play the latest build](https://codebyjanak.github.io/Megabonk/). You'll want a keyboard and mouse.

This is a fan project inspired by Megabonk. The loop is similar on purpose; the code, characters, weapons, biomes, art, and audio are all original. Nothing was ripped or decompiled. It's built with TypeScript, Vite, and Three.js, with no game engine.

## What's playable right now

The build covers one full run on Verdant Reach. You play as Vesper, start with Cinderbolt, and can carry four weapons. A run lasts ten minutes: fight swarms, collect XP, pick cards, and finish with the Rootbound Colossus. Two Hollow Warden minibosses show up at 4:30 and 7:00.

There are seven weapons (Cinderbolt, Verdict Arc, Stormchain, Ember Wake, Stone Halo, Rattle Skip, Thornshot) with three levels each, and eight passives that stack five times: Whetstone, Quickhand, Keen Eye, Deep Cut, Iron Heart, Barkskin, Featherstep, and Lodestone. The passives cover damage, attack speed, crit chance and damage, health, armor, move speed, and pickup range.

Movement is the main idea. Bunny hops, slope slides, coyote time, jump buffering, air strafing, and fall damage you can cancel with a slide. Wall climbing and momentum shift are implemented but off by default; the dev traits below turn them on.

Runs are seeded, so terrain, props, and spawns repeat for the same seed. The rest is familiar survivors territory: level-up cards, floating damage numbers, boss telegraphs, a win/loss summary, and synthesized audio. The simulation runs at a fixed 60 Hz with interpolated rendering, and saves live in `localStorage`.

## Controls

| Input | Action |
| --- | --- |
| `WASD` | Move |
| Mouse | Look |
| `Space` | Jump |
| `Shift` / `Ctrl` / `C` | Slide |
| `1`–`3` (numpad works too) | Choose a level-up card |
| `R` | Restart run |
| `Esc` | Pause |
| `` ` `` | Toggle debug HUD |

Audio unlocks on your first click or key press. Click the canvas to lock the pointer.

## Run it locally

You need Node 18 or newer.

```bash
git clone https://github.com/CodebyJanak/Megabonk.git
cd Megabonk
npm install
npm run dev
```

Open the printed local URL and click the canvas to play.

### Tests and builds

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks the project with `tsc --noEmit` |
| `npm test` | Runs the Vitest suite once |
| `npm run test:watch` | Runs the tests in watch mode |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves the production build locally |

### Dev URLs

Add these to the local URL to jump into specific scenarios:

| Parameter | What it does |
| --- | --- |
| `?map=gym` | Movement gym with a wall, downhill ramp, water, and mud |
| `?map=verdant`, `sunscar`, or `mourning` | Picks the biome (default: `verdant`) |
| `?seed=1234` | Sets the world seed (default: `1337`) |
| `?traits=climb,shift` | Enables the wall climb and momentum shift movement traits |
| `?jumps=2` | Gives you extra jumps, up to 3 |

You can combine them, for example `?traits=climb,shift&jumps=1`.

## Project layout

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

Rendering only reads from the simulation, so `src/sim` can run headless in tests. That's what makes seeded runs reproducible and full-run tests possible.

## Status

The game is at Phase 3, the combat vertical slice. Verdant Reach is the only playable stage so far. Sunscar Dunes and Mourning Hollow exist in the world generator, but they aren't full stages yet.

The earlier Phase 5 prototype is archived on branch `legacy/phase5` and tag `archive/phase5`.

### Roadmap

- **Phase 4:** the full roster (21 characters and 29 weapons), plus tomes, items, rarities, shrines, chests, secrets, quests, and meta progression.
- **Phase 5:** Sunscar Dunes and Mourning Hollow as full stages, complete enemy rosters, and multi-stage routes.
- **Later:** original models, animation, final VFX, music, and a UI skin.

See [`docs/content-matrix.md`](docs/content-matrix.md) for the full content backlog.

## Docs

- [Design spec](docs/superpowers/specs/2026-12-15-hopocalypse-design.md)
- [Roadmap](docs/superpowers/plans/2026-12-15-hopocalypse-roadmap.md)
- [Phase 1: Foundation](docs/superpowers/plans/2026-12-15-phase-1-foundation.md)
- [Phase 2: World and Movement](docs/superpowers/plans/2026-12-15-phase-2-world-movement.md)
- [Phase 3: Combat Vertical Slice](docs/superpowers/plans/2026-12-16-phase-3-combat-vertical-slice.md)
- [Content matrix](docs/content-matrix.md)

## Deployment

Pushing to `main` builds the game and deploys it to GitHub Pages through [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). You can also run that workflow manually. CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the type check, tests, and production build on every push to `main` and on pull requests.
