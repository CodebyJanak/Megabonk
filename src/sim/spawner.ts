import type { EnemyDef } from '../data/types';
import type { Rng } from '../core/rng';
import type { Vec3, World } from '../world/types';
import { EnemyPool, type EnemyState } from './enemies';

export const ACTIVE_ENEMY_CAP = 300;

export interface RingSpawnOptions {
  elite?: boolean;
  minRadius?: number;
  maxRadius?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function spawnAtRing(
  pool: EnemyPool,
  def: EnemyDef,
  center: Vec3,
  rng: Rng,
  world: World,
  options: RingSpawnOptions = {},
): EnemyState | null {
  const angle = rng.range(0, Math.PI * 2);
  const distance = rng.range(options.minRadius ?? 26, options.maxRadius ?? 32);
  const x = clamp(
    center.x + Math.cos(angle) * distance,
    world.bounds.minX + 1,
    world.bounds.maxX - 1,
  );
  const z = clamp(
    center.z + Math.sin(angle) * distance,
    world.bounds.minZ + 1,
    world.bounds.maxZ - 1,
  );
  return pool.spawn(
    def,
    { x, y: world.heightAt(x, z), z },
    { elite: options.elite },
  );
}
