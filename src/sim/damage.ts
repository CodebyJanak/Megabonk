import type { Rng } from '../core/rng';
import type { StatBlock } from '../data/types';
import type { Vec3 } from '../world/types';
import type { PlayerState } from './player';
import { knockbackEnemy, type EnemyState } from './enemies';
import type { GameEvent } from './events';
import {
  armorReduction,
  critMultiplier,
  damageAfterDefense,
  evasionChance,
  rollCrits,
} from './stats';

export interface DamageContext {
  events: GameEvent[];
  rng: Rng;
  playerLevel: number;
  stats: StatBlock;
  kills: number;
  damageCooldown: number;
  onKill?: (enemy: EnemyState) => void;
}

export interface DamageOptions {
  canCrit?: boolean;
  critChance?: number;
  critDamage?: number;
  knockback?: number;
  from?: Vec3;
}

export function damageEnemy(
  context: DamageContext,
  enemy: EnemyState,
  raw: number,
  options: DamageOptions = {},
): number {
  if (!enemy.active) {
    return 0;
  }

  const crits =
    options.canCrit === false
      ? 0
      : rollCrits(context.rng, options.critChance ?? context.stats.critChance);
  let amount = Math.max(0, raw);
  if (crits > 0) {
    amount *= critMultiplier(crits) * (options.critDamage ?? context.stats.critDamage);
  }
  amount = damageAfterDefense(amount, enemy.armor, enemy.tier === 'boss');
  amount = Math.max(1, amount);

  enemy.health = Math.max(0, enemy.health - amount);
  enemy.hitFlash = 0.12;

  if (options.knockback && options.from) {
    knockbackEnemy(enemy, options.from, options.knockback);
  }

  context.events.push({
    type: 'damage',
    target: 'enemy',
    amount,
    crit: crits > 0,
    position: { ...enemy.position },
    enemyId: enemy.id,
  });

  if (enemy.health <= 0) {
    enemy.active = false;
    context.kills += 1;
    context.events.push({
      type: 'kill',
      position: { ...enemy.position },
      enemyId: enemy.id,
      xp: enemy.xp,
    });
    context.onKill?.(enemy);
  }

  return amount;
}

export function damagePlayer(
  context: DamageContext,
  player: PlayerState,
  raw: number,
): number {
  if (context.damageCooldown > 0) {
    return 0;
  }

  if (context.rng.chance(evasionChance(context.stats.evasion))) {
    context.damageCooldown = 0.5;
    context.events.push({ type: 'dodge', position: { ...player.position } });
    return 0;
  }

  const armor = context.stats.armor;
  const amount = Math.max(1, raw * (1 - armorReduction(armor)));
  player.health = Math.max(0, player.health - amount);
  context.damageCooldown = 0.5;
  context.events.push({
    type: 'damage',
    target: 'player',
    amount,
    crit: false,
    position: { ...player.position },
  });
  return amount;
}
