import type { Rng } from '../core/rng';
import type { StatBlock, StatKey } from '../data/types';
import { BASE_STATS } from '../data/stats';

export { BASE_STATS };

const STAT_KEYS = Object.keys(BASE_STATS) as StatKey[];

export interface StatMods {
  flat?: Partial<StatBlock>;
  additive?: Partial<StatBlock>;
  multiplicative?: Partial<StatBlock>;
}

export function computeStats(base: StatBlock, mods: StatMods): StatBlock {
  const result = {} as StatBlock;
  for (const key of STAT_KEYS) {
    const value =
      (base[key] + (mods.flat?.[key] ?? 0)) *
      (1 + (mods.additive?.[key] ?? 0)) *
      (mods.multiplicative?.[key] ?? 1);
    result[key] = value;
  }
  return result;
}

export function xpToNext(level: number): number {
  return Math.min(9999, 5 + 5.325 * Math.pow(level, 1.065));
}

export function critMultiplier(crits: number): number {
  if (crits <= 0) {
    return 1;
  }
  if (crits === 1) {
    return 2;
  }
  return Math.pow(1 + crits / 2, 2);
}

export function rollCrits(rng: Rng, chance: number): number {
  if (!Number.isFinite(chance) || chance <= 0) {
    return 0;
  }
  const guaranteed = Math.floor(chance);
  const remainder = chance - guaranteed;
  return guaranteed + (remainder > 0 && rng.chance(remainder) ? 1 : 0);
}

export function armorReduction(armor: number): number {
  if (!Number.isFinite(armor) || armor <= 0) {
    return 0;
  }
  return (armor / (armor + 0.75)) * 0.999;
}

export function evasionChance(evasion: number): number {
  if (!Number.isFinite(evasion) || evasion <= 0) {
    return 0;
  }
  return (evasion / (evasion + 1)) * 0.999;
}

export function procChance(
  maxChance: number,
  copies: number,
  perCopy: number,
  k: number,
  coefficient = 1,
): number {
  const x = Math.max(0, copies) * Math.max(0, perCopy);
  if (x <= 0 || maxChance <= 0) {
    return 0;
  }
  return maxChance * (x / (x + k)) * coefficient;
}

export function damageAfterDefense(raw: number, armor: number, boss = false): number {
  const effectiveArmor = boss ? armor * 0.5 : armor;
  return Math.max(1, raw * (1 - armorReduction(effectiveArmor)));
}

export function weaponDamage(playerLevel: number, power: number, finalDamage: number): number {
  return (8 + playerLevel) * power * finalDamage;
}
