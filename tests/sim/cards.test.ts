import { describe, expect, it } from 'vitest';
import { CARD_LIBRARY } from '../../src/data/cards';
import { PASSIVES } from '../../src/data/passives';
import { createRun, beginLevelUp, chooseCard } from '../../src/sim/run';
import { makePlayer } from './combatTestUtils';
import { generateOffers } from '../../src/sim/cards';

function findCard(id: string) {
  const card = CARD_LIBRARY.find((candidate) => candidate.id === id);
  if (!card) {
    throw new Error(`missing card ${id}`);
  }
  return card;
}

describe('generateOffers', () => {
  it('offers three distinct cards from the available pool', () => {
    const run = createRun(1, makePlayer());
    const offers = generateOffers(run);
    expect(offers).toHaveLength(3);
    expect(new Set(offers.map((offer) => offer.id)).size).toBe(3);
  });

  it('does not offer a fifth weapon when four slots are filled', () => {
    const run = createRun(1, makePlayer());
    run.weaponSlots.push(
      { weaponId: 'verdict-arc', level: 1, cooldown: 0 },
      { weaponId: 'stormchain', level: 1, cooldown: 0 },
      { weaponId: 'ember-wake', level: 1, cooldown: 0 },
    );
    const offers = generateOffers(run);
    const newWeapons = offers.filter((offer) => offer.kind === 'weapon' && offer.level === 1);
    expect(newWeapons).toHaveLength(0);
  });

  it('offers only the next level for owned weapons and passives', () => {
    const run = createRun(1, makePlayer());
    run.weaponSlots[0]!.level = 2;
    run.passives.whetstone = 4;
    run.playerLevel = 5;
    const offers = generateOffers(run);
    for (const offer of offers) {
      if (offer.kind === 'weapon' && offer.targetId === 'cinderbolt' && offer.level > 1) {
        expect(offer.level).toBe(3);
      }
      if (offer.kind === 'passive' && offer.targetId === 'whetstone') {
        expect(offer.level).toBe(5);
      }
    }
    const all = generateOffers(run).concat(generateOffers(run));
    expect(all.some((offer) => offer.kind === 'passive' && offer.targetId === 'whetstone' && offer.level > 5)).toBe(false);
  });

  it('excludes maxed passives', () => {
    const run = createRun(1, makePlayer());
    for (const passive of PASSIVES) {
      run.passives[passive.id] = passive.maxStacks;
    }
    const offers = generateOffers(run);
    expect(offers.some((offer) => offer.kind === 'passive')).toBe(false);
  });
});

describe('run level-up flow', () => {
  it('adds an owned weapon upgrade to the correct slot', () => {
    const run = createRun(1, makePlayer());
    run.pendingLevelUps = 1;
    run.offers = [findCard('weapon:cinderbolt:2')];
    run.phase = 'levelup';
    expect(chooseCard(run, makePlayer(), 0)).toBe(true);
    expect(run.weaponSlots[0]!.level).toBe(2);
    expect(run.phase).toBe('playing');
  });

  it('applies a passive and raises max health', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    run.pendingLevelUps = 1;
    run.offers = [findCard('passive:iron-heart:1')];
    run.phase = 'levelup';
    chooseCard(run, player, 0);
    expect(run.stats.maxHealth).toBe(120);
    expect(player.maxHealth).toBe(120);
    expect(player.health).toBe(120);
  });

  it('keeps a queued level-up open after the first card', () => {
    const player = makePlayer();
    const run = createRun(1, player);
    run.pendingLevelUps = 2;
    run.phase = 'levelup';
    run.offers = generateOffers(run);
    chooseCard(run, player, 0);
    expect(run.pendingLevelUps).toBe(1);
    expect(run.phase).toBe('levelup');
    expect(run.offers.length).toBeGreaterThan(0);
  });

  it('auto-skips when no cards remain', () => {
    const run = createRun(1, makePlayer());
    for (const weapon of run.weaponSlots) {
      weapon.level = 3;
    }
    run.weaponSlots.push(
      { weaponId: 'verdict-arc', level: 3, cooldown: 0 },
      { weaponId: 'stormchain', level: 3, cooldown: 0 },
      { weaponId: 'ember-wake', level: 3, cooldown: 0 },
    );
    for (const passive of PASSIVES) {
      run.passives[passive.id] = passive.maxStacks;
    }
    run.pendingLevelUps = 1;
    run.phase = 'playing';
    beginLevelUp(run);
    expect(run.phase).toBe('playing');
    expect(run.pendingLevelUps).toBe(0);
  });
});
