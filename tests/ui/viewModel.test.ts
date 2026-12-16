import { describe, expect, it } from 'vitest';
import { CARD_LIBRARY } from '../../src/data/cards';
import {
  clampRatio,
  formatCard,
  formatHealth,
  formatRunSummary,
  formatTime,
  xpRatio,
} from '../../src/ui/viewModel';

describe('formatTime', () => {
  it('formats whole minutes and seconds', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65.9)).toBe('01:05');
    expect(formatTime(600)).toBe('10:00');
  });

  it('clamps negative and non-finite values', () => {
    expect(formatTime(-4)).toBe('00:00');
    expect(formatTime(Number.NaN)).toBe('00:00');
  });
});

describe('health and XP', () => {
  it('rounds health up for display', () => {
    expect(formatHealth(73.2, 120)).toBe('74 / 120');
  });

  it('clamps ratios to zero and one', () => {
    expect(clampRatio(0.5)).toBe(0.5);
    expect(clampRatio(-2)).toBe(0);
    expect(clampRatio(2)).toBe(1);
    expect(clampRatio(Number.NaN)).toBe(0);
    expect(xpRatio(5, 10)).toBe(0.5);
    expect(xpRatio(10, 0)).toBe(0);
  });
});

describe('formatCard', () => {
  it('labels a new weapon', () => {
    const card = CARD_LIBRARY.find((entry) => entry.id === 'weapon:cinderbolt:1')!;
    expect(formatCard(card)).toEqual({
      kicker: 'Weapon',
      rank: 'New',
      title: 'Cinderbolt',
      description: card.description,
    });
  });

  it('labels upgrades with roman ranks', () => {
    const weapon = CARD_LIBRARY.find((entry) => entry.id === 'weapon:cinderbolt:2')!;
    const passive = CARD_LIBRARY.find((entry) => entry.id === 'passive:iron-heart:3')!;
    expect(formatCard(weapon).rank).toBe('Rank II');
    expect(formatCard(passive).kicker).toBe('Passive');
    expect(formatCard(passive).rank).toBe('Rank III');
  });
});

describe('formatRunSummary', () => {
  it('formats terminal run statistics', () => {
    expect(
      formatRunSummary({ elapsed: 125.4, level: 7, kills: 142, phase: 'dead' }),
    ).toEqual({
      result: 'Defeat',
      subtitle: 'The Verdant Reach claims another wanderer.',
      lines: ['Time 02:05', 'Level 7', 'Kills 142'],
    });
  });

  it('formats a victory', () => {
    const summary = formatRunSummary({
      elapsed: 600,
      level: 18,
      kills: 1200,
      phase: 'won',
    });
    expect(summary.result).toBe('Victory');
    expect(summary.lines[0]).toBe('Time 10:00');
  });
});
