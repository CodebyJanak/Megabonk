import type { WeaponId } from '../data/types';
import { WEAPONS } from '../data/weapons';
import type { PlayerState } from './player';
import type { World, Vec3 } from '../world/types';
import type { EnemyState } from './enemies';
import type { DamageContext } from './damage';
import { damageEnemy, damagePlayer } from './damage';
import { applyBurn } from './status';
import { procChance } from './stats';
import { SpatialHash } from './spatialHash';

export type ProjectileKind = 'fireball' | 'bounce' | 'pierce' | 'enemy';

export interface ProjectileState {
  id: number;
  active: boolean;
  kind: ProjectileKind;
  weaponId: WeaponId | null;
  position: Vec3;
  velocity: Vec3;
  radius: number;
  damage: number;
  life: number;
  pierceLeft: number;
  bouncesLeft: number;
  hitIds: number[];
  hostile: boolean;
}

export interface HazardState {
  id: number;
  active: boolean;
  weaponId: WeaponId;
  level: number;
  position: Vec3;
  radius: number;
  damage: number;
  remaining: number;
  interval: number;
  tickTimer: number;
}

export interface ProjectileContext extends DamageContext {
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  hazards: HazardState[];
}

const WEAPON_BY_ID = new Map(WEAPONS.map((weapon) => [weapon.id, weapon]));

function nextId(items: readonly { id: number }[]): number {
  let max = 0;
  for (const item of items) {
    max = Math.max(max, item.id);
  }
  return max + 1;
}

export function spawnProjectile(
  context: ProjectileContext,
  config: Omit<ProjectileState, 'id' | 'active' | 'hitIds'>,
): ProjectileState {
  const projectile: ProjectileState = {
    ...config,
    id: nextId(context.projectiles),
    active: true,
    hitIds: [],
  };
  context.projectiles.push(projectile);
  return projectile;
}

export function spawnHazard(
  context: ProjectileContext,
  config: Omit<HazardState, 'id' | 'active' | 'tickTimer'>,
): HazardState {
  const hazard: HazardState = {
    ...config,
    id: nextId(context.hazards),
    active: true,
    tickTimer: 0,
  };
  context.hazards.push(hazard);
  return hazard;
}

