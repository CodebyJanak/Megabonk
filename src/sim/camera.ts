import type { Vec3, World } from '../world/types';

export interface CameraState {
  yaw: number;
  pitch: number;
  distance: number;
}

export const DEFAULT_CAMERA: CameraState = {
  yaw: 0,
  pitch: 0.32,
  distance: 7,
};

export const MIN_PITCH = -0.25;
export const MAX_PITCH = 1.15;
export const DEFAULT_SENSITIVITY = 0.0024;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function updateCameraLook(
  camera: CameraState,
  mouseDX: number,
  mouseDY: number,
  sensitivity = DEFAULT_SENSITIVITY,
): CameraState {
  const dx = Number.isFinite(mouseDX) ? mouseDX : 0;
  const dy = Number.isFinite(mouseDY) ? mouseDY : 0;
  return {
    yaw: camera.yaw - dx * sensitivity,
    pitch: clamp(camera.pitch - dy * sensitivity, MIN_PITCH, MAX_PITCH),
    distance: camera.distance,
  };
}

export function cameraForward(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

export function cameraRight(yaw: number): { x: number; z: number } {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

export function cameraDesiredPosition(target: Vec3, camera: CameraState): Vec3 {
  const cosPitch = Math.cos(camera.pitch);
  return {
    x: target.x + Math.sin(camera.yaw) * cosPitch * camera.distance,
    y: target.y + Math.sin(camera.pitch) * camera.distance,
    z: target.z + Math.cos(camera.yaw) * cosPitch * camera.distance,
  };
}

function blockedByCollider(x: number, y: number, z: number, world: World): boolean {
  const margin = 0.2;
  for (const collider of world.colliders) {
    if (y < collider.minY - margin || y > collider.maxY + margin) {
      continue;
    }
    if (collider.kind === 'box') {
      if (
        x >= collider.minX - margin &&
        x <= collider.maxX + margin &&
        z >= collider.minZ - margin &&
        z <= collider.maxZ + margin
      ) {
        return true;
      }
    } else if (Math.hypot(x - collider.x, z - collider.z) <= collider.radius + margin) {
      return true;
    }
  }
  return false;
}

export function collisionAwareCamera(target: Vec3, desired: Vec3, world: World): Vec3 {
  const samples = 16;
  let safeX = target.x;
  let safeY = target.y + 0.4;
  let safeZ = target.z;

  for (let i = 1; i <= samples; i += 1) {
    const t = i / samples;
    const x = target.x + (desired.x - target.x) * t;
    const y = target.y + (desired.y - target.y) * t;
    const z = target.z + (desired.z - target.z) * t;
    const ground = world.heightAt(x, z) + 0.35;
    if (y < ground || blockedByCollider(x, y, z, world)) {
      break;
    }
    safeX = x;
    safeY = y;
    safeZ = z;
  }

  const ground = world.heightAt(safeX, safeZ) + 0.35;
  return { x: safeX, y: Math.max(safeY, ground), z: safeZ };
}
