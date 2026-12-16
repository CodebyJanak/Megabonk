import type { StatBlock } from '../data/types';
import type { EnemyState } from './enemies';
import type { GameEvent } from './events';
import type { Vec3 } from '../world/types';
import { xpToNext } from './stats';

export interface XpGem {
  id: number;
  position: Vec3;
  value: number;
  active: boolean;
}

export interface XpContext {
  gems: XpGem[];
  stats: StatBlock;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  events: GameEvent[];
}

export function addXp(context: XpContext, amount: number): void {
  if (!Number.isFinite(amount) || amount <= 0) {
    return;
  }

  context.xp += amount;
  while (context.xp >= context.xpToNext) {
    context.xp -= context.xpToNext;
    context.level += 1;
    context.pendingLevelUps += 1;
    context.xpToNext = xpToNext(context.level);
    context.events.push({ type: 'levelup', level: context.level });
  }
}

export function spawnGem(context: { gems: XpGem[] }, enemy: EnemyState): void {
  let maxId = 0;
  for (const gem of context.gems) {
    maxId = Math.max(maxId, gem.id);
  }
  context.gems.push({
    id: maxId + 1,
    position: { ...enemy.position },
    value: enemy.xp,
    active: true,
  });
}

export function updateGems(
  context: XpContext,
  playerPosition: Vec3,
  dt: number,
): void {
  const range = Math.max(0, context.stats.pickupRange);
  const rangeSquared = range * range;

  for (let index = context.gems.length - 1; index >= 0; index -= 1) {
    const gem = context.gems[index]!;
    if (!gem.active) {
      context.gems.splice(index, 1);
      continue;
    }

    const dx = playerPosition.x - gem.position.x;
    const dz = playerPosition.z - gem.position.z;
    const distanceSquared = dx * dx + dz * dz;
    if (distanceSquared > rangeSquared) {
      continue;
    }

    const distance = Math.sqrt(distanceSquared);
    if (distance <= 0.8) {
      gem.active = false;
      context.gems.splice(index, 1);
      context.events.push({
        type: 'pickup',
        position: { ...gem.position },
        amount: gem.value,
        level: context.level,
      });
      addXp(context, gem.value);
      continue;
    }

    const step = Math.min(distance - 0.8, 14 * dt);
    gem.position.x += (dx / distance) * step;
    gem.position.z += (dz / distance) * step;
    gem.position.y = playerPosition.y + 0.6;
  }
}
