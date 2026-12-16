import { createRng } from '../core/rng';
import { terrainNormal } from './terrain';
import type { Collider, Prop, World, WorldBounds } from './types';

const BOUNDS: WorldBounds = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 };

function gymHeightAt(x: number, z: number): number {
  let height = 0;
  if (z > 8) {
    const rampLength = Math.min(z, 48) - 8;
    height -= rampLength * 0.32;
  }
  if (x > 24 && x < 40 && z > -38 && z < -18) {
    height += (x - 24) * 0.28;
  }
  if (x > -44 && x < -28 && z > -15 && z < 5) {
    height = Math.min(height, -0.35);
  }
  return height;
}

export function createGymWorld(seed = 1337): World {
  const rng = createRng(seed);
  const props: Prop[] = [
    { kind: 'tree', x: -18, z: -28, scale: 1.2, rotation: rng.range(0, Math.PI * 2) },
    { kind: 'tree', x: 12, z: -42, scale: 1, rotation: rng.range(0, Math.PI * 2) },
    { kind: 'rock', x: -8, z: 18, scale: 1.4, rotation: rng.range(0, Math.PI * 2) },
  ];
  const colliders: Collider[] = [
    { kind: 'box', minX: 18, maxX: 22, minZ: -6, maxZ: 6, minY: 0, maxY: 9 },
    { kind: 'box', minX: 26, maxX: 30, minZ: -36, maxZ: -26, minY: 0, maxY: 7 },
    ...props.map(
      (prop): Collider => ({
        kind: 'circle',
        x: prop.x,
        z: prop.z,
        radius: (prop.kind === 'tree' ? 0.55 : 0.7) * prop.scale,
        minY: -0.2,
        maxY: 4 * prop.scale,
      }),
    ),
  ];

  return {
    id: `gym-${seed}`,
    seed,
    biome: 'verdant',
    bounds: { ...BOUNDS },
    spawn: { x: 0, y: gymHeightAt(0, -35) + 0.05, z: -35 },
    waterLevel: null,
    heightAt: gymHeightAt,
    normalAt: (x, z) => terrainNormal(gymHeightAt, x, z),
    surfaceAt: (x, z) => {
      if (x > -44 && x < -26 && z > -16 && z < 6) {
        return 'water';
      }
      if (x > 5 && x < 16 && z > 10 && z < 23) {
        return 'mud';
      }
      return 'ground';
    },
    colliders,
    props,
  };
}
