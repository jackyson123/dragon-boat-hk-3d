/** One pooled instanced particle system for spray, gold sparks and fireworks. */

import * as THREE from "three";
import { glowTexture, type TextureBank } from "./textures";

type Particle = {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  gravity: number;
  drag: number;
  color: THREE.Color;
};

const CAPACITY = 220;

export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly pool: Particle[] = [];
  private readonly geometry: THREE.PlaneGeometry;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly cameraQuat = new THREE.Quaternion();
  private readonly tmpColor = new THREE.Color();

  constructor(bank: TextureBank) {
    this.geometry = new THREE.PlaneGeometry(1, 1);
    this.material = new THREE.MeshBasicMaterial({
      map: glowTexture(bank),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      opacity: 0.9,
    });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, CAPACITY);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CAPACITY; i += 1) {
      this.pool.push({
        active: false,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        max: 1,
        size: 1,
        gravity: 0,
        drag: 0,
        color: new THREE.Color("#ffffff"),
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.0001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.set("#ffffff"));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  emit(opts: {
    x: number;
    y: number;
    z: number;
    count: number;
    speed?: number;
    spread?: number;
    up?: number;
    color: string | THREE.Color;
    size?: number;
    life?: number;
    gravity?: number;
    drag?: number;
  }): void {
    const color = opts.color instanceof THREE.Color ? opts.color : new THREE.Color(opts.color);
    let spawned = 0;
    for (let i = 0; i < CAPACITY && spawned < opts.count; i += 1) {
      const particle = this.pool[i];
      if (particle.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const spread = opts.spread ?? 1;
      const speed = (opts.speed ?? 2) * (0.45 + Math.random() * 0.8);
      particle.active = true;
      particle.px = opts.x + (Math.random() - 0.5) * 0.6;
      particle.py = opts.y + (Math.random() - 0.5) * 0.3;
      particle.pz = opts.z + (Math.random() - 0.5) * 0.6;
      particle.vx = Math.cos(angle) * speed * spread;
      particle.vz = Math.sin(angle) * speed * spread;
      particle.vy = (opts.up ?? 2) * (0.5 + Math.random());
      particle.life = 0;
      particle.max = (opts.life ?? 1.1) * (0.7 + Math.random() * 0.6);
      particle.size = (opts.size ?? 1.1) * (0.6 + Math.random() * 0.8);
      particle.gravity = opts.gravity ?? 9;
      particle.drag = opts.drag ?? 0.6;
      particle.color.copy(color);
      this.mesh.setColorAt(i, color);
      spawned += 1;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Splash from a paddle or a hull slap. */
  splash(x: number, y: number, z: number, power = 1, color = "#dff6ff"): void {
    this.emit({
      x,
      y,
      z,
      count: Math.round(3 + power * 4),
      speed: 2.2 + power * 1.8,
      spread: 1.3,
      up: 2.6 + power,
      color,
      size: 0.5,
      life: 0.85,
      gravity: 10,
    });
  }

  gold(x: number, y: number, z: number): void {
    this.emit({
      x,
      y,
      z,
      count: 14,
      speed: 4.2,
      spread: 1,
      up: 5.5,
      color: "#ffd15c",
      size: 0.85,
      life: 1.2,
      gravity: 5,
      drag: 1.4,
    });
  }

  burst(x: number, y: number, z: number, color: string): void {
    this.emit({
      x,
      y,
      z,
      count: 30,
      speed: 9,
      spread: 1,
      up: 9,
      color,
      size: 1.15,
      life: 1.9,
      gravity: 3.2,
      drag: 0.5,
    });
  }

  update(dt: number, camera: THREE.Camera): void {
    this.cameraQuat.copy(camera.quaternion);
    let any = false;
    for (let i = 0; i < CAPACITY; i += 1) {
      const particle = this.pool[i];
      if (!particle.active) continue;
      any = true;
      particle.life += dt;
      if (particle.life >= particle.max) {
        particle.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.quaternion.identity();
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const drag = Math.max(0, 1 - particle.drag * dt);
      particle.vx *= drag;
      particle.vz *= drag;
      particle.vy -= particle.gravity * dt;
      particle.px += particle.vx * dt;
      particle.py += particle.vy * dt;
      particle.pz += particle.vz * dt;
      if (particle.py < 0.05) {
        particle.py = 0.05;
        particle.vy *= -0.25;
        particle.vx *= 0.7;
        particle.vz *= 0.7;
      }
      const t = particle.life / particle.max;
      const scale = particle.size * (1 - t * 0.65);
      this.dummy.position.set(particle.px, particle.py, particle.pz);
      this.dummy.quaternion.copy(this.cameraQuat);
      this.dummy.scale.set(scale, scale, 1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.copy(particle.color).multiplyScalar(1 - t * 0.9));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = any;
  }

  get activeCount(): number {
    return this.pool.filter((particle) => particle.active).length;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
