import type { StageDef } from '../data/types';
import { ENEMIES } from '../data/enemies';
import type { Rng } from '../core/rng';
import type { Vec3, World } from '../world/types';
import type { EnemyPool, EnemyState } from './enemies';
import type { GameEvent } from './events';
import { ACTIVE_ENEMY_CAP, spawnAtRing } from './spawner';

export interface DirectorState {
  stage: StageDef;
  elapsed: number;
  timers: number[];
  nextEventIndex: number;
  bossSpawned: boolean;
  bossId: number | null;
}

export interface DirectorContext {
  enemyPool: EnemyPool;
  events: GameEvent[];
  rng: Rng;
}

const ENEMY_BY_ID = new Map(ENEMIES.map((enemy) => [enemy.id, enemy]));

export function createDirector(stage: StageDef): DirectorState {
  return {
    stage,
    elapsed: 0,
    timers: stage.spawnRules.map(() => 0),
    nextEventIndex: 0,
    bossSpawned: false,
    bossId: null,
  };
}

function spawnWave(
  state: DirectorState,
  context: DirectorContext,
  playerPosition: Vec3,
  dt: number,
  world: World,
): void {
  for (let index = 0; index < state.stage.spawnRules.length; index += 1) {
    const rule = state.stage.spawnRules[index]!;
    if (state.elapsed < rule.start || state.elapsed >= rule.end) {
      continue;
    }

    let timer = (state.timers[index] ?? 0) - dt;
    while (timer <= 0 && state.elapsed < rule.end) {
      timer += rule.interval;
      if (context.enemyPool.activeCount >= ACTIVE_ENEMY_CAP) {
        continue;
      }
      const def = ENEMY_BY_ID.get(rule.enemy);
      if (!def) {
        break;
      }
      const elite =
        state.elapsed >= state.stage.eliteAfter &&
        context.rng.chance(state.stage.eliteChance);
      let spawned = 0;
      for (let count = 0; count < rule.batch; count += 1) {
        if (context.enemyPool.activeCount >= ACTIVE_ENEMY_CAP) {
          break;
        }
        if (!spawnAtRing(context.enemyPool, def, playerPosition, context.rng, world, { elite })) {
          break;
        }
        spawned += 1;
      }
      if (spawned === 0) {
        break;
      }
    }
    state.timers[index] = timer;
  }
}

function spawnEvents(
  state: DirectorState,
  context: DirectorContext,
  playerPosition: Vec3,
  world: World,
): EnemyState | null {
  while (state.nextEventIndex < state.stage.events.length) {
    const event = state.stage.events[state.nextEventIndex]!;
    if (state.elapsed + 1e-9 < event.at) {
      break;
    }

    const def = ENEMY_BY_ID.get(event.enemy);
    if (!def) {
      state.nextEventIndex += 1;
      continue;
    }

    const elite = false;
    const enemy = spawnAtRing(context.enemyPool, def, playerPosition, context.rng, world, {
      elite,
      minRadius: event.type === 'boss' ? 10 : 14,
      maxRadius: event.type === 'boss' ? 14 : 18,
    });
    if (!enemy) {
      break;
    }

    state.nextEventIndex += 1;
    context.events.push({ type: 'cue', cue: 'boss', position: { ...enemy.position } });

    if (event.type === 'boss') {
      state.bossSpawned = true;
      state.bossId = enemy.id;
      context.events.push({
        type: 'boss',
        name: def.name,
        position: { ...enemy.position },
      });
      return enemy;
    }
  }
  return null;
}

export function stepDirector(
  state: DirectorState,
  context: DirectorContext,
  playerPosition: Vec3,
  dt: number,
  world: World,
): EnemyState | null {
  if (dt < 0) {
    return null;
  }

  state.elapsed += dt;
  spawnWave(state, context, playerPosition, dt, world);
  return spawnEvents(state, context, playerPosition, world);
}
