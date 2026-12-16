import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/data/enemies';
import { createRun } from '../../src/sim/run';
import { makePlayer } from './combatTestUtils';
import { createBossState, stepBoss } from '../../src/sim/boss';

const bossDef = ENEMIES.find((enemy) => enemy.id === 'rootbound-colossus')!;

function setup(distance = 2) {
  const player = makePlayer();
  const run = createRun(1, player);
  const boss = run.enemyPool.spawn(bossDef, { x: 0, y: 0, z: distance })!;
  const state = createBossState(boss.id);
  run.bossId = boss.id;
  return { player, run, boss, state };
}

describe('boss actions', () => {
  it('telegraphs and executes a slam near the player', () => {
    const { player, run, boss, state } = setup(2);
    state.slamCooldown = 0;
    state.volleyCooldown = 999;
    state.summonCooldown = 999;
    stepBoss(run, state, boss, player, 0.1);
    expect(state.action).toBe('slam');
    expect(player.health).toBe(100);
    stepBoss(run, state, boss, player, 1);
    expect(player.health).toBeLessThan(100);
    expect(state.action).toBeNull();
  });

  it('fires a radial volley', () => {
    const { player, run, boss, state } = setup(10);
    state.slamCooldown = 999;
    state.volleyCooldown = 0;
    state.summonCooldown = 999;
    stepBoss(run, state, boss, player, 0.1);
    stepBoss(run, state, boss, player, 1);
    expect(run.projectiles).toHaveLength(12);
    expect(run.projectiles.every((projectile) => projectile.hostile)).toBe(true);
  });

  it('summons bramblelings', () => {
    const { player, run, boss, state } = setup(10);
    state.slamCooldown = 999;
    state.volleyCooldown = 999;
    state.summonCooldown = 0;
    stepBoss(run, state, boss, player, 0.1);
    stepBoss(run, state, boss, player, 1);
    expect(run.enemyPool.activeCount).toBe(5);
  });

  it('enrages at half health', () => {
    const { player, run, boss, state } = setup();
    boss.health = boss.maxHealth * 0.5;
    stepBoss(run, state, boss, player, 1 / 60);
    expect(state.enraged).toBe(true);
    expect(boss.enraged).toBe(true);
  });

  it('does nothing when the boss is inactive', () => {
    const { player, run, boss, state } = setup();
    boss.active = false;
    stepBoss(run, state, boss, player, 1);
    expect(state.action).toBeNull();
  });
});
