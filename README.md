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
| Esc | Pause |

Weapons fire automatically. Collect green gems for XP.

## Roadmap

- [x] **Phase 1 - Foundation**: Vite + Three.js, rolling-hills terrain, third-person camera, run / jump / bunny hop / slide physics
- [x] **Phase 2 - Combat core**: enemy spawner + swarm AI, auto-attack weapon system, hit/damage/death, XP gems, HP bar
- [ ] **Phase 3 - Progression**: level-up card picker, weapons + passive items with tiers, waves, boss, game over / restart
- [ ] **Phase 4 - Content & polish**: glTF characters/enemies, VFX (particles, hit flashes), icons, SFX/music, character select, settings
- [ ] **Phase 5 - Ship**: save meta-progress (localStorage), mobile/gamepad input, perf pass, GitHub Pages deploy

## Structure

```
src/
  main.js            entry, overlay/pointer-lock wiring
  core/              game loop, input
  world/             terrain heightfield, props, lighting
  entities/          player, state (hp/xp), enemies, weapons, pickups
```
