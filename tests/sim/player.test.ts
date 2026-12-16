import { describe, expect, it } from 'vitest';
import {
  createMoveConfig,
  createPlayer,
  stepPlayer,
  type PlayerInput,
  type PlayerState,
} from '../../src/sim/player';
import { createGymWorld } from '../../src/world/gym';
import { terrainNormal } from '../../src/world/terrain';
import type { Surface, World } from '../../src/world/types';

const NO_INPUT: PlayerInput = {
  moveX: 0,
  moveZ: 0,
  jumpPressed: false,
  slideHeld: false,
};

function flatWorld(surface: Surface = 'ground'): World {
  const heightAt = (): number => 0;
  return {
    id: `flat-${surface}`,
    seed: 1,
    biome: 'verdant',
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    spawn: { x: 0, y: 0.05, z: 0 },
    waterLevel: null,
    heightAt,
    normalAt: (x, z) => terrainNormal(heightAt, x, z),
    surfaceAt: () => surface,
    colliders: [],
    props: [],
  };
}

function rampWorld(): World {
  const heightAt = (_x: number, z: number): number => (z > 0 ? -z : 0);
  return {
    id: 'ramp',
    seed: 1,
    biome: 'verdant',
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    spawn: { x: 0, y: 0.05, z: 0 },
    waterLevel: null,
    heightAt,
    normalAt: (x, z) => terrainNormal(heightAt, x, z),
    surfaceAt: () => 'ground',
    colliders: [],
    props: [],
  };
}

function simulate(
  state: PlayerState,
  world: World,
  frames: number,
  input: PlayerInput = NO_INPUT,
): PlayerState {
  let current = state;
  for (let i = 0; i < frames; i += 1) {
    current = stepPlayer(current, input, world, 1 / 60);
  }
  return current;
}

