import { describe, expect, it } from 'vitest';
import { SpatialHash } from '../../src/sim/spatialHash';

interface Point {
  id: number;
  x: number;
  z: number;
}

describe('SpatialHash', () => {
  it('finds items in the same and neighboring cells', () => {
    const hash = new SpatialHash<Point>(8);
    const a = { id: 1, x: 1, z: 1 };
    const b = { id: 2, x: 7.5, z: 1 };
    const c = { id: 3, x: 40, z: 40 };
    hash.insert(a, a.x, a.z);
    hash.insert(b, b.x, b.z);
    hash.insert(c, c.x, c.z);

    expect(hash.queryCircle(3, 1, 5)).toEqual(expect.arrayContaining([a, b]));
    expect(hash.queryCircle(3, 1, 5)).not.toContain(c);
  });

  it('returns no duplicates across cell boundaries', () => {
    const hash = new SpatialHash<Point>(4);
    const point = { id: 1, x: 4, z: 4 };
    hash.insert(point, point.x, point.z);
    const found = hash.queryCircle(4, 4, 8);
    expect(found.filter((entry) => entry.id === 1)).toHaveLength(1);
  });

  it('clears all cells', () => {
    const hash = new SpatialHash<Point>(4);
    hash.insert({ id: 1, x: 0, z: 0 }, 0, 0);
    hash.clear();
    expect(hash.queryCircle(0, 0, 10)).toEqual([]);
  });
});
