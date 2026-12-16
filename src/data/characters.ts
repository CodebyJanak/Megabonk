import type { CharacterDef } from './types';
import { BASE_STATS } from './stats';

export const VESPER: CharacterDef = {
  id: 'vesper',
  name: 'Vesper',
  startingWeapon: 'cinderbolt',
  weaponSlots: 4,
  baseStats: { ...BASE_STATS },
  passive: 'Fated Fortune',
};
