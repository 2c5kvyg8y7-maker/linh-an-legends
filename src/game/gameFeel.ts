import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  rotSpeed: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

/**
 * Lightweight, mobile-friendly particle & juice system:
 * clay/armor shards, hit sparks, expanding slash crescents, shockwaves, hit-stop, and camera kick.
 */
export class GameFeel {
  private readonly scene: THREE.Scene;
  private readonly particles: Particle[] = [];
  private readonly slashes: SlashArc[] = [];
  private readonly cubeGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private readonly shardGeo = new THREE.OctahedronGeometry(0.16, 0);

  public hitStopTimer = 0;
  public shakeStrength = 0;
  public kickOffset = new THREE.Vector3();
  public fovBoost = 0;
  public speedLineAlpha = 0;
  public damageFlash = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public triggerHitStop(durationSec = 0.048, shake = 0.28): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, durationSec);
    this.shakeStrength = Math.max(this.shakeStrength, shake);
  }

  public triggerCameraKick(dir: THREE.Vector3, strength = 0.45): void {
    this.kickOffset.addScaledVector(dir, strength);
    this.shakeStrength = Math.max(this.shakeStrength, strength * 0.65);
  }

  public triggerSpeedBurst(fov = 14, lines = 0.85): void {
    this.fovBoost = Math.max(this.fovBoost, fov);
    this.speedLineAlpha = Math.max(this.speedLineAlpha, lines);
  }

  public triggerDamageFlash(): void {
    this.damageFlash = 0.9;
    this.shakeStrength = Math.max(this.shakeStrength, 0.55);
  }

  public burst(
    pos: THREE.Vector3,
    color: number,
    count = 10,
    speed = 7,
    gravity = 16,
    useShards = false,
  ): void {
    const cap = 120;
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) {
        const old = this.particles.shift();
        if (old) this.scene.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(useShards ? this.shardGeo : this.cubeGeo, mat);
      mesh.position.copy(pos);
      const scale = 0.6 + Math.random() * 1.1;
      mesh.scale.setScalar(scale);
      const angle = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.85;
      const spd = speed * (0.4 + Math.random() * 0.85);
      const vel = new THREE.Vector3(Math.cos(angle) * spd, up * spd, Math.sin(angle) * spd);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        gravity,
        rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  public spawnSlashArc(
    pos: THREE.Vector3,
    yaw: number,
    color: number,
    radius = 2.8,
    pitch = 0,
  ): void {
    const geo = new THREE.RingGeometry(radius * 0.55, radius, 20, 1, -Math.PI * 0.45, Math.PI * 0.9);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.rotation.x = Math.PI * 0.5 + pitch;
    this.scene.add(mesh);
    this.slashes.push({
      mesh,
      life: 0.22,
      maxLife: 0.22,
      startScale: 0.75,
      endScale: 1.38,
    });
  }

  public spawnShockwaveRing(pos: THREE.Vector3, color: number, endRadius = 8): void {
    const geo = new THREE.RingGeometry(0.65, 1.0, 28);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);
    this.slashes.push({
      mesh,
      life: 0.38,
      maxLife: 0.38,
      startScale: 0.8,
      endScale: endRadius,
    });
  }

  public update(dt: number): void {
    this.shakeStrength = Math.max(0, this.shakeStrength - dt * 2.4);
    this.kickOffset.multiplyScalar(Math.max(0, 1 - dt * 11));
    this.fovBoost = Math.max(0, this.fovBoost - dt * 28);
    this.speedLineAlpha = Math.max(0, this.speedLineAlpha - dt * 2.4);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * dt;
      const t = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t));
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const p = 1 - s.life / s.maxLife;
      const sc = s.startScale + (s.endScale - s.startScale) * p;
      s.mesh.scale.setScalar(sc);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
    }
  }
}
