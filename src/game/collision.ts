import * as THREE from 'three';
import type { ZombieKind } from './types';

export interface ObstacleBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  active?: boolean;
}

export interface ZombieColliderTarget {
  id: number;
  kind: ZombieKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  fusionCount: number;
  pendingDeath: boolean;
}

export interface CapsuleDimensions {
  baseY: number;
  torsoTopY: number;
  headCenterY: number;
  bodyRadius: number;
  headRadius: number;
  weakspotMinY: number;
  weakspotMaxY: number;
}

/**
 * Computes exact, consistent 3D hitbox dimensions matching the visual zombie rig scale.
 */
export function getZombieCapsule(
  kind: ZombieKind,
  baseY: number,
  radius: number,
  fusionCount: number
): CapsuleDimensions {
  const fScale = 1 + (fusionCount - 1) * 0.22;
  const bodyHeight = (kind === 'boss' ? 2.55 : kind === 'brute' ? 1.85 : 1.48) * fScale;
  const headCenterY = baseY + (kind === 'boss' ? 2.68 : kind === 'brute' ? 1.94 : 1.56) * fScale;
  const headRadius = (kind === 'boss' ? 0.54 : kind === 'brute' ? 0.42 : 0.34) * fScale;
  const bodyRadius = radius * 1.08;
  return {
    baseY,
    torsoTopY: baseY + bodyHeight,
    headCenterY,
    bodyRadius,
    headRadius,
    weakspotMinY: headCenterY - headRadius * 0.9,
    weakspotMaxY: headCenterY + headRadius * 1.15,
  };
}

/**
 * Closest distance squared between 3D line segment P0->P1 and vertical segment (cx, y0, cz)->(cx, y1, cz).
 * Returns parametric t along P0->P1, hit point on ray, and squared distance.
 */
export function segmentToVerticalSegmentSq(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  cx: number,
  y0: number,
  y1: number,
  cz: number
): { distSq: number; t: number; hitX: number; hitY: number; hitZ: number } {
  const ux = p1x - p0x;
  const uy = p1y - p0y;
  const uz = p1z - p0z;
  const vy = y1 - y0;

  const wx = p0x - cx;
  const wy = p0y - y0;
  const wz = p0z - cz;

  const a = ux * ux + uy * uy + uz * uz; // dot(u, u)
  const b = uy * vy; // dot(u, v) since vx = 0, vz = 0
  const c = vy * vy; // dot(v, v)
  const d = ux * wx + uy * wy + uz * wz; // dot(u, w)
  const e = vy * wy; // dot(v, w)
  const denom = a * c - b * b;

  let sc: number;
  let sN: number;
  let sD = denom;
  let tc: number;
  let tN: number;
  let tD = denom;

  if (denom < 1e-6) {
    sN = 0;
    sD = 1;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) {
      sN = 0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0) {
    tN = 0;
    if (-d < 0) {
      sN = 0;
    } else if (-d > a) {
      sN = sD;
    } else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) {
      sN = 0;
    } else if (-d + b > a) {
      sN = sD;
    } else {
      sN = -d + b;
      sD = a;
    }
  }

  sc = Math.abs(sN) < 1e-6 ? 0 : sN / sD;
  tc = Math.abs(tN) < 1e-6 ? 0 : tN / tD;

  const hitX = p0x + sc * ux;
  const hitY = p0y + sc * uy;
  const hitZ = p0z + sc * uz;
  const capY = y0 + tc * vy;

  const dx = hitX - cx;
  const dy = hitY - capY;
  const dz = hitZ - cz;

  return {
    distSq: dx * dx + dy * dy + dz * dz,
    t: sc,
    hitX,
    hitY,
    hitZ,
  };
}

/**
 * Closest distance squared between 3D line segment P0->P1 and point C(cx, cy, cz).
 */
export function segmentToPointSq(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  cx: number,
  cy: number,
  cz: number
): { distSq: number; t: number; hitX: number; hitY: number; hitZ: number } {
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const dz = p1z - p0z;
  const lenSq = dx * dx + dy * dy + dz * dz;
  const t = lenSq > 1e-7
    ? THREE.MathUtils.clamp(((cx - p0x) * dx + (cy - p0y) * dy + (cz - p0z) * dz) / lenSq, 0, 1)
    : 0;
  const hitX = p0x + dx * t;
  const hitY = p0y + dy * t;
  const hitZ = p0z + dz * t;
  const ex = hitX - cx;
  const ey = hitY - cy;
  const ez = hitZ - cz;
  return { distSq: ex * ex + ey * ey + ez * ez, t, hitX, hitY, hitZ };
}

/**
 * Exact 3D segment vs zombie capsule test (torso cylinder + head sphere).
 * Guarantees zero tunneling and accurate weakspot/headshot registration.
 */
