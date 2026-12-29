import * as THREE from 'three';
import { fieldToWorld, worldToField } from './stageBuilder';

export type CameraPresetId = 'commander' | 'dynamic' | 'lane_left' | 'lane_right' | 'overview';

const PRESET_VIEWS: Record<CameraPresetId, { target: [number, number, number]; yaw: number; pitch: number; dist: number }> = {
  // True Bandai Arcade Commander perspective behind Player's Battleship looking down both 3D lanes
  commander: { target: [0, 1.5, 4], yaw: 0, pitch: 0.78, dist: 86 },
  // Tighter dramatic action angle
  dynamic: { target: [0, 2.5, 0], yaw: 0.14, pitch: 0.56, dist: 64 },
  // Focused on Left Lane clash
  lane_left: { target: [-24, 2, 0], yaw: 0.28, pitch: 0.62, dist: 56 },
  // Focused on Right Lane clash
  lane_right: { target: [24, 2, 0], yaw: -0.28, pitch: 0.62, dist: 56 },
  // High strategic bird's-eye view
  overview: { target: [0, 0, 0], yaw: 0, pitch: 1.24, dist: 102 },
};

export class ArcadeCameraController {
  public camera: THREE.PerspectiveCamera;
  public preset: CameraPresetId = 'commander';

  private target = new THREE.Vector3(0, 1.5, 4);
  private desiredTarget = new THREE.Vector3(0, 1.5, 4);
  private yaw = 0;
  private desiredYaw = 0;
  private pitch = 0.78;
  private desiredPitch = 0.78;
  private dist = 86;
  private desiredDist = 86;

  // Dramatic temporary Action Cut override (SP Special / Base Fall / Ship Sinking)
  private cutRemaining = 0;
  private cutTarget = new THREE.Vector3();
  private cutYaw = 0;
  private cutPitch = 0.42;
  private cutDist = 30;
  private shakeIntensity = 0;

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(42, Math.max(0.2, aspect), 0.5, 420);
    this.applyPreset('commander', true);
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = Math.max(0.2, aspect);
    // Widen FOV slightly in narrow portrait phone view so both lanes stay clearly framed!
    this.camera.fov = aspect < 0.85 ? 54 : aspect < 1.2 ? 46 : 40;
    this.camera.updateProjectionMatrix();
  }

  public applyPreset(id: CameraPresetId, instant = false): void {
    this.preset = id;
    const p = PRESET_VIEWS[id];
    this.desiredTarget.set(p.target[0], p.target[1], p.target[2]);
    this.desiredYaw = p.yaw;
    this.desiredPitch = p.pitch;
    this.desiredDist = p.dist;
    if (instant) {
      this.target.copy(this.desiredTarget);
      this.yaw = this.desiredYaw;
      this.pitch = this.desiredPitch;
      this.dist = this.desiredDist;
      this.updateCameraTransform(0);
    }
  }

  public triggerActionCut(fieldX: number, fieldY: number, duration = 1.9, dist = 28): void {
    this.cutTarget.copy(fieldToWorld(fieldX, fieldY, 3.0));
    this.cutYaw = fieldX < 50 ? 0.45 : -0.45;
    this.cutPitch = 0.36;
    this.cutDist = dist;
    this.cutRemaining = Math.max(this.cutRemaining, duration);
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(2.2, Math.max(this.shakeIntensity, amount));
  }

  public orbit(dx: number, dy: number): void {
    this.cutRemaining = 0;
    this.desiredYaw -= dx * 0.0065;
    this.desiredPitch = Math.max(0.26, Math.min(1.42, this.desiredPitch + dy * 0.0055));
  }

  public pan(dx: number, dy: number): void {
    this.cutRemaining = 0;
    const scale = this.desiredDist * 0.0014;
    const cosY = Math.cos(this.desiredYaw);
    const sinY = Math.sin(this.desiredYaw);
    const moveX = (-dx * cosY - dy * sinY) * scale;
    const moveZ = (dx * sinY - dy * cosY) * scale;
    this.desiredTarget.x = Math.max(-44, Math.min(44, this.desiredTarget.x + moveX));
    this.desiredTarget.z = Math.max(-44, Math.min(44, this.desiredTarget.z + moveZ));
  }

  public zoom(delta: number): void {
    this.cutRemaining = 0;
    this.desiredDist = Math.max(28, Math.min(132, this.desiredDist * (1 + delta * 0.0012)));
  }

  public update(dt: number): void {
    const smooth = 1 - Math.exp(-dt * 6.5);
    if (this.cutRemaining > 0) {
      this.cutRemaining = Math.max(0, this.cutRemaining - dt);
      this.target.lerp(this.cutTarget, smooth);
      this.yaw += (this.cutYaw - this.yaw) * smooth;
      this.pitch += (this.cutPitch - this.pitch) * smooth;
      this.dist += (this.cutDist - this.dist) * smooth;
    } else {
      this.target.lerp(this.desiredTarget, smooth);
      this.yaw += (this.desiredYaw - this.yaw) * smooth;
      this.pitch += (this.desiredPitch - this.pitch) * smooth;
      this.dist += (this.desiredDist - this.dist) * smooth;
    }
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);
    this.updateCameraTransform(dt);
  }

  private updateCameraTransform(_dt: number): void {
    const horiz = Math.cos(this.pitch) * this.dist;
    const y = Math.sin(this.pitch) * this.dist;
    const x = Math.sin(this.yaw) * horiz;
    const z = Math.cos(this.yaw) * horiz;

    const sx = this.shakeIntensity > 0.01 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const sy = this.shakeIntensity > 0.01 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    this.camera.position.set(this.target.x + x + sx, Math.max(4, this.target.y + y + sy), this.target.z + z);
    this.camera.lookAt(this.target);
  }

  public unprojectScreenToField(
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): { x: number; y: number } | null {
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return null;
    return worldToField(hit.x, hit.z);
  }

  public projectWorldToScreen(
    worldPos: THREE.Vector3,
    width: number,
    height: number
  ): { px: number; py: number; visible: boolean } {
    const p = worldPos.clone().project(this.camera);
    const visible = p.z >= -1 && p.z <= 1;
    return {
      px: (p.x * 0.5 + 0.5) * width,
      py: (-p.y * 0.5 + 0.5) * height,
      visible,
    };
  }
}
