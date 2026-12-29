import * as THREE from 'three';
import { BattleEvent, GameState } from '../types/game';
import { fieldToWorld } from './stageBuilder';

interface LiveEffect {
  mesh: THREE.Object3D;
  age: number;
  ttl: number;
  update: (t: number, dt: number) => void;
}

export class ArcadeVfx3D {
  private group = new THREE.Group();
  private effects: LiveEffect[] = [];
  private lockLinesGroup = new THREE.Group();
  private droneMeshes = new Map<string, THREE.Mesh>();

  // Shared geometries & materials for minimal draw-call overhead
  private beamGeo = new THREE.CylinderGeometry(0.18, 0.18, 1, 6);
  private megaBeamGeo = new THREE.CylinderGeometry(0.75, 0.9, 1, 10);
  private ringGeo = new THREE.RingGeometry(0.7, 1.0, 24);
  private sphereGeo = new THREE.SphereGeometry(1, 12, 10);
  private slashGeo = new THREE.TorusGeometry(2.2, 0.16, 6, 18, Math.PI * 0.85);
  private pillarGeo = new THREE.CylinderGeometry(1.4, 2.2, 42, 12, 1, true);
  private sparkGeo = new THREE.OctahedronGeometry(0.32, 0);
  private droneGeo = new THREE.ConeGeometry(0.65, 1.6, 4);

  // Drag drop preview marker + arc
  private dropRing: THREE.Mesh;
  private dropArcLine: THREE.Line;

