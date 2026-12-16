import type { Collider, Vec3 } from '../world/types';

export interface HorizontalResolution {
  x: number;
  z: number;
  normal: Vec3 | null;
}

function resolveCircle(
  x: number,
  z: number,
  radius: number,
  collider: Extract<Collider, { kind: 'circle' }>,
): HorizontalResolution | null {
  const dx = x - collider.x;
  const dz = z - collider.z;
  const distance = Math.hypot(dx, dz);
  const minimum = radius + collider.radius;
  if (distance >= minimum) {
    return null;
  }
  if (distance < 1e-6) {
    return { x: collider.x + minimum, z, normal: { x: 1, y: 0, z: 0 } };
  }
  const nx = dx / distance;
  const nz = dz / distance;
  return {
    x: collider.x + nx * minimum,
    z: collider.z + nz * minimum,
    normal: { x: nx, y: 0, z: nz },
  };
}

function resolveBox(
  x: number,
  z: number,
  radius: number,
  collider: Extract<Collider, { kind: 'box' }>,
): HorizontalResolution | null {
  const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
  const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distance = Math.hypot(dx, dz);

  if (distance > 1e-6) {
    if (distance >= radius) {
      return null;
    }
    const nx = dx / distance;
    const nz = dz / distance;
    return {
      x: closestX + nx * radius,
      z: closestZ + nz * radius,
      normal: { x: nx, y: 0, z: nz },
    };
  }

  const toMinX = x - collider.minX;
  const toMaxX = collider.maxX - x;
  const toMinZ = z - collider.minZ;
  const toMaxZ = collider.maxZ - z;
  const minimum = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);

  if (minimum === toMinX) {
    return { x: collider.minX - radius, z, normal: { x: -1, y: 0, z: 0 } };
  }
  if (minimum === toMaxX) {
    return { x: collider.maxX + radius, z, normal: { x: 1, y: 0, z: 0 } };
  }
  if (minimum === toMinZ) {
    return { x, z: collider.minZ - radius, normal: { x: 0, y: 0, z: -1 } };
  }
  return { x, z: collider.maxZ + radius, normal: { x: 0, y: 0, z: 1 } };
}

export function resolveHorizontal(
  x: number,
  z: number,
  radius: number,
  bottomY: number,
  topY: number,
  colliders: readonly Collider[],
): HorizontalResolution {
  let resolvedX = x;
  let resolvedZ = z;
  let normal: Vec3 | null = null;

  for (let pass = 0; pass < 2; pass += 1) {
    for (const collider of colliders) {
      if (bottomY >= collider.maxY || topY <= collider.minY) {
        continue;
      }
      const result =
        collider.kind === 'circle'
          ? resolveCircle(resolvedX, resolvedZ, radius, collider)
          : resolveBox(resolvedX, resolvedZ, radius, collider);
      if (result) {
        resolvedX = result.x;
        resolvedZ = result.z;
        normal = result.normal;
      }
    }
  }

  return { x: resolvedX, z: resolvedZ, normal };
}
