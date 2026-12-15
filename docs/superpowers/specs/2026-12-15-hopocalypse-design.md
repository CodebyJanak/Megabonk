# Hopocalypse — Browser 3D Roguelite Survivors Design

**Date:** 2026-12-15
**Status:** Approved direction (original identity; fresh start)
**Working title:** Hopocalypse
**Baseline:** Mechanics reference pinned to Megabonk public data v1.0.69. No code, assets, names, or art from the original game are reused.

## Intent

Build a browser-playable 3D third-person roguelite survivors game inspired by Megabonk's movement-first combat loop. The game should feel mechanically faithful — momentum bunny hopping, slope slides, auto-attacking weapons, huge swarms, card-based level-ups, bosses, meta unlocks, and multi-stage runs — while having a completely original identity: original title, characters, weapons, biomes, bosses, art, audio, UI, and writing.

The project starts fresh. The previous Phase 5 prototype is archived on `legacy/phase5` and tag `archive/phase5` and is not a code base to continue from.

## Goals

- Faithful movement physics: strafe acceleration, bunny-hop momentum retention, slope sliding, fall damage and slide/wall-hug cancel, extra jumps, wall climbing, momentum shift/catapult, water/mud modifiers.
- Faithful run math: three-bracket stat pipeline, crit/overcrit formula, armor/evasion diminishing returns, diminishing-return proc chances, status effects, luck/rarity, enemy scaling.
- Full run loop: 3 biomes, tiered stages, timed swarms/minute-based enemy introductions, minibosses, multi-phase bosses, portals, win/lose, coins/silver, quests, unlocks, permanent upgrades.
- Full content framework: 21 character kits, 29 weapon kits, tomes, items, enemies, bosses, shrines/chests/pots/secrets — all data-driven and original in identity.
- Responsive browser controls: keyboard + mouse, gamepad, touch.
- Deployable static site with deterministic simulation, automated tests, and CI.

## Non-goals (v1)

- Multiplayer, leaderboards, accounts, or server-side persistence.
- Recreating Megabonk's exact art, audio, logos, character names, or copy.
- Mobile-native app packaging.
- Exact frame-perfect parity with every hidden engine quirk; parity is judged against the documented spec and movement test routes.

## Anti-goals

- Ripped or extracted assets, decompiled binaries, or copied source code.
- Copying UI text, names, or visual designs from the original.
- Continuing the old Phase 5 code base.
- Pay-to-win, ads, or IP-infringing monetization.

## Constraints

- TypeScript + Vite + Three.js. No heavy game engine.
- Static deployment target (GitHub Pages / Cloudflare Pages).
- Fixed 60 Hz simulation with seeded deterministic RNG; render interpolation.
- Original assets only: procedural primitives in early phases, original/CC0 glTF and audio later.
- Save/settings in `localStorage`; versioned migrations.
- Desktop-first 60 FPS target; gamepad and touch supported.
- Content values implemented from public documentation (bonk.wiki / megabonk.wiki / community data), not from game binaries.

## Approaches considered

1. **Three.js + custom fixed-step simulation + data-driven TypeScript (picked).** Best control over momentum physics and hordes; light bundle; static deploy; testing the simulation headlessly is easy.
2. **Babylon.js.** Stronger built-in scene tooling, but heavier and no advantage for a small stylized roguelite with a custom character controller.
3. **Godot web export.** Faster editor iteration, but larger downloads, weaker web/mobile perf profile, and awkward CI/testability for a browser-first project.
4. **JavaScript + Three.js (current repo style).** Faster to start, but a large data-driven game needs strict typing; TypeScript is worth the setup cost.

## Original identity (working names, replaceable)

- **Game title:** Hopocalypse
- **Biomes:** Verdant Reach (forest), Sunscar Dunes (desert), Mourning Hollow (graveyard)
- **Bosses:** Rootbound Colossus line, Sun Pharaoh line, Ghost Regent line
- **Currency:** Sparks (run currency), Silver (meta unlocks)
- **Character roster:** 21 original kits mirroring the 21 mechanical archetypes:

| # | Original character | Mechanical archetype |
|---|---|---|
| 1 | Vesper | Starter fire caster; luck passive |
| 2 | Bram | Starter sword knight; armor passive |
| 3 | Gambit | Dice weapon; random stat per level |
| 4 | Rivet | Revolver; crit passive |
| 5 | Mint | Bow; gold-scaling damage |
| 6 | Dread | Corrupted sword; difficulty scaling |
| 7 | Shade | Katana; evasion executes |
| 8 | Bela | Blood magic; lifesteal |
| 9 | Grog | Axe; flat damage |
| 10 | Titan | Aura; flex invulnerability |
| 11 | Kettle | Bone; speed-scaling damage |
| 12 | Astra | Black hole; XP passive |
| 13 | Snowdrop | Frostwalker; freeze scaling |
| 14 | Mire | Poison flask; poison scaling |
| 15 | Halo | Aegis; thorns/low-HP damage |
| 16 | Sly | Executioner; attack speed |
| 17 | Gale | Tornado; airborne/extra jump |
| 18 | Thorn | Sniper rifle; marks and crit damage |
| 19 | Gekko | Returning blade; wall climb |
| 20 | Maro | Scythe; bonus chests |
| 21 | Zipp | Smart daggers; moving lightning charge |

Weapon, tome, item, enemy, and boss names are also original; their mechanics mirror the documented public archetypes.

## Core systems

