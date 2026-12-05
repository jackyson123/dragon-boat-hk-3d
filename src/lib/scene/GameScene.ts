/**
 * The 3D director: renderer, camera, the harbour set, boats, course, particles
 * and the race loop. All GPU resources are pooled or disposed, and a lost
 * WebGL context freezes the loop instead of spamming errors.
 */

import * as THREE from "three";
import {
  CRUISE,
  START_LANE,
  laneX,
  modeById,
  skinById,
  type ModeId,
  type SkinId,
} from "../game/constants";
import { RunEngine, type RunEvent, type RunSnapshot } from "../game/engine";
import { DragonSound } from "./audio";
import { buildDragonBoat, WakeTrail, type DragonBoat } from "./boat";
import { Course } from "./course";
import { Particles } from "./particles";
import { HarbourScenery } from "./skyline";
import { Sky } from "./sky";
import { TextureBank, drumSkinTexture, foamTexture, hullTexture } from "./textures";
import { Water } from "./water";

export type ScenePhase = "idle" | "racing" | "over";

export type SceneCallbacks = {
  onSnapshot: (snapshot: RunSnapshot | null) => void;
  onEvent: (event: RunEvent) => void;
  onPhase: (phase: ScenePhase) => void;
  onCountdown: (value: number) => void;
};

type RivalBoat = { model: DragonBoat; id: string; skin: SkinId };

export type FrameSample = {
  mean: number;
  white: number;
  colours: number;
  nan: boolean;
  source: "target";
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function disposeObject(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material) continue;
        const withMaps = material as THREE.MeshStandardMaterial;
        withMaps.map?.dispose();
        withMaps.emissiveMap?.dispose();
        withMaps.alphaMap?.dispose();
        material.dispose();
      }
    }
    if (object instanceof THREE.Sprite) {
      object.material.map?.dispose();
      object.material.dispose();
    }
  });
}

export class GameScene {
  private host: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;
  private contextLost = false;
  private time = 0;
  private phase: ScenePhase = "idle";
  private paused = false;

  private bank = new TextureBank();
  private sky: Sky;
  private water: Water;
  private scenery: HarbourScenery;
  private course: Course;
  private particles: Particles;
  private wake: WakeTrail;
  private sound: DragonSound;

  private player: DragonBoat | null = null;
  private playerSkin: SkinId = "crimson";
  private rivals: RivalBoat[] = [];
  private engine: RunEngine | null = null;
  private snapshot: RunSnapshot | null = null;

  private cameraPos = new THREE.Vector3(9.5, 4.9, 11);
  private cameraLook = new THREE.Vector3(1, 4.4, -120);
  private shake = 0;
  private beatFlash = 0;
  private lastBeatIndex = -1;
  private lastCountdown = -1;
  private snapshotTimer = 0;
  private finishFlash = 0;

  private probeTarget: THREE.WebGLRenderTarget | null = null;
  private probePixels = new Uint8Array(4 * 96 * 54);
  private muted: boolean;
  private camTarget = new THREE.Vector3();
  private camLook = new THREE.Vector3();

