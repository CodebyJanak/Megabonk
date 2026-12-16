export type WeaponId =
  | 'cinderbolt'
  | 'verdict-arc'
  | 'stormchain'
  | 'ember-wake'
  | 'stone-halo'
  | 'rattle-skip'
  | 'thornshot';

export type PassiveId =
  | 'whetstone'
  | 'quickhand'
  | 'keen-eye'
  | 'deep-cut'
  | 'iron-heart'
  | 'barkskin'
  | 'featherstep'
  | 'lodestone';

export type EnemyId =
  | 'brambleling'
  | 'thornrunner'
  | 'mossbrute'
  | 'sporeling'
  | 'hollow-warden'
  | 'rootbound-colossus';

export type WeaponBehavior =
  | 'fireball'
  | 'melee'
  | 'chain'
  | 'trail'
  | 'orbit'
  | 'bounce'
  | 'pierce';

export type EnemyTier = 'standard' | 'miniboss' | 'boss';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  behavior: WeaponBehavior;
  power: number;
  cooldown: number;
  maxLevel: number;
  range: number;
  projectileSpeed: number;
  count: number;
  pierce: number;
  procCoefficient: number;
  radius: number;
  duration: number;
  bounces: number;
  chains: number;
  description: string;
}

export interface PassiveDef {
  id: PassiveId;
  name: string;
  stat: StatKey;
  mode: 'flat' | 'additive';
  amount: number;
  maxStacks: number;
  description: string;
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  tier: EnemyTier;
  maxHealth: number;
  speed: number;
  radius: number;
  contactDamage: number;
  xp: number;
  armor: number;
  color: number;
  scale: number;
  ranged: boolean;
}

export interface CharacterDef {
  id: 'vesper';
  name: string;
  startingWeapon: WeaponId;
  weaponSlots: number;
  baseStats: StatBlock;
  passive: string;
}

export type StatKey =
  | 'damage'
  | 'attackSpeed'
  | 'critChance'
  | 'critDamage'
  | 'armor'
  | 'evasion'
  | 'maxHealth'
  | 'pickupRange'
  | 'moveSpeed';

export type StatBlock = Record<StatKey, number>;

export interface CardDef {
  id: string;
  kind: 'weapon' | 'passive';
  targetId: WeaponId | PassiveId;
  level: number;
  title: string;
  description: string;
}

export interface SpawnRule {
  enemy: EnemyId;
  start: number;
  end: number;
  interval: number;
  batch: number;
}

export interface StageEvent {
  at: number;
  type: 'miniboss' | 'boss';
  enemy: EnemyId;
  label: string;
}

export interface StageDef {
  id: string;
  name: string;
  duration: number;
  eliteAfter: number;
  eliteChance: number;
  spawnRules: SpawnRule[];
  events: StageEvent[];
}
