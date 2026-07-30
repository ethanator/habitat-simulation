export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function lengthSquared(a: Vec3): number {
  return a.x * a.x + a.y * a.y + a.z * a.z;
}

export function length(a: Vec3): number {
  return Math.sqrt(lengthSquared(a));
}

export function distance(a: Vec3, b: Vec3): number {
  return length(sub(a, b));
}

export function distanceSquared(a: Vec3, b: Vec3): number {
  return lengthSquared(sub(a, b));
}

/** Mirrors glam's `Vec3::normalize_or_zero` — returns the zero vector for a near-zero input
 * instead of producing NaN, matching every call site's expectations in the ported systems. */
export function normalizeOrZero(a: Vec3): Vec3 {
  const len = length(a);
  return len > 1e-9 ? scale(a, 1 / len) : { x: 0, y: 0, z: 0 };
}

export function clampToHalfExtent(a: Vec3, halfExtent: number): Vec3 {
  return {
    x: Math.max(-halfExtent, Math.min(halfExtent, a.x)),
    y: 0,
    z: Math.max(-halfExtent, Math.min(halfExtent, a.z)),
  };
}
