/**
 * A dragon boat built entirely from primitives and one lofted hull:
 * gold dragon head, painted scales, drum, drummer and a crew of paddlers whose
 * stroke follows the beat. The hero boat is detailed; rivals use a lighter cut.
 */

import * as THREE from "three";
import type { SkinSpec } from "../game/constants";

export type Paddler = {
  pivot: THREE.Object3D;
  torso: THREE.Object3D;
  row: number;
  side: number;
};

export type DragonBoat = {
  group: THREE.Group;
  paddlers: Paddler[];
  drummer: { left: THREE.Object3D; right: THREE.Object3D; torso: THREE.Object3D } | null;
  drum: THREE.Object3D | null;
  head: THREE.Object3D;
  setStroke: (phase: number, power: number) => void;
};

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function hullSection(u: number): { w: number; top: number } {
  const end = Math.abs(u - 0.5) * 2;
  const w = Math.max(0.07, (0.3 + 1.2 * Math.pow(Math.sin(Math.PI * u), 0.6)) * (1 - Math.pow(end, 7) * 0.78));
  const top = 0.9 + Math.pow(end, 3) * 1.0;
  return { w, top };
}

function buildHull(skin: SkinSpec): { geometry: THREE.BufferGeometry; rails: THREE.BufferGeometry[] } {
  const stations = 34;
  const profile = 7;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const uv = uvs;
  const indices: number[] = [];
  const hullColor = new THREE.Color(skin.hull);
  const deep = new THREE.Color(skin.hullDeep);
  const color = new THREE.Color();

  const section = (w: number, top: number): [number, number][] => [
    [-w, top],
    [-w * 0.94, top * 0.46],
    [-w * 0.62, -0.2],
    [0, -0.56],
    [w * 0.62, -0.2],
    [w * 0.94, top * 0.46],
    [w, top],
  ];

  for (let i = 0; i < stations; i += 1) {
    const u = i / (stations - 1);
    const z = -7 + 14 * u;
    const { w, top } = hullSection(u);
    const points = section(w, top);
    for (let j = 0; j < points.length; j += 1) {
      const [x, y] = points[j];
      positions.push(x, y, z);
      uv.push(i / (stations - 1), j / (profile - 1));
      if (y < 0.1) color.copy(deep);
      else color.copy(hullColor);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < stations - 1; i += 1) {
    for (let j = 0; j < profile - 1; j += 1) {
      const a = i * profile + j;
      const b = a + profile;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const rails: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 24; i += 1) {
      const u = i / 23;
      const { w, top } = hullSection(u);
      points.push(new THREE.Vector3(side * w * 1.005, top + 0.02, -7 + 14 * u));
    }
    rails.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, 0.062, 6, false));
    const stripe: THREE.Vector3[] = [];
    for (let i = 0; i < 24; i += 1) {
      const u = i / 23;
      const { w, top } = hullSection(u);
      stripe.push(new THREE.Vector3(side * w * 1.02, top - 0.26, -7 + 14 * u));
    }
    rails.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripe), 36, 0.04, 5, false));
  }
  return { geometry, rails };
}