  constructor(private scene: THREE.Scene) {
    this.beamGeo.rotateX(Math.PI / 2);
    this.megaBeamGeo.rotateX(Math.PI / 2);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.droneGeo.rotateX(Math.PI / 2);

    this.group.add(this.lockLinesGroup);

    this.dropRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.2, 28),
      new THREE.MeshBasicMaterial({
        color: '#2de2e6',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        fog: false,
      })
    );
    this.dropRing.rotation.x = -Math.PI / 2;
    this.dropRing.position.y = 0.25;
    this.dropRing.visible = false;
    this.group.add(this.dropRing);

    this.dropArcLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: '#2de2e6', transparent: true, opacity: 0.92, fog: false })
    );
    this.dropArcLine.visible = false;
    this.group.add(this.dropArcLine);

    scene.add(this.group);
  }

  public spawnFromEvent(ev: BattleEvent, particleScale = 1.0): void {
    const isPlayer = ev.side === 'player';
    const primaryHex = isPlayer ? '#38e2ff' : '#ff3b5c';

    if (ev.kind === 'deploy' && ev.sourceX !== undefined && ev.sourceY !== undefined) {
      // Dramatic Catapult / Orbital Drop-Beam Pillar
      const pos = fieldToWorld(ev.sourceX, ev.sourceY, 0);
      const mat = new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(this.pillarGeo, mat);
      mesh.position.set(pos.x, 21, pos.z);
      this.group.add(mesh);
      this.effects.push({
        mesh,
        age: 0,
        ttl: 0.65,
        update: (t) => {
          mesh.scale.set(1 - t * 0.7, 1, 1 - t * 0.7);
          mat.opacity = 0.68 * (1 - t);
        },
      });
      this.spawnShockwave(pos.x, pos.z, primaryHex, 5.5, 0.55);
      return;
    }

    if (
      (ev.kind === 'attack' || ev.kind === 'crit' || ev.kind === 'guard') &&
      ev.sourceX !== undefined &&
      ev.sourceY !== undefined &&
      ev.targetX !== undefined &&
      ev.targetY !== undefined
    ) {
      const a = fieldToWorld(ev.sourceX, ev.sourceY, 3.4);
      const b = fieldToWorld(ev.targetX, ev.targetY, 3.1);
      const dist = a.distanceTo(b);
      const beamColor = ev.kind === 'crit' ? '#fde047' : isPlayer ? '#38e2ff' : '#ff4d6d';

      if (dist < 11) {
        // Close-range sweeping Beam Saber Crescent Slash!
        const mat = new THREE.MeshBasicMaterial({
          color: beamColor,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
        });
        const slash = new THREE.Mesh(this.slashGeo, mat);
        slash.position.copy(b);
        slash.rotation.set(0.5 + Math.random() * 0.6, Math.atan2(b.x - a.x, b.z - a.z), (Math.random() - 0.5) * 1.4);
        this.group.add(slash);
        this.effects.push({
          mesh: slash,
          age: 0,
          ttl: 0.28,
          update: (t) => {
            slash.scale.setScalar(0.8 + t * 0.85);
            slash.rotation.z += 0.18;
            mat.opacity = 0.95 * (1 - t);
          },
        });
      } else {
        // High-speed Glowing 3D Beam Rifle Bolt!
        const mat = new THREE.MeshBasicMaterial({
          color: beamColor,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        });
        const bolt = new THREE.Mesh(this.beamGeo, mat);
        const boltLen = Math.min(dist * 0.72, ev.kind === 'crit' ? 14 : 9);
        bolt.scale.set(ev.kind === 'crit' ? 1.8 : 1.1, ev.kind === 'crit' ? 1.8 : 1.1, boltLen);
        bolt.position.copy(a).lerp(b, 0.25);
        bolt.lookAt(b);
        this.group.add(bolt);
        this.effects.push({
          mesh: bolt,
          age: 0,
          ttl: 0.24,
          update: (t) => {
            bolt.position.copy(a).lerp(b, 0.2 + t * 0.8);
            mat.opacity = 0.96 * (1 - t * 0.65);
          },
        });
      }

      if (ev.kind === 'guard') {
        this.spawnShockwave(b.x, b.z, '#67e8f9', 3.6, 0.3);
      } else if (ev.kind === 'crit' && particleScale > 0.4) {
        this.spawnSparks(b, '#fde047', Math.round(7 * particleScale), 0.42);
      }
      return;
    }

    if (
      (ev.kind === 'sp_resolve' || ev.kind === 'ability_used') &&
      ev.sourceX !== undefined &&
      ev.sourceY !== undefined
    ) {
      const a = fieldToWorld(ev.sourceX, ev.sourceY, 3.8);
      const tx = ev.targetX ?? ev.sourceX;
      const ty = ev.targetY ?? ev.sourceY;
      const b = fieldToWorld(tx, ty, 3.2);
      const dist = Math.max(4, a.distanceTo(b));
      const col = ev.kind === 'sp_resolve' ? '#c084fc' : '#38e2ff';

      if (dist > 4.5) {
        // Colossal Glowing Mega-Particle Beam Cylinder!
        const mat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        });
        const beam = new THREE.Mesh(this.megaBeamGeo, mat);
        beam.scale.set(ev.kind === 'sp_resolve' ? 1.8 : 1.0, ev.kind === 'sp_resolve' ? 1.8 : 1.0, dist);
        beam.position.copy(a).lerp(b, 0.5);
        beam.lookAt(b);
        this.group.add(beam);
        this.effects.push({
          mesh: beam,
          age: 0,
          ttl: ev.kind === 'sp_resolve' ? 0.72 : 0.45,
          update: (t) => {
            const w = (ev.kind === 'sp_resolve' ? 1.9 : 1.1) * (1 - t * 0.75);
            beam.scale.set(w, w, dist);
            mat.opacity = 0.92 * (1 - t);
          },
        });
      }
      this.spawnShockwave(b.x, b.z, ev.kind === 'sp_resolve' ? '#fbbf24' : col, ev.kind === 'sp_resolve' ? 12 : 7, 0.65);
      this.spawnSparks(b, '#fde047', Math.round((ev.kind === 'sp_resolve' ? 16 : 9) * particleScale), 0.6);
      return;
    }

    if (
      (ev.kind === 'unit_destroyed' || ev.kind === 'base_destroyed' || ev.kind === 'match_end') &&
      ev.targetX !== undefined &&
      ev.targetY !== undefined
    ) {
      const pos = fieldToWorld(ev.targetX, ev.targetY, 3.0);
      const isMajor = ev.kind === 'base_destroyed' || ev.kind === 'match_end';
      this.spawnExplosion(pos, isMajor ? 14 : 7.5, Math.round((isMajor ? 22 : 12) * particleScale));
    }
  }

  private spawnShockwave(wx: number, wz: number, color: string, maxRadius: number, ttl: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const ring = new THREE.Mesh(this.ringGeo, mat);
    ring.position.set(wx, 0.35, wz);
    this.group.add(ring);
    this.effects.push({
      mesh: ring,
      age: 0,
      ttl,
      update: (t) => {
        const s = 0.8 + t * maxRadius;
        ring.scale.set(s, s, s);
        mat.opacity = 0.9 * (1 - t);
      },
    });
  }

  private spawnExplosion(pos: THREE.Vector3, maxRadius: number, sparkCount: number): void {
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#ff9e2c',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const core = new THREE.Mesh(this.sphereGeo, coreMat);
    core.position.copy(pos);
    this.group.add(core);
    this.effects.push({
      mesh: core,
      age: 0,
      ttl: 0.78,
      update: (t) => {
        const s = 1.0 + Math.sin(t * Math.PI * 0.7) * maxRadius * 0.65;
        core.scale.setScalar(s);
        coreMat.color.setHex(t < 0.28 ? 0xfff3c4 : t < 0.6 ? 0xff7b24 : 0xdc2626);
        coreMat.opacity = 0.95 * (1 - t);
      },
    });
    this.spawnShockwave(pos.x, pos.z, '#ff6b2b', maxRadius * 1.45, 0.82);
    this.spawnSparks(pos, '#ffb703', sparkCount, 0.75);
  }

  private spawnSparks(pos: THREE.Vector3, color: string, count: number, ttl: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(pos);
      const vx = (Math.random() - 0.5) * 24;
      const vy = 4 + Math.random() * 14;
      const vz = (Math.random() - 0.5) * 24;
      this.group.add(m);
      this.effects.push({
        mesh: m,
        age: 0,
        ttl: ttl * (0.7 + Math.random() * 0.5),
        update: (t, dt) => {
          m.position.x += vx * dt;
          m.position.y = Math.max(0.2, m.position.y + (vy - 18 * t) * dt);
          m.position.z += vz * dt;
          m.rotation.x += 8 * dt;
          m.rotation.y += 6 * dt;
          mat.opacity = 0.95 * (1 - t);
        },
      });
    }
  }

  public syncLockArcsAndDrones(state: GameState, selectedSlot: number | null, tNow: number): void {
    // Rebuild parabolic lock-on laser arcs
    while (this.lockLinesGroup.children.length > 0) {
      const c = this.lockLinesGroup.children[0] as THREE.Line;
      c.geometry.dispose();
      (c.material as THREE.Material).dispose();
      this.lockLinesGroup.remove(c);
    }

    for (const u of state.units) {
      if (u.status !== 'active' || !u.targetId || u.targetType === 'none') continue;
      let tx: number | null = null;
      let ty: number | null = null;
      if (u.targetType === 'unit') {
        const tu = state.units.find((e) => e.uid === u.targetId && e.status === 'active');
        if (tu) {
          tx = tu.x;
          ty = tu.y;
        }
      } else {
        const ts = state.structures.find((s) => s.id === u.targetId && !s.destroyed);
        if (ts) {
          tx = ts.x;
          ty = ts.y;
        }
      }
      if (tx === null || ty === null) continue;

      const p1 = fieldToWorld(u.x, u.y, 2.6);
      const p2 = fieldToWorld(tx, ty, 2.6);
      const mid = p1.clone().lerp(p2, 0.5);
      mid.y += Math.min(7, p1.distanceTo(p2) * 0.14);

      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const pts = curve.getPoints(12);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const isSelected = u.side === 'player' && selectedSlot === u.slotIndex;
      const mat = new THREE.LineBasicMaterial({
        color: u.side === 'player' ? (isSelected ? '#67e8f9' : '#2de2e6') : '#ff3b5c',
        transparent: true,
        opacity: isSelected ? 0.92 : 0.36,
        fog: false,
      });
      this.lockLinesGroup.add(new THREE.Line(geo, mat));
    }

    // Sync Escort Drones (Funnels / DRAGOONs / GUND-BITs)
    const activeIds = new Set(state.drones.map((d) => d.uid));
    for (const [id, mesh] of this.droneMeshes.entries()) {
      if (!activeIds.has(id)) {
        (mesh.material as THREE.Material).dispose();
        this.group.remove(mesh);
        this.droneMeshes.delete(id);
      }
    }
    for (const dr of state.drones) {
      let mesh = this.droneMeshes.get(dr.uid);
      if (!mesh) {
        mesh = new THREE.Mesh(
          this.droneGeo,
          new THREE.MeshBasicMaterial({
            color: dr.side === 'player' ? '#67e8f9' : '#fb7185',
            fog: false,
          })
        );
        this.group.add(mesh);
        this.droneMeshes.set(dr.uid, mesh);
      }
      const wp = fieldToWorld(dr.x, dr.y, 4.8 + Math.sin(tNow * 6 + dr.x) * 0.6);
      mesh.position.copy(wp);
      mesh.rotation.y = tNow * 3.5;
    }
  }

  public setDropPreview(
    preview: { x: number; y: number; valid: boolean; lockX?: number; lockY?: number } | null
  ): void {
    if (!preview) {
      this.dropRing.visible = false;
      this.dropArcLine.visible = false;
      return;
    }
    const p = fieldToWorld(preview.x, preview.y, 0.28);
    this.dropRing.visible = true;
    this.dropRing.position.set(p.x, 0.28, p.z);
    (this.dropRing.material as THREE.MeshBasicMaterial).color.set(preview.valid ? '#2de2e6' : '#ff3b5c');

    if (preview.lockX !== undefined && preview.lockY !== undefined) {
      const lp = fieldToWorld(preview.lockX, preview.lockY, 2.5);
      const mid = p.clone().lerp(lp, 0.5);
      mid.y += 5;
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(p.x, 2.5, p.z), mid, lp);
      this.dropArcLine.geometry.dispose();
      this.dropArcLine.geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
      (this.dropArcLine.material as THREE.LineBasicMaterial).color.set(preview.valid ? '#2de2e6' : '#ff3b5c');
      this.dropArcLine.visible = true;
    } else {
      this.dropArcLine.visible = false;
    }
  }

  public update(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.age += dt;
      const t = Math.min(1, ef.age / ef.ttl);
      ef.update(t, dt);
      if (ef.age >= ef.ttl) {
        this.group.remove(ef.mesh);
        ef.mesh.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
            else m.material.dispose();
          }
        });
        this.effects.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.group);
    this.beamGeo.dispose();
    this.megaBeamGeo.dispose();
    this.ringGeo.dispose();
    this.sphereGeo.dispose();
    this.slashGeo.dispose();
    this.pillarGeo.dispose();
    this.sparkGeo.dispose();
    this.droneGeo.dispose();
    this.dropRing.geometry.dispose();
    (this.dropRing.material as THREE.Material).dispose();
    this.dropArcLine.geometry.dispose();
    (this.dropArcLine.material as THREE.Material).dispose();
  }
}
