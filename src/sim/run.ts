import type { CardDef, PassiveId } from '../data/types';
import { VESPER } from '../data/characters';
import { STAGE_VERDANT_T1 } from '../data/stages';
import type { World } from '../world/types';
import { createRng } from '../core/rng';
import { computeStats, xpToNext } from './stats';
import { EnemyPool, moveEnemy, stepEnemyAction, type EnemyState } from './enemies';
import { SpatialHash } from './spatialHash';
import type { PlayerState } from './player';
import { damagePlayer } from './damage';
import { tickStatuses } from './status';
import { spawnProjectile, type ProjectileContext } from './projectiles';
import { stepHazards, stepProjectiles, stepWeapons, type WeaponSlot } from './weapons';
import { generateOffers, applyCard } from './cards';
import { spawnGem, updateGems, type XpGem } from './xp';
import { createDirector, stepDirector, type DirectorState } from './director';
import { createBossState, stepBoss, type BossState } from './boss';

export type RunPhase = 'playing' | 'levelup' | 'dead' | 'won';

export interface RunState extends ProjectileContext {
  seed: number;
  tick: number;
  elapsed: number;
  phase: RunPhase;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  offers: CardDef[];
  passives: Partial<Record<PassiveId, number>>;
  enemyPool: EnemyPool;
  gems: XpGem[];
  weaponSlots: WeaponSlot[];
  bossId: number | null;
  bossDefeated: boolean;
  boss: BossState | null;
  director: DirectorState;
  stage: typeof STAGE_VERDANT_T1;
}

export function createRun(seed: number, player: PlayerState): RunState {
  const pool = new EnemyPool();
  const stats = computeStats(VESPER.baseStats, {});
  player.maxHealth = stats.maxHealth;
  player.health = stats.maxHealth;

  const run: RunState = {
    seed,
    tick: 0,
    elapsed: 0,
    phase: 'playing',
    level: 1,
    playerLevel: 1,
    xp: 0,
    xpToNext: xpToNext(1),
    pendingLevelUps: 0,
    offers: [],
    passives: {},
    stats,
    rng: createRng(seed),
    events: [],
    kills: 0,
    damageCooldown: 0,
    enemies: pool.enemies,
    enemyPool: pool,
    weaponSlots: [{ weaponId: VESPER.startingWeapon, level: 1, cooldown: 0 }],
    projectiles: [],
    hazards: [],
    gems: [],
    bossId: null,
    bossDefeated: false,
    boss: null,
    director: createDirector(STAGE_VERDANT_T1),
    stage: STAGE_VERDANT_T1,
  };

  run.onKill = (enemy: EnemyState) => {
    if (enemy.tier === 'boss') {
      run.bossDefeated = true;
    }
    spawnGem(run, enemy);
  };

  return run;
}

export function restartRun(seed: number, player: PlayerState): RunState {
  return createRun(seed, player);
}

export function beginLevelUp(run: RunState): void {
  if (run.pendingLevelUps <= 0 || run.phase !== 'playing') {
    return;
  }

  const offers = generateOffers(run);
  if (offers.length === 0) {
    run.pendingLevelUps = 0;
    run.offers = [];
    return;
  }

  run.phase = 'levelup';
  run.offers = offers;
}

export function chooseCard(run: RunState, player: PlayerState, index: number): boolean {
  if (run.phase !== 'levelup') {
    return false;
  }

  const card = run.offers[index];
  if (!card) {
    return false;
  }

  applyCard(run, player, card);
  run.pendingLevelUps = Math.max(0, run.pendingLevelUps - 1);

  if (run.pendingLevelUps > 0) {
    const offers = generateOffers(run);
    if (offers.length > 0) {
      run.offers = offers;
      return true;
    }
    run.pendingLevelUps = 0;
  }

  run.offers = [];
  run.phase = 'playing';
  return true;
}

function spawnEnemyProjectile(run: RunState, enemy: EnemyState, direction: { x: number; z: number }): void {
  spawnProjectile(run, {
    kind: 'enemy',
    weaponId: null,
    position: { ...enemy.position },
    velocity: { x: direction.x * 8, y: 0, z: direction.z * 8 },
    radius: 0.4,
    damage: 5,
    life: 2.5,
    pierceLeft: 0,
    bouncesLeft: 0,
    hostile: true,
  });
}

export function stepRun(run: RunState, player: PlayerState, dt: number, world: World): void {
  if (run.phase !== 'playing' || dt <= 0) {
    return;
  }

  run.playerLevel = run.level;
  run.damageCooldown = Math.max(0, run.damageCooldown - dt);

  const spawnedBoss = stepDirector(run.director, run, player.position, dt, world);
  if (spawnedBoss) {
    run.bossId = spawnedBoss.id;
    run.boss = createBossState(spawnedBoss.id);
  }

  stepWeapons(run, player.position, dt, world);
  stepProjectiles(run, player, dt, world);
  stepHazards(run, dt, world);

  const hash = new SpatialHash<EnemyState>(8);
  for (const enemy of run.enemies) {
    if (enemy.active) {
      hash.insert(enemy, enemy.position.x, enemy.position.z);
    }
  }

  run.enemyPool.forEachActive((enemy) => {
    tickStatuses(run, enemy, dt);
    if (!enemy.active) {
      return;
    }

    if (run.boss && enemy.id === run.bossId && enemy.statuses.stunRemaining <= 0) {
      stepBoss(run, run.boss, enemy, player, dt);
      if (!enemy.active) {
        return;
      }
    }

    const neighbors = hash.queryCircle(
      enemy.position.x,
      enemy.position.z,
      enemy.radius + 2,
    );
    moveEnemy(enemy, player.position, neighbors, dt, world);
    stepEnemyAction(enemy, player.position, dt, {
      damagePlayer: (amount) => {
        damagePlayer(run, player, amount);
      },
      fireProjectile: (source, direction) => {
        spawnEnemyProjectile(run, source, direction);
      },
    });
  });

  updateGems(run, player.position, dt);
  run.elapsed += dt;
  run.tick += 1;

  if (player.health <= 0) {
    run.phase = 'dead';
    run.events.push({
      type: 'lose',
      elapsed: run.elapsed,
      level: run.level,
      kills: run.kills,
    });
    return;
  }

  if (run.bossDefeated) {
    run.phase = 'won';
    run.events.push({
      type: 'win',
      elapsed: run.elapsed,
      level: run.level,
      kills: run.kills,
    });
    return;
  }

  beginLevelUp(run);
}
