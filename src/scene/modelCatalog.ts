import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import { getMsById } from '../data/mobileSuits';
import { MobileSuitCard, Side, StructureKind } from '../types/game';

export const MS_MODEL_SLUGS = [
  'ms_rx78_2',
  'ms_char_zaku',
  'ms_guncannon',
  'ms_gouf_custom',
  'ms_nu_gundam',
  'ms_sazabi',
  'ms_unicorn',
  'ms_strike_freedom',
  'ms_destiny',
  'ms_00_raiser',
  'ms_dynames',
  'ms_wing_zero',
  'ms_deathscythe',
  'ms_barbatos_rex',
  'ms_aerial_rebuild',
  'ms_god_gundam',
] as const;

export const STRUCTURE_MODEL_SLUGS = [
  'struct_base_ally',
  'struct_base_enemy',
  'struct_ship_ally',
  'struct_ship_enemy',
] as const;

export type MsModelSlug = (typeof MS_MODEL_SLUGS)[number];
export type StructureModelSlug = (typeof STRUCTURE_MODEL_SLUGS)[number];

const MS_CHASSIS_MAP: Record<string, MsModelSlug> = {
  // UC 0079
  ms_rx78_2: 'ms_rx78_2',
  ms_char_zaku: 'ms_char_zaku',
  ms_guncannon: 'ms_guncannon',
  ms_gouf_custom: 'ms_gouf_custom',
  ms_zeong: 'ms_sazabi',
  ms_gm_sniper2: 'ms_dynames',
  ms_dom: 'ms_guncannon',
  ms_zaku2_grunt: 'ms_gouf_custom',
  // Zeta / ZZ / CCA
  ms_zeta: 'ms_strike_freedom',
  ms_hyaku_shiki: 'ms_strike_freedom',
  ms_qubeley: 'ms_aerial_rebuild',
  ms_zz: 'ms_guncannon',
  ms_nu_gundam: 'ms_nu_gundam',
  ms_sazabi: 'ms_sazabi',
  ms_jegan: 'ms_rx78_2',
  ms_f91: 'ms_wing_zero',
  // Unicorn / Hathaway
  ms_unicorn: 'ms_unicorn',
  ms_sinanju: 'ms_sazabi',
  ms_banshee: 'ms_unicorn',
  ms_kshatriya: 'ms_sazabi',
  ms_xi_gundam: 'ms_wing_zero',
  // SEED / Freedom
  ms_freedom: 'ms_strike_freedom',
  ms_justice: 'ms_destiny',
  ms_aile_strike: 'ms_rx78_2',
  ms_aegis: 'ms_destiny',
  ms_force_impulse: 'ms_destiny',
  ms_destiny: 'ms_destiny',
  ms_strike_freedom: 'ms_strike_freedom',
  ms_infinite_justice: 'ms_destiny',
  ms_mighty_sf: 'ms_strike_freedom',
  ms_ginn: 'ms_gouf_custom',
  // Gundam 00
  ms_exia: 'ms_00_raiser',
  ms_dynames: 'ms_dynames',
  ms_kyrios: 'ms_00_raiser',
  ms_virtue: 'ms_guncannon',
  ms_00_raiser: 'ms_00_raiser',
  ms_flag_custom: 'ms_deathscythe',
  // Gundam Wing
  ms_wing_zero: 'ms_wing_zero',
  ms_deathscythe: 'ms_deathscythe',
  ms_heavyarms: 'ms_guncannon',
  ms_epyon: 'ms_deathscythe',
  ms_tallgeese: 'ms_wing_zero',
  // IBO
  ms_barbatos_rex: 'ms_barbatos_rex',
  ms_gusion_rebake: 'ms_barbatos_rex',
  ms_bael: 'ms_barbatos_rex',
  ms_kimaris_vidar: 'ms_barbatos_rex',
  // WfM
  ms_aerial_rebuild: 'ms_aerial_rebuild',
  ms_calibarn: 'ms_aerial_rebuild',
  ms_darilbalde: 'ms_destiny',
  ms_pharact: 'ms_dynames',
  ms_chuchu_demi: 'ms_dynames',
  // G / Turn A / X
  ms_god_gundam: 'ms_god_gundam',
  ms_master_gundam: 'ms_deathscythe',
  ms_turn_a: 'ms_rx78_2',
  ms_gundam_x: 'ms_wing_zero',
};

export function resolveMsModelSlug(msId: string): MsModelSlug {
  return MS_CHASSIS_MAP[msId] ?? 'ms_rx78_2';
}

export function resolveStructureModelSlug(side: Side, kind: StructureKind): StructureModelSlug {
  if (kind === 'ship') return side === 'player' ? 'struct_ship_ally' : 'struct_ship_enemy';
  return side === 'player' ? 'struct_base_ally' : 'struct_base_enemy';
}

