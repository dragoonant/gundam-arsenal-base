import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ROLE_META } from '../data/i18n';
import { getMsById } from '../data/mobileSuits';
import {
  DEFENSE_ZONE_RADIUS,
  getEffectiveStats,
  getLegalDeployBounds,
  isStructureDefended,
  previewDeployLock,
} from '../engine/query';
import { DragPreviewState } from '../renderer/battlefieldRenderer';
import { GameState, LanguageMode, StructureState, TerrainType, UnitState } from '../types/game';
import { ArcadeCameraController, CameraPresetId } from './camera3d';
import {
  resolveMsModelSlug,
  sharedModelLibrary,
} from './modelCatalog';
import { QualitySettings, QualityTier, resolveQualityTier } from './quality';
import { buildStage3D, fieldToWorld, StageRig } from './stageBuilder';
import { ArcadeVfx3D } from './vfx3d';

interface UnitVisual {
  root: THREE.Group;
  modelWrap: THREE.Group;
  roleRing: THREE.Mesh;
  rangeRing: THREE.Mesh;
  barrierSphere: THREE.Mesh;
  thrusterGlow: THREE.Mesh;
  msId: string;
  isGlb: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number;
}

interface StructureVisual {
  root: THREE.Group;
  modelWrap: THREE.Group;
  defZoneRing: THREE.Mesh;
  defZoneFill: THREE.Mesh;
  shieldDome: THREE.Mesh;
  isGlb: boolean;
}

interface FloatingPop {
  worldPos: THREE.Vector3;
  text: string;
  color: string;
  age: number;
  ttl: number;
  big?: boolean;
}

const MS_SCALE = 8.6;
const BASE_FOOTPRINT = 12.2;
const SHIP_FOOTPRINT = 21.0;

export class ArsenalBattlefield3D {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public cameraCtrl: ArcadeCameraController;
  public quality: QualitySettings;

  private composer: EffectComposer | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private stageRig: StageRig;
  private vfx: ArcadeVfx3D;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D | null;

  private unitVisuals = new Map<string, UnitVisual>();
  private structureVisuals = new Map<string, StructureVisual>();
  private pops: FloatingPop[] = [];

  private lastEventSeq = 0;
  private elapsed = 0;
  private width = 1;
  private height = 1;
  private terrain: TerrainType;
  private disposed = false;

  // Shared geometries for rings/domes
  private unitRingGeo = new THREE.RingGeometry(2.3, 2.9, 28);
  private barrierGeo = new THREE.SphereGeometry(3.6, 18, 14);
  private thrusterGeo = new THREE.ConeGeometry(0.65, 2.4, 8);
  private defRingGeo = new THREE.RingGeometry(DEFENSE_ZONE_RADIUS - 0.5, DEFENSE_ZONE_RADIUS, 36);
  private defFillGeo = new THREE.CircleGeometry(DEFENSE_ZONE_RADIUS - 0.4, 36);
  private shieldDomeGeo = new THREE.SphereGeometry(6.8, 20, 14);

  constructor(
    private host: HTMLElement,
    terrain: TerrainType,
    qualityOverride?: QualityTier | 'auto'
  ) {
    this.terrain = terrain;
    this.quality = resolveQualityTier(qualityOverride);

    this.unitRingGeo.rotateX(-Math.PI / 2);
    this.defRingGeo.rotateX(-Math.PI / 2);
    this.defFillGeo.rotateX(-Math.PI / 2);
    this.thrusterGeo.rotateX(-Math.PI / 2);

    // 1. Single persistent WebGLRenderer (recipe-scene-start-hitch.md)
    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-testid', 'battlefield-canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    this.host.appendChild(canvas);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality.tier !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 2. Crisp 2D Projected HUD & Minimap Overlay Canvas on top of WebGL
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:5;';
    this.host.appendChild(this.overlayCanvas);
    this.overlayCtx = this.overlayCanvas.getContext('2d');

    this.scene = new THREE.Scene();

    // Studio IBL environment map so metallic mecha armor & gold frames gleam brightly (no black metal reflections!)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.52;
      pmrem.dispose();
    } catch {
      // Safe fallback to directional + hemisphere lights only
    }

