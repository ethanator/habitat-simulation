import type { EntityId } from "./ecs";
import { distance, type Vec3 } from "./vec3";

/** Uniform-grid spatial hash rebuilt once per tick. Keeps forage/hunt/mate neighbor queries
 * close to O(1) per lookup instead of O(n) scans as population grows into the hundreds. */
export class SpatialGrid {
  private cells = new Map<string, Array<{ entity: EntityId; position: Vec3 }>>();
  private positions = new Map<EntityId, Vec3>();

  constructor(private cellSize: number) {}

  private cellKey(pos: Vec3): string {
    const cx = Math.floor(pos.x / this.cellSize);
    const cz = Math.floor(pos.z / this.cellSize);
    return `${cx},${cz}`;
  }

  private cellCoords(pos: Vec3): [number, number] {
    return [Math.floor(pos.x / this.cellSize), Math.floor(pos.z / this.cellSize)];
  }

  clear(): void {
    this.cells.clear();
    this.positions.clear();
  }

  insert(entity: EntityId, position: Vec3): void {
    const key = this.cellKey(position);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = [];
      this.cells.set(key, bucket);
    }
    bucket.push({ entity, position });
    this.positions.set(entity, position);
  }

  positionOf(entity: EntityId): Vec3 | undefined {
    return this.positions.get(entity);
  }

  /** Calls `visit` for every entity in cells overlapping `radius` around `center`. Callers
   * still need an exact distance check since this yields cell-level candidates. */
  forEachNear(center: Vec3, radius: number, visit: (entity: EntityId, position: Vec3) => void): void {
    const [cx, cz] = this.cellCoords(center);
    const span = Math.ceil(radius / this.cellSize) + 1;
    for (let dz = -span; dz <= span; dz++) {
      for (let dx = -span; dx <= span; dx++) {
        const bucket = this.cells.get(`${cx + dx},${cz + dz}`);
        if (!bucket) continue;
        for (const { entity, position } of bucket) {
          visit(entity, position);
        }
      }
    }
  }

  nearestWithin(
    center: Vec3,
    radius: number,
    predicate: (entity: EntityId) => boolean,
  ): { entity: EntityId; distance: number } | undefined {
    let best: { entity: EntityId; distance: number } | undefined;
    this.forEachNear(center, radius, (entity, pos) => {
      if (!predicate(entity)) return;
      const dist = distance(center, pos);
      if (dist <= radius && (!best || dist < best.distance)) {
        best = { entity, distance: dist };
      }
    });
    return best;
  }
}
