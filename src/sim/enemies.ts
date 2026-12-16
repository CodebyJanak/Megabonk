import type { EnemyDef, EnemyId, EnemyTier } from '../data/types';
import type { Vec3, World } from '../world/types';

export interface EnemyStatus {
  burnRemaining: number;
  burnDps: number;
  burnTick: number;
  stunRemaining: number;
}

export interface EnemyState {
  id: number;
  defId: EnemyId;
  tier: EnemyTier;
  position: Vec3;
  velocity: Vec3;
  knockback: Vec3;
  health: number;
  maxHealth: number;
  speed: number;
  radius: number;
  contactDamage: number;
  xp: number;
  armor: number;
  color: number;
  scale: number;
  ranged: boolean;
  active: boolean;
  elite: boolean;
  hitFlash: number;
  statuses: EnemyStatus;
  attackTimer: number;
  telegraphTimer: number;
  slamCooldown: number;
  volleyCooldown: number;
  summonCooldown: number;
  enraged: boolean;
}

export interface SpawnOptions {
  elite?: boolean;
  healthMultiplier?: number;
  damageMultiplier?: number;
}

function blankEnemy(): EnemyState {
  return {
    id: 0,
    defId: 'brambleling',
    tier: 'standard',
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    knockback: { x: 0, y: 0, z: 0 },
    health: 1,
    maxHealth: 1,
    speed: 1,
    radius: 0.5,
    contactDamage: 0,
    xp: 0,
    armor: 0,
    color: 0xffffff,
    scale: 1,
    ranged: false,
    active: false,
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

export class EnemyPool {
  readonly capacity: number;
  readonly enemies: EnemyState[] = [];
  private nextId = 1;

  constructor(capacity = 600) {
    this.capacity = Math.max(1, capacity);
  }

  get activeCount(): number {
    let count = 0;
    for (const enemy of this.enemies) {
      if (enemy.active) {
        count += 1;
      }
    }
    return count;
  }

  spawn(def: EnemyDef, position: Vec3, options: SpawnOptions = {}): EnemyState | null {
    const elite = Boolean(options.elite) && def.tier === 'standard';
    const healthMultiplier = (options.healthMultiplier ?? 1) * (elite ? 2 : 1);
    const damageMultiplier = (options.damageMultiplier ?? 1) * (elite ? 1.25 : 1);
    let enemy = this.enemies.find((candidate) => !candidate.active);

    if (!enemy) {
      if (this.enemies.length >= this.capacity) {
        return null;
      }
      enemy = blankEnemy();
      this.enemies.push(enemy);
    }

    enemy.id = this.nextId;
    this.nextId += 1;
    enemy.defId = def.id;
    enemy.tier = def.tier;
    enemy.position.x = position.x;
    enemy.position.y = position.y;
    enemy.position.z = position.z;
    enemy.velocity.x = 0;
    enemy.velocity.y = 0;
    enemy.velocity.z = 0;
    enemy.knockback.x = 0;
    enemy.knockback.y = 0;
    enemy.knockback.z = 0;
    enemy.maxHealth = def.maxHealth * healthMultiplier;
    enemy.health = enemy.maxHealth;
    enemy.speed = def.speed;
    enemy.radius = def.radius;
    enemy.contactDamage = def.contactDamage * damageMultiplier;
    enemy.xp = def.xp * (elite ? 2 : 1);
    enemy.armor = def.armor;
    enemy.color = def.color;
    enemy.scale = def.scale * (elite ? 1.2 : 1);
    enemy.ranged = def.ranged;
    enemy.active = true;
    enemy.elite = elite;
    enemy.hitFlash = 0;
    enemy.statuses.burnRemaining = 0;
    enemy.statuses.burnDps = 0;
    enemy.statuses.burnTick = 0;
    enemy.statuses.stunRemaining = 0;
    enemy.attackTimer = 0;
    enemy.telegraphTimer = 0;
    enemy.slamCooldown = 0;
    enemy.volleyCooldown = 0;
    enemy.summonCooldown = 0;
    enemy.enraged = false;
    return enemy;
  }

  forEachActive(visit: (enemy: EnemyState) => void): void {
    for (const enemy of this.enemies) {
      if (enemy.active) {
        visit(enemy);
      }
    }
  }

  find(id: number): EnemyState | null {
    return this.enemies.find((enemy) => enemy.active && enemy.id === id) ?? null;
  }

  clear(): void {
    for (const enemy of this.enemies) {
      enemy.active = false;
    }
    this.nextId = 1;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function separationVector(enemy: EnemyState, neighbors: readonly EnemyState[]): Vec3 {
  let x = 0;
  let z = 0;
  for (const neighbor of neighbors) {
    if (!neighbor.active || neighbor.id === enemy.id) {
      continue;
    }
    const dx = enemy.position.x - neighbor.position.x;
    const dz = enemy.position.z - neighbor.position.z;
    const distance = Math.hypot(dx, dz);
    const desired = enemy.radius + neighbor.radius + 0.2;
    if (distance >= desired) {
      continue;
    }
    if (distance < 1e-5) {
      const angle = (enemy.id * 2.399963) % (Math.PI * 2);
      x += Math.cos(angle);
      z += Math.sin(angle);
      continue;
    }
    const weight = (desired - distance) / desired;
    x += (dx / distance) * weight;
    z += (dz / distance) * weight;
  }
  return { x, y: 0, z };
}

export function moveEnemy(
  enemy: EnemyState,
  target: Vec3,
  neighbors: readonly EnemyState[],
  dt: number,
  world: World,
): void {
  if (!enemy.active || dt <= 0) {
    return;
  }

  const toX = target.x - enemy.position.x;
  const toZ = target.z - enemy.position.z;
  const distance = Math.hypot(toX, toZ);
  const pursuitX = distance > 1e-5 ? toX / distance : 0;
  const pursuitZ = distance > 1e-5 ? toZ / distance : 0;
  const separation = separationVector(enemy, neighbors);
  let desiredX = pursuitX + separation.x * 1.5;
  let desiredZ = pursuitZ + separation.z * 1.5;
  const desiredLength = Math.hypot(desiredX, desiredZ);
  if (desiredLength > 1e-5) {
    desiredX /= desiredLength;
    desiredZ /= desiredLength;
  }

  if (enemy.statuses.stunRemaining <= 0) {
    enemy.velocity.x = desiredX * enemy.speed;
    enemy.velocity.z = desiredZ * enemy.speed;
  } else {
    enemy.velocity.x = 0;
    enemy.velocity.z = 0;
  }

  enemy.knockback.x *= Math.exp(-8 * dt);
  enemy.knockback.z *= Math.exp(-8 * dt);
  if (Math.abs(enemy.knockback.x) < 0.01) {
    enemy.knockback.x = 0;
  }
  if (Math.abs(enemy.knockback.z) < 0.01) {
    enemy.knockback.z = 0;
  }

  enemy.position.x += (enemy.velocity.x + enemy.knockback.x) * dt;
  enemy.position.z += (enemy.velocity.z + enemy.knockback.z) * dt;
  enemy.position.x = clamp(enemy.position.x, world.bounds.minX, world.bounds.maxX);
  enemy.position.z = clamp(enemy.position.z, world.bounds.minZ, world.bounds.maxZ);
  enemy.position.y = world.heightAt(enemy.position.x, enemy.position.z) + enemy.radius * 0.5;
}

export interface EnemyActionSink {
  damagePlayer(amount: number): void;
  fireProjectile(enemy: EnemyState, direction: Vec3): void;
}

export function stepEnemyAction(
  enemy: EnemyState,
  playerPosition: Vec3,
  dt: number,
  sink: EnemyActionSink,
): void {
  if (!enemy.active) {
    return;
  }

  enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);
  const dx = playerPosition.x - enemy.position.x;
  const dz = playerPosition.z - enemy.position.z;
  const distance = Math.hypot(dx, dz);

  if (enemy.ranged && distance > 2.5 && distance <= 14 && enemy.attackTimer <= 0) {
    const direction =
      distance > 1e-5
        ? { x: dx / distance, y: 0, z: dz / distance }
        : { x: 1, y: 0, z: 0 };
    sink.fireProjectile(enemy, direction);
    enemy.attackTimer = 2.2;
  }

  if (distance <= enemy.radius + 0.45) {
    sink.damagePlayer(enemy.contactDamage);
  }
}

export function knockbackEnemy(enemy: EnemyState, from: Vec3, force: number): void {
  const dx = enemy.position.x - from.x;
  const dz = enemy.position.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-5) {
    enemy.knockback.x += force;
    return;
  }
  enemy.knockback.x += (dx / length) * force;
  enemy.knockback.z += (dz / length) * force;
}