  constructor(host: HTMLElement, callbacks: SceneCallbacks, muted: boolean) {
    this.host = host;
    this.callbacks = callbacks;
    this.muted = muted;
    this.sound = new DragonSound(muted);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.9));
    this.renderer.setSize(host.clientWidth || 1, host.clientHeight || 1, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = window.innerWidth > 760;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(this.renderer.domElement);

    this.scene.fog = new THREE.Fog(0x9c7161, 380, 1750);
    this.camera = new THREE.PerspectiveCamera(56, 1, 0.4, 4200);
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);

    this.water = new Water();
    this.scene.add(this.water.mesh);
    this.sky = new Sky(this.bank);
    this.scene.add(this.sky.group);
    this.scenery = new HarbourScenery(this.bank);
    this.scene.add(this.scenery.group);
    this.course = new Course(this.bank);
    this.scene.add(this.course.group);
    this.particles = new Particles(this.bank);
    this.scene.add(this.particles.mesh);

    const hemi = new THREE.HemisphereLight(0xa8cbf4, 0x3a1f12, 1.0);
    this.scene.add(hemi);
    const ambient = new THREE.AmbientLight(0xffd7b0, 0.36);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffd2a1, 2.6);
    sun.position.set(-110, 150, -340);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 220;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    this.scene.add(sun.target);
    sun.target.position.set(0, 0, -6);

    const fill = new THREE.DirectionalLight(0xcfe3ff, 1.05);
    fill.position.set(26, 30, 55);
    this.scene.add(fill);

    this.player = this.createPlayer("crimson");
    for (let i = 0; i < 2; i += 1) {
      const skin: SkinId = i === 0 ? "jade" : "golden";
      const spec = skinById(skin);
      const model = buildDragonBoat(spec, "rival", null, hullTexture(this.bank, spec.hull, spec.hullDeep, spec.trim));
      model.group.position.set(i === 0 ? -14 : 34, 0.35, i === 0 ? -46 : -70);
      model.group.rotation.y = i === 0 ? 0.18 : -0.22;
      this.scene.add(model.group);
      this.rivals.push({ model, id: `attract-${i}`, skin });
    }
    this.wake = new WakeTrail(foamTexture(this.bank));
    this.wake.group.visible = false;
    this.scene.add(this.wake.group);

    this.attachInput();
    this.resize();
    this.startLoop();

    // A pleasant attract scene: a dragon boat gliding past the sunset skyline.
    this.player.group.position.set(13.5, 0.35, -8);
    this.player.group.rotation.y = 0.78;
  }
  private createPlayer(skin: SkinId): DragonBoat {
    if (this.player) {
      this.scene.remove(this.player.group);
      disposeObject(this.player.group);
    }
    const spec = skinById(skin);
    const model = buildDragonBoat(spec, "hero", drumSkinTexture(this.bank), hullTexture(this.bank, spec.hull, spec.hullDeep, spec.trim));
    const boatLight = new THREE.PointLight(0xffd6a8, 90, 26, 2);
    boatLight.position.set(0, 5.2, 4.5);
    model.group.add(boatLight);
    const rim = new THREE.PointLight(0xff9a58, 40, 20, 2);
    rim.position.set(0, 3.4, -8);
    model.group.add(rim);
    model.group.position.set(0, 0.35, 0);
    this.scene.add(model.group);
    this.playerSkin = skin;
    return model;
  }

  private attachInput(): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", this.onContextLost as EventListener, false);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored as EventListener, false);
    window.addEventListener("keydown", this.onKeyDown);
  }

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.clock.getDelta();
    if (!this.raf) this.startLoop();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    if (this.phase !== "racing") return;
    if (event.code === "Space") {
      event.preventDefault();
      this.press();
    } else if (event.code === "ArrowLeft" || event.code === "KeyA") {
      event.preventDefault();
      this.steer(-1);
    } else if (event.code === "ArrowRight" || event.code === "KeyD") {
      event.preventDefault();
      this.steer(1);
    }
  };

  private startLoop(): void {
    if (this.raf) return;
    this.clock.getDelta();
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;

    if (this.engine && this.phase === "racing" && !this.paused) {
      this.engine.update(dt);
      this.consumeEvents();
      this.beatFeedback();
      const snapshot = this.engine.snapshot();
      this.snapshot = snapshot;
      this.pushSnapshot(snapshot, dt);
      if (snapshot.finished) {
        this.phase = "over";
        this.finishFlash = 1.8;
        this.callbacks.onPhase("over");
        this.fireworks();
      }
    } else if (this.engine && this.phase === "over") {
      // Keep the set breathing under the result screen.
      this.consumeEvents();
    }

    this.updateVisuals(dt);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.tick);
  };

  private pushSnapshot(snapshot: RunSnapshot, dt: number): void {
    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.05) {
      this.snapshotTimer = 0;
      this.callbacks.onSnapshot(snapshot);
    }
  }

  private consumeEvents(): void {
    if (!this.engine) return;
    for (const event of this.engine.drain()) {
      this.callbacks.onEvent(event);
      if (event.type === "judge") {
        if (event.judgement === "miss") this.sound.miss();
        else this.sound.stroke(event.judgement === "perfect");
        if (event.judgement === "perfect" && !event.wild) {
          const playerX = this.player ? this.player.group.position.x : 0;
          this.particles.splash(playerX - 1.1, 0.5, 1.5, 0.7);
          this.particles.splash(playerX + 1.1, 0.5, 1.5, 0.7);
        }
      } else if (event.type === "fever") {
        if (event.started) {
          this.sound.fever();
          const x = this.player ? this.player.group.position.x : 0;
          this.particles.gold(x, 1.4, -2);
        }
      } else if (event.type === "pickup") {
        this.sound.collect();
        const x = this.player ? this.player.group.position.x : 0;
        this.particles.gold(x, 1.2, -1.5);
      } else if (event.type === "hazard") {
        this.sound.hazard();
        this.shake = Math.min(1.2, this.shake + 0.8);
        const x = this.player ? this.player.group.position.x : 0;
        this.particles.splash(x, 1, 0.4, 1.6, "#cfeeff");
      } else if (event.type === "finish") {
        this.sound.finish(event.place);
      }
    }
  }

  private fireworks(): void {
    const colors = ["#ffd15c", "#ff5a3c", "#63ffc4", "#7fd4ff", "#ff9ad5"];
    for (let i = 0; i < 6; i += 1) {
      const x = -18 + i * 7.2;
      window.setTimeout(() => {
        if (this.disposed) return;
        this.particles.burst(x, 16 + Math.random() * 8, -40 - Math.random() * 30, colors[i % colors.length]);
      }, i * 220);
    }
  }

  private updateVisuals(dt: number): void {
    this.sky.update(this.time, this.camera);
    const distance = this.snapshot?.distance ?? 0;
    this.water.update(this.time, distance);
    this.scenery.update(distance, this.time);
    this.course.update(distance, this.engine?.courseItems ?? [], this.time, this.engine?.mode.distance ?? null);

    const racing = this.phase !== "idle";
    const snapshot = this.snapshot;

    if (this.player) {
      const model = this.player;
      if (racing && snapshot) {
        const targetX = laneX(snapshot.laneFloat);
        model.group.position.x += (targetX - model.group.position.x) * Math.min(1, dt * 10);
        model.group.position.z += (0 - model.group.position.z) * Math.min(1, dt * 10);
        model.group.rotation.y += (0 - model.group.rotation.y) * Math.min(1, dt * 10);
      } else {
        const restingX = this.camera.aspect < 1.05 ? 9 : 13.5;
        model.group.position.x += (restingX - model.group.position.x) * Math.min(1, dt * 2);
        model.group.position.y = 0.35 + Math.sin(this.time * 1.1) * 0.1;
        model.group.rotation.z = Math.sin(this.time * 0.7) * 0.02;
        model.group.rotation.y += (0.78 - model.group.rotation.y) * Math.min(1, dt * 2);
      }

      if (racing) {
        const speed = snapshot?.speed ?? CRUISE;
        model.group.position.y = 0.3 + Math.sin(this.time * 1.9) * 0.07;
        model.group.rotation.z = Math.sin(this.time * 1.3) * 0.012 + (model.group.position.x - laneX(snapshot?.laneFloat ?? START_LANE)) * 0.05;
        model.group.rotation.x = Math.sin(this.time * 1.7) * 0.008 - clamp((speed - CRUISE) * 0.004, -0.02, 0.03);
      }

      const phase = this.strokePhase();
      model.setStroke(phase, this.snapshot?.fever ? 1 : 0.55);
    }

    if (this.wake) {
      this.wake.group.visible = racing;
      if (this.player) {
        this.wake.group.position.set(this.player.group.position.x, 0.02, this.player.group.position.z);
        this.wake.group.rotation.y = this.player.group.rotation.y;
      }
      this.wake.setIntensity(clamp(((snapshot?.speed ?? 0) - 4) / 6, 0.15, 1));
    }

    this.placeRivals(distance, racing);

    this.particles.update(dt, this.camera);
    this.updateCamera(dt, racing, snapshot);

    this.shake = Math.max(0, this.shake - dt * 2.4);
    this.finishFlash = Math.max(0, this.finishFlash - dt);
  }

  private strokePhase(): number {
    if (this.engine && this.phase !== "idle") {
      return this.engine.rhythm.phaseAt(this.engine.elapsed);
    }
    const bpm = 96;
    return (this.time * (bpm / 60)) % 1;
  }

  private placeRivals(distance: number, racing: boolean): void {
    for (const rival of this.rivals) {
      const view = this.snapshot?.rivals.find((item) => item.id === rival.id);
      if (!racing) {
        rival.model.group.visible = true;
        rival.model.group.position.y = 0.33 + Math.sin(this.time * 1.4 + rival.model.group.position.x) * 0.08;
        rival.model.group.rotation.z = Math.sin(this.time * 0.8 + rival.model.group.position.x) * 0.02;
        rival.model.setStroke((this.time * 1.5 + rival.model.group.position.x * 0.05) % 1, 0.55);
        continue;
      }
      if (!view) {
        rival.model.group.visible = false;
        continue;
      }
      const z = -(view.distance - distance);
      rival.model.group.visible = z > -240 && z < 30;
      rival.model.group.position.x = laneX(view.lane);
      rival.model.group.position.z = z;
      rival.model.group.position.y = 0.32 + Math.sin(this.time * 1.6 + view.lane) * 0.07;
      rival.model.group.rotation.z = Math.sin(this.time * 1.1 + view.lane) * 0.02;
      rival.model.setStroke((this.time * 1.7 + view.lane * 0.21) % 1, 0.6);
    }
  }

  private updateCamera(dt: number, racing: boolean, snapshot: RunSnapshot | null): void {
    const target = this.camTarget;
    const look = this.camLook;

    if (racing && snapshot) {
      const playerX = this.player?.group.position.x ?? 0;
      const speedNorm = clamp((snapshot.speed - CRUISE) / 6, 0, 1);
      const fever = snapshot.fever ? 0.4 : 0;
      const portraitPull = this.camera.aspect < 1.05 ? 2.6 : 0;
      target.set(playerX * 0.88, 6.4 + speedNorm * 0.45 + fever, 13.2 - speedNorm * 1.1 + portraitPull);
      look.set(playerX * 0.8, 2.35, -28 - speedNorm * 6);
      const fov = 56 + speedNorm * 5 + (snapshot.fever ? 2.5 : 0);
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    } else {
      const sway = Math.sin(this.time * 0.07);
      const portrait = this.camera.aspect < 1.05;
      target.set(9.5 + sway * 3.2, 4.9 + Math.sin(this.time * 0.11) * 0.25, 11 + sway * 1.2 + (portrait ? 9 : 0));
      look.set(1 + this.swing(this.time) * 0.4, 4.4, -120);
    }

    this.cameraPos.lerp(target, 1 - Math.exp(-dt * 3.2));
    this.cameraLook.lerp(look, 1 - Math.exp(-dt * 2.6));
    this.camera.position.copy(this.cameraPos);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.6;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.4;
    }
    this.camera.lookAt(this.cameraLook);
  }

  private swing(t: number): number {
    return Math.sin(t * 0.05) * 8;
  }

  // --- Public controls -----------------------------------------------------

  start(config: { mode: ModeId; skin: SkinId; seed: number }): void {
    this.sound.resume();
    if (config.skin !== this.playerSkin) {
      this.player = this.createPlayer(config.skin);
    }
    this.engine = new RunEngine({ mode: config.mode, skin: config.skin, seed: config.seed });
    this.snapshot = this.engine.snapshot();
    this.lastBeatIndex = -1;
    this.lastCountdown = -1;
    this.snapshotTimer = 0;
    this.phase = "racing";
    this.paused = false;
    this.callbacks.onPhase("racing");
    this.callbacks.onSnapshot(this.snapshot);

    this.rivals.forEach((rival) => {
      this.scene.remove(rival.model.group);
      disposeObject(rival.model.group);
    });
    this.rivals = [];
    if (modeById(config.mode).rivals > 0) {
      for (const view of this.snapshot.rivals) {
        const spec = skinById(view.skin);
        const model = buildDragonBoat(spec, "rival", null, hullTexture(this.bank, spec.hull, spec.hullDeep, spec.trim));
        model.group.visible = true;
        this.scene.add(model.group);
        this.rivals.push({ model, id: view.id, skin: view.skin });
      }
    }
    if (this.player) {
      this.player.group.position.set(laneX(START_LANE), 0.35, 0);
      this.player.group.rotation.set(0, 0, 0);
    }
    this.cameraPos.set(0, 6.4, 13.2);
    this.cameraLook.set(0, 2.35, -28);
  }

  menu(): void {
    this.engine = null;
    this.snapshot = null;
    this.phase = "idle";
    this.paused = false;
    this.callbacks.onPhase("idle");
    this.callbacks.onSnapshot(null);
    this.rivals.forEach((rival) => {
      this.scene.remove(rival.model.group);
      disposeObject(rival.model.group);
    });
    this.rivals = [];
    this.wake.group.visible = false;
    if (this.player) {
      this.player.group.position.set(13.5, 0.35, -8);
      this.player.group.rotation.set(0, 0.78, 0);
    }
    this.cameraPos.set(9.5, 4.9, 11);
    this.cameraLook.set(1, 4.4, -120);
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();
  }

  setSkin(skin: SkinId): void {
    if (skin === this.playerSkin) return;
    this.player = this.createPlayer(skin);
    if (this.phase === "racing") {
      this.player.group.position.set(laneX(START_LANE), 0.35, 0);
    } else {
      this.player.group.position.set(13.5, 0.35, -8);
      this.player.group.rotation.y = 0.78;
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  press(): void {
    if (!this.engine || this.phase !== "racing" || this.paused) return;
    this.sound.resume();
    const outcome = this.engine.press();
    if (outcome) {
      this.consumeEvents();
      this.snapshot = this.engine.snapshot();
      this.callbacks.onSnapshot(this.snapshot);
    }
  }

  steer(direction: -1 | 1): void {
    if (!this.engine || this.phase !== "racing" || this.paused) return;
    this.engine.steer(direction);
    this.snapshot = this.engine.snapshot();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.sound.setMuted(muted);
  }

  get isMuted(): boolean {
    return this.muted;
  }

  resize(): void {
    const width = this.host.clientWidth || window.innerWidth;
    const height = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  advance(seconds: number): void {
    if (!this.engine) return;
    this.engine.advance(seconds);
    this.consumeEvents();
    this.snapshot = this.engine.snapshot();
    this.callbacks.onSnapshot(this.snapshot);
  }

  private beatFeedback(): void {
    if (!this.engine) return;
    const index = this.engine.rhythm.indexAt(this.engine.elapsed);
    if (index > this.lastBeatIndex && index >= 0) {
      this.lastBeatIndex = index;
      this.sound.beat(index % 4 === 0);
      this.beatFlash = 1;
    }
    const countdown = Math.ceil(this.engine.snapshot().countdown);
    if (countdown !== this.lastCountdown && countdown <= 3 && countdown > 0) {
      this.lastCountdown = countdown;
      this.sound.countdown(countdown === 1);
      this.callbacks.onCountdown(countdown);
    }
  }

  sampleFrame(): FrameSample | null {
    if (this.contextLost) return null;
    try {
      const width = 96;
      const height = 54;
      if (!this.probeTarget) {
        this.probeTarget = new THREE.WebGLRenderTarget(width, height, {
          format: THREE.RGBAFormat,
          type: THREE.UnsignedByteType,
        });
      }
      const previous = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(this.probeTarget);
      this.renderer.render(this.scene, this.camera);
      this.renderer.readRenderTargetPixels(this.probeTarget, 0, 0, width, height, this.probePixels);
      this.renderer.setRenderTarget(previous);
      const pixels = this.probePixels;
      let sum = 0;
      let white = 0;
      let nan = false;
      const seen = new Set<number>();
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        if (!Number.isFinite(r + g + b)) nan = true;
        const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum += luminance;
        if (r > 240 && g > 240 && b > 240) white += 1;
        seen.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
      }
      const count = pixels.length / 4;
      return {
        mean: sum / count,
        white: white / count,
        colours: seen.size,
        nan,
        source: "target",
      };
    } catch {
      return null;
    }
  }

  debugState() {
    const info = this.renderer.info;
    const player = this.player ? this.player.group.position : null;
    const ndc = player ? player.clone().project(this.camera) : null;
    return {
      phase: this.phase,
      contextLost: this.contextLost,
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length ?? 0,
      particles: this.particles.activeCount,
      items: this.engine?.courseItems.length ?? 0,
      rivals: this.rivals.length,
      distance: this.snapshot?.distance ?? 0,
      beatFlash: this.beatFlash,
      hazards: this.engine
        ? this.engine.courseItems
            .filter((item) => item.kind !== "lantern" && item.d > (this.snapshot?.distance ?? 0) - 2)
            .slice(0, 4)
            .map((item) => ({ kind: item.kind, lane: item.lane, span: item.span, d: item.d }))
        : [],
      camera: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      player: player ? [player.x, player.y, player.z] : null,
      playerNdc: ndc ? [ndc.x, ndc.y] : null,
    };
  }

  snapshotState(): RunSnapshot | null {
    return this.engine?.snapshot() ?? null;
  }

  get soundEngine(): DragonSound {
    return this.sound;
  }

  dispose(): void {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.onContextLost as EventListener);
    canvas.removeEventListener("webglcontextrestored", this.onContextRestored as EventListener);
    window.removeEventListener("keydown", this.onKeyDown);

    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry?.dispose();
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      }
      if (object instanceof THREE.Sprite) object.material.dispose();
    });
    this.sky.dispose();
    this.water.dispose();
    this.scenery.dispose();
    this.course.dispose();
    this.particles.dispose();
    this.wake.dispose();
    this.bank.dispose();
    this.probeTarget?.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.host) this.host.removeChild(canvas);
  }
}