function buildDragonHead(skin: SkinSpec, detail: "hero" | "rival"): THREE.Group {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: skin.dragon,
    metalness: 0.55,
    roughness: 0.32,
    emissive: skin.dragonDeep,
    emissiveIntensity: 0.22,
  });
  const red = new THREE.MeshStandardMaterial({
    color: skin.banner,
    metalness: 0.15,
    roughness: 0.55,
    emissive: "#3a0703",
    emissiveIntensity: 0.4,
  });
  const cream = new THREE.MeshStandardMaterial({ color: "#fff2cc", roughness: 0.5 });
  const black = new THREE.MeshStandardMaterial({ color: "#120a06", roughness: 0.4 });

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.7, 10), gold);
  neck.rotation.x = -0.55;
  neck.position.set(0, 0.7, 0.2);
  group.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), gold);
  skull.scale.set(1.0, 0.86, 1.28);
  skull.position.set(0, 1.55, -0.32);
  group.add(skull);

  if (detail === "rival") {
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 1.15, 8), gold);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 1.38, -1.24);
    muzzle.scale.set(1.05, 1, 0.72);
    group.add(muzzle);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.05, 5), red);
      horn.position.set(side * 0.36, 2.16, -0.02);
      horn.rotation.set(0.95, 0, side * 0.18);
      group.add(horn);
    }
    return group;
  }

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 1.15, 10), gold);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 1.38, -1.24);
  muzzle.scale.set(1.05, 1, 0.72);
  group.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), gold);
  nose.scale.set(1.1, 0.8, 0.9);
  nose.position.set(0, 1.42, -1.84);
  group.add(nose);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.2, 1.0), red);
  jaw.position.set(0, 1.06, -1.2);
  jaw.rotation.x = -0.18;
  group.add(jaw);

  for (let i = 0; i < 4; i += 1) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 5), cream);
    tooth.position.set(-0.24 + i * 0.16, 1.2, -1.62 - (i % 2) * 0.22);
    tooth.rotation.x = Math.PI;
    group.add(tooth);
  }

  for (const side of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), cream);
    eyeWhite.position.set(side * 0.46, 1.72, -0.72);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), black);
    pupil.position.set(side * 0.51, 1.73, -0.83);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.24), red);
    brow.position.set(side * 0.46, 1.9, -0.66);
    brow.rotation.z = side * 0.25;
    group.add(eyeWhite, pupil, brow);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.05, 6), red);
    horn.position.set(side * 0.36, 2.16, -0.02);
    horn.rotation.set(0.95, 0, side * 0.18);
    group.add(horn);

    const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.012, 1.5, 5), gold);
    whisker.position.set(side * 0.46, 1.42, -1.9);
    whisker.rotation.set(1.35, 0, side * 0.55);
    group.add(whisker);
  }

  for (let i = 0; i < 6; i += 1) {
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.72, 5), i % 2 ? gold : red);
    const a = -0.5 + i * 0.2;
    mane.position.set(Math.sin(a) * 0.45, 2.0 + Math.cos(a) * 0.1, 0.28 + (i % 3) * 0.12);
    mane.rotation.set(0.5, 0, a * 0.8);
    group.add(mane);
  }

  // Crest fins running down the neck.
  for (let i = 0; i < 4; i += 1) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 3), red);
    fin.position.set(0, 2.05 - i * 0.36, 0.42 + i * 0.22);
    fin.rotation.x = -0.4;
    group.add(fin);
  }

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), red);
  chin.position.set(0, 0.95, -1.5);
  group.add(chin);

  return group;
}

function buildTail(skin: SkinSpec): THREE.Group {
  const group = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: skin.dragon,
    metalness: 0.5,
    roughness: 0.35,
    emissive: skin.dragonDeep,
    emissiveIntensity: 0.2,
  });
  const red = new THREE.MeshStandardMaterial({ color: skin.banner, roughness: 0.6 });
  for (let i = 0; i < 4; i += 1) {
    const segment = new THREE.Mesh(new THREE.SphereGeometry(0.34 - i * 0.05, 10, 8), gold);
    segment.position.set(Math.sin(i * 0.9) * 0.24, 1.25 + i * 0.36, i * 0.42);
    segment.scale.set(1, 1.25, 1);
    group.add(segment);
  }
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 3), red);
  fin.position.set(0.08, 2.5, 1.4);
  fin.rotation.z = -0.5;
  group.add(fin);
  return group;
}

function buildDrum(skin: SkinSpec, skinTexture: THREE.Texture | null): { group: THREE.Group; drum: THREE.Mesh } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: skin.hull, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: skin.trim,
    metalness: 0.6,
    roughness: 0.3,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.68, 0.78, 18), bodyMat);
  body.position.y = 1.62;
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 24),
    new THREE.MeshStandardMaterial({
      map: skinTexture,
      color: skinTexture ? "#ffffff" : "#f4e3bd",
      roughness: 0.65,
    }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 2.01;
  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.05, 6, 26), goldMat);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 2.01;
  const rimBottom = rimTop.clone();
  rimBottom.position.y = 1.24;
  for (let i = 0; i < 4; i += 1) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), goldMat);
    leg.position.set(Math.cos(i * Math.PI * 0.5 + 0.4) * 0.5, 1.1, Math.sin(i * Math.PI * 0.5 + 0.4) * 0.5);
    leg.rotation.z = Math.cos(i * Math.PI * 0.5) * 0.16;
    leg.rotation.x = Math.sin(i * Math.PI * 0.5) * 0.16;
    group.add(leg);
  }
  group.add(body, top, rimTop, rimBottom);
  return { group, drum: body };
}

