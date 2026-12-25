import type * as THREE from 'three';

export const PALETTE = {
  jade: 0x2d6a4f,
  jadeBright: 0x52b788,
  terracotta: 0xb85d3b,
  lacquer: 0xc1272d,
  bronze: 0xe5b84b,
  bronzeDark: 0x8f6b24,
  mist: 0xe8e2d5,
  river: 0x4fb0c6,
  stone: 0x6f6c64,
  laterite: 0x8d5242,
  darkWood: 0x3b2820,
  iron: 0x3f474e,
  skyGold: 0xf4c97d,
} as const;

export type StanceId = 0 | 1 | 2 | 3;

export interface StanceConfig {
  id: StanceId;
  key: string;
  name: string;
  shortName: string;
  weapon: string;
  specialName: string;
  icon: string;
  color: string;
  hex: number;
  attackCooldown: number;
  specialCooldown: number;
}

export const STANCES: readonly StanceConfig[] = [
  {
    id: 0,
    key: '1',
    name: 'Thanh Giong',
    shortName: 'Giong',
    weapon: 'Ivory Bamboo',
    specialName: 'Pole-Vault',
    icon: '🎋',
    color: '#e8e2d5',
    hex: 0xe8e2d5,
    attackCooldown: 0.34,
    specialCooldown: 1.05,
  },
  {
    id: 1,
    key: '2',
    name: 'An Duong Vuong',
    shortName: 'Vuong',
    weapon: 'Magic Crossbow',
    specialName: 'Grapple-Bolt',
    icon: '🏹',
    color: '#e5b84b',
    hex: 0xe5b84b,
    attackCooldown: 0.28,
    specialCooldown: 0.9,
  },
  {
    id: 2,
    key: '3',
    name: 'Son Tinh',
    shortName: 'Tinh',
    weapon: 'Mountain Staff',
    specialName: 'Stone Pillar',
    icon: '⛰️',
    color: '#52b788',
    hex: 0x52b788,
    attackCooldown: 0.48,
    specialCooldown: 1.15,
  },
  {
    id: 3,
    key: '4',
    name: 'Tran Hung Dao',
    shortName: 'Dao',
    weapon: 'Bach Dang Blade',
    specialName: 'Blink-Slash',
    icon: '⚔️',
    color: '#4fb0c6',
    hex: 0x4fb0c6,
    attackCooldown: 0.2,
    specialCooldown: 1.1,
  },
] as const;

export type GameMode = 'loading' | 'title' | 'playing' | 'victory' | 'defeat';

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isRoof?: boolean;
  isWallRunnable?: boolean;
  isTemporary?: boolean;
  mesh?: THREE.Object3D;
  life?: number;
}

export interface BronzeDrumEntity {
  id: string;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  position: THREE.Vector3;
  radius: number;
  cooldown: number;
  pulseTime: number;
}

export interface GrappleAnchor {
  id: string;
  position: THREE.Vector3;
  mesh: THREE.Group;
}

export interface BreakableJar {
  id: string;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  broken: boolean;
}

export type EnemyKind = 'invader' | 'demon' | 'ogre' | 'boss';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  mesh: THREE.Group;
  weakPointMesh?: THREE.Object3D;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  velocity: THREE.Vector3;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  yaw: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'stagger' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  grounded: boolean;
  staggeredByBreak: boolean;
  animTime: number;
}

export interface ProjectileEntity {
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  damage: number;
  pierceLeft: number;
  hitIds: Set<string>;
}

export interface HazardRing {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  radius: number;
  maxRadius: number;
  speed: number;
  hitPlayer: boolean;
}

export interface RiverStake {
  mesh: THREE.Group;
  position: THREE.Vector3;
  age: number;
  maxAge: number;
  targetY: number;
}

export interface HudSnapshot {
  mode: GameMode;
  hp: number;
  maxHp: number;
  stance: StanceId;
  combo: number;
  comboRank: string;
  specialCooldownRatio: number;
  specialCooldownSec: number;
  tierName: string;
  tierSub: string;
  score: number;
  enemiesLeft: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  touchMode: boolean;
  muted: boolean;
  grappleScreenPos: { x: number; y: number } | null;
  toast: string | null;
  bestCombo: number;
  drumsStruck: number;
}
