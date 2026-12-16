import { describe, expect, it } from 'vitest';
import { createGymWorld } from '../../src/world/gym';
import { makeEnemy, makePlayer, makeWeaponContext } from './combatTestUtils';
import { stepHazards, stepProjectiles, stepWeapons } from '../../src/sim/weapons';

const world = createGymWorld();
const player = makePlayer();

function enemyAt(id: number, x: number, z: number, health = 1000) {
  const enemy = makeEnemy({ maxHealth: health, health, position: { x, y: 0, z } });
  enemy.id = id;
  return enemy;
}

describe('weapon firing', () => {
  it('fires Cinderbolt at the nearest target and explodes on impact', () => {
    const target = enemyAt(1, 0, 5);
    const context = makeWeaponContext(['cinderbolt'], [target]);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    expect(context.projectiles).toHaveLength(1);
    expect(context.events.some((event) => event.type === 'fire')).toBe(true);

    for (let i = 0; i < 40; i += 1) {
      stepProjectiles(context, player, 1 / 30, world);
    }
    expect(context.projectiles).toHaveLength(0);
    expect(target.health).toBeLessThan(1000);
  });

  it('damages enemies in the Verdict Arc melee angle', () => {
    const target = enemyAt(1, 0, 2);
    const behind = enemyAt(2, 0, -2);
    const context = makeWeaponContext(['verdict-arc'], [target, behind]);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    expect(target.health).toBeLessThan(1000);
    expect(behind.health).toBe(1000);
  });

  it('chains Stormchain through nearby enemies', () => {
    const targets = [enemyAt(1, 0, 5), enemyAt(2, 2, 6), enemyAt(3, -2, 6)];
    const context = makeWeaponContext(['stormchain'], targets);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    expect(targets.every((enemy) => enemy.health < 1000)).toBe(true);
  });

  it('places Ember Wake under the player and ticks damage', () => {
    const target = enemyAt(1, 1, 0);
    const context = makeWeaponContext(['ember-wake'], [target]);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    expect(context.hazards).toHaveLength(1);
    stepHazards(context, 0.5, world);
    expect(target.health).toBeLessThan(1000);
  });

  it('damages enemies touching Stone Halo orbiters', () => {
    const target = enemyAt(1, 2.2, 0);
    const context = makeWeaponContext(['stone-halo'], [target]);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    expect(target.health).toBeLessThan(1000);
  });

  it('bounces Rattle Skip between two targets', () => {
    const first = enemyAt(1, 0, 5);
    const second = enemyAt(2, 0, 10);
    const context = makeWeaponContext(['rattle-skip'], [first, second]);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    for (let i = 0; i < 90; i += 1) {
      stepProjectiles(context, player, 1 / 30, world);
    }
    expect(first.health).toBeLessThan(1000);
    expect(second.health).toBeLessThan(1000);
  });

  it('limits Thornshot pierce to two additional enemies', () => {
    const targets = [enemyAt(1, 0, 4), enemyAt(2, 0, 8), enemyAt(3, 0, 12)];
    const context = makeWeaponContext(['thornshot'], targets);
    context.stats.critChance = 0;
    stepWeapons(context, player.position, 1 / 60, world);
    for (let i = 0; i < 90; i += 1) {
      stepProjectiles(context, player, 1 / 30, world);
    }
    expect(targets.filter((enemy) => enemy.health < 1000)).toHaveLength(3);
    expect(context.projectiles).toHaveLength(0);
  });

  it('honors weapon cooldowns and attack speed', () => {
    const target = enemyAt(1, 0, 2);
    const context = makeWeaponContext(['verdict-arc'], [target]);
    context.stats.attackSpeed = 2;
    stepWeapons(context, player.position, 1 / 60, world);
    expect(context.weaponSlots[0]!.cooldown).toBeCloseTo(0.4, 8);
    stepWeapons(context, player.position, 0.1, world);
    expect(target.health).toBeLessThan(1000);
    const afterFirst = target.health;
    stepWeapons(context, player.position, 0.1, world);
    expect(target.health).toBe(afterFirst);
  });
});

describe('projectiles', () => {
  it('lets hostile projectiles damage the player and disappear', () => {
    const context = makeWeaponContext([], []);
    context.stats.evasion = 0;
    context.projectiles.push({
      id: 1,
      active: true,
      kind: 'enemy',
      weaponId: null,
      position: { x: 0, y: 0, z: 2 },
      velocity: { x: 0, y: 0, z: -10 },
      radius: 0.4,
      damage: 7,
      life: 2,
      pierceLeft: 0,
      bouncesLeft: 0,
      hitIds: [],
      hostile: true,
    });
    for (let i = 0; i < 20; i += 1) {
      stepProjectiles(context, player, 1 / 30, world);
    }
    expect(player.health).toBeLessThan(100);
    expect(context.projectiles).toHaveLength(0);
  });

  it('expires projectiles at the end of their lifetime', () => {
    const context = makeWeaponContext([], []);
    context.projectiles.push({
      id: 1,
      active: true,
      kind: 'pierce',
      weaponId: 'thornshot',
      position: { x: 40, y: 0, z: 40 },
      velocity: { x: 0, y: 0, z: 0 },
      radius: 0.3,
      damage: 4,
      life: 0.1,
      pierceLeft: 2,
      bouncesLeft: 0,
      hitIds: [],
      hostile: false,
    });
    stepProjectiles(context, player, 0.2, world);
    expect(context.projectiles).toHaveLength(0);
  });
});
