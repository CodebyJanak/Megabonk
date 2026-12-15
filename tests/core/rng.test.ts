import { describe, expect, it } from 'vitest';
import { createRng, hashString } from '../../src/core/rng';

describe('createRng', () => {
  it('reproduces the same stream for the same seed', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const aValues = Array.from({ length: 5 }, () => a.next());
    const bValues = Array.from({ length: 5 }, () => b.next());
    expect(aValues).toEqual(bValues);
  });

  it('produces different streams for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('keeps next() values in [0, 1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 500; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('keeps int() within inclusive bounds', () => {
    const rng = createRng(99);
    for (let i = 0; i < 200; i += 1) {
      const value = rng.int(1, 3);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(3);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  it('keeps range() within bounds', () => {
    const rng = createRng(42);
    for (let i = 0; i < 200; i += 1) {
      const value = rng.range(-2, 5);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThan(5);
    }
  });

  it('handles chance boundaries', () => {
    const rng = createRng(5);
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });

  it('picks items from a non-empty list', () => {
    const rng = createRng(5);
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 20; i += 1) {
      expect(items).toContain(rng.pick(items));
    }
  });

  it('forks a child that shares the parent stream deterministically', () => {
    const parentA = createRng(77);
    const parentB = createRng(77);
    parentA.next();
    parentB.next();
    const childA = parentA.fork();
    const childB = parentB.fork();
    expect(childA.next()).toBe(childB.next());
  });
});

describe('hashString', () => {
  it('is stable for the same input', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
  });

  it('differs for different input', () => {
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });

  it('returns an unsigned 32-bit integer', () => {
    const hash = hashString('hopocalypse');
    expect(Number.isInteger(hash)).toBe(true);
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThanOrEqual(0xffffffff);
  });
});
