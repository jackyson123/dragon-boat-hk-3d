/**
 * Victoria Harbour scenery: the Hong Kong Island skyline across the water,
 * the Tsim Sha Tsui promenade sliding past on the right, the clock tower,
 * neon boards, a red-sail junk and the distant harbour lights.
 */

import * as THREE from "three";
import type { TextureBank } from "./textures";
import {
  bannerTexture,
  clockFaceTexture,
  glowTexture,
  neonTexture,
  windowTexture,
} from "./textures";

const SKYLINE_Z = -880;
const PROMENADE_X = 34;

function standard(color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.16,
    ...opts,
  });
}

function box(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/** The Island skyline: one instanced field of towers plus hand-built landmarks. */
function buildSkyline(bank: TextureBank, beacons: THREE.Sprite[]): THREE.Group {
  const group = new THREE.Group();
  const rng = (() => {
    let s = 20261205;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  })();

  const variants = [
    windowTexture(bank, "warm", 0.34),
    windowTexture(bank, "cool", 0.32),
    windowTexture(bank, "mixed", 0.36),
  ];
  for (const texture of variants) texture.repeat.set(2, 2.4);
  const materials = variants.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        color: "#0a1424",
        roughness: 0.72,
        metalness: 0.28,
        emissive: "#ffffff",
        emissiveMap: tex,
        emissiveIntensity: 0.62,
      }),
  );

  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const counts = [46, 34, 40];
  const dummy = new THREE.Object3D();

  for (let v = 0; v < 3; v += 1) {
    const mesh = new THREE.InstancedMesh(towerGeo, materials[v], counts[v]);
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    let i = 0;
    let guard = 0;
    while (i < counts[v] && guard < 400) {
      guard += 1;
      const x = (rng() - 0.5) * 1560;
      // Keep the very centre for the landmarks, and a clear gap for the sun.
      if (Math.abs(x) < 120) continue;
      if (Math.abs(x + 140) < 120) continue;
      const w = 22 + rng() * 40;
      const h = 52 + Math.pow(rng(), 2.1) * 290;
      const d = 26 + rng() * 44;
      dummy.position.set(x, h / 2, SKYLINE_Z - rng() * 90);
      dummy.scale.set(w, h, d);
      dummy.rotation.y = 0;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      i += 1;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  const dark = standard("#0b1424", { metalness: 0.35, roughness: 0.6 });
  const glass = standard("#16283e", { metalness: 0.55, roughness: 0.32 });
  const gold = standard("#c69a4a", {
    metalness: 0.6,
    roughness: 0.42,
    emissive: "#6a4712",
    emissiveIntensity: 0.5,
  });
  const whiteEdge = new THREE.LineBasicMaterial({ color: "#d7e6f5", transparent: true, opacity: 0.42 });

  const addBeacon = (x: number, y: number, z: number, color = 0xff3a2a) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(bank),
        color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(7);
    group.add(sprite);
    beacons.push(sprite);
  };

  // --- IFC 2: stepped glass crown, the tallest thing in the frame.
  {
    const tower = new THREE.Group();
    const segments = [
      { w: 58, h: 300, y: 150 },
      { w: 48, h: 70, y: 335 },
      { w: 36, h: 34, y: 387 },
      { w: 22, h: 16, y: 412 },
    ];
    for (const seg of segments) {
      const part = box(seg.w, seg.h, seg.w * 0.82, glass);
      part.position.set(0, seg.y, 0);
      tower.add(part);
    }
    const crown = box(10, 18, 8, gold);
    crown.position.y = 428;
    tower.add(crown);
    tower.position.set(-452, 0, SKYLINE_Z + 20);
    group.add(tower);
    addBeacon(tower.position.x, 442, tower.position.z);
  }

  // --- IFC 1 and its neighbour.
  {
    const a = box(40, 200, 36, glass);
    a.position.set(-512, 100, SKYLINE_Z + 40);
    group.add(a);
    const b = box(30, 150, 30, dark);
    b.position.set(-556, 75, SKYLINE_Z + 10);
    group.add(b);
    addBeacon(-512, 206, SKYLINE_Z + 40);
  }

  // --- Bank of China: four triangular blades with lit edges.
  {
    const anchor = new THREE.Group();
    anchor.position.set(-235, 0, SKYLINE_Z + 12);
    group.add(anchor);
    const blades = [
      { h: 240, x: 0, z: 0 },
      { h: 300, x: 15, z: 8 },
      { h: 268, x: 30, z: -6 },
      { h: 205, x: 45, z: 4 },
    ];
    for (const blade of blades) {
      const geo = new THREE.CylinderGeometry(13, 13, blade.h, 3, 1);
      const mesh = new THREE.Mesh(geo, glass);
      mesh.position.set(blade.x, blade.h / 2, blade.z);
      mesh.rotation.y = Math.PI / 6;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), whiteEdge);
      edges.position.copy(mesh.position);
      edges.rotation.copy(mesh.rotation);
      anchor.add(mesh, edges);
    }
    const mast = box(2.5, 46, 2.5, whiteEdge);
    mast.position.set(22, 322, 0);
    anchor.add(mast);
    addBeacon(-213, 345, SKYLINE_Z + 12);
  }

  // --- Central Plaza: gold pyramid crown.
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 280, 24), glass);
    shaft.position.set(30, 140, SKYLINE_Z);
    group.add(shaft);
    const pyramid = new THREE.Mesh(new THREE.ConeGeometry(26, 46, 4), gold);
    pyramid.position.set(30, 303, SKYLINE_Z);
    pyramid.rotation.y = Math.PI / 4;
    group.add(pyramid);
    const spire = box(2, 42, 2, gold);
    spire.position.set(30, 344, SKYLINE_Z);
    group.add(spire);
    addBeacon(30, 366, SKYLINE_Z);
  }

  // --- HSBC: stepped slabs and twin masts.
  {
    const a = box(78, 120, 50, dark);
    a.position.set(-330, 60, SKYLINE_Z + 6);
    const b = box(58, 66, 40, dark);
    b.position.set(-330, 153, SKYLINE_Z + 6);
    const mastA = box(2, 40, 2, whiteEdge);
    mastA.position.set(-346, 200, SKYLINE_Z + 6);
    const mastB = mastA.clone();
    mastB.position.x = -180;
    group.add(a, b, mastA, mastB);
    addBeacon(-346, 222, SKYLINE_Z + 6);
  }

  // --- The Center: dark cylinder ringed with neon.
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 250, 20), dark);
    shaft.position.set(190, 125, SKYLINE_Z - 10);
    group.add(shaft);
    for (let i = 0; i < 9; i += 1) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(20.4, 0.55, 4, 26),
        new THREE.MeshBasicMaterial({ color: i % 2 ? "#7fe6ff" : "#ffcf6a" }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(190, 34 + i * 24, SKYLINE_Z - 10);
      group.add(ring);
    }
    addBeacon(190, 256, SKYLINE_Z - 10);
  }

  // --- Convention Centre: curved glass wing on the Wan Chai shore.
  {
    const base = box(150, 26, 70, dark);
    base.position.set(370, 13, SKYLINE_Z + 70);
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(74, 74, 116, 30, 1, false, 0, Math.PI),
      standard("#3d5568", { metalness: 0.6, roughness: 0.28 }),
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 0.55, 0.72);
    roof.position.set(370, 27, SKYLINE_Z + 70);
    const glowBand = box(150, 2.4, 2.4, new THREE.MeshBasicMaterial({ color: "#ffd58a" }));
    glowBand.position.set(370, 18, SKYLINE_Z + 106);
    group.add(base, roof, glowBand);
  }

  // --- A couple of low harbour-front blocks so the shoreline reads.
  for (let i = 0; i < 14; i += 1) {
    const w = 40 + rng() * 40;
    const h = 22 + rng() * 26;
    const block = box(w, h, 34, i % 2 ? dark : glass);
    block.position.set(-640 + i * 96 + rng() * 20, h / 2, SKYLINE_Z + 78);
    group.add(block);
  }

  // A warm band of waterfront light grounds the skyline on the water.
  {
    const shoreGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1640, 5.5),
      new THREE.MeshBasicMaterial({ color: "#ffb264", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    shoreGlow.position.set(0, 3.4, SKYLINE_Z + 96);
    group.add(shoreGlow);
  }

  // Shoreline lamps: a warm dotted line at the water's edge.
  {
    const positions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      positions[i * 3] = -840 + i * 9.4;
      positions[i * 3 + 1] = 3.2;
      positions[i * 3 + 2] = SKYLINE_Z + 96;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: glowTexture(bank),
        color: "#ffca86",
        size: 9,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    group.add(points);
  }

  return group;
}

