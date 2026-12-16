import type { DamageContext } from './damage';
import { damageEnemy } from './damage';
import type { EnemyState } from './enemies';

const BURN_TICK = 0.5;

export function applyBurn(enemy: EnemyState, dps: number, duration: number): void {
  if (dps >= enemy.statuses.burnDps) {
    enemy.statuses.burnDps = dps;
  }
  enemy.statuses.burnRemaining = Math.max(enemy.statuses.burnRemaining, duration);
}

export function applyStun(enemy: EnemyState, duration: number): void {
  enemy.statuses.stunRemaining = Math.max(enemy.statuses.stunRemaining, duration);
}

export function tickStatuses(
  context: DamageContext,
  enemy: EnemyState,
  dt: number,
): void {
  if (!enemy.active) {
    return;
  }

  enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
  enemy.statuses.stunRemaining = Math.max(0, enemy.statuses.stunRemaining - dt);

  if (enemy.statuses.burnRemaining <= 0) {
    enemy.statuses.burnTick = 0;
    return;
  }

  enemy.statuses.burnRemaining = Math.max(0, enemy.statuses.burnRemaining - dt);
  enemy.statuses.burnTick += dt;

  while (enemy.statuses.burnTick >= BURN_TICK && enemy.active) {
    enemy.statuses.burnTick -= BURN_TICK;
    damageEnemy(context, enemy, enemy.statuses.burnDps * BURN_TICK, {
      canCrit: false,
    });
  }
}
