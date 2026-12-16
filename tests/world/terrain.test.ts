import { describe, expect, it } from 'vitest';
import { createGymWorld } from '../../src/world/gym';
import { createWorld } from '../../src/world/terrain';

describe('createWorld', () => {
  it('is deterministic for a seed and biome', () => {
    const a = createWorld({ seed: 42, biome: 'verdant' });
    const b = createWorld({ seed: 42, biome: 'verdant' });
    expect(a.id).toBe(b.id);
    expect(a.props).toEqual(b.props);
    expect(a.heightAt(12, -7)).toBeCloseTo(b.heightAt(12, -7));
    expect(a.spawn).toEqual(b.spawn);
  });

  it('changes layout between biomes', () => {
    const verdant = createWorld({ seed: 42, biome: 'verdant' });
    const sunscar = createWorld({ seed: 42, biome: 'sunscar' });
    const mourning = createWorld({ seed: 42, biome: 'mourning' });
    expect(verdant.id).not.toBe(sunscar.id);
    expect(verdant.props[0]?.kind).toBe('tree');
    expect(sunscar.props[0]?.kind).toBe('cactus');
    expect(mourning.props[0]?.kind).toBe('grave');
  });

  it('spawns clear of props', () => {
    const world = createWorld({ seed: 7, biome: 'verdant' });
    for (const prop of world.props) {
      expect(Math.hypot(prop.x, prop.z)).toBeGreaterThanOrEqual(7);
    }
  });

  it('produces unit-length terrain normals', () => {
    const world = createWorld({ seed: 9, biome: 'mourning' });
    const normal = world.normalAt(3, -8);
    expect(Math.hypot(normal.x, normal.y, normal.z)).toBeCloseTo(1);
  });
});

describe('createGymWorld', () => {
  it('builds a flat spawn pad with a wall and downhill ramp', () => {
    const world = createGymWorld(3);
    expect(world.heightAt(0, -35)).toBeCloseTo(0);
    expect(world.heightAt(0, 28)).toBeLessThan(world.heightAt(0, 8));
    expect(world.colliders.some((collider) => collider.kind === 'box')).toBe(true);
    expect(world.waterLevel).toBeNull();
    expect(world.surfaceAt(-35, -5)).toBe('water');
    expect(world.surfaceAt(10, 15)).toBe('mud');
  });
});
