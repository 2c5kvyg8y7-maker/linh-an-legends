import * as THREE from 'three';
import { AssetLibrary } from '../core/assetLoader.ts';
import { SoundEngine } from '../core/audio.ts';
import { InputManager } from '../core/input.ts';
import {
  PALETTE,
  STANCES,
  type ColliderBox,
  type EnemyEntity,
  type GameMode,
  type GrappleAnchor,
  type HazardRing,
  type ProjectileEntity,
  type RiverStake,
  type StanceId,
} from '../types.ts';
import { GameHud } from '../ui/hud.ts';
import { buildVietnameseWorld, type BuiltWorld } from '../world/worldBuilder.ts';
import { createEnemy, createPlayerRig, type PlayerVisualRig } from './entities.ts';
import { GameFeel } from './gameFeel.ts';
import { resolveKinematicMove } from './physics.ts';

const GRAVITY = 28;
const PLAYER_RADIUS = 0.48;
const PLAYER_HEIGHT = 1.95;
const SPAWN_POS = new THREE.Vector3(0, 0.2, 26);

export class GameApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assets = new AssetLibrary();
  private readonly sound = new SoundEngine();
  private readonly input: InputManager;
  private readonly hud: GameHud;
  private readonly feel: GameFeel;

  private world!: BuiltWorld;
  private playerRig!: PlayerVisualRig;
  private grappleLine!: THREE.Line;

  // Game state
  private mode: GameMode = 'loading';
  private rafId = 0;
  private lastTime = 0;
  private elapsedTime = 0;
  private baseFov = 64;

  // Player kinematics
  private playerPos = SPAWN_POS.clone();
  private playerVel = new THREE.Vector3();
  private playerYaw = 0; // Facing -Z when 0
  private camYaw = 0;
  private camPitch = 0.28;
  private grounded = false;
  private onRoof = false;
  private jumpsUsed = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private wallRunning = false;
  private wallNormal = new THREE.Vector3();
  private dashTimer = 0;
  private dashCooldown = 0;
  private sliding = false;
  private invincibleTimer = 0;

  // Combat & 4 Hero Stances
  private hp = 100;
  private maxHp = 100;
  private stance: StanceId = 0;
  private attackCooldown = 0;
  private specialCooldown = 0;
  private attackSwing = 0;
  private comboStep = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private bestCombo = 0;
  private score = 0;
  private drumsStruck = 0;

  // Grapple slow-mo & zip state
  private grappleSlowMoTimer = 0;
  private grappleTarget: GrappleAnchor | null = null;
  private grappleActive = false;
  private grappleTimer = 0;

  // Toast feedback
  private toastText: string | null = null;
  private toastTimer = 0;

  // Dynamic gameplay entities
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private hazardRings: HazardRing[] = [];
  private stakes: RiverStake[] = [];
  private tempPillars: ColliderBox[] = [];
  private lastTierName = '';

  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpProj = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.canvas = canvas;

    this.input = new InputManager(
      canvas,
      () => this.sound.unlock(),
      () => this.syncHud(),
    );
    this.input.setPlayingChecker(() => this.mode === 'playing');

    this.hud = new GameHud(hudRoot, {
      onPlay: () => this.startGame(),
      onRestart: () => this.restartGame(),
      onSelectStance: (s) => this.input.triggerStance(s),
      onToggleTouch: () => {
        this.sound.unlock();
        this.input.toggleTouchMode();
        this.syncHud();
      },
      onToggleMute: () => {
        this.sound.unlock();
        this.sound.toggleMute();
        this.syncHud();
      },
    });
    this.input.bindTouchElements(this.hud.touchElements);

    // Mobile-optimized WebGLRenderer (capped DPR, no expensive bloom pass)
    const isMobile = this.input.touchMode;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.baseFov,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.2,
      420,
    );
    this.feel = new GameFeel(this.scene);

    this.setupLighting(isMobile);
    window.addEventListener('resize', () => this.handleResize());
    void this.bootstrap();
  }

  private setupLighting(isMobile: boolean): void {
    const hemi = new THREE.HemisphereLight(0xffe7b8, 0x2f5443, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0c8, 2.2);
    sun.position.set(36, 62, 22);
    sun.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 210;
    const d = 58;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Subtle cool rim light for karst silhouette readability
    const rim = new THREE.DirectionalLight(0x7ac7d6, 0.55);
    rim.position.set(-40, 28, -90);
    this.scene.add(rim);
  }

  private async bootstrap(): Promise<void> {
    await this.assets.loadAll(this.renderer, (label, pct) => {
      this.hud.setLoadingProgress(label, pct);
    });

    this.world = buildVietnameseWorld(this.scene, this.assets);
    this.playerRig = createPlayerRig(this.assets);
    this.scene.add(this.playerRig.root);

    // Grapple tether line
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    this.grappleLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: PALETTE.bronze, linewidth: 2 }),
    );
    this.grappleLine.visible = false;
    this.scene.add(this.grappleLine);

    this.resetWorldEntities();
    this.mode = 'title';
    this.hud.setReady(this.assets.loadedCount, this.assets.fallbackCount);
    this.syncHud();

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private startGame(): void {
    this.sound.unlock();
    this.sound.playBronzeDrum(0.75);
    this.mode = 'playing';
    this.camPitch = 0.22;
    this.showToast('ASCEND TO MOUNT TAN VIEN', 2.4);
    this.syncHud();
  }

  private restartGame(): void {
    this.sound.unlock();
    this.sound.playBronzeDrum(0.65);

    // Clear dynamic entities
    for (const e of this.enemies) this.scene.remove(e.mesh);
    this.enemies = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const r of this.hazardRings) this.scene.remove(r.mesh);
    this.hazardRings = [];
    for (const s of this.stakes) this.scene.remove(s.mesh);
    this.stakes = [];
    for (const tp of this.tempPillars) {
      if (tp.mesh) this.scene.remove(tp.mesh);
      const idx = this.world.colliders.indexOf(tp);
      if (idx >= 0) this.world.colliders.splice(idx, 1);
    }
    this.tempPillars = [];

    // Restore breakable jars
    for (const jar of this.world.jars) {
      jar.broken = false;
      jar.mesh.visible = true;
    }

    // Reset player state
    this.playerPos.copy(SPAWN_POS);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.hp = this.maxHp;
    this.stance = 0;
    this.playerRig.setStance(0);
    this.input.setCurrentStance(0);
    this.attackCooldown = 0;
    this.specialCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.grappleActive = false;
    this.grappleSlowMoTimer = 0;
    this.grappleLine.visible = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.score = 0;
    this.drumsStruck = 0;
    this.invincibleTimer = 0.5;
    this.lastTierName = '';

    this.resetWorldEntities();
    this.mode = 'playing';
    this.showToast('SPIRIT RENEWED', 1.6);
    this.syncHud();
  }

  private resetWorldEntities(): void {
    const spawns: { id: string; kind: EnemyEntity['kind']; x: number; y: number; z: number }[] = [
      // Tier 1: Lower Village
      { id: 'v_inv_1', kind: 'invader', x: -4, y: 0, z: 16 },
      { id: 'v_inv_2', kind: 'invader', x: 4, y: 0, z: 14 },
      { id: 'v_dem_1', kind: 'demon', x: 0, y: 0, z: 9 },
      // Tier 2: Co Loa Citadel
      { id: 'c_inv_1', kind: 'invader', x: -7, y: 8, z: -23 },
      { id: 'c_inv_2', kind: 'invader', x: 7, y: 8, z: -23 },
      { id: 'c_dem_1', kind: 'demon', x: -11, y: 8, z: -34 },
      { id: 'c_dem_2', kind: 'demon', x: 11, y: 8, z: -34 },
      { id: 'c_ogre_1', kind: 'ogre', x: 0, y: 14, z: -31 },
      { id: 'c_inv_3', kind: 'invader', x: 0, y: 17.5, z: -48 },
      // Tier 3: Mount Tan Vien Summit Boss!
      { id: 'boss_summit', kind: 'boss', x: 0, y: 24, z: -86 },
      { id: 's_dem_1', kind: 'demon', x: -8, y: 24, z: -78 },
      { id: 's_dem_2', kind: 'demon', x: 8, y: 24, z: -78 },
    ];

    for (const s of spawns) {
      this.enemies.push(
        createEnemy(s.id, s.kind, new THREE.Vector3(s.x, s.y, s.z), this.assets, this.scene),
      );
    }
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private showToast(msg: string, duration = 1.6): void {
    this.toastText = msg;
    this.toastTimer = duration;
  }

  private getCurrentTier(): { name: string; sub: string } {
    const alive = this.enemies.filter((e) => e.state !== 'dead').length;
    if (this.playerPos.z < -58 || this.playerPos.y >= 20) {
      return { name: 'Mount Tan Vien Peak', sub: `Foes: ${alive}` };
    }
    if (this.playerPos.z < -10 || this.playerPos.y >= 7.2) {
      return { name: 'Co Loa Citadel', sub: `Foes: ${alive}` };
    }
    return { name: 'Lower Village', sub: `Foes: ${alive}` };
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += rawDt;

    // Hit-stop freezes simulation briefly for crunchy impacts
    if (this.feel.hitStopTimer > 0) {
      this.feel.hitStopTimer = Math.max(0, this.feel.hitStopTimer - rawDt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const timeScale = this.grappleSlowMoTimer > 0 ? 0.28 : 1.0;
    if (this.grappleSlowMoTimer > 0) {
      this.grappleSlowMoTimer = Math.max(0, this.grappleSlowMoTimer - rawDt);
    }
    const dt = rawDt * timeScale;

    this.world.update(this.elapsedTime, rawDt);
    this.feel.update(rawDt);
    this.hud.updateEffects(this.feel.speedLineAlpha, this.feel.damageFlash);

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - rawDt);
      if (this.toastTimer === 0) this.toastText = null;
    }

    if (this.mode === 'title') {
      // Dramatic slow orbit hero vista showing Village + Citadel + Mount Tan Vien
      const a = this.elapsedTime * 0.16;
      this.camera.position.set(Math.sin(a) * 18, 12 + Math.sin(a * 1.4) * 2.5, 32 + Math.cos(a) * 6);
      this.camera.lookAt(0, 8, -22);
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.update(this.elapsedTime, 0, true, 0, 0);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'playing') {
      this.stepSimulation(dt, rawDt);
      this.sound.tickMusic(rawDt, this.comboCount, true);
    } else {
      // Gentle orbit on victory / defeat
      const a = this.elapsedTime * 0.35;
      this.camera.position.set(
        this.playerPos.x + Math.sin(a) * 10,
        this.playerPos.y + 5.5,
        this.playerPos.z + Math.cos(a) * 10,
      );
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
    }

    this.renderer.render(this.scene, this.camera);
    this.syncHud();
  };

  private stepSimulation(dt: number, rawDt: number): void {
    const inp = this.input.consume();

    // Update camera look
    this.camYaw -= inp.lookDeltaX * 0.0042;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + inp.lookDeltaY * 0.0036, -0.22, 1.05);

    // Instant Hero Stance Switching (even mid-air!)
    if (inp.stanceSelect !== null && inp.stanceSelect !== this.stance) {
      this.stance = inp.stanceSelect;
      this.playerRig.setStance(this.stance);
      this.input.setCurrentStance(this.stance);
      this.sound.playStanceSwitch(this.stance);
      this.feel.burst(
        this.tmpVec.set(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z),
        STANCES[this.stance].hex,
        8,
        5,
        6,
      );
      this.showToast(`${STANCES[this.stance].icon} ${STANCES[this.stance].name.toUpperCase()}`, 0.9);
    }

    // Cooldowns
    this.attackCooldown = Math.max(0, this.attackCooldown - rawDt);
    this.specialCooldown = Math.max(0, this.specialCooldown - rawDt);
    this.dashCooldown = Math.max(0, this.dashCooldown - rawDt);
    this.invincibleTimer = Math.max(0, this.invincibleTimer - rawDt);
    this.attackSwing = Math.max(0, this.attackSwing - rawDt * 4.5);
    if (this.comboTimer > 0) {
      this.comboTimer -= rawDt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Compute camera basis vectors
    this.tmpForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    this.tmpRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    const moveDir = new THREE.Vector3()
      .addScaledVector(this.tmpForward, inp.moveY)
      .addScaledVector(this.tmpRight, inp.moveX);
    const hasMove = moveDir.lengthSq() > 0.01;
    if (hasMove) moveDir.normalize();

    // Jump buffer & coyote time
    if (inp.jumpPressed) this.jumpBufferTimer = 0.14;
    else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - rawDt);

    if (this.grounded) {
      this.coyoteTimer = 0.12;
      this.jumpsUsed = 0;
      this.wallRunning = false;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - rawDt);
    }

    // Active grapple zip overrides gravity
    if (this.grappleActive && this.grappleTarget) {
      this.grappleTimer -= rawDt;
      const toTarget = this.grappleTarget.position.clone().sub(this.playerPos);
      const dist = toTarget.length();
      if (dist < 2.2 || this.grappleTimer <= 0) {
        this.grappleActive = false;
        this.grappleLine.visible = false;
        this.playerVel.y = Math.max(this.playerVel.y, 11.5); // Nice release pop!
        this.jumpsUsed = 1;
      } else {
        toTarget.normalize();
        this.playerVel.copy(toTarget.multiplyScalar(32));
        this.grappleLine.visible = true;
        const posAttr = this.grappleLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
        posAttr.setXYZ(1, this.grappleTarget.position.x, this.grappleTarget.position.y, this.grappleTarget.position.z);
        posAttr.needsUpdate = true;
        this.feel.triggerSpeedBurst(12, 0.72);
      }
    } else {
      this.grappleLine.visible = false;
      // Dash / Roof-Slide
      if (inp.dashPressed && this.dashCooldown <= 0) {
        this.dashCooldown = 0.65;
        this.dashTimer = this.onRoof ? 0.34 : 0.2;
        this.sliding = this.onRoof;
        const dashDir = hasMove ? moveDir : this.tmpForward;
        const dashSpeed = this.onRoof ? 26 : 23;
        this.playerVel.x = dashDir.x * dashSpeed;
        this.playerVel.z = dashDir.z * dashSpeed;
        if (hasMove) this.playerYaw = Math.atan2(-dashDir.x, -dashDir.z);
        this.sound.playDash();
        this.feel.triggerSpeedBurst(13, 0.85);
        this.feel.burst(
          this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.5, this.playerPos.z),
          this.onRoof ? PALETTE.terracotta : PALETTE.mist,
          7,
          6,
          10,
        );
      }

      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - rawDt);
        if (this.sliding) {
          this.feel.burst(
            this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.15, this.playerPos.z),
            PALETTE.bronze,
            1,
            4,
            12,
          );
        }
      } else {
        this.sliding = false;
        const targetSpeed = inp.sprint ? 14.5 : 10.2;
        const accel = this.grounded ? 14 : 7.5;
        this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, moveDir.x * targetSpeed, Math.min(1, accel * dt));
        this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, moveDir.z * targetSpeed, Math.min(1, accel * dt));
      }

      if (hasMove && this.dashTimer <= 0) {
        const targetYaw = Math.atan2(-moveDir.x, -moveDir.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, rawDt * 14);
      }

      // Gravity (reduced when wall-running!)
      const gScale = this.wallRunning ? 0.22 : 1.0;
      this.playerVel.y -= GRAVITY * gScale * dt;
      if (this.wallRunning && this.playerVel.y < -1.8) {
        this.playerVel.y = -1.8;
      }

      // Jump / Double Jump / Wall-Jump
      if (this.jumpBufferTimer > 0) {
        if (this.wallRunning) {
          this.jumpBufferTimer = 0;
          this.wallRunning = false;
          this.playerVel.y = 13.8;
          this.playerVel.x = this.wallNormal.x * 13 + this.tmpForward.x * 5;
          this.playerVel.z = this.wallNormal.z * 13 + this.tmpForward.z * 5;
          this.jumpsUsed = 1;
          this.sound.playJump(true);
          this.feel.burst(
            this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.8, this.playerPos.z),
            PALETTE.mist,
            6,
            5,
            8,
          );
        } else if (this.coyoteTimer > 0) {
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.playerVel.y = 13.4;
          this.jumpsUsed = 1;
          this.sound.playJump(false);
        } else if (this.jumpsUsed < 2) {
          this.jumpBufferTimer = 0;
          this.playerVel.y = 12.6;
          this.jumpsUsed = 2;
          this.sound.playJump(true);
          this.feel.spawnShockwaveRing(
            this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.1, this.playerPos.z),
            STANCES[this.stance].hex,
            2.4,
          );
        }
      }
    }

    // Combat actions
    if (inp.attackPressed && this.attackCooldown <= 0) {
      this.performAttack();
    }
    if (inp.specialPressed && this.specialCooldown <= 0) {
      this.performSpecial();
    }

    // Physics collision pass
    const res = resolveKinematicMove(
      this.playerPos,
      this.playerVel,
      dt,
      PLAYER_RADIUS,
      PLAYER_HEIGHT,
      this.world.colliders,
    );
    this.grounded = res.grounded;
    this.onRoof = res.onRoof;

    if (!this.grounded && res.wallHit && (inp.jumpHeld || hasMove) && !this.grappleActive) {
      this.wallRunning = true;
      this.wallNormal.set(res.wallNormalX, 0, res.wallNormalZ);
    } else if (this.grounded || !res.wallHit) {
      this.wallRunning = false;
    }

    // Safety respawn if player plunges into river mist
    if (this.playerPos.y < -12) {
      if (this.playerPos.z < -58) {
        this.playerPos.set(0, 24.5, -72);
      } else if (this.playerPos.z < -12) {
        this.playerPos.set(0, 8.5, -18);
      } else {
        this.playerPos.copy(SPAWN_POS);
      }
      this.playerVel.set(0, 0, 0);
      this.damagePlayer(10);
      this.showToast('PULLED BACK BY SPIRIT MIST', 1.4);
    }

    // Tier transition banner
    const tier = this.getCurrentTier();
    if (tier.name !== this.lastTierName) {
      if (this.lastTierName !== '') {
        this.showToast(tier.name.toUpperCase(), 2.0);
        this.sound.playStanceSwitch(2);
      }
      this.lastTierName = tier.name;
    }

    // Update temporary Son Tinh stone pillars
    for (let i = this.tempPillars.length - 1; i >= 0; i--) {
      const p = this.tempPillars[i];
      p.life = (p.life ?? 0) - rawDt;
      if ((p.life ?? 0) <= 0) {
        if (p.mesh) this.scene.remove(p.mesh);
        const idx = this.world.colliders.indexOf(p);
        if (idx >= 0) this.world.colliders.splice(idx, 1);
        this.tempPillars.splice(i, 1);
      }
    }

    this.updateProjectiles(dt);
    this.updateRiverStakes(rawDt);
    this.updateEnemies(dt);
    this.updateHazardRings(dt);
    this.updateGrappleTarget();

    // Update Player visual rig
    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    const wallRoll = this.wallRunning ? (this.wallNormal.x * 0.35 || 0.25) : 0;
    this.playerRig.update(this.elapsedTime, hSpeed, this.grounded, this.attackSwing, wallRoll);

    // Smooth third-person camera behind player
    const camDist = this.grappleSlowMoTimer > 0 ? 5.6 : 7.6;
    const desiredCam = new THREE.Vector3(
      this.playerPos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist,
      this.playerPos.y + 2.3 + Math.sin(this.camPitch) * camDist,
      this.playerPos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist,
    );
    this.camera.position.lerp(desiredCam, Math.min(1, rawDt * 13));

    if (this.feel.shakeStrength > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.feel.shakeStrength;
      this.camera.position.y += (Math.random() - 0.5) * this.feel.shakeStrength;
    }
    this.camera.position.add(this.feel.kickOffset);
    this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);

    // Dynamic FOV warp
    const targetFov = this.baseFov + this.feel.fovBoost + (hSpeed > 12 ? 5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, rawDt * 9));
      this.camera.updateProjectionMatrix();
    }
  }

  private performAttack(): void {
    const cfg = STANCES[this.stance];
    this.attackCooldown = cfg.attackCooldown;
    this.attackSwing = 1.0;

    // Aim attacks toward camera forward so mobile & desktop feel intuitive!
    const aimYaw = this.camYaw;
    this.playerYaw = aimYaw;
    const fwd = new THREE.Vector3(-Math.sin(aimYaw), 0, -Math.cos(aimYaw));

    // Break nearby clay jars on any attack
    for (const jar of this.world.jars) {
      if (!jar.broken && jar.position.distanceTo(this.playerPos) < 3.6) {
        jar.broken = true;
        jar.mesh.visible = false;
        this.sound.playJarBreak();
        this.feel.burst(jar.position, PALETTE.terracotta, 12, 7, 18, true);
        this.hp = Math.min(this.maxHp, this.hp + 8);
        this.score += 25;
      }
    }

    if (this.stance === 0) {
      // THANH GIONG: Wide ivory bamboo sweep with huge knockback into Bronze Drums!
      this.sound.playBambooClack(1.0);
      this.feel.spawnSlashArc(
        this.tmpVec.set(this.playerPos.x + fwd.x * 1.4, this.playerPos.y + 1.2, this.playerPos.z + fwd.z * 1.4),
        aimYaw,
        PALETTE.mist,
        3.5,
      );
      this.feel.triggerCameraKick(fwd, 0.25);

      // Direct hit on Bronze Drum!
      for (const drum of this.world.drums) {
        if (drum.position.distanceTo(this.playerPos) < 4.6) {
          this.triggerBronzeDrum(drum);
        }
      }

      this.meleeSweep(4.4, 24, fwd, 18, true);
    } else if (this.stance === 1) {
      // AN DUONG VUONG: Piercing 3-bolt bronze crossbow volley!
      this.sound.playCrossbowTwang();
      this.feel.triggerCameraKick(fwd.clone().negate(), 0.22);
      const angles = [-0.14, 0, 0.14];
      for (const a of angles) {
        const dir = new THREE.Vector3(-Math.sin(aimYaw + a), 0.04, -Math.cos(aimYaw + a)).normalize();
        const bolt = this.assets.cloneModel('arrow');
        bolt.position.set(this.playerPos.x + dir.x * 1.1, this.playerPos.y + 1.25, this.playerPos.z + dir.z * 1.1);
        bolt.lookAt(bolt.position.clone().add(dir));
        bolt.scale.setScalar(1.3);
        this.scene.add(bolt);
        this.projectiles.push({
          mesh: bolt,
          position: bolt.position.clone(),
          velocity: dir.multiplyScalar(38),
          life: 1.8,
          damage: 18,
          pierceLeft: 2,
          hitIds: new Set(),
        });
      }
    } else if (this.stance === 2) {
      // SON TINH: Ground Slam that launches armored foes & breaks Ogre defense!
      if (!this.grounded) {
        this.playerVel.y = -24; // Fast meteor dive slam!
      }
      this.sound.playStoneSlam();
      this.feel.spawnShockwaveRing(
        this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.12, this.playerPos.z),
        PALETTE.jadeBright,
        6.5,
      );
      this.feel.burst(
        this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.3, this.playerPos.z),
        0x8b7e66,
        14,
        8,
        18,
        true,
      );
      this.feel.triggerHitStop(0.055, 0.45);
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const d = e.position.distanceTo(this.playerPos);
        if (d < 6.4) {
          this.damageEnemy(e, 32, fwd, 11, true, true);
        }
      }
      for (const drum of this.world.drums) {
        if (drum.position.distanceTo(this.playerPos) < 6.2) {
          this.triggerBronzeDrum(drum);
        }
      }
    } else {
      // TRAN HUNG DAO: Rapid 3-hit sword combos that erupt Bach Dang river stakes beneath foes!
      this.comboStep = (this.comboStep + 1) % 3;
      this.sound.playSwordSlash(this.comboStep === 2);
      this.feel.spawnSlashArc(
        this.tmpVec.set(this.playerPos.x + fwd.x * 1.6, this.playerPos.y + 1.2, this.playerPos.z + fwd.z * 1.6),
        aimYaw,
        this.comboStep === 2 ? PALETTE.lacquer : PALETTE.river,
        3.2,
        this.comboStep === 1 ? 0.5 : -0.35,
      );
      const hitAny = this.meleeSweep(4.2, this.comboStep === 2 ? 26 : 16, fwd, 6, false);
      if (hitAny) {
        for (const e of hitAny) {
          this.spawnRiverStake(e.position.x, e.position.y, e.position.z);
        }
      } else {
        this.spawnRiverStake(
          this.playerPos.x + fwd.x * 3.2,
          this.playerPos.y,
          this.playerPos.z + fwd.z * 3.2,
        );
      }
    }
  }

  private performSpecial(): void {
    const cfg = STANCES[this.stance];
    this.specialCooldown = cfg.specialCooldown;
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));

    if (this.stance === 0) {
      // THANH GIONG: Pole-Vault high onto pagoda roofs!
      this.playerVel.y = 21.5;
      this.playerVel.x = fwd.x * 10;
      this.playerVel.z = fwd.z * 10;
      this.grounded = false;
      this.jumpsUsed = 1;
      this.sound.playBambooClack(0.78);
      this.feel.triggerSpeedBurst(14, 0.85);
      this.feel.spawnShockwaveRing(
        this.tmpVec.set(this.playerPos.x, this.playerPos.y + 0.1, this.playerPos.z),
        PALETTE.mist,
        4.2,
      );
      this.showToast('POLE-VAULT!', 0.8);
    } else if (this.stance === 1) {
      // AN DUONG VUONG: Grapple-Bolt w/ brief mid-air slow-mo aim!
      const anchor = this.findBestGrappleAnchor();
      if (anchor) {
        this.grappleTarget = anchor;
        this.grappleActive = true;
        this.grappleTimer = 0.7;
        this.grappleSlowMoTimer = 0.22;
        this.sound.playGrapple();
        this.feel.triggerSpeedBurst(16, 0.92);
        this.showToast('GRAPPLE-BOLT!', 0.8);
      } else {
        // Fallback: brief slow-mo mid-air aim hop + forward bolt burst
        this.grappleSlowMoTimer = 0.55;
        this.playerVel.y = Math.max(this.playerVel.y, 7);
        this.sound.playCrossbowTwang();
        this.showToast('SPIRIT AIM', 0.8);
      }
    } else if (this.stance === 2) {
      // SON TINH: Raise a temporary stone pillar right beneath the player mid-air!
      const pillarH = 4.6;
      const topY = this.playerPos.y - 0.1;
      const pillarGeo = new THREE.BoxGeometry(3.2, pillarH, 3.2);
      const pillarMat = new THREE.MeshStandardMaterial({
        color: 0x737d68,
        roughness: 0.9,
      });
      const mesh = new THREE.Mesh(pillarGeo, pillarMat);
      mesh.position.set(this.playerPos.x, topY - pillarH / 2, this.playerPos.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const box: ColliderBox = {
        id: `pillar_${this.elapsedTime}`,
        minX: this.playerPos.x - 1.6,
        maxX: this.playerPos.x + 1.6,
        minY: topY - pillarH,
        maxY: topY,
        minZ: this.playerPos.z - 1.6,
        maxZ: this.playerPos.z + 1.6,
        isTemporary: true,
        isWallRunnable: true,
        mesh,
        life: 7.5,
      };
      this.world.colliders.push(box);
      this.tempPillars.push(box);
      this.playerVel.y = 8.5;
      this.jumpsUsed = 0;
      this.sound.playStoneSlam();
      this.feel.burst(
        this.tmpVec.set(this.playerPos.x, topY, this.playerPos.z),
        0x98a287,
        12,
        7,
        14,
        true,
      );
      this.showToast('STONE PILLAR', 0.9);
    } else {
      // TRAN HUNG DAO: Ultra-fast water/air Blink-Slash!
      const start = this.playerPos.clone();
      const blinkDist = 11;
      const end = start.clone().addScaledVector(fwd, blinkDist);
      this.feel.spawnSlashArc(
        this.tmpVec.set(start.x, start.y + 1.1, start.z),
        this.camYaw,
        PALETTE.river,
        3.8,
      );
      // Step-check safely through enemies (don't blink into solid wall behind)
      this.playerPos.addScaledVector(fwd, 9.5);
      this.playerVel.y = Math.max(this.playerVel.y, 4);
      this.invincibleTimer = Math.max(this.invincibleTimer, 0.35);
      this.sound.playSwordSlash(true);
      this.feel.triggerSpeedBurst(18, 0.95);
      this.feel.triggerCameraKick(fwd, 0.5);

      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        // Segment distance check from start to end
        const seg = new THREE.Line3(start, end);
        const closest = seg.closestPointToPoint(e.position, true, this.tmpVec);
        if (closest.distanceTo(e.position) < 3.4) {
          this.damageEnemy(e, 34, fwd, 9, true, true);
          this.spawnRiverStake(e.position.x, e.position.y, e.position.z);
        }
      }
      this.showToast('BLINK-SLASH!', 0.8);
    }
  }

  private meleeSweep(
    range: number,
    damage: number,
    fwd: THREE.Vector3,
    knockback: number,
    checkDrumLaunch: boolean,
  ): EnemyEntity[] | null {
    const hit: EnemyEntity[] = [];
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const toE = e.position.clone().sub(this.playerPos);
      const dist = Math.hypot(toE.x, toE.z);
      const vertOk = Math.abs(toE.y) < (e.kind === 'boss' ? 8.5 : 3.2);
      if (dist <= range + e.radius && vertOk) {
        toE.y = 0;
        const n = toE.lengthSq() > 0.01 ? toE.normalize() : fwd;
        if (n.dot(fwd) > -0.25 || dist < 2.2) {
          const isHighCrit = e.kind === 'boss' && this.playerPos.y >= e.position.y + 3.2;
          this.damageEnemy(e, isHighCrit ? damage * 2.4 : damage, n, knockback, checkDrumLaunch, isHighCrit);
          hit.push(e);
        }
      }
    }
    return hit.length > 0 ? hit : null;
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDamage: number,
    knockDir: THREE.Vector3,
    knockStrength: number,
    launch = false,
    breaksArmor = false,
  ): void {
    // Stone ogres resist normal hits until armor is broken / launched!
    let dmg = rawDamage;
    if (e.kind === 'ogre' && !e.staggeredByBreak && !breaksArmor) {
      dmg *= 0.55;
    } else if (e.kind === 'ogre' && breaksArmor) {
      e.staggeredByBreak = true;
      this.showToast('ARMOR SHATTERED!', 1.0);
    }

    e.hp -= dmg;
    e.hitFlash = 0.16;
    e.velocity.x += knockDir.x * (e.kind === 'boss' ? knockStrength * 0.18 : knockStrength);
    e.velocity.z += knockDir.z * (e.kind === 'boss' ? knockStrength * 0.18 : knockStrength);
    if (launch && e.kind !== 'boss') {
      e.velocity.y = Math.max(e.velocity.y, 9.5);
      e.grounded = false;
    }

    this.comboCount += 1;
    this.comboTimer = 4.0;
    this.bestCombo = Math.max(this.bestCombo, this.comboCount);
    this.score += Math.round(dmg * (1 + Math.min(this.comboCount, 15) * 0.08));

    const hitPos = new THREE.Vector3(e.position.x, e.position.y + e.height * 0.55, e.position.z);
    this.feel.burst(
      hitPos,
      e.kind === 'demon' ? PALETTE.river : e.kind === 'boss' ? PALETTE.bronze : PALETTE.lacquer,
      breaksArmor ? 14 : 7,
      breaksArmor ? 9 : 6,
      14,
      breaksArmor,
    );
    this.sound.playHit(breaksArmor || e.kind === 'boss');
    this.feel.triggerHitStop(breaksArmor ? 0.056 : 0.036, breaksArmor ? 0.34 : 0.16);

    // Update world-space HP bar
    const ratio = Math.max(0, e.hp / e.maxHp);
    e.hpBarFill.scale.x = Math.max(0.001, ratio);

    if (e.hp <= 0) {
      e.state = 'dead';
      this.feel.burst(hitPos, PALETTE.bronze, 18, 10, 16, true);
      this.score += e.kind === 'boss' ? 1500 : e.kind === 'ogre' ? 300 : 120;
      this.scene.remove(e.mesh);

      if (e.kind === 'boss') {
        this.sound.playVictory();
        this.mode = 'victory';
        if (document.pointerLockElement === this.canvas) {
          document.exitPointerLock?.();
        }
        this.showToast('DAI VIET SAVED!', 3.0);
      }
    }
  }

  private triggerBronzeDrum(drum: BuiltWorld['drums'][number]): void {
    if (drum.cooldown > 0) return;
    drum.cooldown = 1.4;
    drum.pulseTime = 0.65;
    this.drumsStruck += 1;
    this.score += 150;
    this.sound.playBronzeDrum(1.0);
    this.feel.triggerHitStop(0.06, 0.55);
    this.feel.spawnShockwaveRing(drum.position, PALETTE.bronze, 13);
    this.showToast('TRONG DONG SHOCKWAVE!', 1.2);

    // Blast all enemies within huge sonic radius!
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = e.position.distanceTo(drum.position);
      if (d < 14.5) {
        const push = e.position.clone().sub(drum.position);
        push.y = 0;
        if (push.lengthSq() < 0.01) push.set(1, 0, 0);
        push.normalize();
        this.damageEnemy(e, e.kind === 'boss' ? 65 : 52, push, 16, true, true);
        if (e.kind === 'boss') {
          e.state = 'stagger';
          e.stateTimer = 2.8;
          this.showToast('BOSS STAGGERED! STRIKE CROWN!', 1.8);
        }
      }
    }
  }

  private spawnRiverStake(x: number, y: number, z: number): void {
    const g = new THREE.Group();
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78 });
    const tipMat = new THREE.MeshBasicMaterial({ color: PALETTE.river });
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const pole = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.9, 6), i === 0 ? tipMat : stakeMat);
      pole.position.set(Math.cos(ang) * 0.35, 0.9, Math.sin(ang) * 0.35);
      pole.rotation.z = Math.cos(ang) * 0.22;
      g.add(pole);
    }
    g.position.set(x, y - 1.5, z);
    this.scene.add(g);
    this.stakes.push({ mesh: g, position: new THREE.Vector3(x, y, z), age: 0, maxAge: 1.8, targetY: y });
  }

  private updateRiverStakes(dt: number): void {
    for (let i = this.stakes.length - 1; i >= 0; i--) {
      const s = this.stakes[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        this.stakes.splice(i, 1);
        continue;
      }
      const rise = Math.min(1, s.age / 0.14);
      const sink = s.age > s.maxAge - 0.35 ? (s.age - (s.maxAge - 0.35)) / 0.35 : 0;
      s.mesh.position.y = s.targetY - 1.5 * (1 - rise) - 1.5 * sink;
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      for (const e of this.enemies) {
        if (e.state === 'dead' || p.hitIds.has(e.id)) continue;
        const center = this.tmpVec.set(e.position.x, e.position.y + e.height * 0.55, e.position.z);
        if (center.distanceTo(p.position) < e.radius + 0.85) {
          p.hitIds.add(e.id);
          const dir = p.velocity.clone().normalize();
          this.damageEnemy(e, p.damage, dir, 5, false, false);
          p.pierceLeft -= 1;
          if (p.pierceLeft <= 0) {
            p.life = 0;
            break;
          }
        }
      }

      // Crossbow bolts can ring Bronze Drums too!
      for (const drum of this.world.drums) {
        if (drum.position.distanceTo(p.position) < drum.radius + 0.5) {
          this.triggerBronzeDrum(drum);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      e.animTime += dt;
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      const toPlayer = this.playerPos.clone().sub(e.position);
      const dist = Math.hypot(toPlayer.x, toPlayer.z);
      const dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z);
      if (dir.lengthSq() > 0.001) dir.normalize();

      // Check knocked-into Bronze Drum combo!
      for (const drum of this.world.drums) {
        if (
          e.kind !== 'boss' &&
          e.velocity.length() > 6 &&
          e.position.distanceTo(drum.position) < drum.radius + e.radius + 0.8
        ) {
          this.triggerBronzeDrum(drum);
        }
      }

      if (e.state === 'stagger') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.kind === 'boss') {
        this.stepBossAI(e, dist, dir, dt);
      } else {
        const aggroDist = e.kind === 'demon' ? 28 : 22;
        if (dist < aggroDist && Math.abs(toPlayer.y) < 10) {
          e.yaw = Math.atan2(dir.x, dir.z);
          const speed = e.kind === 'demon' ? 6.8 : e.kind === 'ogre' ? 3.4 : 4.8;
          if (dist > e.radius + 1.8) {
            e.velocity.x = THREE.MathUtils.lerp(e.velocity.x, dir.x * speed, Math.min(1, dt * 5));
            e.velocity.z = THREE.MathUtils.lerp(e.velocity.z, dir.z * speed, Math.min(1, dt * 5));
            // River Demon agile leaps
            if (e.kind === 'demon' && e.grounded && Math.random() < dt * 1.4) {
              e.velocity.y = 10.5;
              e.grounded = false;
            }
          } else if (e.attackCooldown <= 0) {
            e.attackCooldown = e.kind === 'ogre' ? 2.1 : 1.4;
            this.damagePlayer(e.kind === 'ogre' ? 18 : 10);
            this.feel.burst(this.playerPos, PALETTE.lacquer, 6, 5, 10);
          }
        } else {
          e.velocity.x *= Math.max(0, 1 - dt * 6);
          e.velocity.z *= Math.max(0, 1 - dt * 6);
        }
      }

      // Gravity & collision
      e.velocity.y -= GRAVITY * 0.85 * dt;
      const moveRes = resolveKinematicMove(
        e.position,
        e.velocity,
        dt,
        e.radius,
        e.height,
        this.world.colliders,
      );
      e.grounded = moveRes.grounded;

      // Keep enemies from falling forever
      if (e.position.y < -12) {
        e.position.copy(e.homePos);
        e.velocity.set(0, 0, 0);
      }

      e.mesh.position.copy(e.position);
      e.mesh.rotation.y = e.yaw;
      if (e.weakPointMesh) {
        e.weakPointMesh.rotation.y += dt * 2.4;
        e.weakPointMesh.position.y = 7.1 + Math.sin(e.animTime * 3) * 0.25;
      }

      // Keep world HP bar facing camera
      if (e.hpBarGroup.visible) {
        e.hpBarGroup.lookAt(this.camera.position);
      }
      // Subtle hit flash bounce
      const pop = e.hitFlash > 0 ? 1.12 : 1.0;
      e.mesh.scale.setScalar(pop);
    }
  }

  private stepBossAI(boss: EnemyEntity, dist: number, dir: THREE.Vector3, dt: number): void {
    if (dist > 34) return;
    boss.yaw = Math.atan2(dir.x, dir.z);

    if (dist > 5.5) {
      boss.velocity.x = THREE.MathUtils.lerp(boss.velocity.x, dir.x * 3.1, Math.min(1, dt * 3));
      boss.velocity.z = THREE.MathUtils.lerp(boss.velocity.z, dir.z * 3.1, Math.min(1, dt * 3));
    } else {
      boss.velocity.x *= 0.88;
      boss.velocity.z *= 0.88;
    }

    if (boss.attackCooldown <= 0) {
      boss.attackCooldown = boss.hp < boss.maxHp * 0.5 ? 2.4 : 3.2;
      this.sound.playStoneSlam();
      this.spawnHazardRing(boss.position.x, boss.position.y + 0.2, boss.position.z, 19);
      this.feel.shakeStrength = Math.max(this.feel.shakeStrength, 0.35);
    }
  }

  private spawnHazardRing(x: number, y: number, z: number, maxRadius: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: PALETTE.lacquer,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.35, 36), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.hazardRings.push({
      mesh,
      position: new THREE.Vector3(x, y, z),
      radius: 1.0,
      maxRadius,
      speed: 11.5,
      hitPlayer: false,
    });
  }

  private updateHazardRings(dt: number): void {
    for (let i = this.hazardRings.length - 1; i >= 0; i--) {
      const r = this.hazardRings[i];
      r.radius += r.speed * dt;
      if (r.radius >= r.maxRadius) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.hazardRings.splice(i, 1);
        continue;
      }
      r.mesh.scale.setScalar(r.radius);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity =
        (1 - r.radius / r.maxRadius) * 0.85;

      // Player can jump OVER the expanding shockwave ring!
      if (!r.hitPlayer) {
        const d = Math.hypot(this.playerPos.x - r.position.x, this.playerPos.z - r.position.z);
        if (Math.abs(d - r.radius) < 1.05 && this.playerPos.y < r.position.y + 1.25) {
          r.hitPlayer = true;
          this.damagePlayer(14);
        }
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (this.invincibleTimer > 0 || this.mode !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.invincibleTimer = 0.55;
    this.feel.triggerDamageFlash();
    this.sound.playHit(true);
    this.comboCount = 0;

    if (this.hp <= 0) {
      this.mode = 'defeat';
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
      this.syncHud();
    }
  }

  private findBestGrappleAnchor(): GrappleAnchor | null {
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    let best: GrappleAnchor | null = null;
    let bestScore = Infinity;

    for (const a of this.world.grappleAnchors) {
      const to = a.position.clone().sub(this.playerPos);
      const dist = to.length();
      if (dist > 34 || dist < 3.5) continue;
      const dot = to.normalize().dot(camDir);
      if (dot < 0.35) continue;
      const score = dist * (1.2 - dot);
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  }

  private updateGrappleTarget(): void {
    const anchor = this.findBestGrappleAnchor();
    this.grappleTarget =
      anchor && (this.stance === 1 || anchor.position.distanceTo(this.playerPos) < 20)
        ? anchor
        : null;
  }

  private getComboRank(c: number): string {
    if (c >= 16) return 'HUYEN THOAI';
    if (c >= 10) return 'THAN TOC';
    if (c >= 6) return 'PHONG BA';
    if (c >= 3) return 'LINH AN';
    return 'FLOW';
  }

  private syncHud(): void {
    if (!this.world) return;
    const tier = this.getCurrentTier();
    const boss = this.enemies.find((e) => e.kind === 'boss' && e.state !== 'dead');
    const bossActive = Boolean(boss && this.playerPos.z < -56);

    let grappleScreenPos: { x: number; y: number } | null = null;
    if (this.mode === 'playing' && this.grappleTarget) {
      this.tmpProj.copy(this.grappleTarget.position).project(this.camera);
      if (this.tmpProj.z > -1 && this.tmpProj.z < 1) {
        grappleScreenPos = {
          x: (this.tmpProj.x * 0.5 + 0.5) * window.innerWidth,
          y: (-this.tmpProj.y * 0.5 + 0.5) * window.innerHeight,
        };
      }
    }

    const specCdMax = STANCES[this.stance].specialCooldown;
    this.hud.update({
      mode: this.mode,
      hp: this.hp,
      maxHp: this.maxHp,
      stance: this.stance,
      combo: this.comboCount,
      comboRank: this.getComboRank(this.comboCount),
      specialCooldownRatio: this.specialCooldown / specCdMax,
      specialCooldownSec: this.specialCooldown,
      tierName: tier.name,
      tierSub: tier.sub,
      score: this.score,
      enemiesLeft: this.enemies.filter((e) => e.state !== 'dead').length,
      bossActive,
      bossName: 'CHAN TINH SOVEREIGN',
      bossHp: boss?.hp ?? 0,
      bossMaxHp: boss?.maxHp ?? 480,
      touchMode: this.input.touchMode,
      muted: this.sound.isMuted(),
      grappleScreenPos,
      toast: this.toastText,
      bestCombo: this.bestCombo,
      drumsStruck: this.drumsStruck,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
  }
}
