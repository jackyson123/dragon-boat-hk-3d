/**
 * The race course on the water: lane floats, hazard buoys, ferry wash, gold
 * lanterns and the finish arch. Everything reuses pooled meshes, so a long
 * endless run never allocates a new geometry.
 */

import * as THREE from "three";
import type { CourseItem } from "../game/engine";
import { LANE_COUNT, LANE_WIDTH, laneX } from "../game/constants";
import {
  checkerTexture,
  finishBannerTexture,
  foamTexture,
  glowTexture,
  type TextureBank,
} from "./textures";

const LINE_X = Array.from({ length: LANE_COUNT + 1 }, (_, i) => (i - LANE_COUNT / 2) * LANE_WIDTH);
const FLOAT_PER_LINE = 28;
const FLOAT_SPACING = 8;
const FLOAT_SPAN = FLOAT_PER_LINE * FLOAT_SPACING;

function mesh<T extends THREE.BufferGeometry>(geometry: T, material: THREE.Material): THREE.Mesh<T, THREE.Material> {
  return new THREE.Mesh(geometry, material);
}

export class Course {
  readonly group = new THREE.Group();
  private readonly floats: THREE.InstancedMesh;
  private readonly buoyPool: THREE.Group[] = [];
  private readonly wakePool: THREE.Mesh[] = [];
  private readonly lanternPool: THREE.Group[] = [];
  private readonly finish: THREE.Group;
  private readonly finishBanner: THREE.Mesh;
  private readonly finishChecker: THREE.Mesh;
  private readonly finishZ = 600;
  private readonly dummy = new THREE.Object3D();
  private readonly glowMap: THREE.Texture;
  private readonly foam: THREE.Texture;
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];

  constructor(bank: TextureBank) {
    this.glowMap = glowTexture(bank);
    this.foam = foamTexture(bank);

    // Lane divider floats.
    const floatGeo = new THREE.SphereGeometry(0.3, 10, 8);
    const floatMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, metalness: 0.05 });
    this.floats = new THREE.InstancedMesh(floatGeo, floatMat, LINE_X.length * FLOAT_PER_LINE);
    this.floats.frustumCulled = false;
    const red = new THREE.Color("#ff3a24");
    const gold = new THREE.Color("#ffcf4e");
    for (let line = 0; line < LINE_X.length; line += 1) {
      for (let i = 0; i < FLOAT_PER_LINE; i += 1) {
        this.floats.setColorAt(line * FLOAT_PER_LINE + i, (i + line) % 2 === 0 ? red : gold);
      }
    }
    if (this.floats.instanceColor) this.floats.instanceColor.needsUpdate = true;
    this.group.add(this.floats);
    this.geometries.push(floatGeo);
    this.materials.push(floatMat);

    // Lane ropes: a thin line under each row of floats makes the lanes read.
    const ropeGeo = new THREE.BoxGeometry(0.07, 0.07, 248);
    const ropeMat = new THREE.MeshStandardMaterial({ color: "#4a3720", roughness: 0.8, metalness: 0.2 });
    for (const x of LINE_X) {
      const rope = mesh(ropeGeo, ropeMat);
      rope.position.set(x, 0.05, -112);
      this.group.add(rope);
    }
    this.geometries.push(ropeGeo);
    this.materials.push(ropeMat);

    // Hazard buoys.
    const buoyGeo = new THREE.ConeGeometry(0.62, 1.5, 12);
    const buoyMat = new THREE.MeshStandardMaterial({
      color: "#d83424",
      roughness: 0.5,
      emissive: "#3a0603",
      emissiveIntensity: 0.35,
    });
    const bandGeo = new THREE.TorusGeometry(0.36, 0.1, 6, 16);
    const bandMat = new THREE.MeshStandardMaterial({ color: "#f6f1e2", roughness: 0.6 });
    for (let i = 0; i < 12; i += 1) {
      const group = new THREE.Group();
      const body = mesh(buoyGeo, buoyMat);
      body.position.y = 0.75;
      const band = mesh(bandGeo, bandMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.05;
      const lamp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowMap,
          color: "#ff6a3a",
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      lamp.position.y = 1.65;
      lamp.scale.setScalar(3.4);
      group.add(body, band, lamp);
      group.visible = false;
      this.buoyPool.push(group);
      this.group.add(group);
    }

    // Ferry wash: a wide, low foam band.
    const wakeGeo = new THREE.PlaneGeometry(LANE_WIDTH * 2, 7, 1, 1);
    wakeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.foam,
        color: "#d8f2ff",
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const wash = mesh(wakeGeo, mat);
      wash.visible = false;
      this.wakePool.push(wash);
      this.materials.push(mat);
      this.group.add(wash);
    }
    this.geometries.push(wakeGeo);

    // Golden lantern pickups.
    const lanternGeo = new THREE.SphereGeometry(0.55, 12, 10);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: "#ffca55",
      emissive: "#ff9a1e",
      emissiveIntensity: 2.4,
      roughness: 0.45,
    });
    for (let i = 0; i < 10; i += 1) {
      const group = new THREE.Group();
      const orb = mesh(lanternGeo, lanternMat);
      orb.scale.y = 1.2;
      orb.position.y = 0.6;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowMap,
          color: "#ffcf6a",
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.position.y = 0.6;
      halo.scale.setScalar(5.2);
      group.add(orb, halo);
      group.visible = false;
      this.lanternPool.push(group);
      this.group.add(group);
    }
    this.geometries.push(lanternGeo);
    this.materials.push(lanternMat);

    // Finish arch.
    this.finish = new THREE.Group();
    const pylonMat = new THREE.MeshStandardMaterial({
      color: "#b42016",
      roughness: 0.5,
      emissive: "#3d0602",
      emissiveIntensity: 0.5,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: "#e9b64d",
      metalness: 0.6,
      roughness: 0.32,
      emissive: "#5a3a08",
      emissiveIntensity: 0.4,
    });
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.2, 24, 2.2), pylonMat);
      pylon.position.set(side * 23, 10, 0);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 4), goldMat);
      cap.position.set(side * 23, 23.6, 0);
      cap.rotation.y = Math.PI / 4;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 2.4, 12), pylonMat);
      base.position.set(side * 23, 0.7, 0);
      this.finish.add(pylon, cap, base);
    }
    this.finishBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 8.2),
      new THREE.MeshBasicMaterial({ map: finishBannerTexture(bank), toneMapped: false }),
    );
    this.finishBanner.position.set(0, 17.5, 0.2);
    this.finish.add(this.finishBanner);
    this.finishChecker = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_WIDTH * LANE_COUNT, 4),
      new THREE.MeshBasicMaterial({ map: checkerTexture(bank), toneMapped: false, side: THREE.DoubleSide }),
    );
    this.finishChecker.rotation.x = -Math.PI / 2;
    this.finishChecker.position.set(0, 0.08, 0);
    this.finish.add(this.finishChecker);
    // Flag bunting across the arch.
    for (let i = 0; i < 14; i += 1) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 1.3, 3),
        new THREE.MeshBasicMaterial({ color: i % 2 ? "#f5c451" : "#d93a24", side: THREE.DoubleSide }),
      );
      flag.position.set(-20 + i * 3.1, 13.4 - Math.sin(i * 0.6) * 0.5, 0);
      flag.rotation.z = Math.PI;
      this.finish.add(flag);
    }
    this.finish.visible = false;
    this.group.add(this.finish);
  }

  update(distance: number, items: readonly CourseItem[], time: number, goal: number | null): void {
    // Lane floats scroll continuously, so the water always reads as moving.
    let n = 0;
    const offset = distance % FLOAT_SPACING;
    for (let line = 0; line < LINE_X.length; line += 1) {
      for (let i = 0; i < FLOAT_PER_LINE; i += 1) {
        const z = 14 - ((i * FLOAT_SPACING + offset) % FLOAT_SPAN);
        this.dummy.position.set(
          LINE_X[line],
          0.12 + Math.sin(time * 1.9 + i * 0.7 + line) * 0.06,
          z,
        );
        this.dummy.scale.set(1, 0.82, 1);
        this.dummy.updateMatrix();
        this.floats.setMatrixAt(n, this.dummy.matrix);
        n += 1;
      }
    }
    this.floats.instanceMatrix.needsUpdate = true;

    const visible = items.filter((item) => item.d > distance - 20 && item.d < distance + 240);
    let buoys = 0;
    let wakes = 0;
    let lanterns = 0;
    for (const item of visible) {
      const z = -(item.d - distance);
      if (item.kind === "buoy" && buoys < this.buoyPool.length) {
        const group = this.buoyPool[buoys];
        group.visible = true;
        group.position.set(laneX(item.lane), Math.sin(time * 2 + item.phase) * 0.06, z);
        group.rotation.y = item.phase;
        buoys += 1;
      } else if (item.kind === "wake" && wakes < this.wakePool.length) {
        const wash = this.wakePool[wakes];
        wash.visible = true;
        wash.position.set(laneX(item.lane) + LANE_WIDTH / 2, 0.1, z);
        const material = wash.material as THREE.MeshBasicMaterial;
        if (material.map) {
          material.map.offset.y = (time * 0.12) % 1;
        }
        wakes += 1;
      } else if (item.kind === "lantern" && lanterns < this.lanternPool.length) {
        const group = this.lanternPool[lanterns];
        group.visible = true;
        group.position.set(laneX(item.lane), 0.1 + Math.sin(time * 1.6 + item.phase) * 0.16, z);
        group.rotation.y = item.phase;
        lanterns += 1;
      }
    }
    for (let i = buoys; i < this.buoyPool.length; i += 1) this.buoyPool[i].visible = false;
    for (let i = wakes; i < this.wakePool.length; i += 1) this.wakePool[i].visible = false;
    for (let i = lanterns; i < this.lanternPool.length; i += 1) this.lanternPool[i].visible = false;

    if (goal !== null) {
      const z = -(this.finishZ - distance);
      this.finish.visible = z > -240 && z < 40;
      this.finish.position.z = z;
      this.finishChecker.rotation.z = 0;
      this.finishBanner.rotation.y = 0;
    } else {
      this.finish.visible = false;
    }
  }

  /** World position of the next visible hazard, for tests and screenshots. */
  debugCounts(): { floats: number; buoys: number; lanterns: number } {
    return {
      floats: this.floats.count,
      buoys: this.buoyPool.filter((item) => item.visible).length,
      lanterns: this.lanternPool.filter((item) => item.visible).length,
    };
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      }
      if (object instanceof THREE.Sprite) object.material.dispose();
    });
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.glowMap.dispose();
    this.foam.dispose();
  }
}