### Movement

- Third-person camera with terrain/prop collision and look smoothing.
- Heightfield terrain, slopes, water/mud, walls and map boundaries.
- Character controller: run speed, ground/air acceleration, air strafing gain, jump height, extra jumps, coyote time, fall damage, slide, slope acceleration, slide fall-damage immunity, wall-hug damage cancel, wall climb (Gekko), momentum shift (Shade/Gekko).
- Bunny hop: landing jump preserves momentum; mistimed jump loses speed; crouch/slide offers a forgiveness window.

### Stats and damage

- `final = (base + flat) * (1 + sum(additive%)) * product(multiplicative)`.
- Base stats from public v1.0.69 data: HP 100, regen 10, crit chance 1%, crit damage ×1.0, evasion 1%, pickup range 5, jump height 7, all multipliers ×1.0.
- Armor block = `A / (A + 0.75) * 0.999`; evasion dodge = `E / (E + 1) * 0.999`.
- Crits: each full 100% crit chance guarantees a crit, leftover rolls one more; multiplier `(1 + crits / 2)^2`, with 1 crit = ×2; multiplied by crit damage. Boss armor effectiveness reduced (50%, final boss 25%).
- Proc chance = `max * x / (x + k)` where `x = copies * perCopy`; multiplied by weapon proc coefficient.
- Base damage = `8 + character level`.
- XP to next level = `5 + 5.325 * L^1.065`, cap 9999.
- Damage taken minimum 1; shield pool; overheal cap; lifesteal full-100% + leftover.
- Enemy scaling: HP ×4 per minute and damage ×2 per minute during final swarms (tuned per tier).
- Statuses: burn, freeze, poison, stun, mark/execute.

### Content framework

- 29 weapon archetypes: melee sweep, fire trail, chain lightning, exploding fireball, orbiting rocks, bouncing bones, piercing arrows, multi-shot revolver, counter shield, returning boomerang, aura, spinning axes, tether line, sniper, homing rockets, shotgun, mines, smart daggers, tornado, poison flask, frost trail, black hole, katana, blood magic, dice, returning banana-like blade, scythe, corrupted sword, shock dagger.
- Tomes, items, rarity tiers, luck curves, shrines (charge/stat), chests, pots, Moai-like monoliths, secrets and keys.
- Enemies: forest goblin-like, strong, tank, golem, slime, bee, spider; desert mummy, tank, ancient, scorpion, dusty skeleton, armored, tumblebone, wisp, cactus shooter; graveyard ghosts, greater, purple, red, elite variants.
- Stage timelines: Verdant/Sunscar stages 10:00, 9:00, 8:00 with minute-based enemy introductions, swarms, two miniboss slots, final swarm and boss; Mourning Hollow one 16:00 stage with crypt key route and minibosses.
- Meta: Sparks per run (kills, time, bosses, win bonus), Silver unlocks, permanent upgrades, quests, challenges, difficulty tiers, stage unlock conditions.
- Persistence: versioned save with migration, settings, unlocks, best runs.

### Architecture

```
src/
  core/       fixed loop, rng, input, save, settings, event bus
  data/       typed content definitions (characters, weapons, items, tomes, enemies, stages, quests)
  sim/        pure deterministic simulation (movement, combat, stats, procs, spawner, statuses)
  world/      terrain generation, props, lighting, collision queries
  render/     Three.js scene, meshes, animation, VFX, camera
  audio/      WebAudio music/SFX
  ui/         HUD, menus, card picker, shop, settings
  main.ts     boot and wiring
```

Key rules: simulation modules are pure and testable headless; rendering reads simulation state; data definitions contain no behavior.

## Phases

- **Phase 0 — Discovery & spec:** freeze baseline, content matrix, parity checklist, original identity sheet. Exit: design + content matrix approved.
- **Phase 1 — Foundation:** fresh TypeScript/Vite/Three project, fixed loop, RNG, input, save/settings, debug overlay, tests, CI. Exit: boot shell on blank test scene, tests green.
- **Phase 2 — World & movement:** terrain, camera, character controller, movement tech, test gym. Exit: movement routes pass timing/feel checks.
- **Phase 3 — Combat vertical slice:** enemies, weapons, damage pipeline, XP/level-up, one stage + boss, audio hooks. Exit: playable 10-minute Verdant run.
- **Phase 4 — Content systems:** all character/weapon/item/tome framework, procs, rarities, shrines/chests, quests/challenges, meta shop. Exit: all content data-defined and unlockable.
- **Phase 5 — Biomes, enemies, bosses:** full rosters, timers, scaling, multi-phase bosses, secrets. Exit: complete tier run paths.
- **Phase 6 — UX & meta UI:** menus, character/map select, shop, stats, bestiary, settings, controller/touch, save migration. Exit: complete loop with persistence.
- **Phase 7 — Art, audio, polish:** original low-poly models, animations, VFX, music/SFX, accessibility. Exit: no placeholders in core paths.
- **Phase 8 — Balance, QA, performance:** simulation bots, balance passes, perf budgets, bug bash. Exit: parity checklist done, perf targets met.
- **Phase 9 — Deployment:** static build, CI deploy, PWA, versioning, release checklist. Exit: public URL live.

The task-level plan for Phase 1 lives in `docs/superpowers/plans/2026-12-15-phase-1-foundation.md`; the full phase roadmap lives in `docs/superpowers/plans/2026-12-15-hopocalypse-roadmap.md`.
