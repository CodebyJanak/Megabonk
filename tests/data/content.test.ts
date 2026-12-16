import { describe, expect, it } from 'vitest';
import {
  ENEMIES,
  PASSIVES,
  STAGE_VERDANT_T1,
  VESPER,
  WEAPONS,
} from '../../src/data';
import { CARD_LIBRARY } from '../../src/data/cards';

describe('Phase 3 content', () => {
  it('defines seven weapons with unique ids and positive tuning', () => {
    expect(WEAPONS).toHaveLength(7);
    expect(new Set(WEAPONS.map((weapon) => weapon.id)).size).toBe(7);
    for (const weapon of WEAPONS) {
      expect(weapon.power).toBeGreaterThan(0);
      expect(weapon.cooldown).toBeGreaterThan(0);
      expect(weapon.maxLevel).toBe(3);
    }
  });

  it('defines eight passives with unique ids and five stacks each', () => {
    expect(PASSIVES).toHaveLength(8);
    expect(new Set(PASSIVES.map((passive) => passive.id)).size).toBe(8);
    for (const passive of PASSIVES) {
      expect(passive.maxStacks).toBe(5);
      expect(passive.amount).toBeGreaterThan(0);
    }
  });

  it('defines four standard enemies, two minibosses, and one final boss', () => {
    expect(ENEMIES).toHaveLength(6);
    expect(new Set(ENEMIES.map((enemy) => enemy.id)).size).toBe(6);
    expect(ENEMIES.filter((enemy) => enemy.tier === 'standard')).toHaveLength(4);
    expect(ENEMIES.filter((enemy) => enemy.tier === 'miniboss')).toHaveLength(1);
    expect(ENEMIES.filter((enemy) => enemy.tier === 'boss')).toHaveLength(1);
  });

  it('gives Vesper the Cinderbolt starter and four available slots', () => {
    expect(VESPER.id).toBe('vesper');
    expect(VESPER.startingWeapon).toBe('cinderbolt');
    expect(VESPER.weaponSlots).toBe(4);
  });

  it('schedules two minibosses and the boss in a ten-minute stage', () => {
    expect(STAGE_VERDANT_T1.duration).toBe(600);
    const scripted = STAGE_VERDANT_T1.events;
    expect(scripted.map((event) => [event.at, event.type])).toEqual([
      [270, 'miniboss'],
      [420, 'miniboss'],
      [600, 'boss'],
    ]);
  });

  it('builds weapon and passive cards for every upgrade path', () => {
    expect(CARD_LIBRARY.filter((card) => card.kind === 'weapon')).toHaveLength(21);
    expect(CARD_LIBRARY.filter((card) => card.kind === 'passive')).toHaveLength(40);
  });
});
