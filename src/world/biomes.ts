import type { BiomeId, PropKind } from './types';

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  groundColor: number;
  accentColor: number;
  fogColor: number;
  skyColor: number;
  baseHeight: number;
  amplitude: number;
  frequency: number;
  detailAmplitude: number;
  detailFrequency: number;
  waterLevel: number | null;
  propKind: PropKind;
  propColor: number;
  propCount: number;
  mudBias: number;
}

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  verdant: {
    id: 'verdant',
    name: 'Verdant Reach',
    groundColor: 0x3d6b4c,
    accentColor: 0x274a35,
    fogColor: 0x12241f,
    skyColor: 0x8fc7c0,
    baseHeight: 0,
    amplitude: 0.75,
    frequency: 0.17,
    detailAmplitude: 0.24,
    detailFrequency: 0.36,
    waterLevel: -0.28,
    propKind: 'tree',
    propColor: 0x2f5f3e,
    propCount: 110,
    mudBias: 0,
  },
  sunscar: {
    id: 'sunscar',
    name: 'Sunscar Dunes',
    groundColor: 0xb98a4b,
    accentColor: 0x8a6134,
    fogColor: 0x3a2b1c,
    skyColor: 0xe0b170,
    baseHeight: 0.2,
    amplitude: 0.55,
    frequency: 0.13,
    detailAmplitude: 0.34,
    detailFrequency: 0.24,
    waterLevel: null,
    propKind: 'cactus',
    propColor: 0x4e7a3d,
    propCount: 70,
    mudBias: -0.2,
  },
  mourning: {
    id: 'mourning',
    name: 'Mourning Hollow',
    groundColor: 0x4b4a5a,
    accentColor: 0x32313f,
    fogColor: 0x1a1924,
    skyColor: 0x77758f,
    baseHeight: 0,
    amplitude: 0.5,
    frequency: 0.2,
    detailAmplitude: 0.18,
    detailFrequency: 0.5,
    waterLevel: -0.35,
    propKind: 'grave',
    propColor: 0x6a6876,
    propCount: 90,
    mudBias: 0.25,
  },
};

export function isBiomeId(value: string): value is BiomeId {
  return value === 'verdant' || value === 'sunscar' || value === 'mourning';
}
