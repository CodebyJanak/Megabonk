import type { CardDef, PassiveId, StatBlock, WeaponId } from '../data/types';
import { CARD_LIBRARY } from '../data/cards';
import { PASSIVES } from '../data/passives';
import { VESPER } from '../data/characters';
import type { Rng } from '../core/rng';
import type { PlayerState } from './player';
import type { WeaponSlot } from './weapons';
import { computeStats } from './stats';

export interface CardContext {
  weaponSlots: WeaponSlot[];
  passives: Partial<Record<PassiveId, number>>;
  stats: StatBlock;
  rng: Rng;
}

const PASSIVE_BY_ID = new Map(PASSIVES.map((passive) => [passive.id, passive]));

function isAvailable(context: CardContext, card: CardDef): boolean {
  if (card.kind === 'weapon') {
    const slot = context.weaponSlots.find((entry) => entry.weaponId === card.targetId);
    if (slot) {
      return card.level === slot.level + 1;
    }
    return context.weaponSlots.length < VESPER.weaponSlots && card.level === 1;
  }

  const stacks = context.passives[card.targetId as PassiveId] ?? 0;
  return card.level === stacks + 1;
}

export function generateOffers(context: CardContext): CardDef[] {
  const available = CARD_LIBRARY.filter((card) => isAvailable(context, card));
  const offers: CardDef[] = [];
  while (available.length > 0 && offers.length < 3) {
    const index = context.rng.int(0, available.length - 1);
    const [card] = available.splice(index, 1);
    if (card) {
      offers.push(card);
    }
  }
  return offers;
}

function applyPassives(context: CardContext, player: PlayerState): void {
  const flat: Partial<StatBlock> = {};
  const additive: Partial<StatBlock> = {};

  for (const [id, stacks] of Object.entries(context.passives)) {
    const passive = PASSIVE_BY_ID.get(id as PassiveId);
    if (!passive || !stacks) {
      continue;
    }
    const amount = passive.amount * stacks;
    if (passive.mode === 'flat') {
      flat[passive.stat] = (flat[passive.stat] ?? 0) + amount;
    } else {
      additive[passive.stat] = (additive[passive.stat] ?? 0) + amount;
    }
  }

  const previousMax = context.stats.maxHealth;
  context.stats = computeStats(VESPER.baseStats, { flat, additive });
  player.maxHealth = context.stats.maxHealth;
  player.health = Math.min(
    player.maxHealth,
    player.health + Math.max(0, context.stats.maxHealth - previousMax),
  );
}

export function applyCard(context: CardContext, player: PlayerState, card: CardDef): void {
  if (card.kind === 'weapon') {
    const slot = context.weaponSlots.find((entry) => entry.weaponId === card.targetId);
    if (slot) {
      slot.level = card.level;
    } else if (context.weaponSlots.length < VESPER.weaponSlots) {
      context.weaponSlots.push({
        weaponId: card.targetId as WeaponId,
        level: 1,
        cooldown: 0,
      });
    }
  } else {
    context.passives[card.targetId as PassiveId] = card.level;
  }
  applyPassives(context, player);
}
