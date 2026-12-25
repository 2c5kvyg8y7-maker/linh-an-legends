import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PALETTE } from '../types.ts';

export type ModelKey =
  | 'bamboo_1'
  | 'bamboo_2'
  | 'bamboo_4'
  | 'rice_crop'
  | 'knight_character'
  | 'helmet_1'
  | 'club'
  | 'katana'
  | 'sword_golden'
  | 'sword_iron'
  | 'bow_golden'
  | 'arrow'
  | 'spear'
  | 'hammer_double'
  | 'shield_golden'
  | 'banner_wall'
  | 'banner'
  | 'torch'
  | 'column'
  | 'arch'
  | 'rock_1'
  | 'rock_2'
  | 'statue_horse'
  | 'vase'
  | 'bell_tower'
  | 'crystal'
  | 'spikes';

const MODEL_PATHS: Record<ModelKey, string> = {
  bamboo_1: './assets/models/bamboo_1.glb',
  bamboo_2: './assets/models/bamboo_2.glb',
  bamboo_4: './assets/models/bamboo_4.glb',
  rice_crop: './assets/models/rice_crop.glb',
  knight_character: './assets/models/knight_character.glb',
  helmet_1: './assets/models/helmet_1.glb',
  club: './assets/models/club.glb',
  katana: './assets/models/katana.glb',
  sword_golden: './assets/models/sword_golden.glb',
  sword_iron: './assets/models/sword_iron.glb',
  bow_golden: './assets/models/bow_golden.glb',
  arrow: './assets/models/arrow.glb',
  spear: './assets/models/spear.glb',
  hammer_double: './assets/models/hammer_double.glb',
  shield_golden: './assets/models/shield_golden.glb',
  banner_wall: './assets/models/banner_wall.glb',
  banner: './assets/models/banner.glb',
  torch: './assets/models/torch.glb',
  column: './assets/models/column.glb',
  arch: './assets/models/arch.glb',
  rock_1: './assets/models/rock_1.glb',
  rock_2: './assets/models/rock_2.glb',
  statue_horse: './assets/models/statue_horse.glb',
  vase: './assets/models/vase.glb',
  bell_tower: './assets/models/bell_tower.glb',
  crystal: './assets/models/crystal.glb',
  spikes: './assets/models/spikes.glb',
};

export interface LoadedTextures {
  bambooDiff: THREE.Texture | null;
  bambooNor: THREE.Texture | null;
  roofDiff: THREE.Texture | null;
  roofNor: THREE.Texture | null;
  stoneDiff: THREE.Texture | null;
  stoneNor: THREE.Texture | null;
  cliffDiff: THREE.Texture | null;
  envMap: THREE.Texture | null;
}

export class AssetLibrary {
  private readonly gltfLoader = new GLTFLoader();
  private readonly texLoader = new THREE.TextureLoader();
  private readonly rgbeLoader = new RGBELoader();
  private readonly models = new Map<ModelKey, THREE.Group>();
  public readonly textures: LoadedTextures = {
    bambooDiff: null,
    bambooNor: null,
    roofDiff: null,
    roofNor: null,
    stoneDiff: null,
    stoneNor: null,
    cliffDiff: null,
    envMap: null,
  };
  public loadedCount = 0;
  public fallbackCount = 0;

