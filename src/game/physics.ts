import type * as THREE from 'three';
import type { ColliderBox } from '../types.ts';

export interface MoveResult {
  grounded: boolean;
  onRoof: boolean;
  wallHit: boolean;
  wallNormalX: number;
  wallNormalZ: number;
}

/**
 * Resolves kinematic capsule-like cylinder against axis-aligned world boxes.
 * Supports smooth step-up (0.65m), roof-slide surface tagging, and wall-run normal detection.
 */
export function resolveKinematicMove(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  dt: number,
  radius: number,
  height: number,
  colliders: ColliderBox[],
): MoveResult {
  const result: MoveResult = {
    grounded: false,
    onRoof: false,
    wallHit: false,
    wallNormalX: 0,
    wallNormalZ: 0,
  };

  // Horizontal X pass
  pos.x += vel.x * dt;
  for (const box of colliders) {
    if (pos.y + height <= box.minY + 0.05 || pos.y >= box.maxY - 0.05) continue;
    if (pos.z + radius <= box.minZ || pos.z - radius >= box.maxZ) continue;
    if (pos.x + radius > box.minX && pos.x - radius < box.maxX) {
      // Auto step-up for low ledges/stairs
      if (box.maxY - pos.y <= 0.72 && vel.y <= 2) {
        pos.y = box.maxY;
        vel.y = Math.max(vel.y, 0);
        result.grounded = true;
        result.onRoof = Boolean(box.isRoof);
        continue;
      }
      if (vel.x > 0) {
        pos.x = box.minX - radius;
        if (box.isWallRunnable) {
          result.wallHit = true;
          result.wallNormalX = -1;
          result.wallNormalZ = 0;
        }
      } else if (vel.x < 0) {
        pos.x = box.maxX + radius;
        if (box.isWallRunnable) {
          result.wallHit = true;
          result.wallNormalX = 1;
          result.wallNormalZ = 0;
        }
      }
      vel.x = 0;
    }
  }

  // Horizontal Z pass
  pos.z += vel.z * dt;
  for (const box of colliders) {
    if (pos.y + height <= box.minY + 0.05 || pos.y >= box.maxY - 0.05) continue;
    if (pos.x + radius <= box.minX || pos.x - radius >= box.maxX) continue;
    if (pos.z + radius > box.minZ && pos.z - radius < box.maxZ) {
      if (box.maxY - pos.y <= 0.72 && vel.y <= 2) {
        pos.y = box.maxY;
        vel.y = Math.max(vel.y, 0);
        result.grounded = true;
        result.onRoof = Boolean(box.isRoof);
        continue;
      }
      if (vel.z > 0) {
        pos.z = box.minZ - radius;
        if (box.isWallRunnable) {
          result.wallHit = true;
          result.wallNormalX = 0;
          result.wallNormalZ = -1;
        }
      } else if (vel.z < 0) {
        pos.z = box.maxZ + radius;
        if (box.isWallRunnable) {
          result.wallHit = true;
          result.wallNormalX = 0;
          result.wallNormalZ = 1;
        }
      }
      vel.z = 0;
    }
  }

  // Vertical Y pass
  pos.y += vel.y * dt;
  for (const box of colliders) {
    if (pos.x + radius <= box.minX + 0.02 || pos.x - radius >= box.maxX - 0.02) continue;
    if (pos.z + radius <= box.minZ + 0.02 || pos.z - radius >= box.maxZ - 0.02) continue;

    if (pos.y < box.maxY && pos.y + height > box.minY) {
      if (vel.y <= 0 && pos.y >= box.maxY - Math.max(1.2, Math.abs(vel.y * dt) + 0.5)) {
        pos.y = box.maxY;
        vel.y = 0;
        result.grounded = true;
        if (box.isRoof) result.onRoof = true;
      } else if (vel.y > 0 && pos.y + height <= box.minY + Math.max(1.2, vel.y * dt + 0.4)) {
        pos.y = box.minY - height;
        vel.y = 0;
      }
    }
  }

  return result;
}
