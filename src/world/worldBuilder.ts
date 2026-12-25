import * as THREE from 'three';
import type { AssetLibrary } from '../core/assetLoader.ts';
import {
  PALETTE,
  type BreakableJar,
  type BronzeDrumEntity,
  type ColliderBox,
  type GrappleAnchor,
} from '../types.ts';
import {
  createBronzeDrumTexture,
  createSkyDome,
  createStoneFallbackTexture,
  createTerracottaFallbackTexture,
  createWaterfallTexture,
} from './textures.ts';

export interface BuiltWorld {
  colliders: ColliderBox[];
  drums: BronzeDrumEntity[];
  grappleAnchors: GrappleAnchor[];
  jars: BreakableJar[];
  floatingLanterns: { mesh: THREE.Object3D; baseY: number; phase: number }[];
  banners: THREE.Object3D[];
  waterfalls: THREE.Texture[];
  update(time: number, dt: number): void;
}

export function buildVietnameseWorld(scene: THREE.Scene, assets: AssetLibrary): BuiltWorld {
  const colliders: ColliderBox[] = [];
  const drums: BronzeDrumEntity[] = [];
  const grappleAnchors: GrappleAnchor[] = [];
  const jars: BreakableJar[] = [];
  const floatingLanterns: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];
  const banners: THREE.Object3D[] = [];
  const waterfalls: THREE.Texture[] = [];

  // Sky dome & atmospheric mist
  scene.add(createSkyDome());
  scene.fog = new THREE.FogExp2(0xd8c3a2, 0.0068);
  if (assets.textures.envMap) {
    scene.environment = assets.textures.envMap;
  }

  // Materials using real Poly Haven PBR maps (with procedural fallback)
  const cloneTex = (tex: THREE.Texture | null, rx: number, ry: number): THREE.Texture | null => {
    if (!tex) return null;
    const t = tex.clone();
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  };

  const roofFallback = createTerracottaFallbackTexture();
  const stoneFallback = createStoneFallbackTexture();

  const makeStoneMat = (rx: number, ry: number, tint = 0xffffff) =>
    new THREE.MeshStandardMaterial({
      color: tint,
      map: cloneTex(assets.textures.stoneDiff ?? stoneFallback, rx, ry),
      normalMap: cloneTex(assets.textures.stoneNor, rx, ry),
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.86,
      metalness: 0.05,
    });

  const makeRoofMat = (rx: number, ry: number) =>
    new THREE.MeshStandardMaterial({
      color: 0xd0744e,
      map: cloneTex(assets.textures.roofDiff ?? roofFallback, rx, ry),
      normalMap: cloneTex(assets.textures.roofNor, rx, ry),
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.62,
      metalness: 0.08,
    });

  const makeBambooMat = (rx: number, ry: number) =>
    new THREE.MeshStandardMaterial({
      color: 0xa69d6b,
      map: cloneTex(assets.textures.bambooDiff, rx, ry),
      normalMap: cloneTex(assets.textures.bambooNor, rx, ry),
      roughness: 0.68,
      metalness: 0.05,
    });

  const makeCliffMat = (rx: number, ry: number) =>
    new THREE.MeshStandardMaterial({
      color: 0xc2b9a7,
      map: cloneTex(assets.textures.cliffDiff ?? stoneFallback, rx, ry),
      roughness: 0.92,
      metalness: 0.04,
    });

  const lacquerMat = new THREE.MeshStandardMaterial({
    color: PALETTE.lacquer,
    roughness: 0.38,
    metalness: 0.14,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: PALETTE.bronze,
    roughness: 0.3,
    metalness: 0.82,
  });

  const drumTex = createBronzeDrumTexture();

  let boxSeq = 0;
  const addBox = (
    cx: number,
    by: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    opts?: { isRoof?: boolean; isWallRunnable?: boolean; castShadow?: boolean; receiveShadow?: boolean },
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(cx, by + sy / 2, cz);
    mesh.castShadow = opts?.castShadow ?? false;
    mesh.receiveShadow = opts?.receiveShadow ?? true;
    scene.add(mesh);

    colliders.push({
      id: `box_${boxSeq++}`,
      minX: cx - sx / 2,
      maxX: cx + sx / 2,
      minY: by,
      maxY: by + sy,
      minZ: cz - sz / 2,
      maxZ: cz + sz / 2,
      isRoof: opts?.isRoof,
      isWallRunnable: opts?.isWallRunnable,
      mesh,
    });
    return mesh;
  };

  /** Giant resonant Dong Son Bronze Drum (Trong Dong). */
  const addBronzeDrum = (id: string, x: number, y: number, z: number, scale = 1) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(scale);

    // Lacquer pedestal stand
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.72, 0.55, 12), lacquerMat);
    base.position.y = 0.275;
    group.add(base);

    // Drum body (hour-glass Dong Son profile)
    const drumSideMat = new THREE.MeshStandardMaterial({
      color: PALETTE.bronzeDark,
      roughness: 0.34,
      metalness: 0.82,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.35, 1.15, 20), drumSideMat);
    body.position.y = 1.1;
    body.castShadow = true;
    group.add(body);

    // Sunburst drum top
    const topMat = new THREE.MeshStandardMaterial({
      map: drumTex,
      roughness: 0.28,
      metalness: 0.72,
      emissive: 0x3b2a08,
      emissiveIntensity: 0.25,
    });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.14, 24), topMat);
    top.position.y = 1.68;
    group.add(top);

    // Gold decorative rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.64, 0.09, 8, 24), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.68;
    group.add(rim);

    // Expanding sonic shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: PALETTE.bronze,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 32), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 1.1;
    group.add(ringMesh);

    scene.add(group);
    drums.push({
      id,
      mesh: group,
      ringMesh,
      position: new THREE.Vector3(x, y + 1.2 * scale, z),
      radius: 2.1 * scale,
      cooldown: 0,
      pulseTime: 0,
    });
  };

  /** Stylized Vietnamese pagoda pavilion with curved upturned terracotta roof eaves. */
  const addPagoda = (cx: number, by: number, cz: number, w: number, h: number, d: number) => {
    // Stone plinth
    addBox(cx, by, cz, w + 1.8, 0.9, d + 1.8, makeStoneMat(3, 1, 0xcfc7b8));

    // Red lacquer pillars
    const pillarGeo = new THREE.CylinderGeometry(0.28, 0.34, h, 8);
    const offsets = [
      [-w / 2 + 0.5, -d / 2 + 0.5],
      [w / 2 - 0.5, -d / 2 + 0.5],
      [-w / 2 + 0.5, d / 2 - 0.5],
      [w / 2 - 0.5, d / 2 - 0.5],
    ];
    offsets.forEach(([ox, oz]) => {
      const p = new THREE.Mesh(pillarGeo, lacquerMat);
      p.position.set(cx + ox, by + 0.9 + h / 2, cz + oz);
      p.castShadow = true;
      scene.add(p);
    });

    // Core inner wall (smaller than eaves, wall-runnable)
    addBox(cx, by + 0.9, cz, w - 1.6, h, d - 1.6, new THREE.MeshStandardMaterial({
      color: 0xe6dac5,
      roughness: 0.78,
    }), { isWallRunnable: true });

    // Lower curved terracotta roof deck (playable & Roof-Slide enabled!)
    const roofY = by + 0.9 + h;
    addBox(cx, roofY, cz, w + 3.2, 0.65, d + 3.2, makeRoofMat(4, 3), {
      isRoof: true,
      castShadow: true,
    });

    // Upturned gold pagoda corner finials (classic Vietnamese curvature)
    const cornerOffsets = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    cornerOffsets.forEach(([sx, sz]) => {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 5), goldMat);
      fin.position.set(cx + sx * (w / 2 + 1.55), roofY + 0.9, cz + sz * (d / 2 + 1.55));
      fin.rotation.z = -sx * 0.55;
      fin.rotation.x = sz * 0.55;
      scene.add(fin);
    });

    // Second roof tier
    const tier2Y = roofY + 0.65;
    addBox(cx, tier2Y, cz, w * 0.72, 1.35, d * 0.72, makeRoofMat(3, 2), { isRoof: true });
    // Crown ridge
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.45, 0.5), goldMat);
    ridge.position.set(cx, tier2Y + 1.55, cz);
    scene.add(ridge);

    // Hanging red lanterns under eaves
    [-1, 1].forEach((side) => {
      const lantern = createLanternMesh(0.42);
      lantern.position.set(cx + side * (w / 2 + 1.1), roofY - 0.55, cz + d / 2 + 0.9);
      scene.add(lantern);
      floatingLanterns.push({ mesh: lantern, baseY: roofY - 0.55, phase: cx + side });
    });
  };

  /** Creates a glowing Vietnamese silk lantern mesh. */
  const createLanternMesh = (scale = 1): THREE.Group => {
    const g = new THREE.Group();
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.42 * scale, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc857 }),
    );
    bulb.scale.set(1, 1.25, 1);
    g.add(bulb);

    const cage = new THREE.Mesh(
      new THREE.SphereGeometry(0.46 * scale, 8, 6),
      new THREE.MeshBasicMaterial({ color: PALETTE.lacquer, wireframe: true }),
    );
    cage.scale.set(1, 1.25, 1);
    g.add(cage);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.28 * scale, 0.14 * scale, 8), goldMat);
    cap.position.y = 0.52 * scale;
    g.add(cap);
    const bot = new THREE.Mesh(new THREE.ConeGeometry(0.14 * scale, 0.4 * scale, 6), goldMat);
    bot.position.y = -0.62 * scale;
    bot.rotation.x = Math.PI;
    g.add(bot);
    return g;
  };

  /** Floating lantern grapple point (targetable by An Duong Vuong Crossbow Special). */
  const addGrappleAnchor = (id: string, x: number, y: number, z: number) => {
    const g = createLanternMesh(1.35);
    g.position.set(x, y, z);
    // Glowing golden targeting halo
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: PALETTE.bronze }),
    );
    g.add(halo);
    scene.add(g);
    grappleAnchors.push({ id, position: new THREE.Vector3(x, y, z), mesh: g });
    floatingLanterns.push({ mesh: g, baseY: y, phase: x * 0.3 + z * 0.2 });
  };

  const addBambooCluster = (x: number, y: number, z: number, scale = 1) => {
    const variant = Math.abs(Math.round(x + z)) % 3;
    const key = variant === 0 ? 'bamboo_4' : variant === 1 ? 'bamboo_2' : 'bamboo_1';
    const b = assets.cloneModel(key);
    b.position.set(x, y, z);
    b.scale.setScalar(scale * (variant === 2 ? 1.8 : 1.35));
    b.rotation.y = (x * 1.7 + z * 0.9) % (Math.PI * 2);
    scene.add(b);
  };

  const addJar = (id: string, x: number, y: number, z: number) => {
    const j = assets.cloneModel('vase');
    j.position.set(x, y, z);
    j.scale.setScalar(2.4);
    scene.add(j);
    jars.push({ id, mesh: j, position: new THREE.Vector3(x, y + 0.55, z), broken: false });
  };

  const addBanner = (x: number, y: number, z: number, rotY = 0) => {
    const b = assets.cloneModel('banner');
    b.position.set(x, y, z);
    b.rotation.y = rotY;
    b.scale.setScalar(1.3);
    scene.add(b);
    banners.push(b);
  };

  // =========================================================================
  // TIER 1: LOWER VILLAGE & BAMBOO GROVES (y = 0, z = 36 .. -10)
  // =========================================================================
  // Main jade-moss village courtyard floor
  addBox(0, -2, 16, 48, 2, 46, makeStoneMat(10, 10, 0xd8d0c0));

  // Decorative emerald rice terrace pads flanking the village
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3b7a57, roughness: 0.9 });
  addBox(-30, -2.5, 16, 16, 2, 46, grassMat);
  addBox(30, -2.5, 16, 16, 2, 46, grassMat);

  // Subtle shallow river moat surrounding the village base
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2c7d8c,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), waterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.y = -4.2;
  scene.add(waterPlane);

  // Left & Right Curved-Roof Pagoda Halls
  addPagoda(-14.5, 0, 14, 7.5, 4.6, 8.5);
  addPagoda(14.5, 0, 14, 7.5, 4.6, 8.5);

  // Bamboo bridge deck leading north into Co Loa Citadel gate
  addBox(0, -0.35, -3, 7.2, 0.5, 14, makeBambooMat(2, 4));
  [-3.4, 3.4].forEach((rx) => {
    for (let rz = 2; rz >= -9; rz -= 3.6) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 1.5, 6), lacquerMat);
      post.position.set(rx, 0.75, rz);
      scene.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 12.5), goldMat);
    rail.position.set(rx, 1.4, -3.5);
    scene.add(rail);
  });

  // Village Bamboo Groves framing the vista
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (21 + (i % 4) * 3.1);
    const bz = 34 - i * 2.2;
    addBambooCluster(bx, 0, bz, 1.15 + (i % 3) * 0.3);
  }
  for (let i = 0; i < 8; i++) {
    const rice = assets.cloneModel('rice_crop');
    rice.position.set(i < 4 ? -27 : 27, -0.5, 24 - (i % 4) * 6);
    rice.scale.setScalar(1.8);
    scene.add(rice);
  }

  // Thanh Giong Iron Horse Statue Shrine (East terrace)
  const horsePlinth = addBox(15, 0, 26, 3.6, 1.1, 4.4, makeStoneMat(2, 1, 0xe8e2d5));
  horsePlinth.receiveShadow = true;
  const horse = assets.cloneModel('statue_horse', true);
  horse.position.set(15, 1.1, 26);
  horse.scale.setScalar(0.68);
  horse.rotation.y = -Math.PI * 0.72;
  scene.add(horse);

  // Giant Bronze Drums in Tier 1 (great for Thanh Giong knockback combos!)
  addBronzeDrum('drum_village_l', -6.8, 0, 18, 1.0);
  addBronzeDrum('drum_village_r', 6.8, 0, 18, 1.0);
  addBronzeDrum('drum_bridge', 0, 0, 5.5, 1.12);

  // Breakable clay vases
  addJar('jar_1', -4.2, 0, 22);
  addJar('jar_2', 4.4, 0, 21.5);
  addJar('jar_3', -9.2, 0, 10);
  addJar('jar_4', 9.2, 0, 10);
  addJar('jar_5', -2.6, 0.15, -3);
  addJar('jar_6', 2.6, 0.15, -5);

  // =========================================================================
  // TIER 2: CO LOA SPIRAL CITADEL (y = 0 -> 8 -> 14 -> 20, z = -10 .. -56)
  // =========================================================================
  // Grand Gate Ramparts & Archway
  addBox(-11, 0, -11, 14, 10, 4.5, makeStoneMat(4, 3, 0xb89688), { isWallRunnable: true, castShadow: true });
  addBox(11, 0, -11, 14, 10, 4.5, makeStoneMat(4, 3, 0xb89688), { isWallRunnable: true, castShadow: true });
  // Gate top lintel
  addBox(0, 8.2, -11, 10, 2.2, 4.8, makeRoofMat(3, 1), { isRoof: true });
  const gateArch = assets.cloneModel('arch');
  gateArch.position.set(0, 0, -11);
  gateArch.scale.set(2.0, 1.9, 1.8);
  scene.add(gateArch);

  // Red silk war banners & torches at the gate
  addBanner(-5.2, 10, -9.2, 0);
  addBanner(5.2, 10, -9.2, 0);
  [-4.4, 4.4].forEach((tx) => {
    const torch = assets.cloneModel('torch');
    torch.position.set(tx, 0, -8.2);
    torch.scale.setScalar(1.3);
    scene.add(torch);
  });

  // Stepped Stone Staircase leading up into Citadel courtyard (y = 0 -> 8)
  for (let i = 0; i < 6; i++) {
    addBox(0, 0, -13.5 - i * 2.5, 9, (i + 1) * 1.33, 2.7, makeStoneMat(3, 1, 0xa88f7e));
  }

  // Main Co Loa Citadel Lower Rampart Plaza (y = 8)
  addBox(0, 6, -34, 42, 2, 32, makeStoneMat(10, 8, 0xb6a191));

  // Surrounding mossy laterite spiral rampart walls (wall-runnable parkour lines!)
  addBox(-20, 8, -34, 3.2, 9.5, 30, makeStoneMat(6, 3, 0x9c7260), { isWallRunnable: true });
  addBox(20, 8, -34, 3.2, 9.5, 30, makeStoneMat(6, 3, 0x9c7260), { isWallRunnable: true });
  addBox(-14, 8, -48.5, 14, 11, 3.2, makeStoneMat(4, 3, 0x9c7260), { isWallRunnable: true });
  addBox(14, 8, -48.5, 14, 11, 3.2, makeStoneMat(4, 3, 0x9c7260), { isWallRunnable: true });

  // Central Citadel Bastion Platform (y = 14) + Bronze Drum
  addBox(0, 8, -34, 12, 6, 12, makeStoneMat(4, 2, 0xcab8a2), { isWallRunnable: true });
  addBronzeDrum('drum_citadel', 0, 14, -34, 1.15);

  // Citadel Parkour Flanking Pagoda Roofs & Watchtowers
  addPagoda(-12.5, 8, -26, 6.2, 3.8, 6.5);
  addPagoda(12.5, 8, -26, 6.2, 3.8, 6.5);

  const towerL = assets.cloneModel('bell_tower');
  towerL.position.set(-19, 17.2, -47);
  towerL.scale.setScalar(1.3);
  scene.add(towerL);
  const towerR = assets.cloneModel('bell_tower');
  towerR.position.set(19, 17.2, -47);
  towerR.scale.setScalar(1.3);
  scene.add(towerR);

  // Citadel stone stepping platforms ascending from bastion (y=14) to peak launch (y=19.5)
  addBox(-10, 14, -40, 6, 1.2, 6, makeStoneMat(2, 1, 0xd8cbb8));
  addBox(10, 14, -40, 6, 1.2, 6, makeStoneMat(2, 1, 0xd8cbb8));
  addBox(0, 17.5, -49, 10, 1.6, 7.5, makeStoneMat(3, 1, 0xd8cbb8));

  // Decorative columns & waving banners in Citadel
  [-15, 15].forEach((cx) => {
    const col = assets.cloneModel('column');
    col.position.set(cx, 8, -42);
    col.scale.setScalar(1.4);
    scene.add(col);
    addBanner(cx, 17.5, -34, cx < 0 ? Math.PI / 2 : -Math.PI / 2);
  });

  // Grapple Lantern Anchors across Citadel & climbing toward Mount Tan Vien!
  addGrappleAnchor('grapple_gate', 0, 14.5, -18);
  addGrappleAnchor('grapple_citadel_w', -10.5, 18.5, -32);
  addGrappleAnchor('grapple_citadel_e', 10.5, 18.5, -32);
  addGrappleAnchor('grapple_bridge_1', 0, 23.0, -56);
  addGrappleAnchor('grapple_bridge_2', -7.5, 25.5, -65);
  addGrappleAnchor('grapple_bridge_3', 7.5, 25.5, -65);

  // =========================================================================
  // TIER 3: MOUNT TAN VIEN PEAK (y = 20 -> 24 -> 30, z = -56 .. -102)
  // =========================================================================
  // Floating limestone karst stepping crags connecting Citadel to Summit
  const addCrag = (x: number, topY: number, z: number, sx: number, sy: number, sz: number) => {
    addBox(x, topY - sy, z, sx, sy, sz, makeCliffMat(3, 2));
    // Underbelly rock silhouette for floating island drama
    const under = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(sx, sz) * 0.56, sy * 1.45, 7),
      makeCliffMat(2, 2),
    );
    under.rotation.x = Math.PI;
    under.position.set(x, topY - sy - sy * 0.72, z);
    scene.add(under);
    const deco = assets.cloneModel('rock_1');
    deco.position.set(x + sx * 0.34, topY, z - sz * 0.28);
    deco.scale.setScalar(1.3);
    scene.add(deco);
  };

  addCrag(0, 20.5, -58, 7.5, 3.2, 6.0);
  addCrag(-8, 22.0, -64, 6.5, 3.5, 6.0);
  addCrag(8, 22.0, -64, 6.5, 3.5, 6.0);
  addCrag(0, 23.0, -69, 9.0, 3.8, 6.0);

  // Main Mount Tan Vien Summit Arena (y = 24, centered at z = -84)
  addBox(0, 17, -84, 34, 7, 30, makeCliffMat(8, 4));
  // Underside colossal karst spire
  const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(21, 32, 9), makeCliffMat(6, 5));
  mainSpire.rotation.x = Math.PI;
  mainSpire.position.set(0, 2, -84);
  scene.add(mainSpire);

  // Raised golden sanctuary floor ring in the center of the summit
  const sanctuaryRing = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 10.2, 32),
    new THREE.MeshBasicMaterial({ color: PALETTE.bronze, side: THREE.DoubleSide }),
  );
  sanctuaryRing.rotation.x = -Math.PI / 2;
  sanctuaryRing.position.set(0, 24.08, -84);
  scene.add(sanctuaryRing);

  // 4 High-Ground Parkour Crags around Boss Arena (for aerial crown strikes!)
  addCrag(-13, 28.5, -75, 5.2, 4.5, 5.2);
  addCrag(13, 28.5, -75, 5.2, 4.5, 5.2);
  addCrag(-13, 29.5, -93, 5.2, 5.5, 5.2);
  addCrag(13, 29.5, -93, 5.2, 5.5, 5.2);

  // Summit Grapple Anchors above the high-ground crags
  addGrappleAnchor('grapple_summit_nw', -9.5, 33.0, -84);
  addGrappleAnchor('grapple_summit_ne', 9.5, 33.0, -84);
  addGrappleAnchor('grapple_summit_top', 0, 35.5, -84);

  // Summit Bronze Drums to stagger the towering Boss
  addBronzeDrum('drum_summit_l', -11.5, 24, -84, 1.15);
  addBronzeDrum('drum_summit_r', 11.5, 24, -84, 1.15);

  // Summit Banner Shrine behind Boss
  addBanner(-6, 24, -97.5, 0);
  addBanner(6, 24, -97.5, 0);
  addBambooCluster(-15.5, 24, -96, 1.3);
  addBambooCluster(15.5, 24, -96, 1.3);

  // Animated Misty Waterfalls plunging off Mount Tan Vien
  [-17.2, 17.2].forEach((wx) => {
    const wfTex = createWaterfallTexture();
    waterfalls.push(wfTex);
    const wfMat = new THREE.MeshBasicMaterial({
      map: wfTex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 34), wfMat);
    wf.position.set(wx, 8, -84);
    wf.rotation.y = wx < 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(wf);
  });

  // Distant decorative karst mountain silhouettes for epic depth
  const farMat = new THREE.MeshStandardMaterial({ color: 0x3f6257, roughness: 0.95 });
  const farPeaks = [
    [-75, -120, 26, 62],
    [80, -130, 30, 74],
    [-40, -165, 36, 92],
    [35, -170, 34, 88],
    [0, -195, 42, 108],
    [-95, -40, 22, 48],
    [95, -30, 24, 54],
  ];
  farPeaks.forEach(([px, pz, r, h]) => {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), farMat);
    peak.position.set(px, h * 0.35 - 12, pz);
    scene.add(peak);
  });

  return {
    colliders,
    drums,
    grappleAnchors,
    jars,
    floatingLanterns,
    banners,
    waterfalls,
    update(time: number, dt: number) {
      // Gentle lantern bobbing
      for (const l of floatingLanterns) {
        l.mesh.position.y = l.baseY + Math.sin(time * 1.9 + l.phase) * 0.32;
        l.mesh.rotation.y += dt * 0.5;
      }
      // Red silk banner breeze
      banners.forEach((b, i) => {
        b.rotation.z = Math.sin(time * 2.4 + i) * 0.04;
      });
      // Scroll waterfalls downward
      for (const wf of waterfalls) {
        wf.offset.y -= dt * 0.85;
      }
      // Update Bronze Drum sonic rings & cooldowns
      for (const drum of drums) {
        if (drum.cooldown > 0) drum.cooldown = Math.max(0, drum.cooldown - dt);
        if (drum.pulseTime > 0) {
          drum.pulseTime = Math.max(0, drum.pulseTime - dt);
          const progress = 1 - drum.pulseTime / 0.65;
          const sc = 1 + progress * 9.5;
          drum.ringMesh.scale.set(sc, sc, 1);
          const mat = drum.ringMesh.material as THREE.MeshBasicMaterial;
          mat.opacity = (1 - progress) * 0.85;
          drum.mesh.scale.setScalar(1 + Math.sin(progress * Math.PI * 3) * 0.06 * (1 - progress));
        } else {
          const mat = drum.ringMesh.material as THREE.MeshBasicMaterial;
          mat.opacity = 0;
        }
      }
    },
  };
}
