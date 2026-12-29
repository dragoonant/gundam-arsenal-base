import * as THREE from 'three';
import { TerrainType } from '../types/game';

// Coordinate mapping: engine field x in [0,100], y in [0,100] (y=0 Player bottom, y=100 Enemy top)
// Three.js world: X in [-50, +50] (left=-50, right=+50), Z in [-50, +50] (Enemy top=-50, Player bottom=+50)
export const WORLD_SIZE = 100;

export function fieldToWorld(x: number, y: number, elev = 0): THREE.Vector3 {
  return new THREE.Vector3(x - 50, elev, 50 - y);
}

export function worldToField(wx: number, wz: number): { x: number; y: number } {
  return { x: wx + 50, y: 50 - wz };
}

export interface StageRig {
  group: THREE.Group;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  deployZones: [THREE.Mesh, THREE.Mesh];
  setClimax: (active: boolean) => void;
  update: (t: number) => void;
  dispose: () => void;
}

const TERRAIN_PALETTE: Record<
  TerrainType,
  {
    fogColor: string;
    skyColor: string;
    groundFallback: string;
    keyColor: string;
    rimColor: string;
    hemiSky: string;
    hemiGround: string;
    gridColor: string;
  }
> = {
  space: {
    fogColor: '#050b18',
    skyColor: '#040814',
    groundFallback: '#0a1628',
    keyColor: '#dbeafe',
    rimColor: '#38e2ff',
    hemiSky: '#3b82f6',
    hemiGround: '#0a1220',
    gridColor: '#2de2e6',
  },
  ground: {
    fogColor: '#0d221c',
    skyColor: '#123238',
    groundFallback: '#153125',
    keyColor: '#fffbeb',
    rimColor: '#4ade80',
    hemiSky: '#7dd3fc',
    hemiGround: '#14291d',
    gridColor: '#22e58b',
  },
  desert: {
    fogColor: '#2a1a0c',
    skyColor: '#3b200d',
    groundFallback: '#573a1b',
    keyColor: '#fef08a',
    rimColor: '#fb923c',
    hemiSky: '#fde68a',
    hemiGround: '#2e1d0f',
    gridColor: '#ffb703',
  },
  water: {
    fogColor: '#071828',
    skyColor: '#0b2238',
    groundFallback: '#0a2540',
    keyColor: '#e0f2fe',
    rimColor: '#22d3ee',
    hemiSky: '#38bdf8',
    hemiGround: '#061524',
    gridColor: '#06b6d4',
  },
};

