import type { WeaponDef, WeaponId } from '../data/types';
import { WEAPONS } from '../data/weapons';
import type { PlayerState } from './player';
import type { World, Vec3 } from '../world/types';
import type { EnemyState } from './enemies';
import type { ProjectileContext } from './projectiles';
import {
  spawnHazard,
  spawnProjectile,
  stepHazards,
  stepProjectiles,
} from './projectiles';
import { damageEnemy } from './damage';
import { applyStun } from './status';
import { procChance, weaponDamage } from './stats';

export { stepHazards, stepProjectiles };
export type { HazardState, ProjectileState } from './projectiles';

export interface WeaponSlot {
  weaponId: WeaponId;
  level: number;
  cooldown: number;
}

export interface WeaponContext extends ProjectileContext {
  weaponSlots: WeaponSlot[];
}

const WEAPON_BY_ID = new Map(WEAPONS.map((weapon) => [weapon.id, weapon]));

function distanceSquared(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

function nearestEnemy(
  context: WeaponContext,
  from: Vec3,
  range: number,
  excluded?: ReadonlySet<number>,
): EnemyState | null {
  let best: EnemyState | null = null;
  let bestDistance = range * range;
  for (const enemy of context.enemies) {
    if (!enemy.active || excluded?.has(enemy.id)) {
      continue;
    }
    const distance = distanceSquared(from, enemy.position);
    if (distance < bestDistance || (distance === bestDistance && best && enemy.id < best.id)) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

function weaponPower(def: WeaponDef, level: number): number {
  return def.power * (1 + 0.25 * Math.max(0, level - 1));
}

function fireMelee(
  context: WeaponContext,
  def: WeaponDef,
  raw: number,
  player: PlayerState,
  target: EnemyState,
): void {
  const aimX = target.position.x - player.position.x;
  const aimZ = target.position.z - player.position.z;
  const aimLength = Math.hypot(aimX, aimZ) || 1;
  const dotThreshold = Math.cos((55 * Math.PI) / 180);

  for (const enemy of context.enemies) {
    if (!enemy.active) {
      continue;
    }
    const dx = enemy.position.x - player.position.x;
    const dz = enemy.position.z - player.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > def.range + enemy.radius) {
      continue;
    }
    const dot = distance > 1e-5 ? (dx * aimX + dz * aimZ) / (distance * aimLength) : 1;
    if (dot >= dotThreshold) {
      damageEnemy(context, enemy, raw, {
        canCrit: true,
        knockback: 3,
        from: player.position,
      });
    }
  }
}

function fireChain(
  context: WeaponContext,
  def: WeaponDef,
  raw: number,
  level: number,
  target: EnemyState,
): void {
  const hit = new Set<number>();
  let current = target;
  for (let jump = 0; jump <= def.chains; jump += 1) {
    if (!current.active || hit.has(current.id)) {
      break;
    }
    hit.add(current.id);
    damageEnemy(context, current, raw * Math.pow(0.85, jump), {
      canCrit: true,
      knockback: 0.5,
      from: current.position,
    });
    if (
      current.active &&
      context.rng.chance(procChance(0.35, level, 1, 2, def.procCoefficient))
    ) {
      applyStun(current, 0.5);
    }
    const next = nearestEnemy(context, current.position, 6, hit);
    if (!next) {
      break;
    }
    current = next;
  }
}

function fireOrbiters(
  context: WeaponContext,
  def: WeaponDef,
  raw: number,
  player: PlayerState,
): void {
  const hit = new Set<number>();
  for (let index = 0; index < Math.max(1, def.count); index += 1) {
    const angle = (index / Math.max(1, def.count)) * Math.PI * 2;
    const orbX = player.position.x + Math.cos(angle) * def.range;
    const orbZ = player.position.z + Math.sin(angle) * def.range;
    for (const enemy of context.enemies) {
      if (!enemy.active || hit.has(enemy.id)) {
        continue;
      }
      const dx = enemy.position.x - orbX;
      const dz = enemy.position.z - orbZ;
      if (dx * dx + dz * dz <= (def.radius + enemy.radius) ** 2) {
        hit.add(enemy.id);
        damageEnemy(context, enemy, raw, {
          canCrit: true,
          knockback: 1.5,
          from: { x: orbX, y: player.position.y, z: orbZ },
        });
      }
    }
  }
}

function fireWeapon(
  context: WeaponContext,
  def: WeaponDef,
  slot: WeaponSlot,
  playerPosition: Vec3,
): boolean {
  const attackSpeed = Math.max(0.1, context.stats.attackSpeed);
  const raw = weaponDamage(context.playerLevel, weaponPower(def, slot.level), context.stats.damage);
  const target = nearestEnemy(context, playerPosition, def.range);

  if (def.behavior === 'orbit') {
    fireOrbiters(context, def, raw, { position: playerPosition } as PlayerState);
    slot.cooldown = def.cooldown / attackSpeed;
    context.events.push({ type: 'fire', position: { ...playerPosition }, weaponId: def.id });
    return true;
  }

  if (def.behavior === 'trail') {
    if (!nearestEnemy(context, playerPosition, def.range * 5)) {
      return false;
    }
    spawnHazard(context, {
      weaponId: def.id,
      level: slot.level,
      position: { x: playerPosition.x, y: playerPosition.y, z: playerPosition.z },
      radius: def.radius,
      damage: raw,
      remaining: def.duration,
      interval: 0.5,
    });
    slot.cooldown = def.cooldown / attackSpeed;
    context.events.push({ type: 'fire', position: { ...playerPosition }, weaponId: def.id });
    return true;
  }

  if (!target) {
    return false;
  }

  const dx = target.position.x - playerPosition.x;
  const dz = target.position.z - playerPosition.z;
  const length = Math.hypot(dx, dz) || 1;

  switch (def.behavior) {
    case 'melee':
      fireMelee(context, def, raw, { position: playerPosition } as PlayerState, target);
      break;
    case 'chain':
      fireChain(context, def, raw, slot.level, target);
      break;
    case 'fireball':
      spawnProjectile(context, {
        kind: 'fireball',
        weaponId: def.id,
        position: { x: playerPosition.x, y: playerPosition.y, z: playerPosition.z },
        velocity: {
          x: (dx / length) * def.projectileSpeed,
          y: 0,
          z: (dz / length) * def.projectileSpeed,
        },
        radius: 0.35,
        damage: raw,
        life: def.range / def.projectileSpeed + 0.5,
        pierceLeft: 0,
        bouncesLeft: 0,
        hostile: false,
      });
      break;
    case 'bounce':
      spawnProjectile(context, {
        kind: 'bounce',
        weaponId: def.id,
        position: { x: playerPosition.x, y: playerPosition.y, z: playerPosition.z },
        velocity: {
          x: (dx / length) * def.projectileSpeed,
          y: 0,
          z: (dz / length) * def.projectileSpeed,
        },
        radius: 0.5,
        damage: raw,
        life: def.range / def.projectileSpeed + 1,
        pierceLeft: 0,
        bouncesLeft: def.bounces,
        hostile: false,
      });
      break;
    case 'pierce':
      spawnProjectile(context, {
        kind: 'pierce',
        weaponId: def.id,
        position: { x: playerPosition.x, y: playerPosition.y, z: playerPosition.z },
        velocity: {
          x: (dx / length) * def.projectileSpeed,
          y: 0,
          z: (dz / length) * def.projectileSpeed,
        },
        radius: def.radius,
        damage: raw,
        life: def.range / def.projectileSpeed + 0.5,
        pierceLeft: def.pierce,
        bouncesLeft: 0,
        hostile: false,
      });
      break;
  }

  slot.cooldown = def.cooldown / attackSpeed;
  context.events.push({ type: 'fire', position: { ...playerPosition }, weaponId: def.id });
  return true;
}

export function stepWeapons(
  context: WeaponContext,
  playerPosition: Vec3,
  dt: number,
  _world: World,
): void {
  for (const slot of context.weaponSlots) {
    slot.cooldown = Math.max(0, slot.cooldown - dt);
    if (slot.cooldown > 0) {
      continue;
    }
    const def = WEAPON_BY_ID.get(slot.weaponId);
    if (!def) {
      continue;
    }
    fireWeapon(context, def, slot, playerPosition);
  }
}
