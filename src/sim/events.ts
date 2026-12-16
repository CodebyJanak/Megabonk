import type { WeaponId } from '../data/types';
import type { Vec3 } from '../world/types';

export type SoundCue = 'hit' | 'hurt' | 'pickup' | 'levelup' | 'boss' | 'win' | 'lose';

export type GameEvent =
  | {
      type: 'damage';
      target: 'enemy' | 'player';
      amount: number;
      crit: boolean;
      position: Vec3;
      enemyId?: number;
    }
  | { type: 'kill'; position: Vec3; enemyId: number; xp: number }
  | { type: 'dodge'; position: Vec3 }
  | { type: 'pickup'; position: Vec3; amount: number; level: number }
  | { type: 'levelup'; level: number }
  | { type: 'fire'; position: Vec3; weaponId: WeaponId }
  | { type: 'cue'; cue: SoundCue; position?: Vec3 }
  | { type: 'boss'; name: string; position: Vec3 }
  | { type: 'win'; elapsed: number; level: number; kills: number }
  | { type: 'lose'; elapsed: number; level: number; kills: number };