// Detailed fallback procedural mecha ONLY used if a GLB fails to load (Rule 26 error fallback)
function buildFallbackMecha(ms: MobileSuitCard | undefined): THREE.Group {
  const g = new THREE.Group();
  const accent = new THREE.Color(ms?.accentColor ?? '#38bdf8');
  const armorMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4, metalness: 0.45 });
  const trimMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.65 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#38e2ff' });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.14, 0.44, 0.16);
  const legL = new THREE.Mesh(legGeo, armorMat);
  legL.position.set(-0.14, 0.22, 0);
  const legR = new THREE.Mesh(legGeo, armorMat);
  legR.position.set(0.14, 0.22, 0);
  g.add(legL, legR);

  // Torso + chest trim
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.22), trimMat);
  torso.position.set(0, 0.58, 0);
  g.add(torso);

  // Broad shoulders
  const shGeo = new THREE.BoxGeometry(0.18, 0.16, 0.2);
  const shL = new THREE.Mesh(shGeo, armorMat);
  shL.position.set(-0.28, 0.68, 0);
  const shR = new THREE.Mesh(shGeo, armorMat);
  shR.position.set(0.28, 0.68, 0);
  g.add(shL, shR);

  // Head + visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), armorMat);
  head.position.set(0, 0.84, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), glowMat);
  visor.position.set(0, 0.84, 0.08);
  g.add(head, visor);

  // Wings for winged silhouettes
  if (ms?.silhouette === 'wing' || ms?.silhouette === 'funnel' || ms?.silhouette === 'aerial') {
    const wingGeo = new THREE.BoxGeometry(0.55, 0.06, 0.16);
    const wL = new THREE.Mesh(wingGeo, trimMat);
    wL.position.set(-0.42, 0.72, -0.14);
    wL.rotation.z = 0.42;
    const wR = new THREE.Mesh(wingGeo, trimMat);
    wR.position.set(0.42, 0.72, -0.14);
    wR.rotation.z = -0.42;
    g.add(wL, wR);
  }

  // Weapon
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.46), darkMat);
  gun.position.set(0.32, 0.56, 0.22);
  g.add(gun);

  return g;
}

function buildFallbackStructure(side: Side, kind: StructureKind): THREE.Group {
  const g = new THREE.Group();
  const baseColor = side === 'player' ? '#0e3a59' : '#4c1425';
  const glowColor = side === 'player' ? '#2de2e6' : '#ff3b5c';
  const hullMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.42, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: glowColor });

  if (kind === 'ship') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.85), hullMat);
    hull.position.set(0, 0.35, 0);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.35), hullMat);
    bridge.position.set(0, 0.78, -0.05);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.38), glowMat);
    core.position.set(0, 0.82, 0);
    g.add(hull, bridge, core);
  } else {
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.48, 6), hullMat);
    hex.position.set(0, 0.24, 0);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.52, 6), hullMat);
    spire.position.set(0, 0.72, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), glowMat);
    dome.position.set(0, 0.98, 0);
    g.add(hex, spire, dome);
  }
  return g;
}

export class ModelLibrary {
  private loader: GLTFLoader;
  private cache = new Map<string, THREE.Group | 'failed'>();
  private inFlight = new Map<string, Promise<THREE.Group | 'failed'>>();
  private readyPromise: Promise<void>;

  constructor() {
    this.loader = new GLTFLoader();
    this.readyPromise = MeshoptDecoder.ready.then(() => {
      this.loader.setMeshoptDecoder(MeshoptDecoder);
    });
  }

  public async preloadSlugs(
    items: Array<{ kind: 'ms' | 'structure'; slug: string }>,
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    await this.readyPromise;
    const unique = Array.from(new Map(items.map((it) => [`${it.kind}/${it.slug}`, it])).values());
    let done = 0;
    onProgress?.(0, unique.length);
    await Promise.all(
      unique.map(async (it) => {
        await this.loadOne(it.kind, it.slug);
        done++;
        onProgress?.(done, unique.length);
      })
    );
  }

  private async loadOne(kind: 'ms' | 'structure', slug: string): Promise<THREE.Group | 'failed'> {
    const key = `${kind}/${slug}`;
    const existing = this.cache.get(key);
    if (existing) return existing;
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const url = `./models/${kind}/${slug}.glb`;
    const p = (async (): Promise<THREE.Group | 'failed'> => {
      await this.readyPromise;
      try {
        const gltf = await this.loader.loadAsync(url);
        const root = gltf.scene;
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        this.cache.set(key, root);
        return root;
      } catch {
        this.cache.set(key, 'failed');
        return 'failed';
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, p);
    return p;
  }

  public instantiateMs(msId: string): { group: THREE.Group; isGlb: boolean } {
    const slug = resolveMsModelSlug(msId);
    const cached = this.cache.get(`ms/${slug}`);
    if (cached && cached !== 'failed') {
      const clone = cached.clone(true);
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (Array.isArray(m.material)) {
            m.material = m.material.map((mat) => mat.clone());
          } else if (m.material) {
            m.material = m.material.clone();
          }
        }
      });
      return { group: clone, isGlb: true };
    }
    return { group: buildFallbackMecha(getMsById(msId)), isGlb: false };
  }

  public instantiateStructure(side: Side, kind: StructureKind): { group: THREE.Group; isGlb: boolean } {
    const slug = resolveStructureModelSlug(side, kind);
    const cached = this.cache.get(`structure/${slug}`);
    if (cached && cached !== 'failed') {
      const clone = cached.clone(true);
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (Array.isArray(m.material)) {
            m.material = m.material.map((mat) => mat.clone());
          } else if (m.material) {
            m.material = m.material.clone();
          }
        }
      });
      return { group: clone, isGlb: true };
    }
    return { group: buildFallbackStructure(side, kind), isGlb: false };
  }
}

export const sharedModelLibrary = new ModelLibrary();
