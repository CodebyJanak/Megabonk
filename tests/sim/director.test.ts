import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import type { StageDef } from '../../src/data/types';
import { createRng } from '../../src/core/rng';
import { EnemyPool } from '../../src/sim/enemies';
import type { GameEvent } from '../../src/sim/events';
import { createDirector, stepDirector } from '../../src/sim/director';
import { createGymWorld } from '../../src/world/gym';

const world = createGymWorld();

function makeStage(overrides: Partial<StageDef> = {}): StageDef {
  return {
    id: 'test-stage',
    name: 'Test Stage',
    duration: 600,
    eliteAfter: 390,
    eliteChance: 0.05,
    spawnRules: [],
    events: [],
    ...overrides,
  };
}

function makeContext(seed = 1) {
  const pool = new EnemyPool();
  return {
    context: {
      enemyPool: pool,
      events: [] as GameEvent[],
      rng: createRng(seed),
    },
    pool,
  };
}

describe('director timeline', () => {
  it('spawns the two minibosses and the boss at their scheduled times', () => {
    const stage = makeStage({
      events: [
        { at: 270, type: 'miniboss', enemy: 'hollow-warden', label: 'Warden one' },
        { at: 420, type: 'miniboss', enemy: 'hollow-warden', label: 'Warden two' },
        { at: 600, type: 'boss', enemy: 'rootbound-colossus', label: 'Colossus' },
      ],
    });
    const director = createDirector(stage);
    const { context, pool } = makeContext();

    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 270.1, world);
    expect(pool.activeCount).toBe(1);
    expect(pool.enemies[0]!.tier).toBe('miniboss');

    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 150, world);
    expect(pool.activeCount).toBe(2);

    const boss = stepDirector(director, context, { x: 0, y: 0, z: 0 }, 180, world);
    expect(boss).not.toBeNull();
    expect(boss!.tier).toBe('boss');
    expect(director.bossSpawned).toBe(true);
    expect(context.events.some((event) => event.type === 'boss')).toBe(true);
  });

  it('does not spawn the boss twice', () => {
    const director = createDirector(
      makeStage({
        events: [{ at: 600, type: 'boss', enemy: 'rootbound-colossus', label: 'Colossus' }],
      }),
    );
    const { context, pool } = makeContext();
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 601, world);
    const bossCount = pool.enemies.filter((enemy) => enemy.tier === 'boss').length;
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 10, world);
    expect(pool.enemies.filter((enemy) => enemy.tier === 'boss').length).toBe(bossCount);
  });

  it('emits one boss event even when a step crosses several events', () => {
    const director = createDirector(
      makeStage({
        events: [
          { at: 270, type: 'miniboss', enemy: 'hollow-warden', label: 'Warden' },
          { at: 600, type: 'boss', enemy: 'rootbound-colossus', label: 'Colossus' },
        ],
      }),
    );
    const { context } = makeContext();
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 610, world);
    expect(context.events.filter((event) => event.type === 'boss')).toHaveLength(1);
  });
});

describe('director waves', () => {
  it('spawns batches from active rules and respects elite gating', () => {
    const early = createDirector(
      makeStage({
        eliteAfter: 390,
        eliteChance: 1,
        spawnRules: [
          { enemy: 'brambleling', start: 0, end: 600, interval: 1, batch: 5 },
        ],
      }),
    );
    const { context, pool } = makeContext();
    stepDirector(early, context, { x: 0, y: 0, z: 0 }, 1 / 60, world);
    expect(pool.activeCount).toBe(5);
    expect(pool.enemies.every((enemy) => !enemy.elite)).toBe(true);
  });

  it('marks waves elite after the gate', () => {
    const director = createDirector(
      makeStage({
        eliteAfter: 0,
        eliteChance: 1,
        spawnRules: [
          { enemy: 'brambleling', start: 0, end: 600, interval: 1, batch: 2 },
        ],
      }),
    );
    const { context, pool } = makeContext();
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 1 / 60, world);
    expect(pool.activeCount).toBe(2);
    expect(pool.enemies.every((enemy) => enemy.elite)).toBe(true);
  });

  it('never exceeds the 300 active enemy cap', () => {
    const director = createDirector(
      makeStage({
        spawnRules: [
          { enemy: 'brambleling', start: 0, end: 600, interval: 0.5, batch: 50 },
        ],
      }),
    );
    const { context, pool } = makeContext();
    const brambleling = ENEMIES.find((enemy) => enemy.id === 'brambleling')!;
    for (let index = 0; index < 300; index += 1) {
      pool.spawn(brambleling, { x: index, y: 0, z: 0 });
    }
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 5, world);
    expect(pool.activeCount).toBe(300);
  });

  it('spawns waves on their interval', () => {
    const director = createDirector(
      makeStage({
        spawnRules: [
          { enemy: 'brambleling', start: 0, end: 600, interval: 1.5, batch: 5 },
        ],
      }),
    );
    const { context, pool } = makeContext();
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 0.01, world);
    expect(pool.activeCount).toBe(5);
    stepDirector(director, context, { x: 0, y: 0, z: 0 }, 1.6, world);
    expect(pool.activeCount).toBe(10);
  });
});
