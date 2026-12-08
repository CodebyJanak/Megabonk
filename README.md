# Megabonk Web

A 3D roguelite survivors-like in the browser, inspired by Megabonk. Built with Three.js + Vite.

> Fan project. No third-party assets are used; see `docs/ASSETS.md`.

## Run

```bash
npm install
npm run dev
```

Build: `npm run build` (static output in `dist/`).

## Controls

| | Move | Look | Jump | Slide | Pause | Level-up pick |
| --- | --- | --- | --- | --- | --- | --- |
| Keyboard + mouse | WASD | Mouse (click to lock) | Space (hold to bunny hop) | Shift / Ctrl / C | Esc | 1 / 2 / 3 |
| Gamepad | Left stick | Right stick | A | B / bumpers / triggers | Start | A / B / X |
| Touch | Left-side stick | Drag right side | JUMP button | SLIDE button | Pause button | Tap a card |

Pick a character on the start screen. Weapons fire automatically. Collect green gems for XP. A boss arrives every 3 minutes. Survive 10:00 to win.

## Progression

Each run earns coins (kills, time survived, bosses, a win bonus). Spend them on the start screen to unlock Gale and Rocky and to buy permanent upgrades (max HP, damage, move speed). Progress and settings are stored in `localStorage`.

## Deploy (GitHub Pages)

The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`. One-time setup: repo **Settings > Pages > Source: GitHub Actions**. The site will be at `https://codebyjanak.github.io/Megabonk/`.

## Roadmap

- [x] **Phase 1 - Foundation**: Vite + Three.js, rolling-hills terrain, third-person camera, run / jump / bunny hop / slide physics
- [x] **Phase 2 - Combat core**: enemy spawner + swarm AI, auto-attack weapon system, hit/damage/death, XP gems, HP bar
- [x] **Phase 3 - Progression**: level-up card picker, 3 weapons (levels 1-5) + 8 passives, boss every 3 min, win at 10:00
- [x] **Phase 4 - Content & polish**: 3 characters, enemy faces/horns, particles, damage numbers, camera shake, synthesized SFX + music, volume settings
- [x] **Phase 5 - Ship**: coins + unlocks + permanent upgrades, gamepad and touch controls, adaptive performance governor, Pages deploy workflow

Ideas for later: glTF models and icon pack in place of primitives and emoji (see `docs/ASSETS.md`), more weapons and enemy types, tree/rock collision, leaderboards.

## Structure

```
src/
  main.js            entry: play state, run rewards, wiring
  core/              game loop, input (keyboard/mouse/gamepad), prefs, meta progress, perf governor
  world/             terrain heightfield, props, lighting
  entities/          player, state (hp/xp), enemies, weapons, pickups, characters, models
  fx/                particles, damage numbers, shake (wraps combat events)
  audio/             synthesized SFX + music
  data/items.js      passive item definitions
  ui/                level-up picker, boss bar, toasts, start menu + shop, touch controls
```
