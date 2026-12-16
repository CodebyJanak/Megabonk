import { describe, expect, it } from 'vitest';
import { sfxKeyForEvent } from '../../src/audio/sfx';

describe('sfxKeyForEvent', () => {
  it('maps damage events by target', () => {
    expect(
      sfxKeyForEvent({
        type: 'damage',
        target: 'enemy',
        amount: 4,
        crit: false,
        position: { x: 0, y: 0, z: 0 },
      }),
    ).toBe('hit');
    expect(
      sfxKeyForEvent({
        type: 'damage',
        target: 'player',
        amount: 4,
        crit: false,
        position: { x: 0, y: 0, z: 0 },
      }),
    ).toBe('hurt');
  });

  it('maps progression and outcome events', () => {
    expect(sfxKeyForEvent({ type: 'pickup', position: { x: 0, y: 0, z: 0 }, amount: 1, level: 1 })).toBe('pickup');
    expect(sfxKeyForEvent({ type: 'levelup', level: 2 })).toBe('levelup');
    expect(sfxKeyForEvent({ type: 'win', elapsed: 600, level: 10, kills: 100 })).toBe('win');
    expect(sfxKeyForEvent({ type: 'lose', elapsed: 100, level: 4, kills: 20 })).toBe('lose');
  });

  it('passes through cues and ignores visual-only events', () => {
    expect(sfxKeyForEvent({ type: 'cue', cue: 'boss' })).toBe('boss');
    expect(sfxKeyForEvent({ type: 'boss', name: 'Boss', position: { x: 0, y: 0, z: 0 } })).toBeNull();
    expect(sfxKeyForEvent({ type: 'kill', position: { x: 0, y: 0, z: 0 }, enemyId: 1, xp: 1 })).toBeNull();
  });
});