/** A red-sail junk boat, the picture-postcard version of the harbour. */
function buildJunk(bank: TextureBank): THREE.Group {
  const group = new THREE.Group();
  const hullMat = standard("#3a1d13", { roughness: 0.9 });
  const deckMat = standard("#6b4226", { roughness: 0.85 });
  const darkMat = standard("#22120c", { roughness: 0.95 });

  const hull = box(26, 3.2, 6, hullMat);
  hull.position.y = 1.4;
  const bow = box(5, 3.6, 5.4, hullMat);
  bow.position.set(-13, 2, 0);
  bow.rotation.z = 0.16;
  const sternBlock = box(5, 3.8, 5.4, hullMat);
  sternBlock.position.set(13, 2.1, 0);
  sternBlock.rotation.z = -0.14;
  const deck = box(23, 0.4, 5.4, deckMat);
  deck.position.y = 3.1;
  const cabin = box(8, 2.4, 4.2, darkMat);
  cabin.position.set(4, 4.4, 0);
  const cabinRoof = box(8.8, 0.3, 4.8, deckMat);
  cabinRoof.position.set(4, 5.7, 0);
  group.add(hull, bow, sternBlock, deck, cabin, cabinRoof);

  const sailMat = new THREE.MeshStandardMaterial({
    color: "#b8352a",
    roughness: 0.78,
    side: THREE.DoubleSide,
    emissive: "#5a120a",
    emissiveIntensity: 0.55,
  });
  const battenMat = new THREE.MeshStandardMaterial({ color: "#2a120a", roughness: 0.9 });

  for (let i = 0; i < 3; i += 1) {
    const x = -8 + i * 8;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 19, 6), darkMat);
    mast.position.set(x, 10, 0);
    group.add(mast);

    const shape = new THREE.Shape();
    shape.moveTo(-3.2, 0);
    shape.lineTo(3.2, 0);
    shape.lineTo(4.6, 12.4);
    shape.lineTo(-4.9, 12.4);
    shape.lineTo(-3.2, 0);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(shape), sailMat);
    sail.position.set(x + 0.2, 5.4, 0);
    sail.rotation.y = Math.PI / 2;
    group.add(sail);

    for (let b = 1; b < 6; b += 1) {
      const batten = box(0.12, 0.12, 8.4, battenMat);
      batten.position.set(x + 0.28, 5.4 + b * 2, 0);
      group.add(batten);
    }
  }

  const lamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(bank),
      color: "#ffcf7a",
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lamp.position.set(11, 4.5, 0);
  lamp.scale.setScalar(7);
  group.add(lamp);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 8, 6),
    new THREE.MeshStandardMaterial({ color: "#d92b1c", emissive: "#ff5a26", emissiveIntensity: 2 }),
  );
  lantern.position.set(10.5, 4.4, 0);
  group.add(lantern);
  return group;
}

