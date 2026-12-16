import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { createRun, restartRun, stepRun } from '../../src/sim/run';
import { damageEnemy } from '../../src/sim/damage';
import { createGymWorld } from '../../src/world/gym';
import { makePlayer } from './combatTestUtils';

const world = createGymWorld();

describe('run lifecycle', () => {
  it('starts with Vesper, Cinderbolt, four slots, and full health', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    expect(run.phase).toBe('playing');
    expect(run.level).toBe(1);
    expect(run.weaponSlots[0]).toMatchObject({ weaponId: 'cinderbolt', level: 1 });
    expect(run.weaponSlots).toHaveLength(1);
    expect(player.health).toBe(player.maxHealth);
    expect(run.stats.maxHealth).toBe(100);
  });

  it('spawns an XP gem when an enemy dies', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    const enemy = run.enemyPool.spawn(ENEMIES[0]!, { x: 0, y: 0, z: 4 })!;
    damageEnemy(run, enemy, 1000, { canCrit: false });
    expect(run.kills).toBe(1);
    expect(run.gems).toHaveLength(1);
  });

  it('collects nearby gems during a fixed step', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    run.gems.push({ id: 1, position: { ...player.position }, value: 1, active: true });
    stepRun(run, player, 1 / 60, world);
    expect(run.gems).toHaveLength(0);
    expect(run.xp).toBe(1);
  });

  it('enters the dead phase at zero health', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    player.health = 0;
    stepRun(run, player, 1 / 60, world);
    expect(run.phase).toBe('dead');
    expect(run.events.some((event) => event.type === 'lose')).toBe(true);
  });

  it('wins when the boss dies and death takes precedence', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    const bossDef = ENEMIES.find((enemy) => enemy.tier === 'boss')!;
    const boss = run.enemyPool.spawn(bossDef, { x: 0, y: 0, z: 5 })!;
    run.bossId = boss.id;
    damageEnemy(run, boss, 1000000, { canCrit: false });
    stepRun(run, player, 1 / 60, world);
    expect(run.phase).toBe('won');
    expect(run.events.some((event) => event.type === 'win')).toBe(true);

    const runTwo = createRun(2, makePlayer());
    const playerTwo = makePlayer();
    const bossTwo = runTwo.enemyPool.spawn(bossDef, { x: 0, y: 0, z: 5 })!;
    runTwo.bossId = bossTwo.id;
    damageEnemy(runTwo, bossTwo, 1000000, { canCrit: false });
    playerTwo.health = 0;
    stepRun(runTwo, playerTwo, 1 / 60, world);
    expect(runTwo.phase).toBe('dead');
  });

  it('spawns and tracks the boss through the director', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    run.director.elapsed = 599.99;
    stepRun(run, player, 0.1, world);
    expect(run.bossId).not.toBeNull();
    expect(run.boss).not.toBeNull();
    expect(run.boss!.bossId).toBe(run.bossId);
    const boss = run.enemyPool.find(run.bossId!);
    expect(boss?.tier).toBe('boss');
  });

  it('creates a fresh run on restart', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    run.kills = 9;
    run.elapsed = 100;
    const restarted = restartRun(2, player);
    expect(restarted.kills).toBe(0);
    expect(restarted.elapsed).toBe(0);
    expect(restarted.phase).toBe('playing');
    expect(restarted.weaponSlots).toHaveLength(1);
  });

  it('does not advance while in level-up or after death', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    run.phase = 'levelup';
    const elapsed = run.elapsed;
    stepRun(run, player, 1 / 60, world);
    expect(run.elapsed).toBe(elapsed);
    run.phase = 'dead';
    stepRun(run, player, 1 / 60, world);
    expect(run.elapsed).toBe(elapsed);
  });
});
