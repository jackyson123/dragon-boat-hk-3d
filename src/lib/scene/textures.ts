/**
 * Every texture in the game is painted at runtime on a canvas: no image files,
 * no CDN, and each one is registered so `dispose()` can free it.
 */

import * as THREE from "three";

export type Disposer = { dispose: () => void };

export class TextureBank {
  private textures: THREE.Texture[] = [];

  add<T extends THREE.Texture>(texture: T): T {
    this.textures.push(texture);
    return texture;
  }

  dispose(): void {
    for (const texture of this.textures) texture.dispose();
    this.textures.length = 0;
  }
}

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const node = document.createElement("canvas");
  node.width = width;
  node.height = height;
  const ctx = node.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");
  return [node, ctx];
}

function finish(
  bank: TextureBank,
  node: HTMLCanvasElement,
  opts: { repeat?: [number, number]; srgb?: boolean; wrap?: boolean } = {},
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(node);
  texture.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.wrap) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  if (opts.repeat) texture.repeat.set(opts.repeat[0], opts.repeat[1]);
  texture.anisotropy = 4;
  return bank.add(texture);
}

/** Dark tower with a grid of warm and cool lit windows. */
export function windowTexture(
  bank: TextureBank,
  tint: "warm" | "cool" | "mixed",
  density = 0.55,
): THREE.CanvasTexture {
  const [node, ctx] = canvas(256, 512);
  ctx.fillStyle = "#0a1322";
  ctx.fillRect(0, 0, 256, 512);

  const cols = 12;
  const rows = 30;
  const cellW = 256 / cols;
  const cellH = 512 / rows;
  let seed = tint === "warm" ? 9127 : tint === "cool" ? 4211 : 7717;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let row = 0; row < rows; row += 1) {
    const floorLit = rand() < 0.18;
    for (let col = 0; col < cols; col += 1) {
      const lit = floorLit ? rand() < 0.86 : rand() < density;
      if (!lit) continue;
      const warm = tint === "warm" ? true : tint === "cool" ? false : rand() < 0.55;
      const alpha = 0.55 + rand() * 0.45;
      ctx.fillStyle = warm
        ? `rgba(255, ${190 + Math.floor(rand() * 40)}, ${120 + Math.floor(rand() * 60)}, ${alpha})`
        : `rgba(${150 + Math.floor(rand() * 50)}, ${210 + Math.floor(rand() * 30)}, 255, ${alpha * 0.9})`;
      const w = cellW * (0.5 + rand() * 0.26);
      const h = cellH * (0.34 + rand() * 0.24);
      ctx.fillRect(col * cellW + (cellW - w) / 2, row * cellH + (cellH - h) / 2, w, h);
    }
  }
  // A couple of bright crown bands.
  ctx.fillStyle = "rgba(255, 210, 140, 0.8)";
  ctx.fillRect(0, 12, 256, 3);
  return finish(bank, node, { wrap: true });
}

/** Cream dragon-boat drum skin with a red brushwork swirl. */
export function drumSkinTexture(bank: TextureBank): THREE.CanvasTexture {
  const [node, ctx] = canvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 126);
  grad.addColorStop(0, "#fff6e2");
  grad.addColorStop(0.75, "#f0d9ab");
  grad.addColorStop(1, "#c9a26a");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#9d1d14";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(150, 26, 16, 0.92)";
  ctx.lineWidth = 13;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(128, 138, 52, Math.PI * 0.15, Math.PI * 1.25);
  ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(112, 108, 34, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(160, 92);
  ctx.quadraticCurveTo(186, 108, 168, 132);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(146, 96, 8, 0, Math.PI * 2);
  ctx.fillStyle = "#9d1d14";
  ctx.fill();

  ctx.fillStyle = "rgba(157, 29, 20, 0.55)";
  ctx.font = "bold 22px 'WenQuanYi Zen Hei', 'Noto Sans HK', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("維港龍舟", 128, 226);
  return finish(bank, node);
}

/** White clock dial for the Tsim Sha Tsui clock tower. */
export function clockFaceTexture(bank: TextureBank): THREE.CanvasTexture {
  const [node, ctx] = canvas(256, 256);
  ctx.fillStyle = "#f7efd8";
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2b2118";
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = "#20180f";
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = 100;
    const r2 = i % 3 === 0 ? 80 : 88;
    ctx.lineWidth = i % 3 === 0 ? 7 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.sin(a) * r1, 128 - Math.cos(a) * r1);
    ctx.lineTo(128 + Math.sin(a) * r2, 128 - Math.cos(a) * r2);
    ctx.stroke();
  }
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.sin(-0.6) * 58, 128 - Math.cos(-0.6) * 58);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.sin(0.9) * 84, 128 - Math.cos(0.9) * 84);
  ctx.stroke();
  return finish(bank, node);
}