function buildCrew(
  skin: SkinSpec,
  rows: number,
  detail: "hero" | "rival",
): {
  paddlers: Paddler[];
  segment: THREE.Group;
  drummer: DragonBoat["drummer"];
  drum: THREE.Object3D | null;
} {
  const segment = new THREE.Group();
  const paddlers: Paddler[] = [];
  const shirt = new THREE.MeshStandardMaterial({ color: skin.shirt, roughness: 0.72 });
  const skinTone = new THREE.MeshStandardMaterial({ color: "#c98a5f", roughness: 0.78 });
  const hair = new THREE.MeshStandardMaterial({ color: "#18120e", roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: "#8a5a2e", roughness: 0.7 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: skin.banner,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: skin.trim, metalness: 0.5, roughness: 0.35 });

  const startZ = detail === "hero" ? -1.9 : -1.6;
  const gap = detail === "hero" ? 1.06 : 1.5;

  for (let row = 0; row < rows; row += 1) {
    const z = startZ + row * gap;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.26), wood);
    bench.position.set(0, 1.02, z + 0.16);
    segment.add(bench);

    for (const side of [-1, 1]) {
      const paddler = new THREE.Group();
      paddler.position.set(side * 0.72, 1.02, z);

      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 3, 8), shirt);
      torso.position.y = 0.42;
      torso.rotation.x = -0.2;
      paddler.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), skinTone);
      head.position.set(0, 0.82, -0.06);
      paddler.add(head);

      if (detail === "hero") {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
        cap.position.set(0, 0.85, -0.06);
        paddler.add(cap);

        const band = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.03, 4, 12), goldMat);
        band.rotation.x = Math.PI / 2;
        band.position.set(0, 0.82, -0.06);
        paddler.add(band);
      }

      const pivot = new THREE.Group();
      pivot.position.set(side * 0.28, 0.55, -0.04);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 6), wood);
      shaft.position.set(side * 0.2, -0.75, 0.35);
      shaft.rotation.z = side * 0.32;
      shaft.rotation.x = 0.42;
      pivot.add(shaft);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.86, 0.4), bladeMat);
      blade.position.set(side * 0.52, -1.72, 0.82);
      blade.rotation.z = side * 0.32;
      pivot.add(blade);

      if (detail === "hero") {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.62, 6), skinTone);
        arm.position.set(side * 0.18, 0.42, -0.1);
        arm.rotation.set(0.7, 0, side * 0.4);
        paddler.add(arm);
      }

      paddler.add(pivot);
      segment.add(paddler);
      paddlers.push({ pivot, torso, row, side });
    }
  }

  let drummer: DragonBoat["drummer"] = null;
  if (detail === "hero") {
    const body = new THREE.Group();
    body.position.set(0, 1.02, -4.55);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.44, 3, 8), shirt);
    torso.position.y = 0.55;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinTone);
    head.position.y = 1.02;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
    cap.position.y = 1.05;
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.24), goldMat);
    sash.position.y = 0.52;
    body.add(torso, head, cap, sash);

    const arms: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.22, 0.78, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.7, 6), skinTone);
      arm.position.set(side * 0.06, -0.28, -0.22);
      arm.rotation.x = -0.9;
      const mallet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 5), wood);
      mallet.position.set(side * 0.06, -0.55, -0.55);
      mallet.rotation.x = 0.2;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), goldMat);
      knob.position.set(side * 0.06, -0.55, -0.86);
      shoulder.add(arm, mallet, knob);
      body.add(shoulder);
      arms.push(shoulder);
    }
    segment.add(body);
    drummer = { left: arms[0], right: arms[1], torso };
  }

  return { paddlers, segment, drummer, drum: null };
}

