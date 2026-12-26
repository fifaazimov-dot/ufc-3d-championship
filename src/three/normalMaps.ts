import * as THREE from 'three';

function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength = 2.0,
  repeat = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

let cachedSkinNormal: THREE.CanvasTexture | null = null;
let cachedTorsoMuscleNormal: THREE.CanvasTexture | null = null;
let cachedArmMuscleNormal: THREE.CanvasTexture | null = null;
let cachedSkinRoughness: THREE.CanvasTexture | null = null;
let cachedHairNormal: THREE.CanvasTexture | null = null;
let cachedFabricNormal: THREE.CanvasTexture | null = null;
let cachedLeatherNormal: THREE.CanvasTexture | null = null;
let cachedCanvasMatNormal: THREE.CanvasTexture | null = null;

export function getSkinNormalMap(): THREE.CanvasTexture {
  if (cachedSkinNormal) return cachedSkinNormal;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 42;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  cachedSkinNormal = heightCanvasToNormalTexture(c, 1.25, 5);
  return cachedSkinNormal;
}

/**
 * 512x512 Anatomical Torso Muscle Relief Normal Map:
 * pec striations, sternum groove, 6-pack abs ridges, serratus ribs, and skin pores!
 */
export function getTorsoMuscleNormalMap(): THREE.CanvasTexture {
  if (cachedTorsoMuscleNormal) return cachedTorsoMuscleNormal;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  const fx = 256;

  // Raised Pectoral ridges
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(fx + s * 48, 155, 8, fx + s * 48, 162, 58);
    g.addColorStop(0, '#c8c8c8');
    g.addColorStop(0.75, '#969696');
    g.addColorStop(1, '#686868');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(fx + s * 48 - 46, 120, 92, 74, 22);
    ctx.fill();
  }

  // Sternum & Linea Alba valley
  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(fx, 115);
  ctx.lineTo(fx, 395);
  ctx.stroke();

  // 6-pack abdominal bumps
  for (let r = 0; r < 3; r++) {
    const y = 228 + r * 46;
    for (const s of [-1, 1]) {
      const cx = fx + s * 28;
      const g = ctx.createRadialGradient(cx, y, 4, cx, y, 25);
      g.addColorStop(0, '#c2c2c2');
      g.addColorStop(0.7, '#909090');
      g.addColorStop(1, '#626262');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(cx - 21, y - 16, 42, 34, 10);
      ctx.fill();
    }
  }

  // Serratus anterior rib ridges
  ctx.fillStyle = '#a8a8a8';
  for (let r = 0; r < 4; r++) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(fx + s * 82, 215 + r * 24, 18, 5, s * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle pore micro-grain across entire map
  const img = ctx.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 18;
    const v = Math.max(0, Math.min(255, img.data[i] + noise));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);

  cachedTorsoMuscleNormal = heightCanvasToNormalTexture(c, 2.2, 1);
  cachedTorsoMuscleNormal.wrapS = THREE.RepeatWrapping;
  cachedTorsoMuscleNormal.wrapT = THREE.ClampToEdgeWrapping;
  return cachedTorsoMuscleNormal;
}

/**
 * 256x256 Arm Muscle & Vascular Normal Map (deltoid separation, bicep/forearm ridges).
 */
export function getArmMuscleNormalMap(): THREE.CanvasTexture {
  if (cachedArmMuscleNormal) return cachedArmMuscleNormal;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Longitudinal bicep/tricep muscle ridges
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 95);
  grad.addColorStop(0, '#bebebe');
  grad.addColorStop(0.7, '#909090');
  grad.addColorStop(1, '#686868');
  ctx.fillStyle = grad;
  ctx.fillRect(50, 20, 156, 216);

  // Subtle vascular vein ridge
  ctx.strokeStyle = '#a8a8a8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, 30);
  ctx.quadraticCurveTo(136, 128, 122, 226);
  ctx.stroke();

  const img = ctx.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const noise = (Math.random() - 0.5) * 18;
    const v = Math.max(0, Math.min(255, img.data[i] + noise));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  cachedArmMuscleNormal = heightCanvasToNormalTexture(c, 1.8, 1);
  return cachedArmMuscleNormal;
}

export function getSkinRoughnessMap(): THREE.CanvasTexture {
  if (cachedSkinRoughness) return cachedSkinRoughness;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9e9e9e'; // ~0.62 base satin skin roughness
  ctx.fillRect(0, 0, 256, 256);
  // Subtle micro sweat patches so highlights break up naturally instead of looking plastic
  for (let i = 0; i < 350; i++) {
    const shade = 120 + Math.floor(Math.random() * 65);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedSkinRoughness = tex;
  return tex;
}

export function getHairNormalMap(): THREE.CanvasTexture {
  if (cachedHairNormal) return cachedHairNormal;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 2) {
    const v = 90 + Math.floor(Math.random() * 80);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, 128);
  }
  cachedHairNormal = heightCanvasToNormalTexture(c, 2.4, 3);
  return cachedHairNormal;
}

export function getFabricNormalMap(): THREE.CanvasTexture {
  if (cachedFabricNormal) return cachedFabricNormal;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = (x + y) % 8 === 0 ? '#a8a8a8' : '#585858';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  cachedFabricNormal = heightCanvasToNormalTexture(c, 1.8, 6);
  return cachedFabricNormal;
}

export function getLeatherNormalMap(): THREE.CanvasTexture {
  if (cachedLeatherNormal) return cachedLeatherNormal;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#9c9c9c' : '#646464';
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  cachedLeatherNormal = heightCanvasToNormalTexture(c, 2.2, 2);
  return cachedLeatherNormal;
}

export function getOctagonMatNormalMap(): THREE.CanvasTexture {
  if (cachedCanvasMatNormal) return cachedCanvasMatNormal;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#999999';
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  cachedCanvasMatNormal = heightCanvasToNormalTexture(c, 1.4, 14);
  return cachedCanvasMatNormal;
}