export function testSegmentHitsZombie(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  projRadius: number,
  zombie: ZombieColliderTarget
): { hit: boolean; t: number; hitX: number; hitY: number; hitZ: number; wasWeakspot: boolean } {
  const cap = getZombieCapsule(zombie.kind, zombie.y, zombie.radius, zombie.fusionCount);
  const body = segmentToVerticalSegmentSq(
    p0x,
    p0y,
    p0z,
    p1x,
    p1y,
    p1z,
    zombie.x,
    cap.baseY + 0.25,
    cap.torsoTopY,
    zombie.z
  );
  const head = segmentToPointSq(
    p0x,
    p0y,
    p0z,
    p1x,
    p1y,
    p1z,
    zombie.x,
    cap.headCenterY,
    zombie.z
  );

  const bodyR = cap.bodyRadius + projRadius;
  const headR = cap.headRadius + projRadius;
  const hitHead = head.distSq <= headR * headR;
  const hitBody = body.distSq <= bodyR * bodyR;

  if (!hitHead && !hitBody) {
    return { hit: false, t: 1, hitX: p1x, hitY: p1y, hitZ: p1z, wasWeakspot: false };
  }

  if (hitHead && (!hitBody || head.t <= body.t + 0.04)) {
    return {
      hit: true,
      t: head.t,
      hitX: head.hitX,
      hitY: head.hitY,
      hitZ: head.hitZ,
      wasWeakspot: true,
    };
  }

  // Upper chest / glowing heart weakspot check on brutes & bosses
  const relY = body.hitY - cap.baseY;
  const isHeartWeakspot =
    zombie.kind === 'boss' || zombie.kind === 'brute'
      ? relY >= (cap.torsoTopY - cap.baseY) * 0.68
      : relY >= (cap.torsoTopY - cap.baseY) * 0.84;

  return {
    hit: true,
    t: body.t,
    hitX: body.hitX,
    hitY: body.hitY,
    hitZ: body.hitZ,
    wasWeakspot: isHeartWeakspot,
  };
}

/**
 * Ray/Segment vs AABB slab intersection returning parametric t in [0, 1] or null.
 */
export function segmentIntersectAABB(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  box: ObstacleBox,
  groundY = 0
): number | null {
  if (box.active === false) return null;
  const minX = box.x - box.halfW;
  const maxX = box.x + box.halfW;
  const minY = groundY;
  const maxY = groundY + box.height;
  const minZ = box.z - box.halfD;
  const maxZ = box.z + box.halfD;

  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const dz = p1z - p0z;

  let tMin = 0;
  let tMax = 1;

  const axes: Array<[number, number, number, number]> = [
    [p0x, dx, minX, maxX],
    [p0y, dy, minY, maxY],
    [p0z, dz, minZ, maxZ],
  ];

  for (const [o, d, bMin, bMax] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (o < bMin || o > bMax) return null;
    } else {
      let t1 = (bMin - o) / d;
      let t2 = (bMax - o) / d;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
  }

  return tMin;
}

/**
 * Finds earliest blocking obstacle hit along segment P0->P1 so obstacles never swallow shots aimed
 * at enemies standing in front of them.
 */
export function findEarliestObstacleHit(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  obstacles: ObstacleBox[],
  arenaHalfSize: number,
  groundYAt: (x: number, z: number) => number
): { hit: boolean; t: number; x: number; y: number; z: number } {
  let bestT = 1.0001;
  let hit = false;

  // Check arena boundary walls
  const bound = arenaHalfSize + 0.6;
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const dz = p1z - p0z;
  if (Math.abs(dx) > 1e-6) {
    for (const edge of [-bound, bound]) {
      const t = (edge - p0x) / dx;
      if (t >= 0 && t <= 1 && t < bestT) {
        bestT = t;
        hit = true;
      }
    }
  }
  if (Math.abs(dz) > 1e-6) {
    for (const edge of [-bound, bound]) {
      const t = (edge - p0z) / dz;
      if (t >= 0 && t <= 1 && t < bestT) {
        bestT = t;
        hit = true;
      }
    }
  }

  for (const box of obstacles) {
    if (box.active === false) continue;
    const gy = groundYAt(box.x, box.z);
    const t = segmentIntersectAABB(p0x, p0y, p0z, p1x, p1y, p1z, box, gy);
    if (t !== null && t < bestT) {
      bestT = t;
      hit = true;
    }
  }

  const clampedT = hit ? bestT : 1;
  return {
    hit,
    t: clampedT,
    x: p0x + dx * clampedT,
    y: p0y + dy * clampedT,
    z: p0z + dz * clampedT,
  };
}

/**
 * Swept 2D circle test for fast melee lunges and claw sweeps against player hitboxes.
 */
export function segmentHitsPlayerCylinder(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  attackerRadius: number,
  px: number,
  py: number,
  pz: number,
  playerRadius = 0.56
): boolean {
  const res = segmentToVerticalSegmentSq(
    p0x,
    p0y,
    p0z,
    p1x,
    p1y,
    p1z,
    px,
    py,
    py + 1.85,
    pz
  );
  const r = attackerRadius + playerRadius;
  return res.distSq <= r * r;
}

/**
 * Smooth circle vs obstacle + arena perimeter resolution.
 */
export function resolveEntityArenaCollisions(
  entity: { x: number; z: number },
  radius: number,
  obstacles: ObstacleBox[],
  arenaHalfSize: number
): void {
  const limit = arenaHalfSize - radius;
  entity.x = THREE.MathUtils.clamp(entity.x, -limit, limit);
  entity.z = THREE.MathUtils.clamp(entity.z, -limit, limit);

  for (const box of obstacles) {
    if (box.active === false) continue;
    const closestX = THREE.MathUtils.clamp(entity.x, box.x - box.halfW, box.x + box.halfW);
    const closestZ = THREE.MathUtils.clamp(entity.z, box.z - box.halfD, box.z + box.halfD);
    const dx = entity.x - closestX;
    const dz = entity.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = radius - dist;
        entity.x += (dx / dist) * push;
        entity.z += (dz / dist) * push;
      } else {
        // Inside box: push out along shallowest axis
        const ox = box.halfW + radius - Math.abs(entity.x - box.x);
        const oz = box.halfD + radius - Math.abs(entity.z - box.z);
        if (ox < oz) {
          entity.x += entity.x >= box.x ? ox : -ox;
        } else {
          entity.z += entity.z >= box.z ? oz : -oz;
        }
      }
    }
  }
}