describe('stepPlayer', () => {
  it('stays grounded and still on flat ground', () => {
    const world = flatWorld();
    const player = simulate(createPlayer(world), world, 30);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(0);
    expect(player.velocity.x).toBeCloseTo(0);
    expect(player.velocity.z).toBeCloseTo(0);
  });

  it('runs toward the camera forward direction', () => {
    const world = flatWorld();
    const player = simulate(createPlayer(world), world, 60, {
      ...NO_INPUT,
      moveZ: 1,
    });
    expect(player.position.z).toBeLessThan(-3);
    expect(player.velocity.z).toBeCloseTo(-10.5, 0);
  });

  it('jumps and returns to the ground', () => {
    const world = flatWorld();
    let player = stepPlayer(
      createPlayer(world),
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
    );
    expect(player.grounded).toBe(false);
    expect(player.velocity.y).toBeGreaterThan(0);
    player = simulate(player, world, 120);
    expect(player.grounded).toBe(true);
    expect(player.position.y).toBeCloseTo(0);
    expect(player.health).toBe(100);
  });

  it('reaches the configured jump height', () => {
    const world = flatWorld();
    const player = stepPlayer(
      createPlayer(world),
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
    );
    let peak = player.position.y;
    let current = player;
    for (let i = 0; i < 120; i += 1) {
      current = stepPlayer(current, NO_INPUT, world, 1 / 60);
      peak = Math.max(peak, current.position.y);
    }
    expect(peak).toBeGreaterThan(2.1);
    expect(peak).toBeLessThan(2.8);
  });

  it('supports extra jumps', () => {
    const world = flatWorld();
    const config = createMoveConfig({ extraJumps: 1 });
    let player = createPlayer(world, config);
    player = stepPlayer(
      player,
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
      config,
    );
    for (let i = 0; i < 10; i += 1) {
      player = stepPlayer(player, NO_INPUT, world, 1 / 60, config);
    }
    expect(player.grounded).toBe(false);
    expect(player.jumpsRemaining).toBe(1);
    const doubleJump = stepPlayer(
      player,
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
      config,
    );
    expect(doubleJump.velocity.y).toBeGreaterThan(0);
    expect(doubleJump.jumpsRemaining).toBe(0);
  });

  it('retains horizontal speed through a buffered bunny hop landing', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.position.y = 0.2;
    player.velocity = { x: 18, y: -3, z: 0 };
    player.grounded = false;
    player.fallStartY = 0.2;
    const hopped = stepPlayer(
      player,
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
    );
    expect(hopped.grounded).toBe(false);
    expect(hopped.velocity.y).toBeGreaterThan(0);
    expect(Math.hypot(hopped.velocity.x, hopped.velocity.z)).toBeGreaterThanOrEqual(18);
  });

  it('uses coyote time after leaving the ground', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.grounded = false;
    player.position.y = 0.5;
    player.velocity.y = 0;
    player.coyoteTimer = 0.1;
    const jumped = stepPlayer(
      player,
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
    );
    expect(jumped.velocity.y).toBeGreaterThan(0);
    expect(jumped.grounded).toBe(false);
  });

  it('buffers a jump pressed just before landing', () => {
    const world = flatWorld();
    let player = createPlayer(world);
    player.position.y = 0.4;
    player.velocity.y = -1;
    player.grounded = false;
    player.jumpsRemaining = 0;
    player.fallStartY = 0.4;
    player = stepPlayer(
      player,
      { ...NO_INPUT, jumpPressed: true },
      world,
      1 / 60,
    );

    let jumped = false;
    for (let i = 0; i < 10 && !jumped; i += 1) {
      player = stepPlayer(player, NO_INPUT, world, 1 / 60);
      jumped = player.velocity.y > 0 && !player.grounded;
    }
    expect(jumped).toBe(true);
  });

  it('slides on the ground and bleeds speed', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.velocity.x = 12;
    const slid = stepPlayer(
      player,
      { ...NO_INPUT, slideHeld: true },
      world,
      1 / 60,
    );
    expect(slid.sliding).toBe(true);
    expect(Math.hypot(slid.velocity.x, slid.velocity.z)).toBeLessThan(12);
  });

  it('accelerates downhill while sliding', () => {
    const world = rampWorld();
    const player = createPlayer(world);
    player.position.z = 5;
    player.position.y = -5;
    player.velocity.z = 4;
    player.velocity.y = 0;
    const slid = stepPlayer(
      player,
      { ...NO_INPUT, slideHeld: true },
      world,
      1 / 60,
    );
    expect(slid.sliding).toBe(true);
    expect(slid.velocity.z).toBeGreaterThan(4);
  });

  it('gains speed while air strafing', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.position.y = 5;
    player.velocity.x = 12;
    player.velocity.y = 0;
    player.velocity.z = 0;
    player.grounded = false;
    const strafed = stepPlayer(
      player,
      { ...NO_INPUT, moveZ: 1 },
      world,
      1 / 60,
    );
    expect(Math.hypot(strafed.velocity.x, strafed.velocity.z)).toBeGreaterThan(12);
  });

  it('redirects momentum when the shift trait is active', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.position.y = 5;
    player.velocity.x = 10;
    player.velocity.y = 0;
    player.velocity.z = 0;
    player.grounded = false;
    const shifted = stepPlayer(
      player,
      { ...NO_INPUT, moveX: -1 },
      world,
      1 / 60,
      createMoveConfig({ momentumShift: true }),
    );
    expect(Math.hypot(shifted.velocity.x, shifted.velocity.z)).toBeGreaterThan(10);
    expect(shifted.velocity.x).toBeLessThan(0);
    expect(shifted.shiftUsed).toBe(true);
  });

  it('climbs a wall when the climb trait is active and the player pushes into it', () => {
    const world = createGymWorld();
    const player = createPlayer(world);
    player.position = { x: 17.6, y: 2, z: 0 };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.grounded = false;
    const climbed = stepPlayer(
      player,
      { ...NO_INPUT, moveX: 1 },
      world,
      1 / 60,
      createMoveConfig({ wallClimb: true }),
    );
    expect(climbed.wallContact).toBe(true);
    expect(climbed.wallClimbing).toBe(true);
    expect(climbed.position.y).toBeGreaterThan(2);
  });

  it('does not climb walls without the trait', () => {
    const world = createGymWorld();
    const player = createPlayer(world);
    player.position = { x: 17.6, y: 2, z: 0 };
    player.grounded = false;
    const climbed = stepPlayer(
      player,
      { ...NO_INPUT, moveX: 1 },
      world,
      1 / 60,
    );
    expect(climbed.wallContact).toBe(true);
    expect(climbed.wallClimbing).toBe(false);
  });

  it('takes fall damage from high drops', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.position.y = 25;
    player.velocity.y = 0;
    player.grounded = false;
    player.fallStartY = 25;
    const landed = simulate(player, world, 150);
    expect(landed.grounded).toBe(true);
    expect(landed.lastFallDamage).toBeGreaterThan(0);
    expect(landed.health).toBeLessThan(100);
  });

  it('cancels fall damage while sliding', () => {
    const world = flatWorld();
    const player = createPlayer(world);
    player.position.y = 25;
    player.grounded = false;
    player.fallStartY = 25;
    let landed = player;
    for (let i = 0; i < 150; i += 1) {
      landed = stepPlayer(
        landed,
        { ...NO_INPUT, slideHeld: true },
        world,
        1 / 60,
      );
    }
    expect(landed.grounded).toBe(true);
    expect(landed.lastFallDamage).toBe(0);
    expect(landed.health).toBe(100);
  });

  it('cancels fall damage after hugging a wall', () => {
    const world = createGymWorld();
    const player = createPlayer(world);
    player.position = { x: 17.6, y: 5, z: 0 };
    player.velocity = { x: 0, y: 0, z: 0 };
    player.grounded = false;
    player.fallStartY = 20;
    let landed = player;
    for (let i = 0; i < 120; i += 1) {
      landed = stepPlayer(
        landed,
        { ...NO_INPUT, moveX: 1 },
        world,
        1 / 60,
      );
    }
    expect(landed.grounded).toBe(true);
    expect(landed.lastFallDamage).toBe(0);
    expect(landed.health).toBe(100);
  });

  it('slows down in water', () => {
    const water = flatWorld('water');
    const ground = flatWorld('ground');
    const waterPlayer = simulate(createPlayer(water), water, 60, {
      ...NO_INPUT,
      moveZ: 1,
    });
    const groundPlayer = simulate(createPlayer(ground), ground, 60, {
      ...NO_INPUT,
      moveZ: 1,
    });
    expect(Math.abs(waterPlayer.velocity.z)).toBeLessThan(
      Math.abs(groundPlayer.velocity.z),
    );
  });

  it('slows down in mud', () => {
    const mud = flatWorld('mud');
    const ground = flatWorld('ground');
    const mudPlayer = simulate(createPlayer(mud), mud, 60, {
      ...NO_INPUT,
      moveZ: 1,
    });
    const groundPlayer = simulate(createPlayer(ground), ground, 60, {
      ...NO_INPUT,
      moveZ: 1,
    });
    expect(Math.abs(mudPlayer.velocity.z)).toBeLessThan(
      Math.abs(groundPlayer.velocity.z),
    );
  });
});
