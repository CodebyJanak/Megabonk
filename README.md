# Megabonk Web

A 3D roguelite survivors-like in the browser, inspired by Megabonk. Built with Three.js + Vite.

> Fan project. All art in the repo is placeholder / original or CC0. See `docs/ASSETS.md` (coming in Phase 4) for sources and licences.

## Run

```bash
npm install
npm run dev
```

Build: `npm run build` (static output in `dist/`, deployable to GitHub Pages / Vercel / Render static).

## Controls

| Key | Action |
| --- | --- |
| WASD | Move |
| Mouse | Look (click to lock pointer) |
| Space | Jump (hold to bunny hop) |
| Shift / Ctrl / C | Slide (downhill = speed) |
| 1 / 2 / 3 | Pick a card on level-up |
| Esc | Pause |

Weapons fire automatically. Collect green gems for XP. A boss arrives every 3 minutes. Survive 10:00 to win.

## Roadmap

- [x] **Phase 1 - Foundation**: Vite + Three.js, rolling-hills terrain, third-person camera, run / jump / bunny hop / slide physics
- [x] **Phase 2 - Combat core**: enemy spawner + swarm AI, auto-attack weapon system, hit/damage/death, XP gems, HP bar
- [x] **Phase 3 - Progression**: level-up card picker, 3 weapons (levels 1-5) + 8 passives, boss every 3 min, win at 10:00
- [ ] **Phase 4 - Content & polish**: glTF characters/enemies, VFX (particles, hit flashes, damage numbers), icons, SFX/music, character select, settings
- [ ] **Phase 5 - Ship**: save meta-progress (localStorage), mobile/gamepad input, perf pass, GitHub Pages deploy

## Structure

```
src/
  main.js            entry, overlay/pointer-lock wiring
  core/              game loop, input
  world/             terrain heightfield, props, lighting
  entities/          player, state (hp/xp), enemies, weapons, pickups
  data/items.js      passive item definitions
  ui/                level-up picker, boss bar, toasts
```
