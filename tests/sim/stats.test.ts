import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/core/rng';
import {
  BASE_STATS,
  armorReduction,
  computeStats,
  critMultiplier,
  damageAfterDefense,
  evasionChance,
  procChance,
  rollCrits,
  xpToNext,
} from '../../src/sim/stats';

describe('computeStats', () => {
  it('applies flat, additive, and multiplicative brackets in order', () => {
    const result = computeStats(
      { ...BASE_STATS, damage: 1 },
      {
        flat: { damage: 0.5 },
        additive: { damage: 0.2, attackSpeed: 0.3 },
        multiplicative: { damage: 1.5 },
      },
    );
    expect(result.damage).toBeCloseTo(2.7, 10);
    expect(result.attackSpeed).toBeCloseTo(1.3, 10);
    expect(result.maxHealth).toBe(100);
  });

  it('keeps omitted modifiers at their base values', () => {
    expect(computeStats(BASE_STATS, {})).toEqual(BASE_STATS);
  });
});

describe('crit math', () => {
  it('uses the documented crit multipliers including the 1-crit exception', () => {
    expect(critMultiplier(0)).toBe(1);
    expect(critMultiplier(1)).toBe(2);
    expect(critMultiplier(2)).toBe(4);
    expect(critMultiplier(3)).toBeCloseTo(6.25, 10);
    expect(critMultiplier(4)).toBe(9);
  });

  it('guarantees full crit chance and rolls the remainder once', () => {
    expect(rollCrits(createRng(1), 0)).toBe(0);
    expect(rollCrits(createRng(1), 1)).toBe(1);
    expect(rollCrits(createRng(1), 2)).toBe(2);
    expect(rollCrits(createRng(1), 2.25)).toBeGreaterThanOrEqual(2);
    expect(rollCrits(createRng(1), 2.25)).toBeLessThanOrEqual(3);
  });
});

describe('defenses', () => {
  it('converts armor and evasion into diminishing-return chances', () => {
    expect(armorReduction(0)).toBe(0);
    expect(armorReduction(0.75)).toBeCloseTo(0.4995, 10);
    expect(evasionChance(1)).toBeCloseTo(0.4995, 10);
  });

  it('applies armor with half effectiveness against bosses and enforces minimum 1', () => {
    expect(damageAfterDefense(100, 0.75, false)).toBeCloseTo(50.05, 10);
    expect(damageAfterDefense(100, 0.75, true)).toBeCloseTo(66.7, 10);
    expect(damageAfterDefense(0.1, 100, false)).toBe(1);
  });
});

describe('proc chance', () => {
  it('uses diminishing returns over copies and coefficient-scaled uses', () => {
    expect(procChance(0.5, 2, 0.1, 0.5)).toBeCloseTo(0.142857142857, 10);
    expect(procChance(0.5, 0, 0.1, 0.5)).toBe(0);
    expect(procChance(0.5, 2, 0.1, 0.5, 0.5)).toBeCloseTo(0.0714285714285, 10);
  });
});

describe('xpToNext', () => {
  it('matches the documented curve and caps at 9999', () => {
    expect(xpToNext(1)).toBeCloseTo(10.325, 10);
    expect(xpToNext(10)).toBeCloseTo(5 + 5.325 * Math.pow(10, 1.065), 10);
    expect(xpToNext(100000)).toBe(9999);
  });
});
