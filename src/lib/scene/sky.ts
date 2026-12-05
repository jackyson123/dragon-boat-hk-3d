/** Sunset dome, sun disc and haze for Victoria Harbour at golden hour. */

import * as THREE from "three";
import { glowTexture, type TextureBank } from "./textures";

export const SUN_DIR = new THREE.Vector3(-0.155, 0.132, -0.979).normalize();

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.25, 1.0);

    vec3 top = vec3(0.090, 0.160, 0.330);
    vec3 mid = vec3(0.420, 0.500, 0.700);
    vec3 low = vec3(0.900, 0.470, 0.330);
    vec3 horizon = vec3(1.000, 0.720, 0.380);

    vec3 col = mix(horizon, mid, smoothstep(0.03, 0.40, h));
    col = mix(col, top, smoothstep(0.34, 1.05, h));
    col = mix(low, col, smoothstep(-0.16, 0.03, h));

    float sd = max(dot(dir, uSunDir), 0.0);
    col += vec3(1.0, 0.58, 0.24) * pow(sd, 5.0) * 0.55;
    col += vec3(1.0, 0.78, 0.44) * pow(sd, 48.0) * 0.75;
    col += vec3(1.0, 0.88, 0.62) * pow(sd, 480.0) * 2.6;
    col += vec3(1.0, 0.96, 0.82) * smoothstep(0.99945, 0.99990, sd) * 3.6;

    // Streaky altocumulus catching the last light.
    vec2 uv = dir.xz / (max(dir.y, 0.015) + 0.14);
    float n = fbm(uv * 1.15 + vec2(uTime * 0.0045, uTime * 0.0012));
    float band = smoothstep(0.005, 0.075, h) * (1.0 - smoothstep(0.16, 0.46, h));
    float cloud = smoothstep(0.50, 0.79, n) * band;
    vec3 cloudCol = mix(vec3(0.44, 0.30, 0.38), vec3(1.0, 0.74, 0.47), pow(sd, 2.0) * 0.85 + 0.18);
    col = mix(col, cloudCol, cloud * 0.72);

    // Warm haze hugging the horizon.
    float haze = 1.0 - smoothstep(0.0, 0.09, abs(h - 0.012));
    col = mix(col, vec3(1.0, 0.70, 0.40), haze * 0.26);

    // Dither to kill banding on smooth gradients.
    col += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class Sky {
  readonly group = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private readonly glow: THREE.Sprite;
  private readonly halo: THREE.Sprite;
  private readonly textures: THREE.Texture[] = [];

  constructor(bank: TextureBank) {
    const geometry = new THREE.SphereGeometry(3000, 40, 24);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: SUN_DIR.clone() },
        uTime: { value: 0 },
      },
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(geometry, this.material);
    dome.renderOrder = -100;
    dome.frustumCulled = false;
    this.group.add(dome);

    const map = glowTexture(bank);
    this.textures.push(map);
    const makeSprite = (scale: number, color: number, opacity: number) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map,
          color,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          fog: false,
        }),
      );
      sprite.scale.setScalar(scale);
      sprite.position.copy(SUN_DIR).multiplyScalar(2500);
      sprite.renderOrder = -90;
      return sprite;
    };
    this.halo = makeSprite(1700, 0xff9a48, 0.4);
    this.glow = makeSprite(620, 0xffd9a0, 0.8);
    const disc = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: 0xfff4d0,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    disc.scale.set(230, 230, 1);
    disc.position.copy(SUN_DIR).multiplyScalar(2600);
    disc.renderOrder = -89;
    this.group.add(this.halo, this.glow, disc);
  }

  update(time: number, camera: THREE.Camera): void {
    this.material.uniforms.uTime.value = time;
    this.group.position.copy(camera.position);
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
        object.geometry?.dispose?.();
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      }
    });
    for (const texture of this.textures) texture.dispose();
  }
}
