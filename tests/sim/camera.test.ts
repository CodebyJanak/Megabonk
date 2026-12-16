import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CAMERA,
  MAX_PITCH,
  MIN_PITCH,
  cameraDesiredPosition,
  cameraForward,
  cameraRight,
  collisionAwareCamera,
  updateCameraLook,
} from '../../src/sim/camera';
import { terrainNormal } from '../../src/world/terrain';
import type { World } from '../../src/world/types';

function heightWorld(ground: number): World {
  const heightAt = (): number => ground;
  return {
    id: 'height',
    seed: 1,
    biome: 'verdant',
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    spawn: { x: 0, y: ground, z: 0 },
    waterLevel: null,
    heightAt,
    normalAt: (x, z) => terrainNormal(heightAt, x, z),
    surfaceAt: () => 'ground',
    colliders: [],
    props: [],
  };
}

describe('camera', () => {
  it('clamps pitch and applies sensitivity to look deltas', () => {
    const up = updateCameraLook(DEFAULT_CAMERA, 0, -10000);
    expect(up.pitch).toBe(MAX_PITCH);
    const down = updateCameraLook(DEFAULT_CAMERA, 0, 10000);
    expect(down.pitch).toBe(MIN_PITCH);
    const turned = updateCameraLook(DEFAULT_CAMERA, 100, 0, 0.01);
    expect(turned.yaw).toBeCloseTo(DEFAULT_CAMERA.yaw - 1);
  });

  it('derives perpendicular forward and right vectors', () => {
    const yaw = 0.7;
    const forward = cameraForward(yaw);
    const right = cameraRight(yaw);
    expect(forward.x * right.x + forward.z * right.z).toBeCloseTo(0);
    expect(Math.hypot(forward.x, forward.z)).toBeCloseTo(1);
    expect(Math.hypot(right.x, right.z)).toBeCloseTo(1);
  });

  it('places the camera behind the target using yaw and pitch', () => {
    const target = { x: 0, y: 1, z: 0 };
    const position = cameraDesiredPosition(target, DEFAULT_CAMERA);
    expect(position.z).toBeGreaterThan(0);
    expect(position.y).toBeGreaterThan(target.y);
    expect(
      Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z),
    ).toBeCloseTo(DEFAULT_CAMERA.distance);
  });

  it('pulls the camera above terrain when the desired point is underground', () => {
    const world = heightWorld(8);
    const target = { x: 0, y: 1, z: 0 };
    const desired = { x: 0, y: 0, z: 5 };
    const safe = collisionAwareCamera(target, desired, world);
    expect(safe.y).toBeGreaterThanOrEqual(8.35);
    expect(safe.z).toBeLessThan(5);
  });

  it('pulls the camera in front of a wall box', () => {
    const base = heightWorld(0);
    const world: World = {
      ...base,
      colliders: [
        {
          kind: 'box',
          minX: -2,
          maxX: 2,
          minZ: 3,
          maxZ: 4,
          minY: 0,
          maxY: 6,
        },
      ],
    };
    const target = { x: 0, y: 1, z: 0 };
    const desired = { x: 0, y: 2, z: 5 };
    const safe = collisionAwareCamera(target, desired, world);
    expect(safe.z).toBeLessThan(3);
  });
});
