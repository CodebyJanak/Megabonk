import { createRng } from '../core/rng';
import { BIOMES } from './biomes';
import type { BiomeId, Collider, Prop, Vec3, World, WorldBounds } from './types';

const BOUNDS: WorldBounds = { minX: -80, maxX: 80, minZ: -80, maxZ: 80 };
const NORMAL_EPSILON = 0.2;

export function terrainNormal(heightAt: (x: number, z: number) => number, x: number, z: number): Vec3 {
  const hLeft = heightAt(x - NORMAL_EPSILON, z);
  const hRight = heightAt(x + NORMAL_EPSILON, z);
  const hBack = heightAt(x, z - NORMAL_EPSILON);
  const hFront = heightAt(x, z + NORMAL_EPSILON);
  const nx = hLeft - hRight;
  const nz = hBack - hFront;
  const ny = NORMAL_EPSILON * 2;
  const length = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / length, y: ny / length, z: nz / length };
}

function propCollider(prop: Prop, y: number): Collider {
  const height = prop.kind === 'tree' ? 4.5 : prop.kind === 'grave' ? 1.2 : 2.2;
  const radius = prop.kind === 'tree' ? 0.55 : prop.kind === 'cactus' ? 0.45 : 0.6;
  return {
    kind: 'circle',
    x: prop.x,
    z: prop.z,
    radius: radius * prop.scale,
    minY: y - 0.2,
    maxY: y + height * prop.scale,
  };
}

function generateProps(
  seed: number,
  config: (typeof BIOMES)[BiomeId],
  heightAt: (x: number, z: number) => number,
): { props: Prop[]; colliders: Collider[] } {
  const rng = createRng(seed ^ 0x5f3759df);
  const props: Prop[] = [];
  const colliders: Collider[] = [];
  let attempts = 0;

  while (props.length < config.propCount && attempts < config.propCount * 12) {
    attempts += 1;
    const x = rng.range(BOUNDS.minX + 4, BOUNDS.maxX - 4);
    const z = rng.range(BOUNDS.minZ + 4, BOUNDS.maxZ - 4);
    if (Math.hypot(x, z) < 7) {
      continue;
    }
    const scale = rng.range(0.7, 1.5);
    const prop: Prop = {
      kind: config.propKind,
      x,
      z,
      scale,
      rotation: rng.range(0, Math.PI * 2),
    };
    props.push(prop);
    colliders.push(propCollider(prop, heightAt(x, z)));
  }

  return { props, colliders };
}

export interface CreateWorldOptions {
  seed: number;
  biome: BiomeId;
}

export function createWorld({ seed, biome }: CreateWorldOptions): World {
  const config = BIOMES[biome];
  const rng = createRng(seed);
  const phaseA = rng.range(0, Math.PI * 2);
  const phaseB = rng.range(0, Math.PI * 2);
  const phaseC = rng.range(0, Math.PI * 2);
  const mudPhase = rng.range(0, Math.PI * 2);

  const heightAt = (x: number, z: number): number => {
    const rolling =
      Math.sin(x * config.frequency + phaseA) *
      Math.cos(z * config.frequency * 0.83 + phaseB);
    const detail = Math.sin((x + z) * config.detailFrequency + phaseC);
    const ridges = Math.sin(x * config.frequency * 0.45 + z * 0.11 + phaseA * 0.5) * 0.12;
    return config.baseHeight + rolling * config.amplitude + detail * config.detailAmplitude + ridges;
  };

  const normalAt = (x: number, z: number): Vec3 => terrainNormal(heightAt, x, z);

  const surfaceAt = (x: number, z: number): 'ground' | 'water' | 'mud' => {
    const height = heightAt(x, z);
    if (config.waterLevel !== null && height <= config.waterLevel) {
      return 'water';
    }
    const mud = Math.sin(x * 0.37 + z * 0.53 + mudPhase) * 0.5 + 0.5;
    if (mud > 0.82 - config.mudBias) {
      return 'mud';
    }
    return 'ground';
  };

  const { props, colliders } = generateProps(seed, config, heightAt);
  const spawnY = heightAt(0, 0) + 0.05;

  return {
    id: `${biome}-${seed}`,
    seed,
    biome,
    bounds: { ...BOUNDS },
    spawn: { x: 0, y: spawnY, z: 0 },
    waterLevel: config.waterLevel,
    heightAt,
    normalAt,
    surfaceAt,
    colliders,
    props,
  };
}
