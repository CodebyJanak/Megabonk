import { describe, expect, it } from 'vitest';
import { resolveHorizontal } from '../../src/sim/collision';
import type { Collider } from '../../src/world/types';

const box: Collider = {
  kind: 'box',
  minX: -1,
  maxX: 1,
  minZ: -1,
  maxZ: 1,
  minY: 0,
  maxY: 4,
};

const circle: Collider = {
  kind: 'circle',
  x: 0,
  z: 0,
  radius: 1,
  minY: 0,
  maxY: 4,
};

describe('resolveHorizontal', () => {
  it('pushes a circle out of a box with a face normal', () => {
    const result = resolveHorizontal(1.2, 0, 0.5, 0, 1.7, [box]);
    expect(result.x).toBeCloseTo(1.5);
    expect(result.z).toBeCloseTo(0);
    expect(result.normal).toEqual({ x: 1, y: 0, z: 0 });
  });

  it('pushes a circle out of a circle collider', () => {
    const result = resolveHorizontal(0.2, 0, 0.5, 0, 1.7, [circle]);
    expect(result.x).toBeCloseTo(1.5);
    expect(result.normal?.x).toBeCloseTo(1);
  });

  it('ignores colliders outside the vertical overlap', () => {
    const result = resolveHorizontal(0.5, 0, 0.5, 5, 6, [box]);
    expect(result).toEqual({ x: 0.5, z: 0, normal: null });
  });

  it('leaves free space untouched', () => {
    const result = resolveHorizontal(10, 10, 0.5, 0, 1.7, [box, circle]);
    expect(result).toEqual({ x: 10, z: 10, normal: null });
  });
});
