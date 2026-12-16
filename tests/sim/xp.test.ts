import { describe, expect, it } from 'vitest';
import { BASE_STATS } from '../../src/data/stats';
import type { StatBlock } from '../../src/data/types';
import { makeEnemy, makePlayer } from './combatTestUtils';
import type { GameEvent } from '../../src/sim/events';
import {
  addXp,
  spawnGem,
  updateGems,
  type XpContext,
  type XpGem,
} from '../../src/sim/xp';

function makeXpContext(overrides: Partial<XpContext> = {}): XpContext {
  return {
    gems: [] as XpGem[],
    stats: { ...BASE_STATS } as StatBlock,
    level: 1,
    xp: 0,
    xpToNext: 10.325,
    pendingLevelUps: 0,
    events: [] as GameEvent[],
    ...overrides,
  };
}

describe('addXp', () => {
  it('levels up when the threshold is reached', () => {
    const context = makeXpContext();
    addXp(context, 10.325);
    expect(context.level).toBe(2);
    expect(context.xp).toBe(0);
    expect(context.pendingLevelUps).toBe(1);
    expect(context.xpToNext).toBeCloseTo(5 + 5.325 * Math.pow(2, 1.065), 10);
    expect(context.events[0]).toEqual({ type: 'levelup', level: 2 });
  });

  it('supports multiple levels from one large gain', () => {
    const context = makeXpContext();
    addXp(context, 1000);
    expect(context.level).toBeGreaterThan(3);
    expect(context.pendingLevelUps).toBe(context.level - 1);
    expect(context.xp).toBeLessThan(context.xpToNext);
  });
});

describe('gems', () => {
  it('collects a gem inside pickup range and grants XP', () => {
    const context = makeXpContext();
    const gem: XpGem = { id: 1, position: { x: 0, y: 0, z: 4 }, value: 3, active: true };
    context.gems.push(gem);
    updateGems(context, { x: 0, y: 0, z: 0 }, 1 / 60);
    for (let i = 0; i < 40; i += 1) {
      updateGems(context, { x: 0, y: 0, z: 0 }, 1 / 60);
    }
    expect(context.gems).toHaveLength(0);
    expect(context.xp).toBeGreaterThan(0);
    expect(context.events.some((event) => event.type === 'pickup')).toBe(true);
  });

  it('leaves distant gems in place', () => {
    const context = makeXpContext();
    context.gems.push({ id: 1, position: { x: 0, y: 0, z: 12 }, value: 3, active: true });
    updateGems(context, { x: 0, y: 0, z: 0 }, 1 / 60);
    expect(context.gems).toHaveLength(1);
    expect(context.gems[0]!.position.z).toBe(12);
  });

  it('spawns a gem from a killed enemy', () => {
    const context = makeXpContext();
    const enemy = makeEnemy({ position: { x: 2, y: 0, z: 3 } });
    spawnGem(context, enemy);
    expect(context.gems).toHaveLength(1);
    expect(context.gems[0]!.value).toBe(enemy.xp);
    expect(context.gems[0]!.position).toEqual(enemy.position);
  });
});

describe('player pickup range', () => {
  it('uses the stat pickup range', () => {
    const context = makeXpContext({ stats: { ...BASE_STATS, pickupRange: 1 } });
    const player = makePlayer();
    context.gems.push({ id: 1, position: { x: 0, y: 0, z: 4 }, value: 1, active: true });
    updateGems(context, player.position, 1);
    expect(context.gems).toHaveLength(1);
    expect(context.gems[0]!.position.z).toBe(4);
  });
});
