export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type BiomeId = 'verdant' | 'sunscar' | 'mourning';
export type Surface = 'ground' | 'water' | 'mud';
export type PropKind = 'tree' | 'cactus' | 'grave' | 'rock';

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  scale: number;
  rotation: number;
}

export interface CircleCollider {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
}

export interface BoxCollider {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export type Collider = CircleCollider | BoxCollider;

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface World {
  id: string;
  seed: number;
  biome: BiomeId;
  bounds: WorldBounds;
  spawn: Vec3;
  waterLevel: number | null;
  heightAt(x: number, z: number): number;
  normalAt(x: number, z: number): Vec3;
  surfaceAt(x: number, z: number): Surface;
  colliders: readonly Collider[];
  props: readonly Prop[];
}
