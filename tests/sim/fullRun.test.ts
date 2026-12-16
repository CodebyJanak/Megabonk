import { describe, expect, it } from 'vitest';
import { createMoveConfig, createPlayer } from '../../src/sim/player';
import { chooseCard, createRun, stepRun } from '../../src/sim/run';
import { createWorld } from '../../src/world/terrain';

function cardScore(card: ReturnType<typeof createRun>['offers'][number]): number {
  if (card.kind === 'passive' && (card.targetId === 'iron-heart' || card.targetId === 'barkskin')) {
    return 100;
  }
  if (card.kind === 'weapon') {
    return 90;
  }
  if (card.targetId === 'whetstone' || card.targetId === 'quickhand') {
    return 80;
  }
  return 50;
}

function pickCard(run: ReturnType<typeof createRun>, player: ReturnType<typeof createPlayer>): void {
  let guard = 0;
  while (run.phase === 'levelup' && guard < 20) {
    guard += 1;
    let best = 0;
    for (let index = 1; index < run.offers.length; index += 1) {
      if (cardScore(run.offers[index]!) > cardScore(run.offers[best]!)) {
        best = index;
      }
    }
    chooseCard(run, player, best);
  }
}

describe('full Verdant Reach run', () => {
  it('reaches the boss and a terminal outcome', () => {
    const seed = 20261216;
    const world = createWorld({ seed, biome: 'verdant' });
    const player = createPlayer(world, createMoveConfig());
    const run = createRun(seed, player);
    const spawn = world.spawn;
    const dt = 0.05;
    const speed = 8;
    let angle = 0;
    let ticks = 0;
    let bossSeen = false;
    let minibosses = 0;

    while (run.phase !== 'dead' && run.phase !== 'won' && ticks < 24000) {
      ticks += 1;
      pickCard(run, player);

      let moveX = 0;
      let moveZ = 0;
      let nearestGem: { x: number; z: number; distance: number } | null = null;
      for (const gem of run.gems) {
        if (!gem.active) {
          continue;
        }
        const dx = gem.position.x - player.position.x;
        const dz = gem.position.z - player.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance <= 22 && (!nearestGem || distance < nearestGem.distance)) {
          nearestGem = { x: gem.position.x, z: gem.position.z, distance };
        }
      }
      const boss = run.boss && run.bossId !== null ? run.enemyPool.find(run.bossId) : null;
      if (boss) {
        const dx = boss.position.x - player.position.x;
        const dz = boss.position.z - player.position.z;
        const distance = Math.max(0.001, Math.hypot(dx, dz));
        if (distance > 1.5) {
          moveX += dx / distance;
          moveZ += dz / distance;
        }
      } else if (nearestGem) {
        const dx = nearestGem.x - player.position.x;
        const dz = nearestGem.z - player.position.z;
        const length = Math.max(0.001, Math.hypot(dx, dz));
        moveX += dx / length;
        moveZ += dz / length;
      } else {
        angle += dt * 0.42;
        const targetX = spawn.x + Math.cos(angle) * 17;
        const targetZ = spawn.z + Math.sin(angle) * 17;
        const dx = targetX - player.position.x;
        const dz = targetZ - player.position.z;
        const length = Math.max(0.001, Math.hypot(dx, dz));
        moveX += dx / length;
        moveZ += dz / length;
      }
      for (const enemy of run.enemyPool.enemies) {
        if (!enemy.active) {
          continue;
        }
        const dx = player.position.x - enemy.position.x;
        const dz = player.position.z - enemy.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance > 0.001 && distance < enemy.radius + 3) {
          const weight = (enemy.radius + 3 - distance) / (enemy.radius + 3);
          moveX += (dx / distance) * weight * 2.5;
          moveZ += (dz / distance) * weight * 2.5;
        }
      }
      const length = Math.hypot(moveX, moveZ);
      if (length > 0.001) {
        player.position.x += (moveX / length) * speed * dt;
        player.position.z += (moveZ / length) * speed * dt;
      }
      player.position.x = Math.max(world.bounds.minX + 2, Math.min(world.bounds.maxX - 2, player.position.x));
      player.position.z = Math.max(world.bounds.minZ + 2, Math.min(world.bounds.maxZ - 2, player.position.z));
      player.position.y = world.heightAt(player.position.x, player.position.z);

      stepRun(run, player, dt, world);
      if (run.bossId !== null) {
        bossSeen = true;
      }
      minibosses = Math.max(
        minibosses,
        run.enemyPool.enemies.filter((enemy) => enemy.active && enemy.tier === 'miniboss').length,
      );
      run.events.length = 0;
    }

    expect(bossSeen).toBe(true);
    expect(run.director.nextEventIndex).toBe(run.stage.events.length);
    expect(minibosses).toBeGreaterThan(0);
    expect(run.phase).toBe('won');
    expect(run.elapsed).toBeGreaterThanOrEqual(600);
    expect(run.elapsed).toBeLessThan(720);
    expect(run.weaponSlots).toHaveLength(4);
  }, 120000);
});
