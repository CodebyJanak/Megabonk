import { describe, expect, it } from 'vitest';
import { makeContext, makeEnemy } from './combatTestUtils';
import { applyBurn, applyStun, tickStatuses } from '../../src/sim/status';
import { moveEnemy } from '../../src/sim/enemies';
import { createGymWorld } from '../../src/world/gym';

describe('statuses', () => {
  it('ticks burn damage every half second and expires', () => {
    const context = makeContext();
    const enemy = makeEnemy({ maxHealth: 100, health: 100 });
    applyBurn(enemy, 4, 1);
    expect(enemy.statuses.burnRemaining).toBe(1);
    tickStatuses(context, enemy, 0.5);
    expect(enemy.health).toBe(98);
    tickStatuses(context, enemy, 0.5);
    expect(enemy.health).toBe(96);
    tickStatuses(context, enemy, 0.5);
    expect(enemy.health).toBe(96);
    expect(context.events.filter((event) => event.type === 'damage')).toHaveLength(2);
  });

  it('keeps the strongest burn and refreshes the longest duration', () => {
    const enemy = makeEnemy();
    applyBurn(enemy, 4, 1);
    applyBurn(enemy, 2, 3);
    expect(enemy.statuses.burnDps).toBe(4);
    expect(enemy.statuses.burnRemaining).toBe(3);
    applyBurn(enemy, 6, 0.5);
    expect(enemy.statuses.burnDps).toBe(6);
    expect(enemy.statuses.burnRemaining).toBe(3);
  });

  it('stuns movement and decays hit flash', () => {
    const context = makeContext();
    const world = createGymWorld();
    const enemy = makeEnemy({ position: { x: 0, y: 0, z: 30 } });
    applyStun(enemy, 0.5);
    const before = { ...enemy.position };
    moveEnemy(enemy, { x: 0, y: 0, z: 40 }, [], 0.25, world);
    expect(enemy.position.x).toBe(before.x);
    expect(enemy.position.z).toBe(before.z);
    enemy.hitFlash = 0.2;
    tickStatuses(context, enemy, 0.25);
    expect(enemy.statuses.stunRemaining).toBe(0.25);
    expect(enemy.hitFlash).toBeCloseTo(0, 8);
    tickStatuses(context, enemy, 0.3);
    expect(enemy.statuses.stunRemaining).toBe(0);
  });

  it('credits kills caused by burn', () => {
    const context = makeContext();
    const enemy = makeEnemy({ maxHealth: 3, health: 3 });
    const killed: number[] = [];
    context.onKill = (target) => killed.push(target.id);
    applyBurn(enemy, 10, 1);
    tickStatuses(context, enemy, 0.5);
    expect(enemy.active).toBe(false);
    expect(killed).toEqual([enemy.id]);
  });
});