  private decodeBase64ToArrayBuffer(b64: string): ArrayBuffer {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  public async loadAll(
    renderer: THREE.WebGLRenderer,
    onProgress?: (label: string, pct: number) => void,
  ): Promise<void> {
    const win = window as unknown as {
      __LINH_AN_INLINE_ONLY__?: boolean;
      __LINH_AN_INLINE_MODELS__?: Partial<Record<ModelKey, string>>;
    };
    const inlineOnly = Boolean(win.__LINH_AN_INLINE_ONLY__);
    const inlineModels = win.__LINH_AN_INLINE_MODELS__ ?? {};

    const keys = Object.keys(MODEL_PATHS) as ModelKey[];
    const total = keys.length + 8;
    let done = 0;

    const tick = (label: string) => {
      done += 1;
      onProgress?.(label, Math.min(1, done / total));
    };

    const loadTex = async (url: string, isColor: boolean): Promise<THREE.Texture | null> => {
      if (inlineOnly) {
        this.fallbackCount += 1;
        tick('Procedural texture');
        return null;
      }
      try {
        const tex = await this.texLoader.loadAsync(url);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        this.loadedCount += 1;
        tick('Textures');
        return tex;
      } catch {
        this.fallbackCount += 1;
        tick('Procedural texture fallback');
        return null;
      }
    };

    // Load textures in parallel
    const [bDiff, bNor, rDiff, rNor, sDiff, sNor, cDiff, hdrEnv] = await Promise.all([
      loadTex('./assets/textures/bamboo_diff.jpg', true),
      loadTex('./assets/textures/bamboo_nor.jpg', false),
      loadTex('./assets/textures/roof_tiles_diff.jpg', true),
      loadTex('./assets/textures/roof_tiles_nor.jpg', false),
      loadTex('./assets/textures/mossy_stone_diff.jpg', true),
      loadTex('./assets/textures/mossy_stone_nor.jpg', false),
      loadTex('./assets/textures/cliff_diff.jpg', true),
      (async (): Promise<THREE.Texture | null> => {
        if (inlineOnly) {
          this.fallbackCount += 1;
          tick('Golden-hour sky');
          return null;
        }
        try {
          const hdr = await this.rgbeLoader.loadAsync('./assets/textures/qwantani_sunset_1k.hdr');
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          const pmrem = new THREE.PMREMGenerator(renderer);
          pmrem.compileEquirectangularShader();
          const envRT = pmrem.fromEquirectangular(hdr);
          hdr.dispose();
          pmrem.dispose();
          this.loadedCount += 1;
          tick('Golden-hour sky');
          return envRT.texture;
        } catch {
          this.fallbackCount += 1;
          tick('Procedural sky');
          return null;
        }
      })(),
    ]);

    this.textures.bambooDiff = bDiff;
    this.textures.bambooNor = bNor;
    this.textures.roofDiff = rDiff;
    this.textures.roofNor = rNor;
    this.textures.stoneDiff = sDiff;
    this.textures.stoneNor = sNor;
    this.textures.cliffDiff = cDiff;
    this.textures.envMap = hdrEnv;

    const parseInlineGlb = (b64: string): Promise<THREE.Group> =>
      new Promise((resolve, reject) => {
        try {
          const buf = this.decodeBase64ToArrayBuffer(b64);
          this.gltfLoader.parse(
            buf,
            '',
            (gltf) => resolve(gltf.scene),
            (err) => reject(err),
          );
        } catch (err) {
          reject(err);
        }
      });

    // Load GLB models in parallel batches so mobile stays responsive
    const batchSize = 6;
    for (let i = 0; i < keys.length; i += batchSize) {
      const slice = keys.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async (key) => {
          try {
            let root: THREE.Group;
            if (inlineModels[key]) {
              root = await parseInlineGlb(inlineModels[key]!);
            } else if (inlineOnly) {
              throw new Error('Inline-only fallback');
            } else {
              const gltf = await this.gltfLoader.loadAsync(MODEL_PATHS[key]);
              root = gltf.scene;
            }
            root.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                mesh.castShadow = false;
                mesh.receiveShadow = true;
              }
            });
            this.models.set(key, root);
            this.loadedCount += 1;
            tick(`Loaded ${key}`);
          } catch {
            this.models.set(key, this.createProceduralFallback(key));
            this.fallbackCount += 1;
            tick(`Fallback ${key}`);
          }
        }),
      );
    }
  }

  public hasModel(key: ModelKey): boolean {
    return this.models.has(key);
  }

  public cloneModel(key: ModelKey, castShadow = false): THREE.Group {
    const base = this.models.get(key) ?? this.createProceduralFallback(key);
    const clone = cloneSkeleton(base) as THREE.Group;
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }

  /** High-detail procedural fallback if any GLB fails to fetch or parse. */
  public createProceduralFallback(key: ModelKey): THREE.Group {
    const group = new THREE.Group();
    const mat = (color: number, roughness = 0.65, metalness = 0.1) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });

    if (key.startsWith('bamboo')) {
      const count = key === 'bamboo_4' ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const h = 4 + (i % 3) * 1.4;
        const stalk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.15, h, 8),
          mat(i % 2 === 0 ? PALETTE.jade : PALETTE.jadeBright, 0.55),
        );
        stalk.position.set((i - (count - 1) / 2) * 0.32, h / 2, (i % 2) * 0.22);
        group.add(stalk);
        const tuft = new THREE.Mesh(
          new THREE.ConeGeometry(0.55, 1.3, 6),
          mat(PALETTE.jadeBright, 0.7),
        );
        tuft.position.set(stalk.position.x, h + 0.3, stalk.position.z);
        group.add(tuft);
      }
      return group;
    }

    if (key === 'vase') {
      const pts = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.28, 0.04),
        new THREE.Vector2(0.42, 0.35),
        new THREE.Vector2(0.32, 0.68),
        new THREE.Vector2(0.2, 0.85),
        new THREE.Vector2(0.26, 0.96),
      ];
      group.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 12), mat(PALETTE.terracotta, 0.55)));
      return group;
    }

    if (key === 'rock_1' || key === 'rock_2') {
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 1), mat(PALETTE.stone, 0.9));
      mesh.scale.set(1.2, 0.8, 1.0);
      mesh.position.y = 0.7;
      group.add(mesh);
      return group;
    }

    if (key === 'banner' || key === 'banner_wall') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.2, 6), mat(PALETTE.darkWood));
      pole.position.y = 2.1;
      group.add(pole);
      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 2.3, 0.08),
        mat(PALETTE.lacquer, 0.65),
      );
      cloth.position.set(0.62, 2.7, 0);
      group.add(cloth);
      return group;
    }

    if (key === 'torch') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 1.4, 6), mat(PALETTE.darkWood));
      shaft.position.y = 0.7;
      group.add(shaft);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.48, 6),
        new THREE.MeshBasicMaterial({ color: 0xffa630 }),
      );
      flame.position.y = 1.55;
      group.add(flame);
      return group;
    }

    if (key === 'crystal') {
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: PALETTE.bronze,
          emissive: PALETTE.jadeBright,
          emissiveIntensity: 0.7,
          roughness: 0.2,
          metalness: 0.3,
        }),
      );
      group.add(crystal);
      return group;
    }

    if (key === 'column') {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 4, 10), mat(PALETTE.mist, 0.78));
      col.position.y = 2;
      group.add(col);
      return group;
    }

    if (key === 'sword_golden' || key === 'sword_iron' || key === 'katana') {
      const bladeColor = key === 'sword_golden' ? PALETTE.bronze : key === 'katana' ? 0xcfe8ee : 0x9aa4ab;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 1.35, 0.03),
        mat(bladeColor, 0.25, 0.85),
      );
      blade.position.y = 0.7;
      group.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.1), mat(PALETTE.bronze, 0.3, 0.8));
      guard.position.y = 0.02;
      group.add(guard);
      return group;
    }

    if (key === 'bow_golden') {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.045, 8, 16, Math.PI),
        mat(PALETTE.bronze, 0.3, 0.85),
      );
      arc.rotation.z = Math.PI / 2;
      group.add(arc);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.9), mat(PALETTE.darkWood));
      group.add(stock);
      return group;
    }

    if (key === 'arrow') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), mat(PALETTE.bronze, 0.3, 0.8));
      shaft.rotation.x = Math.PI / 2;
      group.add(shaft);
      return group;
    }

    if (key === 'bell_tower') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.2, 3.2), mat(PALETTE.laterite, 0.85));
      base.position.y = 2.1;
      group.add(base);
      const roof1 = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.4, 4), mat(PALETTE.terracotta, 0.65));
      roof1.rotation.y = Math.PI / 4;
      roof1.position.y = 4.6;
      group.add(roof1);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 2.0), mat(PALETTE.lacquer, 0.55));
      top.position.y = 5.9;
      group.add(top);
      const roof2 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.3, 4), mat(PALETTE.terracotta, 0.6));
      roof2.rotation.y = Math.PI / 4;
      roof2.position.y = 7.4;
      group.add(roof2);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.2, 6), mat(PALETTE.bronze, 0.3, 0.8));
      spire.position.y = 8.4;
      group.add(spire);
      return group;
    }

    if (key === 'arch') {
      [-2.1, 2.1].forEach((x) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.4, 8), mat(PALETTE.lacquer, 0.45));
        p.position.set(x, 2.2, 0);
        group.add(p);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.65, 0.9), mat(PALETTE.bronze, 0.35, 0.75));
      beam.position.set(0, 4.2, 0);
      group.add(beam);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 1.3), mat(PALETTE.terracotta, 0.65));
      cap.position.set(0, 4.75, 0);
      group.add(cap);
      return group;
    }

    if (key === 'statue_horse') {
      const ironMat = mat(0x525d63, 0.42, 0.75);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 2.2), ironMat);
      body.position.set(0, 1.55, 0);
      group.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.15, 7), ironMat);
      neck.position.set(0, 2.25, 0.85);
      neck.rotation.x = 0.52;
      group.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.92), ironMat);
      head.position.set(0, 2.68, 1.25);
      head.rotation.x = 0.25;
      group.add(head);
      [[-0.36, -0.78], [0.36, -0.78], [-0.36, 0.78], [0.36, 0.78]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 1.25, 6), ironMat);
        leg.position.set(lx, 0.65, lz);
        group.add(leg);
      });
      return group;
    }

    // Generic stylized statue/entity fallback
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 6, 10), mat(PALETTE.iron, 0.45, 0.6));
    body.position.y = 1;
    group.add(body);
    return group;
  }
}
