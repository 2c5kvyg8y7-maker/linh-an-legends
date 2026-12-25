import * as THREE from 'three';
import type { AssetLibrary } from '../core/assetLoader.ts';
import { PALETTE, STANCES, type EnemyEntity, type EnemyKind, type StanceId } from '../types.ts';

export interface PlayerVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  sash: THREE.Mesh;
  spiritRing: THREE.Mesh;
  weapons: Record<StanceId, THREE.Group>;
  setStance(stance: StanceId): void;
  update(time: number, speed: number, grounded: boolean, attackSwing: number, wallRoll: number): void;
}

/** Stylized Vietnamese hero avatar with gilded nón lá spirit hat, red lacquer armor, sash, & 4 weapons. */
export function createPlayerRig(assets: AssetLibrary): PlayerVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Lacquer tunic torso
  const armorMat = new THREE.MeshStandardMaterial({
    color: PALETTE.lacquer,
    roughness: 0.42,
    metalness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: PALETTE.bronze,
    roughness: 0.28,
    metalness: 0.85,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: PALETTE.mist,
    roughness: 0.72,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x26211d,
    roughness: 0.8,
  });

  // Legs
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.45, 4, 8), darkMat);
  legL.position.set(-0.18, 0.42, 0);
  body.add(legL);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.45, 4, 8), darkMat);
  legR.position.set(0.18, 0.42, 0);
  body.add(legR);

  // Torso & bronze shoulder plates
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.78, 8), armorMat);
  torso.position.y = 1.05;
  torso.castShadow = true;
  body.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 8), goldMat);
  belt.position.y = 0.75;
  body.add(belt);

  // Flowing red spirit sash trailing behind
  const sash = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.08, 0.92),
    new THREE.MeshBasicMaterial({ color: PALETTE.lacquer }),
  );
  sash.position.set(0, 1.08, 0.52);
  body.add(sash);

  // Head + iconic gilded Nón Lá conical spirit hat
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), creamMat);
  head.position.y = 1.62;
  body.add(head);

  const hat = new THREE.Mesh(
    new THREE.ConeGeometry(0.56, 0.34, 14),
    new THREE.MeshStandardMaterial({ color: 0xe6cf9a, roughness: 0.58 }),
  );
  hat.position.y = 1.84;
  hat.castShadow = true;
  body.add(hat);

  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 18), goldMat);
  hatRim.rotation.x = Math.PI / 2;
  hatRim.position.y = 1.68;
  body.add(hatRim);

  // Spirit stance ring beneath feet (diegetic indicator!)
  const spiritRing = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.78, 24),
    new THREE.MeshBasicMaterial({
      color: STANCES[0].hex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  spiritRing.rotation.x = -Math.PI / 2;
  spiritRing.position.y = 0.06;
  root.add(spiritRing);

  // Right-hand weapon mount
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.45, 1.08, -0.25);
  body.add(weaponMount);

  // 0: Thanh Giong — Ivory Bamboo Staff
  const bambooStaff = new THREE.Group();
  const staffCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.06, 2.35, 8),
    new THREE.MeshStandardMaterial({ color: PALETTE.mist, roughness: 0.35, metalness: 0.1 }),
  );
  staffCyl.rotation.x = Math.PI * 0.38;
  bambooStaff.add(staffCyl);
  for (let i = -2; i <= 2; i++) {
    const node = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 10), new THREE.MeshBasicMaterial({ color: PALETTE.jadeBright }));
    node.position.set(0, i * 0.38 * Math.cos(Math.PI * 0.38), i * 0.38 * Math.sin(Math.PI * 0.38));
    bambooStaff.add(node);
  }
  weaponMount.add(bambooStaff);

  // 1: An Duong Vuong — Golden Magic Crossbow (uses real CC0 bow_golden.glb)
  const crossbow = new THREE.Group();
  const bowModel = assets.cloneModel('bow_golden');
  bowModel.scale.setScalar(0.82);
  bowModel.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.5);
  crossbow.add(bowModel);
  const magicBolt = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.65, 6),
    new THREE.MeshBasicMaterial({ color: PALETTE.bronze }),
  );
  magicBolt.rotation.x = -Math.PI / 2;
  magicBolt.position.set(0, 0.05, -0.35);
  crossbow.add(magicBolt);
  weaponMount.add(crossbow);

  // 2: Son Tinh — Mountain Staff
  const mountainStaff = new THREE.Group();
  const mShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, 2.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.8 }),
  );
  mShaft.rotation.x = Math.PI * 0.35;
  mountainStaff.add(mShaft);
  const mGem = assets.cloneModel('crystal');
  mGem.scale.setScalar(0.45);
  mGem.position.set(0, 0.42, -0.82);
  mountainStaff.add(mGem);
  weaponMount.add(mountainStaff);

  // 3: Tran Hung Dao — Bach Dang Blade (real CC0 katana.glb)
  const blade = new THREE.Group();
  const katanaModel = assets.cloneModel('katana');
  katanaModel.scale.setScalar(0.95);
  katanaModel.rotation.set(-Math.PI * 0.25, 0, 0);
  blade.add(katanaModel);
  weaponMount.add(blade);

  const weapons: Record<StanceId, THREE.Group> = {
    0: bambooStaff,
    1: crossbow,
    2: mountainStaff,
    3: blade,
  };

  const setStance = (stance: StanceId) => {
    ([0, 1, 2, 3] as StanceId[]).forEach((id) => {
      weapons[id].visible = id === stance;
    });
    (spiritRing.material as THREE.MeshBasicMaterial).color.setHex(STANCES[stance].hex);
  };
  setStance(0);

  return {
    root,
    body,
    sash,
    spiritRing,
    weapons,
    setStance,
    update(time, speed, grounded, attackSwing, wallRoll) {
      // Stride animation
      const runBob = grounded && speed > 0.6 ? Math.sin(time * 13) * 0.08 : Math.sin(time * 2.5) * 0.025;
      body.position.y = Math.max(0, runBob);
      const stride = grounded && speed > 0.6 ? Math.sin(time * 13) * 0.55 : 0;
      legL.rotation.x = stride;
      legR.rotation.x = -stride;

      // Forward lean when moving fast & wall-run tilt
      body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, Math.min(speed / 28, 0.24), 0.2);
      body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, wallRoll, 0.22);

      // Flowing sash flutter
      sash.rotation.x = 0.2 + Math.min(speed / 20, 0.55) + Math.sin(time * 12) * 0.14;
      sash.rotation.y = Math.sin(time * 8) * 0.16;

      // Weapon attack swing arc
      weaponMount.rotation.x = -attackSwing * 1.4;
      weaponMount.rotation.y = Math.sin(attackSwing * Math.PI) * 1.25;

      // Spirit ring gentle spin
      spiritRing.rotation.z = time * 1.1;
    },
  };
}