/** One 60 m stretch of the Tsim Sha Tsui waterfront. */
class PromenadeModule extends THREE.Group {
  constructor(index: number, bank: TextureBank, crowdMat: THREE.Material) {
    super();
    const stone = standard("#232b31", { roughness: 0.95 });
    const railMat = standard("#6d7478", { metalness: 0.7, roughness: 0.42 });

    const deck = box(14, 2.2, 60.5, stone);
    deck.position.set(7, 0.1, -30);
    this.add(deck);

    const railTop = box(0.18, 0.18, 60, railMat);
    railTop.position.set(0.2, 2.05, -30);
    this.add(railTop);

    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), railMat, 13);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 13; i += 1) {
      dummy.position.set(0.2, 1.45, -i * 5);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    this.add(posts);

    const lanternMat = new THREE.MeshStandardMaterial({
      color: "#d92b1c",
      emissive: "#ff3a1c",
      emissiveIntensity: 1.6,
      roughness: 0.6,
    });
    const lanterns = new THREE.InstancedMesh(new THREE.SphereGeometry(0.46, 10, 8), lanternMat, 5);
    for (let i = 0; i < 5; i += 1) {
      dummy.position.set(1.4, 3.4 + Math.sin(i * 1.7) * 0.12, -6 - i * 12);
      dummy.scale.set(1, 1.18, 1);
      dummy.updateMatrix();
      lanterns.setMatrixAt(i, dummy.matrix);
    }
    lanterns.instanceMatrix.needsUpdate = true;
    this.add(lanterns);

    const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.95, 3, 6), crowdMat, 9);
    for (let i = 0; i < 9; i += 1) {
      dummy.position.set(4 + ((i * 7 + index * 3) % 9), 1.9, -4 - i * 6.4);
      dummy.scale.set(1, 1 + ((i * 13) % 5) * 0.05, 1);
      dummy.updateMatrix();
      crowd.setMatrixAt(i, dummy.matrix);
    }
    crowd.instanceMatrix.needsUpdate = true;
    this.add(crowd);

    const lampGlow = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: 5 }, (_, i) => new THREE.Vector3(1.4, 3.4, -6 - i * 12)),
      ),
      new THREE.PointsMaterial({
        map: glowTexture(bank),
        color: "#ff7a3a",
        size: 5,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.add(lampGlow);
  }
}

