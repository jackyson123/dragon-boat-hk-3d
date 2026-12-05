/** A single large water plane with animated swell, sunset reflection and glitter. */

import * as THREE from "three";
import { SUN_DIR } from "./sky";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  varying vec3 vWorld;
  varying vec3 vNormalW;

  float waveH(vec2 p) {
    float t = uTime;
    return sin(p.x * 0.095 + p.y * 0.042 + t * 0.85) * 0.28
         + sin(p.y * 0.155 - t * 1.15 + p.x * 0.028) * 0.20
         + sin((p.x + p.y) * 0.052 + t * 0.55) * 0.34;
  }

  void main() {
    vec3 pos = position;
    vec2 p = pos.xz + vec2(0.0, uScroll);
    pos.y += waveH(p);

    float e = 0.7;
    float hl = waveH(p + vec2(-e, 0.0));
    float hr = waveH(p + vec2(e, 0.0));
    float hd = waveH(p + vec2(0.0, -e));
    float hu = waveH(p + vec2(0.0, e));
    vec3 n = normalize(vec3(hl - hr, 2.0 * e, hd - hu));

    vec4 world = modelMatrix * vec4(pos, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyLow;
  uniform vec3 uHorizon;
  varying vec3 vWorld;
  varying vec3 vNormalW;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);

    vec3 refl = reflect(-viewDir, n);
    float rh = clamp(refl.y, 0.0, 1.0);
    vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0.05, 0.75, rh));

    float up = clamp(dot(n, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
    vec3 base = mix(uDeep, uShallow, smoothstep(0.35, 1.0, up) * 0.95);

    vec3 halfDir = normalize(viewDir + uSunDir);
    float ndh = max(dot(n, halfDir), 0.0);
    float spec = pow(ndh, 150.0);
    float sheen = pow(ndh, 34.0) * 0.16;
    float path = pow(max(dot(refl, uSunDir), 0.0), 26.0);

    vec3 col = mix(base, sky, 0.18 + fresnel * 0.62);
    col += vec3(1.0, 0.60, 0.26) * path * 0.22;
    col += vec3(1.0, 0.76, 0.46) * spec * 0.75;
    col += vec3(1.0, 0.74, 0.46) * sheen;

    // Fine glitter that moves with the swell.
    vec2 gp = floor(vWorld.xz * 3.4 + vec2(uTime * 0.35, -uTime * 0.2));
    float spark = step(0.982, hash(gp));
    col += vec3(1.0, 0.86, 0.62) * spark * path * 0.5;

    // The harbour darkens away from the sun; haze melts it into the skyline.
    float dist = length(cameraPosition - vWorld);
    col = mix(col, uHorizon, smoothstep(420.0, 1700.0, dist) * 0.62);
    col = mix(col, uDeep * 0.8, clamp(1.0 - up, 0.0, 1.0) * 0.18);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class Water {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  constructor() {
    const geometry = new THREE.PlaneGeometry(3200, 3200, 150, 150);
    geometry.rotateX(-Math.PI / 2);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uSunDir: { value: SUN_DIR.clone() },
        uDeep: { value: new THREE.Color("#0a4c5c") },
        uShallow: { value: new THREE.Color("#2aa9b8") },
        uSkyTop: { value: new THREE.Color("#1d3557") },
        uSkyLow: { value: new THREE.Color("#4f7f9c") },
        uHorizon: { value: new THREE.Color("#c8814e") },
      },
      vertexShader,
      fragmentShader,
      fog: false,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.y = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -20;
    this.mesh.receiveShadow = false;
  }

  update(time: number, distance: number): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScroll.value = distance;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
