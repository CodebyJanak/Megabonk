import { describe, expect, it } from 'vitest';
import { makeEnemy, makePlayer } from './combatTestUtils';
import { stepEnemyAction } from '../../src/sim/enemies';

describe('stepEnemyAction', () => {
  it('deals contact damage inside the combined radius', () => {
    const enemy = makeEnemy({ position: { x: 0, y: 0, z: 0 } });
    const player = makePlayer({ x: 0, z: 0.5 });
    const hits: number[] = [];
    stepEnemyAction(enemy, player.position, 1 / 60, {
      damagePlayer: (amount) => hits.push(amount),
      fireProjectile: () => undefined,
    });
    expect(hits).toEqual([enemy.contactDamage]);
  });

  it('does not deal contact damage outside range', () => {
    const enemy = makeEnemy({ position: { x: 0, y: 0, z: 0 } });
    const player = makePlayer({ x: 0, z: 10 });
    const hits: number[] = [];
    stepEnemyAction(enemy, player.position, 1 / 60, {
      damagePlayer: (amount) => hits.push(amount),
      fireProjectile: () => undefined,
    });
    expect(hits).toEqual([]);
  });

  it('fires one ranged projectile per cooldown', () => {
    const enemy = makeEnemy({ ranged: true, position: { x: 0, y: 0, z: 10 } });
    const player = makePlayer({ x: 0, z: 0 });
    const shots: Array<{ x: number; z: number }> = [];
    const sink = {
      damagePlayer: () => undefined,
      fireProjectile: (_enemy: unknown, direction: { x: number; y: number; z: number }) =>
        shots.push({ x: direction.x, z: direction.z }),
    };
    stepEnemyAction(enemy, player.position, 1 / 60, sink);
    expect(shots).toHaveLength(1);
    expect(shots[0]!.z).toBeLessThan(0);
    stepEnemyAction(enemy, player.position, 1 / 60, sink);
    expect(shots).toHaveLength(1);
    stepEnemyAction(enemy, player.position, 2.3, sink);
    expect(shots).toHaveLength(2);
  });
});