function buildClockTower(bank: TextureBank): THREE.Group {
  const group = new THREE.Group();
  const brick = standard("#8a4030", { roughness: 0.9 });
  const stone = standard("#d8c8a8", { roughness: 0.8 });
  const goldMat = standard("#b98a3c", { metalness: 0.6, roughness: 0.35 });

  const base = box(7, 10, 7, stone);
  base.position.y = 6;
  const shaft = box(5, 22, 5, brick);
  shaft.position.y = 21;
  const band = box(5.6, 1.2, 5.6, stone);
  band.position.y = 16;
  const clockBlock = box(5.4, 7, 5.4, stone);
  clockBlock.position.y = 34;

  const faceMat = new THREE.MeshStandardMaterial({
    map: clockFaceTexture(bank),
    emissive: "#fff0c8",
    emissiveIntensity: 0.55,
    emissiveMap: clockFaceTexture(bank),
    roughness: 0.7,
  });
  const faces = [
    { x: 0, y: 0, z: 2.75, ry: 0 },
    { x: 0, y: 0, z: -2.75, ry: Math.PI },
    { x: 2.75, y: 0, z: 0, ry: Math.PI / 2 },
    { x: -2.75, y: 0, z: 0, ry: -Math.PI / 2 },
  ];
  for (const face of faces) {
    const plane = new THREE.Mesh(new THREE.CircleGeometry(2.05, 28), faceMat);
    plane.position.set(face.x, 34, face.z);
    plane.rotation.y = face.ry;
    group.add(plane);
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5.6, 4), goldMat);
  roof.position.y = 40;
  roof.rotation.y = Math.PI / 4;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 6, 6), goldMat);
  spire.position.y = 45.5;
  group.add(base, shaft, band, clockBlock, roof, spire);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(bank),
      color: "#ffcf8a",
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.position.set(0, 34, 0);
  glow.scale.setScalar(20);
  group.add(glow);
  return group;
}

