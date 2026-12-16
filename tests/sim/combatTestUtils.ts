import { createRng } from '../../src/core/rng';
import type { Rng } from '../../src/core/rng';
import type { StatBlock } from '../../src/data/types';
import { BASE_STATS } from '../../src/data/stats';
import type { EnemyState } from '../../src/sim/enemies';
import type { PlayerState } from '../../src/sim/player';
import type { GameEvent } from '../../src/sim/events';
import type { DamageContext } from '../../src/sim/damage';
import type { WeaponContext, WeaponSlot } from '../../src/sim/weapons';
import type { WeaponId } from '../../src/data/types';

export interface TestContext extends DamageContext {
  onKill?: (enemy: EnemyState) => void;
}

export function baseRng(): Rng {
  return createRng(1);
}

export function makeContext(
  statOverrides: Partial<StatBlock> = {},
  rng: Rng = createRng(1),
): TestContext {
  return {
    events: [] as GameEvent[],
    rng,
    playerLevel: 1,
    stats: { ...BASE_STATS, ...statOverrides },
    kills: 0,
    damageCooldown: 0,
  };
}

export function makeEnemy(
  overrides: Partial<{
    health: number;
    maxHealth: number;
    armor: number;
    tier: 'standard' | 'miniboss' | 'boss';
    position: { x: number; y: number; z: number };
    ranged: boolean;
    contactDamage: number;
  }> = {},
): EnemyState {
  const maxHealth = overrides.maxHealth ?? 22;
  return {
    id: 1,
    defId: 'brambleling',
    tier: overrides.tier ?? 'standard',
    position: overrides.position ?? { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    knockback: { x: 0, y: 0, z: 0 },
    health: overrides.health ?? maxHealth,
    maxHealth,
    speed: 3,
    radius: 0.5,
    contactDamage: overrides.contactDamage ?? 4,
    xp: 1,
    armor: overrides.armor ?? 0,
    color: 0xffffff,
    scale: 1,
    ranged: overrides.ranged ?? false,
    active: true,
    elite: false,
    hitFlash: 0,
    statuses: {
      burnRemaining: 0,
      burnDps: 0,
      burnTick: 0,
      stunRemaining: 0,
    },
    attackTimer: 0,
    telegraphTimer: 0,
    slamCooldown: 0,
    volleyCooldown: 0,
    summonCooldown: 0,
    enraged: false,
  };
}

export function makePlayer(position: { x: number; z: number } = { x: 0, z: 0 }): PlayerState {
  return {
    position: { x: position.x, y: 0, z: position.z },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    sliding: false,
    jumpsRemaining: 1,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    wallContact: false,
    wallNormal: null,
    wallHugTimer: 0,
    wallClimbing: false,
    shiftUsed: false,
    health: 100,
    maxHealth: 100,
    lastFallDamage: 0,
    facingYaw: 0,
    fallStartY: 0,
  };
}


export function makeWeaponContext(
  weaponIds: WeaponId[],
  enemies: EnemyState[],
  playerLevel = 1,
): WeaponContext {
  const context = makeContext();
  return {
    ...context,
    playerLevel,
    enemies,
    weaponSlots: weaponIds.map(
      (weaponId): WeaponSlot => ({ weaponId, level: 1, cooldown: 0 }),
    ),
    projectiles: [],
    hazards: [],
  };
}