export function buildStage3D(scene: THREE.Scene, terrain: TerrainType, shadows: boolean): StageRig {
  const pal = TERRAIN_PALETTE[terrain];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  scene.background = new THREE.Color(pal.skyColor);
  scene.fog = new THREE.FogExp2(pal.fogColor, 0.0042);

  // 1. Lighting Rig (Crisp Arcade Key + Rim + Fill — balanced for HDR bloom threshold 1.08)
  const hemiLight = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, 0.78);
  group.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(pal.keyColor, 1.42);
  keyLight.position.set(28, 72, 48);
  if (shadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 190;
    keyLight.shadow.camera.left = -62;
    keyLight.shadow.camera.right = 62;
    keyLight.shadow.camera.top = 62;
    keyLight.shadow.camera.bottom = -62;
    keyLight.shadow.bias = -0.0008;
  }
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(pal.rimColor, 0.95);
  rimLight.position.set(-42, 38, -55);
  group.add(rimLight);

  const fillLight = new THREE.DirectionalLight('#cce7ff', 0.45);
  fillLight.position.set(-25, 28, 52);
  group.add(fillLight);

  const texLoader = new THREE.TextureLoader();

  // 2. Textured 3D Battlefield Deck + Beveled Arcade Command Platform Rim
  const deckGeo = new THREE.PlaneGeometry(108, 108, 1, 1);
  const deckMat = new THREE.MeshStandardMaterial({
    color: pal.groundFallback,
    roughness: terrain === 'water' ? 0.25 : terrain === 'space' ? 0.42 : 0.76,
    metalness: terrain === 'space' ? 0.45 : terrain === 'water' ? 0.3 : 0.1,
  });
  texLoader.load(
    `./art/env/floor_${terrain}.webp`,
    (tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      tex.colorSpace = THREE.SRGBColorSpace;
      deckMat.map = tex;
      deckMat.color.set(terrain === 'space' ? '#7c93ad' : '#b8c4cf');
      deckMat.needsUpdate = true;
      disposables.push(tex);
    },
    undefined,
    () => {
      // Fallback color remains cleanly visible
    }
  );
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = -0.02;
  deck.receiveShadow = true;
  group.add(deck);
  disposables.push(deckGeo, deckMat);

  // Structural platform plinth under the arena so the floating deck has clean 3D depth
  const plinthGeo = new THREE.BoxGeometry(111, 2.8, 111);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: terrain === 'space' ? '#0b182e' : pal.groundFallback,
    roughness: 0.6,
    metalness: 0.5,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = -1.48;
  group.add(plinth);
  disposables.push(plinthGeo, plinthMat);

  // Extended terrain skirt for terrestrial stages (ground/desert/water) so horizon blends seamlessly
  if (terrain !== 'space') {
    const skirtGeo = new THREE.PlaneGeometry(440, 440);
    const skirtMat = new THREE.MeshStandardMaterial({
      color: pal.groundFallback,
      roughness: terrain === 'water' ? 0.28 : 0.88,
      metalness: terrain === 'water' ? 0.35 : 0.05,
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.rotation.x = -Math.PI / 2;
    skirt.position.y = -2.85;
    group.add(skirt);
    disposables.push(skirtGeo, skirtMat);
  }

  // 3. Full Seamless Enclosed Panoramic Sky Dome (zero horizon seams from any camera angle!)
  const skyGeo = new THREE.SphereGeometry(220, 48, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    color: '#9db4cc',
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  texLoader.load(
    `./art/env/sky_${terrain}.webp`,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(2, 1);
      skyMat.map = tex;
      skyMat.needsUpdate = true;
      disposables.push(tex);
    },
    undefined,
    () => {
      skyMat.color.set(pal.skyColor);
    }
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.rotation.y = Math.PI * 0.5;
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 4. Holographic Bandai Arcade 2-Lane Grid, Center Divider & Outer Perimeter Rails
  const gridHelper = new THREE.GridHelper(100, 20, pal.gridColor, pal.gridColor);
  gridHelper.position.y = 0.03;
  const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = 0.22;
    (m as THREE.Material & { fog?: boolean }).fog = false;
  }
  group.add(gridHelper);

  // Midfield Center Divider Line (y in [22,78] -> z in [-28,+28])
  const divGeo = new THREE.BoxGeometry(0.45, 0.14, 56);
  const divMat = new THREE.MeshBasicMaterial({ color: pal.gridColor, transparent: true, opacity: 0.65, fog: false });
  const divider = new THREE.Mesh(divGeo, divMat);
  divider.position.set(0, 0.08, 0);
  group.add(divider);
  disposables.push(divGeo, divMat);

  // Midline cross strip (z = 0)
  const midGeo = new THREE.BoxGeometry(96, 0.08, 0.28);
  const midMat = new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.35, fog: false });
  const midline = new THREE.Mesh(midGeo, midMat);
  midline.position.set(0, 0.06, 0);
  group.add(midline);
  disposables.push(midGeo, midMat);

  // Glowing Left & Right Outer Arena Energy Rails
  const railGeo = new THREE.BoxGeometry(0.7, 0.5, 100);
  const railMat = new THREE.MeshBasicMaterial({ color: pal.gridColor, transparent: true, opacity: 0.45, fog: false });
  const railL = new THREE.Mesh(railGeo, railMat);
  railL.position.set(-48.5, 0.25, 0);
  const railR = new THREE.Mesh(railGeo, railMat);
  railR.position.set(48.5, 0.25, 0);
  group.add(railL, railR);
  disposables.push(railGeo, railMat);

  // 5. Atmospheric Floating Particles (Space Stardust / Jungle Spores / Desert Motes / Sea Mist)
  const pCount = 220;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 140;
    pPos[i * 3 + 1] = 2 + Math.random() * 38;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: pal.gridColor,
    size: terrain === 'space' ? 0.65 : 0.45,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);
  disposables.push(pGeo, pMat);

  // 6. Dynamic Legal Deployment Zone Planes (Left & Right Lanes, shown during card drag)
  const dzMat = new THREE.MeshBasicMaterial({
    color: '#2de2e6',
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const dzGeoL = new THREE.PlaneGeometry(44, 38);
  const dzL = new THREE.Mesh(dzGeoL, dzMat);
  dzL.rotation.x = -Math.PI / 2;
  dzL.position.set(-24, 0.16, 21);
  dzL.visible = false;

  const dzGeoR = new THREE.PlaneGeometry(44, 38);
  const dzR = new THREE.Mesh(dzGeoR, dzMat);
  dzR.rotation.x = -Math.PI / 2;
  dzR.position.set(24, 0.16, 21);
  dzR.visible = false;
  group.add(dzL, dzR);
  disposables.push(dzGeoL, dzGeoR, dzMat);

  scene.add(group);

  let climaxActive = false;
  const baseRim = new THREE.Color(pal.rimColor);
  const climaxRim = new THREE.Color('#ff3b5c');

  return {
    group,
    keyLight,
    rimLight,
    hemiLight,
    deployZones: [dzL, dzR],
    setClimax(active: boolean) {
      climaxActive = active;
      rimLight.color.copy(active ? climaxRim : baseRim);
      rimLight.intensity = active ? 2.1 : 1.15;
    },
    update(t: number) {
      particles.rotation.y = t * 0.018;
      if (climaxActive) {
        rimLight.intensity = 1.85 + Math.sin(t * 5.0) * 0.45;
      }
    },
    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