/** Glowing neon board used on the Tsim Sha Tsui promenade. */
export function neonTexture(bank: TextureBank, big = "香港", small = "HONG KONG"): THREE.CanvasTexture {
  const [node, ctx] = canvas(512, 384);
  ctx.fillStyle = "#1a0a08";
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = "#5b1a12";
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 364);

  ctx.textAlign = "center";
  ctx.shadowColor = "#ff3b1f";
  ctx.shadowBlur = 34;
  ctx.fillStyle = "#ff5a36";
  ctx.font = "bold 168px 'WenQuanYi Zen Hei', 'Noto Sans HK', sans-serif";
  ctx.fillText(big, 256, 190);
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffb08a";
  ctx.font = "bold 58px 'Noto Sans HK', sans-serif";
  ctx.fillText(small, 256, 286);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#7a1f14";
  ctx.fillRect(96, 320, 320, 8);
  return finish(bank, node);
}

/** Vertical red racing banner. */
export function bannerTexture(bank: TextureBank, text = "香港"): THREE.CanvasTexture {
  const [node, ctx] = canvas(128, 384);
  ctx.fillStyle = "#b3121a";
  ctx.fillRect(0, 0, 128, 384);
  ctx.fillStyle = "#f6c85a";
  ctx.fillRect(6, 6, 116, 372);
  ctx.fillStyle = "#b3121a";
  ctx.fillRect(12, 12, 104, 360);
  ctx.fillStyle = "#ffe6a8";
  ctx.font = "bold 68px 'WenQuanYi Zen Hei', 'Noto Sans HK', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text[0] ?? "香", 64, 148);
  ctx.fillText(text[1] ?? "港", 64, 252);
  return finish(bank, node);
}

/** Soft radial glow for lanterns, the sun and particles. */
export function glowTexture(bank: TextureBank): THREE.CanvasTexture {
  const [node, ctx] = canvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255, 226, 160, 0.85)");
  grad.addColorStop(0.6, "rgba(255, 150, 60, 0.28)");
  grad.addColorStop(1, "rgba(255, 120, 40, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finish(bank, node);
}

/** Streaky white foam for wake ribbons and ferry wash. */
export function foamTexture(bank: TextureBank): THREE.CanvasTexture {
  const [node, ctx] = canvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 220; i += 1) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 2 + rand() * 9;
    const a = 0.05 + rand() * 0.3;
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.8, r * (1.4 + rand()), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return finish(bank, node, { wrap: true, repeat: [1, 3] });
}

/** Painted dragon-boat hull: lacquered sides, gold scales, dark keel. */
export function hullTexture(bank: TextureBank, hull: string, deep: string, trim: string): THREE.CanvasTexture {
  const [node, ctx] = canvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, hull);
  grad.addColorStop(0.16, hull);
  grad.addColorStop(0.32, deep);
  grad.addColorStop(0.5, "#1b0b07");
  grad.addColorStop(0.68, deep);
  grad.addColorStop(0.84, hull);
  grad.addColorStop(1, hull);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Gold scales along both sheer bands.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.4;
  for (const band of [0.03, 0.97]) {
    const base = band === 0.03 ? 0 : 256;
    const dir = band === 0.03 ? 1 : -1;
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 26; i += 1) {
        const x = i * 20 + (row % 2) * 10 + 4;
        const y = base + dir * (14 + row * 17);
        ctx.beginPath();
        ctx.arc(x, y, 9, Math.PI * 0.15, Math.PI * 0.85, dir < 0);
        ctx.stroke();
      }
    }
  }

  ctx.fillStyle = trim;
  ctx.fillRect(0, 6, 512, 5);
  ctx.fillRect(0, 245, 512, 5);
  ctx.fillStyle = "rgba(255, 245, 215, 0.18)";
  ctx.fillRect(0, 16, 512, 2);
  ctx.fillRect(0, 238, 512, 2);
  return finish(bank, node, { wrap: true, repeat: [4, 1] });
}

/** Red and gold banner hung across the finish arch. */
export function finishBannerTexture(bank: TextureBank): THREE.CanvasTexture {
  const [node, ctx] = canvas(1024, 192);
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, "#c8231a");
  grad.addColorStop(1, "#8d110c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = "#f6cf78";
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 168);
  ctx.fillStyle = "#ffe6a8";
  ctx.textAlign = "center";
  ctx.font = "bold 96px 'WenQuanYi Zen Hei', 'Noto Sans HK', sans-serif";
  ctx.fillText("終點 FINISH", 512, 126);
  return finish(bank, node);
}

/** Painted checkered finish band. */
export function checkerTexture(bank: TextureBank): THREE.CanvasTexture {
  const [node, ctx] = canvas(256, 128);
  const cells = 16;
  const w = 256 / cells;
  const h = 128 / 8;
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#fff8e8" : "#1a1a1a";
      ctx.fillRect(x * w, y * h, w, h);
    }
  }
  return finish(bank, node, { wrap: true, repeat: [1, 1] });
}
