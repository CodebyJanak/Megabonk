# Megabonk Web

A 3D roguelite survivors-like in the browser, inspired by Megabonk. Built with Three.js + Vite.

> Fan project. No third-party assets are used; see `docs/ASSETS.md`.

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
| Esc | Pause (volume sliders live here) |

Pick a character on the start screen. Weapons fire automatically. Collect green gems for XP. A boss arrives every 3 minutes. Survive 10:00 to win.

## Roadmap

- [x] **Phase 1 - Foundation**: Vite + Three.js, rolling-hills terrain, third-person camera, run / jump / bunny hop / slide physics
- [x] **Phase 2 - Combat core**: enemy spawner + swarm AI, auto-attack weapon system, hit/damage/death, XP gems, HP bar
- [x] **Phase 3 - Progression**: level-up card picker, 3 weapons (levels 1-5) + 8 passives, boss every 3 min, win at 10:00
- [x] **Phase 4 - Content & polish**: 3 characters, enemy faces/horns, particles, damage numbers, camera shake, synthesized SFX + music, volume settings (glTF models and icon art deferred, see below)
- [ ] **Phase 5 - Ship**: meta-progression (localStorage), mobile/gamepad input, perf pass, GitHub Pages deploy

Deferred: swapping the primitive models for glTF and the emoji icons for an icon pack, once licensed assets are picked.

## Structure

```
src/
  main.js            entry, overlay/pointer-lock wiring
  core/              game loop, input, prefs
  world/             terrain heightfield, props, lighting
  entities/          player, state (hp/xp), enemies, weapons, pickups, characters, models
  fx/                particles, damage numbers, shake (wraps combat events)
  audio/             synthesized SFX + music
  data/items.js      passive item definitions
  ui/                level-up picker, boss bar, toasts, character select + settings
```
