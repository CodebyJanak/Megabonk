import type { StageDef } from './types';

export const STAGE_VERDANT_T1: StageDef = {
  id: 'verdant-1',
  name: 'Verdant Reach — Tier 1',
  duration: 600,
  eliteAfter: 390,
  eliteChance: 0.05,
  spawnRules: [
    { enemy: 'brambleling', start: 0, end: 600, interval: 1.5, batch: 5 },
    { enemy: 'thornrunner', start: 45, end: 600, interval: 2.2, batch: 3 },
    { enemy: 'mossbrute', start: 165, end: 600, interval: 5, batch: 1 },
    { enemy: 'sporeling', start: 240, end: 600, interval: 3, batch: 2 },
    { enemy: 'brambleling', start: 540, end: 600, interval: 0.9, batch: 12 },
  ],
  events: [
    { at: 270, type: 'miniboss', enemy: 'hollow-warden', label: 'A Hollow Warden stirs.' },
    { at: 420, type: 'miniboss', enemy: 'hollow-warden', label: 'Another Hollow Warden rises.' },
    { at: 600, type: 'boss', enemy: 'rootbound-colossus', label: 'The Rootbound Colossus awakens.' },
  ],
};
