import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { EnemyPool, moveEnemy } from '../../src/sim/enemies';
import { createGymWorld } from '../../src/world/gym';

const brambleling = ENEMIES[0]!;
const runner = ENEMIES[1]!;

describe('EnemyPool', () => {
  it('caps active enemies and does not allocate beyond capacity', () => {
    const pool = new EnemyPool(2);
    expect(pool.spawn(brambleling, { x: 0, y: 0, z: 0 })).not.toBeNull();
    expect(pool.spawn(brambleling, { x: 1, y: 0, z: 0 })).not.toBeNull();
    expect(pool.spawn(brambleling, { x: 2, y: 0, z: 0 })).toBeNull();
    expect(pool.activeCount).toBe(2);
    expect(pool.enemies).toHaveLength(2);
  });

  it('reuses an inactive slot', () => {
    const pool = new EnemyPool(2);
    const first = pool.spawn(brambleling, { x: 0, y: 0, z: 0 })!;
    pool.spawn(brambleling, { x: 1, y: 0, z: 0 });
    first.active = false;
    const reused = pool.spawn(runner, { x: 3, y: 0, z: 0 })!;
    expect(reused).toBe(first);
    expect(pool.enemies).toHaveLength(2);
    expect(pool.activeCount).toBe(2);
    expect(reused.defId).toBe('thornrunner');
  });

  it('applies elite scaling and resets state on reuse', () => {
    const pool = new EnemyPool(1);
    const enemy = pool.spawn(brambleling, { x: 0, y: 0, z: 0 }, { elite: true })!;
    expect(enemy.health).toBe(44);
    expect(enemy.maxHealth).toBe(44);
    expect(enemy.elite).toBe(true);
    expect(enemy.statuses.burnRemaining).toBe(0);
    enemy.active = false;
    const reused = pool.spawn(brambleling, { x: 0, y: 0, z: 0 })!;
    expect(reused.elite).toBe(false);
    expect(reused.health).toBe(22);
  });
});

describe('moveEnemy', () => {
  it('chases the target and follows terrain height', () => {
    const world = createGymWorld();
    const pool = new EnemyPool(2);
    const enemy = pool.spawn(brambleling, { x: 0, y: 0, z: 30 })!;
    moveEnemy(enemy, { x: 0, y: 0, z: 36 }, [], 1 / 60, world);
    expect(enemy.position.z).toBeGreaterThan(30);
    expect(enemy.position.y).toBeCloseTo(world.heightAt(enemy.position.x, enemy.position.z) + 0.25, 5);
  });

  it('separates overlapping enemies', () => {
    const world = createGymWorld();
    const pool = new EnemyPool(2);
    const a = pool.spawn(brambleling, { x: 0, y: 0, z: 20 })!;
    const b = pool.spawn(brambleling, { x: 0.2, y: 0, z: 20 })!;
    const before = Math.abs(a.position.x - b.position.x);
    moveEnemy(a, { x: 0, y: 0, z: 30 }, [b], 1 / 60, world);
    moveEnemy(b, { x: 0, y: 0, z: 30 }, [a], 1 / 60, world);
    expect(Math.abs(a.position.x - b.position.x)).toBeGreaterThan(before);
  });

  it('applies and decays knockback while respecting world bounds', () => {
    const world = createGymWorld();
    const pool = new EnemyPool(1);
    const enemy = pool.spawn(brambleling, { x: world.bounds.minX, y: 0, z: 0 })!;
    enemy.knockback.x = -30;
    moveEnemy(enemy, { x: 0, y: 0, z: 0 }, [], 1 / 60, world);
    expect(enemy.position.x).toBe(world.bounds.minX);
    expect(Math.abs(enemy.knockback.x)).toBeLessThan(30);
  });
});