function distanceSquared(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

function buildHash(context: ProjectileContext): SpatialHash<EnemyState> {
  const hash = new SpatialHash<EnemyState>(8);
  for (const enemy of context.enemies) {
    if (enemy.active) {
      hash.insert(enemy, enemy.position.x, enemy.position.z);
    }
  }
  return hash;
}

function explodeFireball(
  context: ProjectileContext,
  projectile: ProjectileState,
  hash: SpatialHash<EnemyState>,
): void {
  const weapon = projectile.weaponId ? WEAPON_BY_ID.get(projectile.weaponId) : undefined;
  const radius = weapon?.radius ?? 2.4;
  const targets = hash.queryCircle(projectile.position.x, projectile.position.z, radius + 2);
  for (const enemy of targets) {
    if (!enemy.active) {
      continue;
    }
    if (distanceSquared(enemy.position, projectile.position) > (radius + enemy.radius) ** 2) {
      continue;
    }
    damageEnemy(context, enemy, projectile.damage, {
      canCrit: true,
      knockback: 2,
      from: projectile.position,
    });
    if (
      enemy.active &&
      context.rng.chance(procChance(0.4, 1, 1, 2, weapon?.procCoefficient ?? 0.7))
    ) {
      applyBurn(enemy, 4, 3);
    }
  }
}

function nearestBounceTarget(
  projectile: ProjectileState,
  hash: SpatialHash<EnemyState>,
): EnemyState | null {
  const candidates = hash.queryCircle(projectile.position.x, projectile.position.z, 8);
  let best: EnemyState | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const enemy of candidates) {
    if (!enemy.active || projectile.hitIds.includes(enemy.id)) {
      continue;
    }
    const distance = distanceSquared(projectile.position, enemy.position);
    if (distance < bestDistance || (distance === bestDistance && best && enemy.id < best.id)) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
}

export function stepProjectiles(
  context: ProjectileContext,
  player: PlayerState,
  dt: number,
  world: World,
): void {
  if (dt <= 0) {
    return;
  }
  const hash = buildHash(context);

  for (let index = context.projectiles.length - 1; index >= 0; index -= 1) {
    const projectile = context.projectiles[index]!;
    if (!projectile.active) {
      context.projectiles.splice(index, 1);
      continue;
    }

    projectile.position.x += projectile.velocity.x * dt;
    projectile.position.z += projectile.velocity.z * dt;
    projectile.position.y =
      world.heightAt(projectile.position.x, projectile.position.z) + 0.45;
    projectile.life -= dt;

    if (projectile.hostile) {
      if (distanceSquared(projectile.position, player.position) <= 0.85 ** 2) {
        damagePlayer(context, player, projectile.damage);
        context.projectiles.splice(index, 1);
        continue;
      }
      if (projectile.life <= 0) {
        context.projectiles.splice(index, 1);
      }
      continue;
    }

    const nearby = hash.queryCircle(
      projectile.position.x,
      projectile.position.z,
      projectile.radius + 2,
    );
    const hit = nearby.find(
      (enemy) =>
        enemy.active &&
        !projectile.hitIds.includes(enemy.id) &&
        distanceSquared(enemy.position, projectile.position) <=
          (projectile.radius + enemy.radius) ** 2,
    );

    if (projectile.kind === 'fireball' && (hit || projectile.life <= 0)) {
      explodeFireball(context, projectile, hash);
      context.projectiles.splice(index, 1);
      continue;
    }

    if (hit) {
      projectile.hitIds.push(hit.id);
      damageEnemy(context, hit, projectile.damage, {
        canCrit: true,
        knockback: projectile.kind === 'bounce' ? 2 : 0.5,
        from: projectile.position,
      });

      if (projectile.kind === 'pierce') {
        projectile.pierceLeft -= 1;
        if (projectile.pierceLeft < 0) {
          context.projectiles.splice(index, 1);
          continue;
        }
      } else if (projectile.kind === 'bounce') {
        projectile.bouncesLeft -= 1;
        if (projectile.bouncesLeft <= 0) {
          context.projectiles.splice(index, 1);
          continue;
        }
        const next = nearestBounceTarget(projectile, hash);
        if (!next) {
          context.projectiles.splice(index, 1);
          continue;
        }
        const dx = next.position.x - projectile.position.x;
        const dz = next.position.z - projectile.position.z;
        const length = Math.hypot(dx, dz) || 1;
        const speed = Math.hypot(projectile.velocity.x, projectile.velocity.z) || 1;
        projectile.velocity.x = (dx / length) * speed;
        projectile.velocity.z = (dz / length) * speed;
      }
    }

    if (projectile.life <= 0) {
      context.projectiles.splice(index, 1);
    }
  }
}

export function stepHazards(context: ProjectileContext, dt: number, _world: World): void {
  if (dt <= 0) {
    return;
  }

  for (let index = context.hazards.length - 1; index >= 0; index -= 1) {
    const hazard = context.hazards[index]!;
    if (!hazard.active) {
      context.hazards.splice(index, 1);
      continue;
    }

    hazard.remaining -= dt;
    hazard.tickTimer += dt;
    while (hazard.tickTimer >= hazard.interval) {
      hazard.tickTimer -= hazard.interval;
      for (const enemy of context.enemies) {
        if (!enemy.active) {
          continue;
        }
        if (distanceSquared(enemy.position, hazard.position) <= (hazard.radius + enemy.radius) ** 2) {
          damageEnemy(context, enemy, hazard.damage, {
            canCrit: true,
            knockback: 0.5,
            from: hazard.position,
          });
          if (enemy.active) {
            applyBurn(enemy, 3, 2);
          }
        }
      }
    }

    if (hazard.remaining <= 0) {
      context.hazards.splice(index, 1);
    }
  }
}