    this.cameraCtrl = new ArcadeCameraController(Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight));

    this.stageRig = buildStage3D(this.scene, terrain, this.quality.shadows);
    this.vfx = new ArcadeVfx3D(this.scene);

    this.resize(Math.max(2, host.clientWidth), Math.max(2, host.clientHeight));
  }

  public async preloadMatchModels(
    state: GameState,
    onProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const items: Array<{ kind: 'ms' | 'structure'; slug: string }> = [
      { kind: 'structure', slug: 'struct_base_ally' },
      { kind: 'structure', slug: 'struct_base_enemy' },
      { kind: 'structure', slug: 'struct_ship_ally' },
      { kind: 'structure', slug: 'struct_ship_enemy' },
    ];
    for (const u of state.units) {
      items.push({ kind: 'ms', slug: resolveMsModelSlug(u.msId) });
    }
    await sharedModelLibrary.preloadSlugs(items, onProgress);

    if (this.disposed) return;
    // Upgrade any fallback meshes if real GLBs arrived
    this.rebuildStructures(state);
    this.rebuildUnits(state);
  }

  public setQuality(tier: QualityTier | 'auto'): void {
    this.quality = resolveQualityTier(tier);
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.rebuildComposer();
    this.resize(this.width, this.height);
  }

  public setCameraPreset(preset: CameraPresetId): void {
    this.cameraCtrl.applyPreset(preset, false);
  }

  private rebuildComposer(): void {
    this.composer?.dispose();
    this.composer = null;
    if (!this.quality.bloom) return;

    const dpr = Math.min(this.quality.maxDpr, window.devicePixelRatio || 1);
    const comp = new EffectComposer(this.renderer);
    comp.setPixelRatio(dpr);
    comp.setSize(this.width, this.height);
    comp.addPass(new RenderPass(this.scene, this.cameraCtrl.camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, this.width * this.quality.bloomScale), Math.max(2, this.height * this.quality.bloomScale)),
      this.quality.bloomStrength,
      0.42,
      1.08
    );
    comp.addPass(bloom);
    comp.addPass(new OutputPass());
    this.composer = comp;
  }

  public resize(width: number, height: number): void {
    if (width < 2 || height < 2) return;
    this.width = width;
    this.height = height;
    const dpr = Math.min(this.quality.maxDpr, window.devicePixelRatio || 1);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.cameraCtrl.setAspect(width / height);

    if (this.quality.bloom && !this.composer) {
      this.rebuildComposer();
    } else if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
    }

    const ow = Math.round(width * dpr);
    const oh = Math.round(height * dpr);
    if (this.overlayCanvas.width !== ow || this.overlayCanvas.height !== oh) {
      this.overlayCanvas.width = ow;
      this.overlayCanvas.height = oh;
    }
  }

  private rebuildStructures(state: GameState): void {
    for (const v of this.structureVisuals.values()) {
      this.scene.remove(v.root);
    }
    this.structureVisuals.clear();
    for (const st of state.structures) {
      this.ensureStructure(st);
    }
  }

  private rebuildUnits(state: GameState): void {
    for (const v of this.unitVisuals.values()) {
      this.scene.remove(v.root);
    }
    this.unitVisuals.clear();
    for (const u of state.units) {
      if (u.status === 'active') this.ensureUnit(u);
    }
  }

  private ensureStructure(st: StructureState): StructureVisual {
    const existing = this.structureVisuals.get(st.id);
    if (existing) return existing;

    const root = new THREE.Group();
    const wp = fieldToWorld(st.x, st.y, 0);
    root.position.copy(wp);

    const { group: modelWrap, isGlb } = sharedModelLibrary.instantiateStructure(st.side, st.kind);
    const box = new THREE.Box3().setFromObject(modelWrap);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const footprint = Math.max(0.1, sz.x, sz.z);
    const targetFootprint = st.kind === 'ship' ? SHIP_FOOTPRINT : BASE_FOOTPRINT;
    const scale = targetFootprint / footprint;
    modelWrap.scale.setScalar(scale);
    if (st.side === 'player') modelWrap.rotation.y = Math.PI;
    root.add(modelWrap);

    const defRingMat = new THREE.MeshBasicMaterial({
      color: st.side === 'player' ? '#2de2e6' : '#ff3b5c',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const defZoneRing = new THREE.Mesh(this.defRingGeo, defRingMat);
    defZoneRing.position.y = 0.14;
    root.add(defZoneRing);

    const defFillMat = new THREE.MeshBasicMaterial({
      color: '#22e58b',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const defZoneFill = new THREE.Mesh(this.defFillGeo, defFillMat);
    defZoneFill.position.y = 0.11;
    root.add(defZoneFill);

    const shieldMat = new THREE.MeshBasicMaterial({
      color: '#22e58b',
      transparent: true,
      opacity: 0.24,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const shieldDome = new THREE.Mesh(this.shieldDomeGeo, shieldMat);
    shieldDome.position.y = 2.6;
    shieldDome.visible = false;
    root.add(shieldDome);

    this.scene.add(root);
    const vis: StructureVisual = { root, modelWrap, defZoneRing, defZoneFill, shieldDome, isGlb };
    this.structureVisuals.set(st.id, vis);
    return vis;
  }

  private ensureUnit(u: UnitState): UnitVisual {
    const existing = this.unitVisuals.get(u.uid);
    if (existing) return existing;

    const root = new THREE.Group();
    const wp = fieldToWorld(u.x, u.y, 0);
    root.position.copy(wp);

    const { group: modelWrap, isGlb } = sharedModelLibrary.instantiateMs(u.msId);
    modelWrap.scale.setScalar(MS_SCALE);
    root.add(modelWrap);

    const roleColor = ROLE_META[u.role].color;
    const roleRing = new THREE.Mesh(
      this.unitRingGeo,
      new THREE.MeshBasicMaterial({
        color: roleColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        fog: false,
      })
    );
    roleRing.position.y = 0.18;
    root.add(roleRing);

    const rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 40),
      new THREE.MeshBasicMaterial({
        color: '#38e2ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        fog: false,
      })
    );
    rangeRing.rotation.x = -Math.PI / 2;
    rangeRing.position.y = 0.16;
    rangeRing.visible = false;
    root.add(rangeRing);

    const barrierSphere = new THREE.Mesh(
      this.barrierGeo,
      new THREE.MeshBasicMaterial({
        color: '#38e2ff',
        transparent: true,
        opacity: 0.25,
        wireframe: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    barrierSphere.position.y = 3.5;
    barrierSphere.visible = false;
    root.add(barrierSphere);

    const thrusterGlow = new THREE.Mesh(
      this.thrusterGeo,
      new THREE.MeshBasicMaterial({
        color: u.side === 'player' ? '#38e2ff' : '#ff6b2b',
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    thrusterGlow.position.set(0, 3.0, -2.1);
    root.add(thrusterGlow);

    this.scene.add(root);
    const vis: UnitVisual = {
      root,
      modelWrap,
      roleRing,
      rangeRing,
      barrierSphere,
      thrusterGlow,
      msId: u.msId,
      isGlb,
      pos: wp.clone(),
      vel: new THREE.Vector3(),
      facing: u.side === 'player' ? Math.PI : 0,
    };
    this.unitVisuals.set(u.uid, vis);
    return vis;
  }

  public syncAndRender(
    dt: number,
    state: GameState,
    options: {
      selectedSlot: number | null;
      dragPreview: DragPreviewState | null;
      lang: LanguageMode;
    }
  ): void {
    if (this.disposed) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsed += safeDt;

    // 1. Stage terrain switch if changed
    if (state.terrain !== this.terrain) {
      this.stageRig.dispose();
      this.terrain = state.terrain;
      this.stageRig = buildStage3D(this.scene, this.terrain, this.quality.shadows);
    }
    this.stageRig.setClimax(state.climaxBoost);
    this.stageRig.update(this.elapsed);

    // Update Legal Deployment Zone planes during card drag
    if (options.dragPreview) {
      for (const lane of [0, 1] as const) {
        const b = getLegalDeployBounds(state, 'player', lane);
        const mesh = this.stageRig.deployZones[lane];
        const depth = b.maxY - b.minY;
        const centerY = (b.minY + b.maxY) * 0.5;
        mesh.scale.set(1, depth / 38, 1);
        mesh.position.set(lane === 0 ? -24 : 24, 0.16, 50 - centerY);
        mesh.visible = true;
      }
      const lock = previewDeployLock(
        state,
        'player',
        options.dragPreview.slotIndex,
        options.dragPreview.fieldX,
        options.dragPreview.fieldY
      );
      this.vfx.setDropPreview({
        x: options.dragPreview.fieldX,
        y: options.dragPreview.fieldY,
        valid: options.dragPreview.valid,
        lockX: lock.targetType !== 'none' ? lock.targetX : undefined,
        lockY: lock.targetType !== 'none' ? lock.targetY : undefined,
      });
    } else {
      this.stageRig.deployZones[0].visible = false;
      this.stageRig.deployZones[1].visible = false;
      this.vfx.setDropPreview(null);
    }

    // 2. Process new engine events -> 3D VFX, Dramatic Action Cuts, Camera Shake, Floating Pops
    if (state.events.length === 0) this.lastEventSeq = 0;
    const freshEvents = state.events.filter((e) => e.seq > this.lastEventSeq);
    if (state.events.length > 0) this.lastEventSeq = state.events[state.events.length - 1].seq;

    for (const ev of freshEvents) {
      this.vfx.spawnFromEvent(ev, this.quality.particles);

      if (ev.kind === 'sp_start' && ev.sourceX !== undefined && ev.sourceY !== undefined) {
        this.cameraCtrl.triggerActionCut(ev.sourceX, ev.sourceY, 2.0, 26);
      } else if (ev.kind === 'sp_resolve' && ev.targetX !== undefined && ev.targetY !== undefined) {
        this.cameraCtrl.addShake(1.4);
        this.pops.push({
          worldPos: fieldToWorld(ev.targetX, ev.targetY, 7.2),
          text: `SP -${ev.amount ?? 0}!`,
          color: '#e879f9',
          age: 0,
          ttl: 1.5,
          big: true,
        });
      } else if (ev.kind === 'base_destroyed' || ev.kind === 'match_end') {
        if (ev.targetX !== undefined && ev.targetY !== undefined) {
          this.cameraCtrl.triggerActionCut(ev.targetX, ev.targetY, 2.1, 36);
          this.cameraCtrl.addShake(2.0);
        }
      } else if (ev.kind === 'unit_destroyed') {
        this.cameraCtrl.addShake(0.95);
      } else if (
        (ev.kind === 'attack' || ev.kind === 'crit' || ev.kind === 'guard' || ev.kind === 'dodge') &&
        ev.targetX !== undefined &&
        ev.targetY !== undefined
      ) {
        this.pops.push({
          worldPos: fieldToWorld(ev.targetX + (Math.random() - 0.5) * 3, ev.targetY, 6.4),
          text:
            ev.kind === 'dodge'
              ? 'DODGE'
              : ev.kind === 'guard'
              ? `GUARD -${ev.amount ?? 0}`
              : ev.kind === 'crit'
              ? `CRIT -${ev.amount ?? 0}!`
              : `-${ev.amount ?? 0}`,
          color:
            ev.kind === 'crit'
              ? '#fde047'
              : ev.kind === 'guard'
              ? '#7dd3fc'
              : ev.kind === 'dodge'
              ? '#38e2ff'
              : '#ffffff',
          age: 0,
          ttl: 0.95,
          big: ev.kind === 'crit',
        });
      }
    }

    // 3. Sync 3D Structures
    for (const st of state.structures) {
      const vis = this.ensureStructure(st);
      const defended = isStructureDefended(state, st);
      vis.modelWrap.visible = !st.destroyed;
      vis.defZoneRing.visible = !st.destroyed;
      vis.defZoneFill.visible = !st.destroyed && defended;
      vis.shieldDome.visible = !st.destroyed && st.shieldRemaining > 0;
      if (vis.shieldDome.visible) {
        vis.shieldDome.rotation.y += safeDt * 0.9;
      }

      const ringMat = vis.defZoneRing.material as THREE.MeshBasicMaterial;
      const fillMat = vis.defZoneFill.material as THREE.MeshBasicMaterial;
      if (defended) {
        ringMat.color.set('#22e58b');
        ringMat.opacity = 0.78 + Math.sin(this.elapsed * 5) * 0.16;
        fillMat.opacity = 0.14;
      } else {
        ringMat.color.set(st.side === 'player' ? '#2de2e6' : '#ff3b5c');
        ringMat.opacity = 0.28;
      }

      // Slight hover motion for Orbital Space Battleships
      if (st.kind === 'ship' && !st.destroyed) {
        vis.modelWrap.position.y = 0.8 + Math.sin(this.elapsed * 1.6 + (st.side === 'player' ? 0 : 2)) * 0.45;
      }
    }

    // 4. Sync & Animate 3D Mobile Suits
    const activeUids = new Set(state.units.filter((u) => u.status === 'active').map((u) => u.uid));
    for (const [uid, vis] of this.unitVisuals.entries()) {
      if (!activeUids.has(uid)) {
        this.scene.remove(vis.root);
        this.unitVisuals.delete(uid);
      }
    }

    const lerpRate = 1 - Math.exp(-safeDt * 12);
    for (const u of state.units) {
      if (u.status !== 'active') continue;
      const vis = this.ensureUnit(u);
      const targetPos = fieldToWorld(u.x, u.y, 0);
      const prevPos = vis.pos.clone();
      vis.pos.lerp(targetPos, lerpRate);
      vis.vel.copy(vis.pos).sub(prevPos).divideScalar(safeDt);
      const speedMag = Math.hypot(vis.vel.x, vis.vel.z);

      // Compute smooth 3D facing toward locked target or movement vector
      let desiredYaw = u.side === 'player' ? Math.PI : 0;
      if (u.targetType === 'unit' && u.targetId) {
        const tu = state.units.find((e) => e.uid === u.targetId && e.status === 'active');
        if (tu) {
          const tp = fieldToWorld(tu.x, tu.y, 0);
          desiredYaw = Math.atan2(tp.x - vis.pos.x, tp.z - vis.pos.z);
        }
      } else if (u.targetType === 'structure' && u.targetId) {
        const ts = state.structures.find((s) => s.id === u.targetId && !s.destroyed);
        if (ts) {
          const tp = fieldToWorld(ts.x, ts.y, 0);
          desiredYaw = Math.atan2(tp.x - vis.pos.x, tp.z - vis.pos.z);
        }
      } else if (speedMag > 0.6) {
        desiredYaw = Math.atan2(vis.vel.x, vis.vel.z);
      }

      // Shortest-angle yaw lerp
      let diff = desiredYaw - vis.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      vis.facing += diff * Math.min(1, safeDt * 10);

      // Dynamic Arcade Animation: hover bob, velocity lean/bank, attack dash lunge, hit stagger shake!
      const bob =
        (this.terrain === 'space' ? 1.4 : 0.45) + Math.sin(this.elapsed * 4.2 + u.slotIndex * 1.3) * 0.35;
      const lunge = state.tick - u.lastAttackTick <= 2 ? 1.35 : 0;
      const hitShake = state.tick - u.lastHitTick <= 2 ? (Math.random() - 0.5) * 0.7 : 0;

      vis.root.position.set(
        vis.pos.x + Math.sin(vis.facing) * lunge + hitShake,
        0,
        vis.pos.z + Math.cos(vis.facing) * lunge
      );
      vis.modelWrap.position.y = bob;
      vis.modelWrap.rotation.y = vis.facing;
      // Forward pitch when boosting fast, slight combat tilt on attack
      vis.modelWrap.rotation.x = Math.min(0.28, speedMag * 0.015) + (lunge > 0 ? 0.16 : 0);
      vis.modelWrap.rotation.z = u.stunRemaining > 0 ? Math.sin(this.elapsed * 28) * 0.18 : 0;

      // Thruster flame scaling with velocity
      vis.thrusterGlow.visible = speedMag > 0.8 || this.terrain === 'space' || u.berserkActive;
      vis.thrusterGlow.rotation.y = vis.facing;
      const flameLen = 0.7 + Math.min(1.8, speedMag * 0.09) + Math.sin(this.elapsed * 26) * 0.25;
      vis.thrusterGlow.scale.set(1, 1, flameLen);
      vis.thrusterGlow.position.set(-Math.sin(vis.facing) * 2.2, bob + 2.8, -Math.cos(vis.facing) * 2.2);

      // Selected unit weapon range ring
      const isSelected = u.side === 'player' && options.selectedSlot === u.slotIndex;
      vis.rangeRing.visible = isSelected;
      if (isSelected) {
        const eff = getEffectiveStats(state, u);
        vis.rangeRing.scale.setScalar(eff.weaponRange);
      }
      (vis.roleRing.material as THREE.MeshBasicMaterial).color.set(
        isSelected ? '#ffffff' : ROLE_META[u.role].color
      );

      // Barrier sphere
      vis.barrierSphere.visible = u.barrierHp > 0;
      if (vis.barrierSphere.visible) vis.barrierSphere.rotation.y += safeDt * 1.4;

      // Hit flash / Berserk / Stealth material feedback
      const isHit = state.tick - u.lastHitTick <= 2;
      const isStealth = u.stealthRemaining > 0;
      vis.modelWrap.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mats = Array.isArray((obj as THREE.Mesh).material)
          ? ((obj as THREE.Mesh).material as THREE.MeshStandardMaterial[])
          : [(obj as THREE.Mesh).material as THREE.MeshStandardMaterial];
        for (const m of mats) {
          if (!m || !('emissive' in m)) continue;
          if (isHit) {
            m.emissive.set('#ffffff');
            m.emissiveIntensity = 0.75;
          } else if (u.berserkActive || u.transformed) {
            m.emissive.set('#ff2b63');
            m.emissiveIntensity = 0.45 + Math.sin(this.elapsed * 8) * 0.2;
          } else if (u.stunRemaining > 0) {
            m.emissive.set('#fde047');
            m.emissiveIntensity = 0.55;
          } else {
            m.emissive.set('#000000');
            m.emissiveIntensity = 0;
          }
          m.transparent = isStealth;
          m.opacity = isStealth ? (u.side === 'player' ? 0.5 : 0.22) : 1.0;
        }
      });
    }

    // 5. Update Lock-On Arcs, Drones, VFX, and Camera
    this.vfx.syncLockArcsAndDrones(state, options.selectedSlot, this.elapsed);
    this.vfx.update(safeDt);
    this.cameraCtrl.update(safeDt);

    // 6. Render 3D Scene (Bloom Composer on High/Medium, Direct on Low)
    if (this.composer && this.quality.bloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraCtrl.camera);
    }

    // 7. Render Crisp Projected 2D Arcade HUD (HP bars, Role Kanji, Damage Pops, Corner Minimap)
    this.renderProjectedOverlay(safeDt, state, options.lang);
  }

  private renderProjectedOverlay(dt: number, state: GameState, lang: LanguageMode): void {
    const ctx = this.overlayCtx;
    if (!ctx) return;
    const dpr = Math.min(this.quality.maxDpr, window.devicePixelRatio || 1);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    // Structure HP & Guard x0.2 projected labels
    for (const st of state.structures) {
      const wp = fieldToWorld(st.x, st.y, st.kind === 'ship' ? 9.5 : 8.5);
      const sp = this.cameraCtrl.projectWorldToScreen(wp, this.width, this.height);
      if (!sp.visible) continue;

      const isShip = st.kind === 'ship';
      const lbl = isShip
        ? lang === 'jp'
          ? '戦艦'
          : 'SHIP'
        : st.kind === 'base_left'
        ? lang === 'jp'
          ? '左拠点'
          : 'L-BASE'
        : lang === 'jp'
        ? '右拠点'
        : 'R-BASE';

      if (st.destroyed) {
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.fillText(`${lbl} LOST`, sp.px, sp.py);
        continue;
      }

      const pct = Math.max(0, st.hp / st.maxHp);
      const bw = isShip ? 78 : 62;
      const bh = 6;
      const bx = sp.px - bw / 2;
      const by = sp.py - 8;

      ctx.fillStyle = 'rgba(5, 10, 20, 0.86)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle =
        st.side === 'player'
          ? pct > 0.35
            ? '#2de2e6'
            : '#ffb703'
          : pct > 0.35
          ? '#ff3b5c'
          : '#ff8a5b';
      ctx.fillRect(bx, by, bw * pct, bh);

      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`${lbl} ${Math.round(pct * 100)}%`, sp.px, by - 3);

      if (isStructureDefended(state, st)) {
        ctx.fillStyle = '#22e58b';
        ctx.font = '800 9.5px "JetBrains Mono", monospace';
        ctx.fillText('GUARD ×0.2', sp.px, by + 16);
      }
    }

    // Active Unit HP bars, Role Kanji pips & Status tags
    for (const u of state.units) {
      if (u.status !== 'active') continue;
      const vis = this.unitVisuals.get(u.uid);
      const basePos = vis ? vis.pos : fieldToWorld(u.x, u.y, 0);
      const headPos = new THREE.Vector3(basePos.x, 11.2, basePos.z);
      const sp = this.cameraCtrl.projectWorldToScreen(headPos, this.width, this.height);
      if (!sp.visible) continue;

      const role = ROLE_META[u.role];
      const pct = Math.max(0, u.hp / u.maxHp);
      const bw = 46;
      const bh = 5;
      const bx = sp.px - bw / 2;
      const by = sp.py;

      // Role Kanji badge on left of HP bar
      ctx.fillStyle = role.color;
      ctx.beginPath();
      ctx.arc(bx - 8, by + 2.5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050a14';
      ctx.font = '900 9px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(role.shortJp, bx - 8, by + 5.5);

      ctx.fillStyle = 'rgba(4, 10, 20, 0.88)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = u.side === 'player' ? '#22e58b' : '#ff3b5c';
      ctx.fillRect(bx, by, bw * pct, bh);

      const ms = getMsById(u.msId);
      const name = (ms?.nameEn ?? u.msId).replace(/^Gundam\s+/i, '').slice(0, 14);
      ctx.font = '700 10px Rajdhani, sans-serif';
      ctx.fillStyle = u.side === 'player' ? '#e2f4ff' : '#fecdd3';
      ctx.textAlign = 'center';
      ctx.fillText(name, sp.px, by - 4);

      if (u.stunRemaining > 0 || u.relocatingToStructureId || u.tauntRemaining > 0) {
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.fillStyle = u.stunRemaining > 0 ? '#fde047' : u.relocatingToStructureId ? '#22e58b' : '#f97316';
        ctx.fillText(
          u.stunRemaining > 0 ? 'STUN' : u.relocatingToStructureId ? 'RELOCATE' : 'TAUNT',
          sp.px,
          by + 15
        );
      }
    }

    // Floating Damage / Crit / Guard / Dodge Pops
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pop = this.pops[i];
      pop.age += dt;
      if (pop.age >= pop.ttl) {
        this.pops.splice(i, 1);
        continue;
      }
      const prog = pop.age / pop.ttl;
      const wp = pop.worldPos.clone();
      wp.y += prog * 4.5;
      const sp = this.cameraCtrl.projectWorldToScreen(wp, this.width, this.height);
      if (!sp.visible) continue;
      ctx.save();
      ctx.globalAlpha = prog < 0.72 ? 1 : (1 - prog) / 0.28;
      ctx.font = pop.big ? '900 15px "JetBrains Mono", monospace' : '800 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(4, 10, 20, 0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(pop.text, sp.px, sp.py);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sp.px, sp.py);
      ctx.restore();
    }

    // Corner 2-Lane Tactical Minimap (matching real Bandai arcade monitor!)
    if (this.width >= 340 && this.height >= 240) {
      this.drawCornerMinimap(ctx, state);
    }

    ctx.restore();
  }

  private drawCornerMinimap(ctx: CanvasRenderingContext2D, state: GameState): void {
    const mw = this.width < 520 ? 74 : 96;
    const mh = this.width < 520 ? 86 : 110;
    const mx = this.width - mw - 10;
    const my = this.height - mh - 10;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 14, 28, 0.82)';
    ctx.strokeStyle = 'rgba(45, 226, 230, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Center lane divider on minimap
    ctx.strokeStyle = 'rgba(45, 226, 230, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(mx + mw * 0.5, my + mh * 0.22);
    ctx.lineTo(mx + mw * 0.5, my + mh * 0.78);
    ctx.stroke();
    ctx.setLineDash([]);

    // Structures
    for (const st of state.structures) {
      if (st.destroyed) continue;
      const sx = mx + (st.x / 100) * mw;
      const sy = my + ((100 - st.y) / 100) * mh;
      ctx.fillStyle = st.side === 'player' ? '#2de2e6' : '#ff3b5c';
      const sz = st.kind === 'ship' ? 6 : 4.5;
      ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
    }

    // Active units
    for (const u of state.units) {
      if (u.status !== 'active') continue;
      if (u.side === 'enemy' && u.stealthRemaining > 0) continue;
      const ux = mx + (u.x / 100) * mw;
      const uy = my + ((100 - u.y) / 100) * mh;
      ctx.fillStyle = ROLE_META[u.role].color;
      ctx.beginPath();
      ctx.arc(ux, uy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = u.side === 'player' ? '#ffffff' : '#000000';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.font = '800 8px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(103, 232, 249, 0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('RADAR', mx + 4, my + 10);
    ctx.restore();
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public resetForMatch(): void {
    this.lastEventSeq = 0;
    this.pops = [];
    for (const v of this.unitVisuals.values()) this.scene.remove(v.root);
    this.unitVisuals.clear();
    for (const v of this.structureVisuals.values()) this.scene.remove(v.root);
    this.structureVisuals.clear();
  }

  public getStats(): {
    preset: CameraPresetId;
    quality: QualityTier;
    units: number;
    glbUnits: number;
    structures: number;
    glbStructures: number;
    width: number;
    height: number;
  } {
    let glbUnits = 0;
    for (const v of this.unitVisuals.values()) if (v.isGlb) glbUnits++;
    let glbStructures = 0;
    for (const v of this.structureVisuals.values()) if (v.isGlb) glbStructures++;
    return {
      preset: this.cameraCtrl.preset,
      quality: this.quality.tier,
      units: this.unitVisuals.size,
      glbUnits,
      structures: this.structureVisuals.size,
      glbStructures,
      width: this.width,
      height: this.height,
    };
  }

  public dispose(): void {
    this.disposed = true;
    this.stageRig.dispose();
    this.vfx.dispose();
    this.composer?.dispose();
    this.envRT?.dispose();
    this.unitRingGeo.dispose();
    this.barrierGeo.dispose();
    this.thrusterGeo.dispose();
    this.defRingGeo.dispose();
    this.defFillGeo.dispose();
    this.shieldDomeGeo.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlayCanvas.remove();
  }
}
