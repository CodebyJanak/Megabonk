import { ENEMIES } from '../data/enemies';
import type { EnemyDef } from '../data/types';
import type { PlayerState } from './player';
import type { ProjectileContext } from './projectiles';
import { spawnProjectile } from './projectiles';
import { damagePlayer } from './damage';
import type { EnemyPool, EnemyState } from './enemies';

export type BossAction = 'slam' | 'volley' | 'summon';

export interface BossState {
  bossId: number;
  action: BossAction | null;
  telegraph: number;
  telegraphDuration: number;
  slamCooldown: number;
  volleyCooldown: number;
  summonCooldown: number;
  enraged: boolean;
}

export interface BossContext extends ProjectileContext {
  enemyPool: EnemyPool;
}

const BRAMBLELING = ENEMIES.find((enemy) => enemy.id === 'brambleling') as EnemyDef;

export function createBossState(bossId: number): BossState {
  return {
    bossId,
    action: null,
    telegraph: 0,
    telegraphDuration: 0,
    slamCooldown: 2,
    volleyCooldown: 4,
    summonCooldown: 6,
    enraged: false,
  };
}

function enrage(context: BossContext, state: BossState, boss: EnemyState): void {
  if (state.enraged || boss.health > boss.maxHealth * 0.5) {
    return;
  }
  state.enraged = true;
  boss.enraged = true;
  context.events.push({ type: 'cue', cue: 'boss', position: { ...boss.position } });
}

function nextAction(state: BossState): BossAction | null {
  if (state.slamCooldown <= 0) {
    return 'slam';
  }
  if (state.volleyCooldown <= 0) {
    return 'volley';
  }
  if (state.summonCooldown <= 0) {
    return 'summon';
  }
  return null;
}

function executeSlam(
  context: BossContext,
  state: BossState,
  boss: EnemyState,
  player: PlayerState,
): void {
  const dx = player.position.x - boss.position.x;
  const dz = player.position.z - boss.position.z;
  if (Math.hypot(dx, dz) <= boss.radius + 2.5) {
    damagePlayer(context, player, state.enraged ? 40 : 30);
    context.events.push({ type: 'cue', cue: 'hit', position: { ...boss.position } });
  }
  state.slamCooldown = state.enraged ? 2.6 : 4;
}

function executeVolley(context: BossContext, state: BossState, boss: EnemyState): void {
  const count = state.enraged ? 16 : 12;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    spawnProjectile(context, {
      kind: 'enemy',
      weaponId: null,
      position: { x: boss.position.x, y: boss.position.y, z: boss.position.z },
      velocity: {
        x: Math.cos(angle) * 8,
        y: 0,
        z: Math.sin(angle) * 8,
      },
      radius: 0.4,
      damage: state.enraged ? 10 : 8,
      life: 3,
      pierceLeft: 0,
      bouncesLeft: 0,
      hostile: true,
    });
  }
  state.volleyCooldown = state.enraged ? 3.2 : 5;
}

function executeSummon(context: BossContext, state: BossState, boss: EnemyState): void {
  const count = state.enraged ? 6 : 4;
  for (let index = 0; index < count; index += 1) {
    if (context.enemyPool.activeCount >= 300) {
      break;
    }
    const angle = (index / count) * Math.PI * 2;
    context.enemyPool.spawn(BRAMBLELING, {
      x: boss.position.x + Math.cos(angle) * 3,
      y: boss.position.y,
      z: boss.position.z + Math.sin(angle) * 3,
    });
  }
  state.summonCooldown = state.enraged ? 7 : 10;
}

function executeAction(
  context: BossContext,
  state: BossState,
  boss: EnemyState,
  player: PlayerState,
): void {
  switch (state.action) {
    case 'slam':
      executeSlam(context, state, boss, player);
      break;
    case 'volley':
      executeVolley(context, state, boss);
      break;
    case 'summon':
      executeSummon(context, state, boss);
      break;
    default:
      break;
  }
  boss.telegraphTimer = 0;
}

export function stepBoss(
  context: BossContext,
  state: BossState,
  boss: EnemyState,
  player: PlayerState,
  dt: number,
): void {
  if (!boss.active || boss.id !== state.bossId || dt < 0) {
    return;
  }

  enrage(context, state, boss);
  state.slamCooldown = Math.max(0, state.slamCooldown - dt);
  state.volleyCooldown = Math.max(0, state.volleyCooldown - dt);
  state.summonCooldown = Math.max(0, state.summonCooldown - dt);

  if (state.action) {
    state.telegraph = Math.max(0, state.telegraph - dt);
    boss.telegraphTimer = state.telegraph;
    if (state.telegraph <= 0) {
      executeAction(context, state, boss, player);
      state.action = null;
      state.telegraphDuration = 0;
    }
    return;
  }

  const action = nextAction(state);
  if (!action) {
    return;
  }

  const multiplier = state.enraged ? 0.7 : 1;
  state.action = action;
  state.telegraphDuration =
    (action === 'slam' ? 0.8 : action === 'volley' ? 0.6 : 0.9) * multiplier;
  state.telegraph = state.telegraphDuration;
  boss.telegraphTimer = state.telegraph;
}
