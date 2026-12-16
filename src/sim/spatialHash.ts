export class SpatialHash<T> {
  readonly cellSize: number;
  private readonly cells = new Map<string, T[]>();

  constructor(cellSize = 8) {
    this.cellSize = Math.max(1, cellSize);
  }

  clear(): void {
    this.cells.clear();
  }

  insert(item: T, x: number, z: number): void {
    const key = this.key(x, z);
    const bucket = this.cells.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      this.cells.set(key, [item]);
    }
  }

  queryCircle(x: number, z: number, radius: number): T[] {
    const minCellX = Math.floor((x - radius) / this.cellSize);
    const maxCellX = Math.floor((x + radius) / this.cellSize);
    const minCellZ = Math.floor((z - radius) / this.cellSize);
    const maxCellZ = Math.floor((z + radius) / this.cellSize);
    const radiusSquared = radius * radius;
    const found = new Set<T>();

    for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
      for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ += 1) {
        const bucket = this.cells.get(`${cellX},${cellZ}`);
        if (!bucket) {
          continue;
        }
        for (const item of bucket) {
          if (found.has(item)) {
            continue;
          }
          const candidate = item as T & { position?: { x: number; z: number }; x?: number; z?: number };
          const itemX = candidate.position?.x ?? candidate.x;
          const itemZ = candidate.position?.z ?? candidate.z;
          if (itemX === undefined || itemZ === undefined) {
            found.add(item);
            continue;
          }
          const dx = itemX - x;
          const dz = itemZ - z;
          if (dx * dx + dz * dz <= radiusSquared) {
            found.add(item);
          }
        }
      }
    }

    return [...found];
  }

  private key(x: number, z: number): string {
    return `${Math.floor(x / this.cellSize)},${Math.floor(z / this.cellSize)}`;
  }
}