export function buildDragonBoat(
  skin: SkinSpec,
  detail: "hero" | "rival",
  drumTexture: THREE.Texture | null = null,
  skinTexture: THREE.Texture | null = null,
): DragonBoat {
  const group = new THREE.Group();
  const { geometry, rails } = buildHull(skin);
  const hullMat = new THREE.MeshStandardMaterial({
    map: skinTexture,
    color: "#ffffff",
    roughness: 0.42,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  const hull = new THREE.Mesh(geometry, hullMat);
  hull.castShadow = detail === "hero";
  hull.receiveShadow = false;
  group.add(hull);

  const trimMat = new THREE.MeshStandardMaterial({
    color: skin.trim,
    metalness: 0.62,
    roughness: 0.3,
    emissive: skin.trimDeep,
    emissiveIntensity: 0.18,
  });
  for (const rail of rails) {
    const mesh = new THREE.Mesh(rail, trimMat);
    group.add(mesh);
  }

  const head = buildDragonHead(skin, detail);
  head.position.set(0, 0.35, -6.55);
  head.scale.setScalar(detail === "hero" ? 1 : 0.92);
  group.add(head);

  const tail = buildTail(skin);
  tail.position.set(0, -0.15, 6.55);
  tail.scale.setScalar(0.72);
  group.add(tail);

  const rows = detail === "hero" ? 7 : 4;
  const crew = buildCrew(skin, rows, detail);
  group.add(crew.segment);
  let drum: THREE.Object3D | null = null;
  if (detail === "hero") {
    const built = buildDrum(skin, drumTexture);
    built.group.position.set(0, 0, -3.55);
    group.add(built.group);
    drum = built.drum;
  }

  // Bow lantern and a small racing flag at the stern.
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 10, 8),
    new THREE.MeshStandardMaterial({
      color: "#d92b1c",
      emissive: "#ff5a26",
      emissiveIntensity: 2.2,
      roughness: 0.6,
    }),
  );
  lantern.scale.y = 1.25;
  lantern.position.set(0, 2.5, -6.1);
  group.add(lantern);


  const setStroke = (phase: number, power: number) => {
    for (const paddler of crew.paddlers) {
      const p = (phase + paddler.row * 0.035 + (paddler.side > 0 ? 0.015 : 0)) % 1;
      const pull = smooth(0, 0.34, p);
      const recover = smooth(0.58, 1, p);
      const angle = (-0.62 + pull * 1.45) * (1 - recover) - 0.62 * recover;
      paddler.pivot.rotation.x = angle * (0.75 + power * 0.35);
      paddler.pivot.rotation.z = paddler.side * 0.06;
      paddler.torso.rotation.x = -0.2 - pull * 0.16;
    }
    if (crew.drummer) {
      const beat = Math.sin(phase * Math.PI * 4) * 0.5 + 0.5;
      crew.drummer.left.rotation.x = -0.5 - beat * 0.55;
      crew.drummer.right.rotation.x = -0.5 - (1 - beat) * 0.55;
      crew.drummer.torso.rotation.x = -0.06 - beat * 0.05;
    }
    if (drum) drum.scale.setScalar(1 + Math.sin(phase * Math.PI * 2) * 0.015);
  };

  return { group, paddlers: crew.paddlers, drummer: crew.drummer, drum, head, setStroke };
}

/** A foam ribbon dragging behind the boat, brightening with speed. */
export class WakeTrail {
  readonly group = new THREE.Group();
  private readonly material: THREE.MeshBasicMaterial;
  private readonly strips: THREE.Mesh[] = [];

  constructor(texture: THREE.Texture) {
    this.material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: "#dff4ff",
    });
    const shape = new THREE.PlaneGeometry(3.6, 26, 1, 12);
    shape.rotateX(-Math.PI / 2);
    const pos = shape.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const z = pos.getZ(i);
      const t = (z + 13) / 26;
      pos.setX(i, pos.getX(i) * (0.25 + t * 0.9));
    }
    pos.needsUpdate = true;

    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(shape, this.material);
      strip.position.set(side * 0.9, 0.06, 6.5);
      strip.rotation.y = side * 0.1;
      strip.renderOrder = 5;
      this.strips.push(strip);
      this.group.add(strip);
    }
  }

  setIntensity(value: number): void {
    this.material.opacity = Math.min(0.85, 0.18 + value * 0.55);
  }

  dispose(): void {
    for (const strip of this.strips) strip.geometry.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }
}
