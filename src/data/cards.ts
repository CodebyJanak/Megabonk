import { PASSIVES } from './passives';
import type { CardDef } from './types';
import { WEAPONS } from './weapons';

function buildCards(): CardDef[] {
  const cards: CardDef[] = [];
  for (const weapon of WEAPONS) {
    for (let level = 1; level <= weapon.maxLevel; level += 1) {
      cards.push({
        id: `weapon:${weapon.id}:${level}`,
        kind: 'weapon',
        targetId: weapon.id,
        level,
        title: level === 1 ? weapon.name : `${weapon.name} ${'I'.repeat(level)}`,
        description:
          level === 1
            ? weapon.description
            : `${weapon.name} damage increased by 25%.`,
      });
    }
  }
  for (const passive of PASSIVES) {
    for (let level = 1; level <= passive.maxStacks; level += 1) {
      cards.push({
        id: `passive:${passive.id}:${level}`,
        kind: 'passive',
        targetId: passive.id,
        level,
        title: level === 1 ? passive.name : `${passive.name} ${'I'.repeat(level)}`,
        description: passive.description,
      });
    }
  }
  return cards;
}

export const CARD_LIBRARY: readonly CardDef[] = buildCards();
