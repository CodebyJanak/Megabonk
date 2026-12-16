import { describe, expect, it } from 'vitest';
import { baseRng, makeContext, makeEnemy, makePlayer } from './combatTestUtils';
import { createRng } from '../../src/core/rng';
import { damageEnemy, damagePlayer } from '../../src/sim/damage';
import type { Rng } from '../../src/core/rng';

describe('damageEnemy', () => {
  it('applies armor and never drops below one damage', () => {
    const context = makeContext();
    const enemy = makeEnemy({ maxHealth: 500, health: 500, armor: 2 });
    const damage = damageEnemy(context, enemy, 100, { canCrit: false });
    expect(damage).toBeGreaterThan(27);
    expect(damage).toBeLessThan(28);
    expect(enemy.health).toBeCloseTo(500 - damage, 8);
    expect(context.events[0]).toMatchObject({ type: 'damage', target: 'enemy', crit: false });

    const weak = makeEnemy({ maxHealth: 50, health: 50 });
    expect(damageEnemy(context, weak, 0.01, { canCrit: false })).toBe(1);
  });

  it('applies the crit table and crit damage multiplier', () => {
    const context = makeContext({ critChance: 1, critDamage: 1.5 });
    const enemy = makeEnemy({ maxHealth: 100, health: 100 });
    const damage = damageEnemy(context, enemy, 10);
    expect(damage).toBeCloseTo(30, 8);
    expect(context.events[0]).toMatchObject({ type: 'damage', crit: true });
  });

  it('halves boss armor effectiveness', () => {
    const context = makeContext();
    const enemy = makeEnemy({ maxHealth: 500, health: 500, armor: 20, tier: 'boss' });
    const damage = damageEnemy(context, enemy, 100, { canCrit: false });
    expect(damage).toBeCloseTo(7.07, 2);
  });

  it('kills enemies once and reports a kill', () => {
    const context = makeContext();
    const enemy = makeEnemy({ maxHealth: 5, health: 5 });
    const killed: number[] = [];
    context.onKill = (target) => killed.push(target.id);
    damageEnemy(context, enemy, 50, { canCrit: false });
    damageEnemy(context, enemy, 50, { canCrit: false });
    expect(enemy.active).toBe(false);
    expect(context.kills).toBe(1);
    expect(killed).toEqual([enemy.id]);
    expect(context.events.filter((event) => event.type === 'kill')).toHaveLength(1);
  });

  it('applies knockback away from the hit source', () => {
    const context = makeContext();
    const enemy = makeEnemy({ position: { x: 2, y: 0, z: 0 } });
    damageEnemy(context, enemy, 1, { canCrit: false, knockback: 5, from: { x: 0, y: 0, z: 0 } });
    expect(enemy.knockback.x).toBeGreaterThan(0);
  });
});

describe('damagePlayer', () => {
  it('applies armor, sets i-frames, and ignores damage during i-frames', () => {
    const context = makeContext({ armor: 0.75 });
    const player = makePlayer();
    const first = damagePlayer(context, player, 100);
    expect(first).toBeCloseTo(50.05, 8);
    expect(player.health).toBeCloseTo(49.95, 8);
    expect(context.damageCooldown).toBe(0.5);
    expect(damagePlayer(context, player, 100)).toBe(0);
    expect(player.health).toBeCloseTo(49.95, 8);
  });

  it('evades damage when the evasion roll succeeds', () => {
    const context = makeContext({ evasion: 1 });
    context.rng = {
      ...baseRng(),
      chance: () => true,
    } as Rng;
    const player = makePlayer();
    expect(damagePlayer(context, player, 50)).toBe(0);
    expect(player.health).toBe(100);
    expect(context.events[0]).toMatchObject({ type: 'dodge' });
  });

  it('enforces a minimum one damage and leaves health non-negative', () => {
    const context = makeContext();
    const player = makePlayer();
    player.health = 0.5;
    damagePlayer(context, player, 0.01);
    expect(player.health).toBe(0);
  });
});

describe('deterministic damage', () => {
  it('produces the same crit stream for the same seed', () => {
    const first = makeContext({ critChance: 0.5 }, createRng(77));
    const second = makeContext({ critChance: 0.5 }, createRng(77));
    const a = makeEnemy({ maxHealth: 1000, health: 1000 });
    const b = makeEnemy({ maxHealth: 1000, health: 1000 });
    const rollsA = Array.from({ length: 20 }, () => damageEnemy(first, a, 1));
    const rollsB = Array.from({ length: 20 }, () => damageEnemy(second, b, 1));
    expect(rollsA).toEqual(rollsB);
  });
});