export class HarbourScenery {
  readonly group = new THREE.Group();
  private readonly modules: PromenadeModule[] = [];
  private readonly beacons: THREE.Sprite[] = [];
  private readonly landmarks: { object: THREE.Object3D; z: number; bob: number }[] = [];
  private readonly junk: THREE.Group;
  private readonly junkBaseZ: number;
  private readonly ferry: THREE.Group;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(bank: TextureBank) {
    const skyline = buildSkyline(bank, this.beacons);
    this.group.add(skyline);

    const crowdMat = standard("#141a22", { roughness: 0.9 });
    for (let i = 0; i < 8; i += 1) {
      const stretch = new PromenadeModule(i, bank, crowdMat);
      stretch.position.x = PROMENADE_X;
      this.modules.push(stretch);
      this.group.add(stretch);
    }
    this.materials.push(crowdMat);

    const tower = buildClockTower(bank);
    tower.position.set(PROMENADE_X + 16, 0.2, 0);
    this.group.add(tower);
    this.landmarks.push({ object: tower, z: 96, bob: 0 });

    const neon = new THREE.Group();
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(17, 12.8),
      new THREE.MeshBasicMaterial({ map: neonTexture(bank, "香港", "HONG KONG"), toneMapped: false }),
    );
    sign.position.set(PROMENADE_X + 24, 15, 0);
    const back = box(18.5, 14, 0.8, standard("#1a0d0a", { roughness: 0.9 }));
    back.position.set(PROMENADE_X + 24, 15, -0.6);
    const signGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(bank),
        color: "#ff5a2a",
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    signGlow.position.set(PROMENADE_X + 24, 15, 1.2);
    signGlow.scale.set(34, 26, 1);
    neon.add(back, sign, signGlow);
    neon.position.z = 0;
    this.group.add(neon);
    this.landmarks.push({ object: neon, z: 150, bob: 0 });

    const bannerRow = new THREE.Group();
    for (let i = 0; i < 5; i += 1) {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 6.6),
        new THREE.MeshStandardMaterial({
          map: bannerTexture(bank),
          side: THREE.DoubleSide,
          roughness: 0.8,
          emissive: "#5a0b06",
          emissiveIntensity: 0.4,
        }),
      );
      banner.position.set(PROMENADE_X + 2, 5.4, -i * 10);
      banner.rotation.y = -Math.PI / 2;
      bannerRow.add(banner);
    }
    this.group.add(bannerRow);
    this.landmarks.push({ object: bannerRow, z: 320, bob: 0 });

    this.junkBaseZ = 210;
    this.junk = buildJunk(bank);
    this.junk.position.set(-92, 0, 0);
    this.group.add(this.junk);

    // A Star Ferry silhouette crossing the far water.
    this.ferry = new THREE.Group();
    const hull = box(46, 5, 12, standard("#1c4a44", { roughness: 0.8 }));
    hull.position.y = 2;
    const deck = box(38, 4, 10, new THREE.MeshStandardMaterial({ color: "#d9e7dc", emissive: "#3f5b52", emissiveIntensity: 0.5 }));
    deck.position.y = 6.5;
    const light = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(bank),
        color: "#fff0c0",
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    light.position.set(0, 9, 0);
    light.scale.setScalar(6);
    this.ferry.add(hull, deck, light);
    this.ferry.position.set(-120, 0, SKYLINE_Z + 250);
    this.group.add(this.ferry);

    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        this.geometries.push(object.geometry);
        const material = object.material;
        if (Array.isArray(material)) this.materials.push(...material);
        else if (material) this.materials.push(material);
      }
    });
  }

  update(distance: number, time: number): void {
    for (let i = 0; i < this.modules.length; i += 1) {
      const z = 40 - ((distance + i * 60) % 480);
      this.modules[i].position.z = z;
    }
    for (const item of this.landmarks) {
      item.object.position.z = -(item.z - distance);
    }
    this.junk.position.z = -(this.junkBaseZ - distance);
    this.junk.position.y = Math.sin(time * 0.7) * 0.25;
    this.junk.rotation.z = Math.sin(time * 0.5 + 1) * 0.02;
    this.ferry.position.x = -260 + Math.sin(time * 0.06) * 140;

    for (let i = 0; i < this.beacons.length; i += 1) {
      const sprite = this.beacons[i];
      const pulse = (Math.sin(time * 1.9 + i * 1.3) + 1) / 2;
      sprite.material.opacity = 0.18 + pulse * 0.82;
      sprite.scale.setScalar(5 + pulse * 5);
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