/** Uniformly scales a GLB model to a desired height in meters and seats its base at y = 0. */
function fitModelHeight(obj: THREE.Object3D, targetHeight: number, centerXZ = true): THREE.Object3D {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  if (size.y > 0.001) {
    const sc = targetHeight / size.y;
    obj.scale.multiplyScalar(sc);
    obj.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(obj);
    box2.getCenter(center);
    obj.position.y -= box2.min.y;
    if (centerXZ) {
      obj.position.x -= center.x;
      obj.position.z -= center.z;
    }
  }
  return obj;
}

/** Creates an enemy entity (Iron Invader, River Demon, Stone Ogre, or Towering Summit Boss). */
export function createEnemy(
  id: string,
  kind: EnemyKind,
  pos: THREE.Vector3,
  assets: AssetLibrary,
  scene: THREE.Scene,
): EnemyEntity {
  const group = new THREE.Group();
  group.position.copy(pos);

  let maxHp = 60;
  let radius = 0.85;
  let height = 2.1;
  let weakPointMesh: THREE.Object3D | undefined;

  if (kind === 'invader') {
    maxHp = 58;
    const body = assets.cloneModel('knight_character', true);
    fitModelHeight(body, 2.05);
    body.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = (obj as THREE.Mesh).material;
        if (m instanceof THREE.MeshStandardMaterial) {
          const cloned = m.clone();
          cloned.color.multiply(new THREE.Color(0xc46058));
          (obj as THREE.Mesh).material = cloned;
        }
      }
    });
    group.add(body);
    const sword = assets.cloneModel('sword_iron');
    fitModelHeight(sword, 1.35);
    sword.position.set(0.55, 0.9, 0.32);
    sword.rotation.x = 0.35;
    group.add(sword);
  } else if (kind === 'demon') {
    maxHp = 45;
    radius = 0.8;
    height = 1.9;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1b7a78,
      emissive: 0x0d3b3e,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), mat);
    torso.position.y = 1.25;
    torso.castShadow = true;
    group.add(torso);
    const mask = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.7, 5),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    );
    mask.position.set(0, 1.35, 0.55);
    mask.rotation.x = Math.PI / 2;
    group.add(mask);
    // Floating spirit fins
    [-0.75, 0.75].forEach((fx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.32), new THREE.MeshBasicMaterial({ color: PALETTE.river }));
      fin.position.set(fx, 1.45, -0.1);
      fin.rotation.z = fx > 0 ? 0.5 : -0.5;
      group.add(fin);
    });
  } else if (kind === 'ogre') {
    maxHp = 135;
    radius = 1.25;
    height = 3.0;
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x626b5c, roughness: 0.88, metalness: 0.1 });
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.85, 1.2), stoneMat);
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    group.add(trunk);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), stoneMat);
    head.position.y = 2.5;
    group.add(head);
    const eyes = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.14, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xff6b35 }),
    );
    eyes.position.set(0, 2.52, 0.48);
    group.add(eyes);
    const hammer = assets.cloneModel('hammer_double');
    fitModelHeight(hammer, 1.9);
    hammer.position.set(1.15, 0.85, 0.38);
    group.add(hammer);
  } else {
    // BOSS: Chan Tinh Sovereign (towering mountain-iron colossus!)
    maxHp = 480;
    radius = 2.3;
    height = 6.8;
    const bossMat = new THREE.MeshStandardMaterial({
      color: 0x3b3532,
      roughness: 0.65,
      metalness: 0.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: PALETTE.bronze,
      roughness: 0.28,
      metalness: 0.82,
    });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.65, 2.3, 8), bossMat);
    legs.position.y = 1.15;
    group.add(legs);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 2.2), bossMat);
    torso.position.y = 3.6;
    torso.castShadow = true;
    group.add(torso);

    // Golden war shields on shoulders (real CC0 GLB)
    [-2.0, 2.0].forEach((sx) => {
      const sh = assets.cloneModel('shield_golden');
      fitModelHeight(sh, 2.1);
      sh.position.set(sx, 3.4, 0);
      sh.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(sh);
    });

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), bossMat);
    head.position.y = 5.6;
    group.add(head);

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 6), goldMat);
    hornL.position.set(-0.9, 6.45, 0);
    hornL.rotation.z = 0.45;
    group.add(hornL);
    const hornR = hornL.clone();
    hornR.position.x = 0.9;
    hornR.rotation.z = -0.45;
    group.add(hornR);

    // Glowing High-Ground Weakness Crown (parkour up to smash for 2.5x crit!)
    const crown = assets.cloneModel('crystal');
    fitModelHeight(crown, 1.7);
    crown.position.set(0, 6.4, 0);
    group.add(crown);
    weakPointMesh = crown;

    const hammer = assets.cloneModel('hammer_double');
    fitModelHeight(hammer, 3.8);
    hammer.position.set(2.35, 1.8, 0.8);
    group.add(hammer);
  }

  // World-space floating HP bar (hidden for boss, who has top HUD bar)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = height + 0.55;
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(kind === 'ogre' ? 1.8 : 1.25, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }),
  );
  const fillWidth = kind === 'ogre' ? 1.72 : 1.18;
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(fillWidth, 0.1),
    new THREE.MeshBasicMaterial({ color: kind === 'demon' ? PALETTE.river : PALETTE.lacquer, side: THREE.DoubleSide }),
  );
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(bg, hpBarFill);
  hpBarGroup.visible = kind !== 'boss';
  group.add(hpBarGroup);

  scene.add(group);

  return {
    id,
    kind,
    mesh: group,
    weakPointMesh,
    hpBarFill,
    hpBarGroup,
    position: pos.clone(),
    homePos: pos.clone(),
    velocity: new THREE.Vector3(),
    hp: maxHp,
    maxHp,
    radius,
    height,
    yaw: 0,
    state: 'idle',
    stateTimer: 0,
    attackCooldown: 0.9 + Math.random() * 0.7,
    hitFlash: 0,
    grounded: true,
    staggeredByBreak: false,
    animTime: Math.random() * 6,
  };
}
