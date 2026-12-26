import * as THREE from 'three';
import { FighterData } from '../data/fighters';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `rgb(${r},${g},${bl})`;
}

export interface FighterTextureSet {
  torsoTex: THREE.CanvasTexture;
  armTex: THREE.CanvasTexture;
  legTex: THREE.CanvasTexture;
  faceTex: THREE.CanvasTexture;
  shortsTex: THREE.CanvasTexture;
  rashguardTex: THREE.CanvasTexture;
  gloveTex: THREE.CanvasTexture;
}

const textureCache = new Map<string, FighterTextureSet>();

export function getFighterTextures(fighter: FighterData, corner: 'red' | 'blue'): FighterTextureSet {
  const cacheKey = `v13_${fighter.id}_${corner}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const torsoTex = createTorsoTexture(fighter);
  const armTex = createArmTexture(fighter);
  const legTex = createLegTexture(fighter);
  const faceTex = createFaceTexture(fighter);
  const shortsTex = createShortsTexture(fighter);
  const rashguardTex = createRashguardTexture(fighter);
  const gloveTex = createGloveTexture(corner);

  const result = { torsoTex, armTex, legTex, faceTex, shortsTex, rashguardTex, gloveTex };
  textureCache.set(cacheKey, result);
  return result;
}

function createTorsoTexture(fighter: FighterData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const { skinTone, skinShadow, tattooTheme } = fighter.appearance;

  // Subsurface-like warm base skin gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, mixHex(skinTone, '#ffd5c2', 0.08));
  grad.addColorStop(0.45, skinTone);
  grad.addColorStop(1, skinShadow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  const fx = 512;

  // Subtle subsurface warmth on pecs & shoulders
  ctx.globalAlpha = 0.2;
  const warmChest = ctx.createRadialGradient(fx, 290, 30, fx, 310, 260);
  warmChest.addColorStop(0, mixHex(skinTone, '#e87a64', 0.35));
  warmChest.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = warmChest;
  ctx.fillRect(fx - 260, 120, 520, 360);

  // Clavicle shadow
  ctx.fillStyle = mixHex(skinShadow, '#000000', 0.24);
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.ellipse(fx - 108, 195, 95, 16, -0.18, 0, Math.PI * 2);
  ctx.ellipse(fx + 108, 195, 95, 16, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Pectorals highlight & under-pec shadow
  for (const s of [-1, 1]) {
    const px = fx + s * 96;
    const pGrad = ctx.createRadialGradient(px, 300, 15, px, 325, 120);
    pGrad.addColorStop(0, mixHex(skinTone, '#ffffff', 0.16));
    pGrad.addColorStop(0.68, skinTone);
    pGrad.addColorStop(1, mixHex(skinShadow, '#000000', 0.32));
    ctx.globalAlpha = 0.58;
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.roundRect(px - 92, 238, 184, 146, 46);
    ctx.fill();
  }

  // Serratus oblique ribs shading
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = mixHex(skinShadow, '#000000', 0.35);
  for (let row = 0; row < 4; row++) {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(fx + s * 165, 430 + row * 48, 36, 10, s * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Linea alba + 6-pack sculpted shadow
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = mixHex(skinShadow, '#000000', 0.4);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(fx, 235);
  ctx.lineTo(fx, 790);
  ctx.stroke();

  for (let row = 0; row < 3; row++) {
    const y = 452 + row * 94;
    for (const side of [-1, 1]) {
      const cx = fx + side * 56;
      const abG = ctx.createRadialGradient(cx, y - 10, 6, cx, y, 50);
      abG.addColorStop(0, mixHex(skinTone, '#ffffff', 0.14));
      abG.addColorStop(0.7, 'rgba(0,0,0,0)');
      abG.addColorStop(1, mixHex(skinShadow, '#000000', 0.28));
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = abG;
      ctx.beginPath();
      ctx.roundRect(cx - 44, y - 34, 88, 72, 22);
      ctx.fill();
    }
  }

  // Back traps & spine groove
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = mixHex(skinShadow, '#000000', 0.35);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(14, 170);
  ctx.lineTo(14, 800);
  ctx.moveTo(1010, 170);
  ctx.lineTo(1010, 800);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'multiply';
  drawTorsoTattoo(ctx, fx, tattooTheme);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function drawTorsoTattoo(ctx: CanvasRenderingContext2D, fx: number, theme: string): void {
  if (theme === 'none') return;
  ctx.save();

  if (theme === 'mcgregor') {
    // Iconic Crowned Gorilla on Chest + Tiger on Abdomen + MCGREGOR script
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#18242e';
    ctx.beginPath();
    ctx.ellipse(fx, 330, 128, 108, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(fx, 345, 72, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(fx - 26, 325, 11, 0, Math.PI * 2);
    ctx.arc(fx + 26, 325, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(fx, 372, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(fx - 22, 355, 8, 16);
    ctx.fillRect(fx + 14, 355, 8, 16);

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.moveTo(fx - 48, 225);
    ctx.lineTo(fx - 56, 178);
    ctx.lineTo(fx - 24, 202);
    ctx.lineTo(fx, 168);
    ctx.lineTo(fx + 24, 202);
    ctx.lineTo(fx + 56, 178);
    ctx.lineTo(fx + 48, 225);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('MCGREGOR', fx, 488);

    ctx.fillStyle = '#262322';
    ctx.beginPath();
    ctx.ellipse(fx, 610, 95, 82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c0a09';
    ctx.lineWidth = 7;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(fx + i * 22, 540);
      ctx.lineTo(fx + i * 16, 615);
      ctx.stroke();
    }
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(fx - 28, 592, 9, 0, Math.PI * 2);
    ctx.arc(fx + 28, 592, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.globalAlpha = 0.65;
    ctx.fillRect(0, 260, 44, 340);
    ctx.fillRect(980, 260, 44, 340);
  } else if (theme === 'oliveira') {
    // Charles Oliveira iconic roaring Lion + Horse chest piece + Portuguese script + back wings
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#1b242d';
    // Lion portrait center-left chest
    ctx.beginPath();
    ctx.ellipse(fx - 80, 315, 76, 86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(fx - 80 + Math.cos(ang) * 58, 315 + Math.sin(ang) * 68);
      ctx.lineTo(fx - 80 + Math.cos(ang) * 90, 315 + Math.sin(ang) * 98);
      ctx.stroke();
    }
    // Horse / filigree portrait right chest
    ctx.fillStyle = '#24303c';
    ctx.beginPath();
    ctx.ellipse(fx + 82, 318, 72, 82, 0.15, 0, Math.PI * 2);
    ctx.fill();
    // Upper collarbone script
    ctx.fillStyle = '#1e293b';
    ctx.font = 'italic bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('O ILUMINADO', fx, 212);
    // Stomach script & portrait ink
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('DO BRONX', fx, 485);
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.ellipse(fx, 595, 86, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    // Back angel wings & Oliveira text
    ctx.fillStyle = '#1e293b';
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, 210, 95, 420);
    ctx.fillRect(929, 210, 95, 420);
  } else if (theme === 'pereira') {
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#18222a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(fx - 95, 310, 82, 66, -0.2, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(fx - 160 + i * 24, 260);
      ctx.lineTo(fx - 125 + i * 20, 365);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(fx + 35, 255);
    ctx.lineTo(fx + 165, 305);
    ctx.lineTo(fx + 120, 395);
    ctx.lineTo(fx + 50, 340);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx - 90, 480);
    ctx.lineTo(fx + 90, 480);
    ctx.lineTo(fx, 660);
    ctx.closePath();
    ctx.stroke();
  } else if (theme === 'topuria') {
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#1c242b';
    ctx.beginPath();
    ctx.moveTo(fx, 250);
    ctx.quadraticCurveTo(fx - 120, 210, fx - 195, 280);
    ctx.quadraticCurveTo(fx - 140, 385, fx, 410);
    ctx.quadraticCurveTo(fx + 140, 385, fx + 195, 280);
    ctx.quadraticCurveTo(fx + 120, 210, fx, 250);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(fx + s * 22, 280 + i * 18);
        ctx.lineTo(fx + s * (65 + i * 22), 265 + i * 18);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(fx, 535, 65, 92, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme === 'holloway') {
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#1b262e';
    ctx.beginPath();
    ctx.moveTo(fx - 210, 210);
    ctx.quadraticCurveTo(fx - 45, 240, fx + 35, 345);
    ctx.lineTo(fx - 35, 430);
    ctx.quadraticCurveTo(fx - 150, 410, fx - 210, 340);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(fx - 195 + i * 32, 235 + i * 12);
      ctx.lineTo(fx - 155 + i * 28, 365 + i * 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e293b';
    ctx.font = 'italic bold 28px Georgia, serif';
    ctx.fillText('BLESSED', fx + 35, 290);
  } else if (theme === 'jones') {
    ctx.globalAlpha = 0.76;
    ctx.fillStyle = '#15181c';
    ctx.font = 'italic bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PHILIPPIANS 4:13', fx - 95, 265);
  } else if (theme === 'omalley') {
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(fx, 355, 112, 118, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d9488';
    ctx.beginPath();
    ctx.arc(fx - 36, 330, 26, 0, Math.PI * 2);
    ctx.arc(fx + 36, 330, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#db2777';
    ctx.beginPath();
    ctx.ellipse(fx, 435, 55, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.moveTo(fx - 40, 235);
    ctx.lineTo(fx, 195);
    ctx.lineTo(fx + 40, 235);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(fx - 55, 580, 32, 0, Math.PI * 2);
    ctx.arc(fx + 55, 580, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function createArmTexture(fighter: FighterData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const { skinTone, skinShadow, tattooTheme } = fighter.appearance;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, mixHex(skinTone, '#ffffff', 0.05));
  grad.addColorStop(0.5, skinTone);
  grad.addColorStop(1, skinShadow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle forearm vascular vein shading
  ctx.strokeStyle = mixHex(skinShadow, '#2b4555', 0.35);
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(220, 120);
  ctx.quadraticCurveTo(250, 260, 235, 460);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (tattooTheme !== 'none' && tattooTheme !== 'jones') {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = tattooTheme === 'omalley' ? '#312e81' : '#1b242c';
    ctx.strokeStyle = tattooTheme === 'omalley' ? '#ec4899' : '#0f172a';
    ctx.lineWidth = 6;
    const startY = tattooTheme === 'mcgregor' ? 200 : 50;
    for (let y = startY; y < 440; y += 34) {
      ctx.beginPath();
      ctx.ellipse(256, y, 220, 14, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (
      tattooTheme === 'pereira' ||
      tattooTheme === 'topuria' ||
      tattooTheme === 'omalley' ||
      tattooTheme === 'oliveira'
    ) {
      ctx.fillRect(55, 95, 402, 185);
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createLegTexture(fighter: FighterData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const { skinTone, skinShadow } = fighter.appearance;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, skinTone);
  grad.addColorStop(0.55, mixHex(skinTone, skinShadow, 0.25));
  grad.addColorStop(1, mixHex(skinShadow, '#d97757', 0.15)); // warm ankle/foot skin tone
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Anterior shinbone highlight (u=0.5 front at x=256)
  const shinHi = ctx.createLinearGradient(210, 0, 302, 0);
  shinHi.addColorStop(0, 'rgba(0,0,0,0)');
  shinHi.addColorStop(0.5, mixHex(skinTone, '#ffffff', 0.16));
  shinHi.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = shinHi;
  ctx.fillRect(210, 30, 92, 430);

  // Calf gastrocnemius shadow on sides/back
  ctx.fillStyle = mixHex(skinShadow, '#000000', 0.22);
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.ellipse(90, 210, 68, 125, 0, 0, Math.PI * 2);
  ctx.ellipse(422, 210, 68, 125, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createFaceTexture(fighter: FighterData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const {
    skinTone,
    skinShadow,
    beardStyle,
    beardColor,
    hairColor,
    hairStyle,
    browStyle,
    hasLipScar,
  } = fighter.appearance;

  ctx.fillStyle = skinTone;
  ctx.fillRect(0, 0, 1024, 1024);

  const fx = 512;

  // Subsurface cheek/nose warmth & radial shading
  const faceGrad = ctx.createRadialGradient(fx, 500, 44, fx, 520, 360);
  faceGrad.addColorStop(0, mixHex(skinTone, '#ffd7c4', 0.16));
  faceGrad.addColorStop(0.62, skinTone);
  faceGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = faceGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Micro-skin pores & natural fighter complexion flecks
  for (let p = 0; p < 900; p++) {
    const px = fx + (Math.random() - 0.5) * 440;
    const py = 310 + Math.random() * 520;
    ctx.fillStyle = Math.random() > 0.5 ? mixHex(skinShadow, '#000000', 0.16) : mixHex(skinTone, '#ffffff', 0.12);
    ctx.globalAlpha = 0.08 + Math.random() * 0.08;
    ctx.fillRect(px, py, 1.8, 1.8);
  }
  if (fighter.id === 'conor_mcgregor') {
    // Signature subtle Celtic cheek freckles
    ctx.fillStyle = '#9a5b38';
    for (let fr = 0; fr < 90; fr++) {
      ctx.globalAlpha = 0.18 + Math.random() * 0.18;
      ctx.beginPath();
      ctx.arc(fx + (Math.random() - 0.5) * 210, 520 + (Math.random() - 0.5) * 75, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Subtle cheekbone & nose bridge subsurface warmth
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = mixHex(skinTone, '#e11d48', 0.24);
  ctx.beginPath();
  ctx.ellipse(fx - 88, 550, 48, 28, 0, 0, Math.PI * 2);
  ctx.ellipse(fx + 88, 550, 48, 28, 0, 0, Math.PI * 2);
  ctx.ellipse(fx, 555, 22, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Cheekbone hollow contour & fighter temple veins for fierce lifelike intensity
  ctx.fillStyle = mixHex(skinShadow, '#000000', 0.22);
  ctx.globalAlpha = 0.2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(fx + s * 116, 610, 32, 54, s * -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = mixHex(skinShadow, '#334155', 0.35);
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(fx - 135, 385);
  ctx.quadraticCurveTo(fx - 122, 418, fx - 132, 452);
  ctx.moveTo(fx + 135, 385);
  ctx.quadraticCurveTo(fx + 122, 418, fx + 132, 452);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Feathered forehead hairline & sideburns so 3D hair blends naturally into skin!
  if (hairStyle !== 'bald') {
    const hColor = hairStyle === 'blonde_crop' ? '#2c241d' : hairColor;
    ctx.save();
    const scalpGrad = ctx.createLinearGradient(0, 220, 0, 370);
    scalpGrad.addColorStop(0, hColor);
    scalpGrad.addColorStop(0.7, hColor);
    scalpGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = scalpGrad;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 0, 1024, 370);

    // Sideburns taper down to ear level
    ctx.fillStyle = hColor;
    ctx.globalAlpha = 0.58;
    ctx.fillRect(fx - 175, 340, 26, 165);
    ctx.fillRect(fx + 149, 340, 26, 165);
    ctx.restore();
  }

  // Intense brow furrow, forehead creases & nasolabial face contours
  ctx.strokeStyle = mixHex(skinShadow, '#000000', 0.32);
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx - 18, 434);
  ctx.lineTo(fx - 12, 466);
  ctx.moveTo(fx + 18, 434);
  ctx.lineTo(fx + 12, 466);
  // Subtle forehead battle-focus lines
  ctx.moveTo(fx - 65, 374);
  ctx.quadraticCurveTo(fx, 368, fx + 65, 374);
  ctx.moveTo(fx - 52, 392);
  ctx.quadraticCurveTo(fx, 387, fx + 52, 392);
  // Nasolabial smile/intensity creases from nose wings to mouth corners
  ctx.moveTo(fx - 26, 588);
  ctx.quadraticCurveTo(fx - 44, 616, fx - 46, 650);
  ctx.moveTo(fx + 26, 588);
  ctx.quadraticCurveTo(fx + 44, 616, fx + 46, 650);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Almond Eye socket shadow, inner corner depth & upper/lower eyelid creases
  for (const side of [-1, 1]) {
    const ex = fx + side * 56;
    const ey = 492;
    ctx.fillStyle = mixHex(skinShadow, '#111827', 0.52);
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 35, 19, side * -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Inner tear-duct shadow depth
    ctx.fillStyle = '#3b1c1a';
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(ex - side * 24, ey + 1, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Upper & lower lash line framing the 3D eyeball
    ctx.globalAlpha = 0.96;
    ctx.strokeStyle = '#140f0c';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(ex - 28, ey - 2);
    ctx.quadraticCurveTo(ex, ey - 17, ex + 28, ey - 2);
    ctx.stroke();

    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ex - 24, ey + 5);
    ctx.quadraticCurveTo(ex, ey + 12, ex + 24, ey + 5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Individual fine eyebrow hair strokes for photorealistic brow texture
  const browColor = fighter.id === 'charles_oliveira' ? '#2c221b' : beardColor;
  ctx.strokeStyle = browColor;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const startX = fx + side * 20;
    const endX = fx + side * 98;
    const numHairs = browStyle === 'straight_thick' ? 140 : 105;
    for (let h = 0; h < numHairs; h++) {
      const t = h / numHairs;
      const bx = startX + (endX - startX) * t;
      let by = 446;
      if (browStyle === 'fierce') by = 458 - t * 18;
      else if (browStyle === 'straight_thick') by = 446;
      else if (browStyle === 'arched') by = 448 - Math.sin(t * Math.PI) * 24;
      else by = 450 - Math.sin(t * Math.PI) * 18;

      const thick = browStyle === 'straight_thick' ? 20 : 14;
      const yOff = (Math.random() - 0.5) * thick;
      ctx.globalAlpha = 0.58 + Math.random() * 0.4;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx, by + yOff);
      ctx.lineTo(bx + side * (8 + Math.random() * 6), by + yOff - 4 + (Math.random() - 0.5) * 4);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Nose bridge highlight + nostrils
  ctx.fillStyle = mixHex(skinTone, '#ffffff', 0.16);
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.ellipse(fx, 535, 11, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = mixHex(skinShadow, '#000000', 0.42);
  ctx.globalAlpha = 0.46;
  ctx.beginPath();
  ctx.arc(fx - 12, 588, 7, 0, Math.PI * 2);
  ctx.arc(fx + 12, 588, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Natural Lips & philtrum shadow aligned cleanly with sculpted 3D lip geometry (y = 640)
  ctx.fillStyle = mixHex(skinShadow, '#7f1d1d', 0.36);
  ctx.beginPath();
  ctx.ellipse(fx, 640, 38, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixHex(skinTone, '#ffffff', 0.18);
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.ellipse(fx, 644, 24, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = mixHex(skinShadow, '#000000', 0.56);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(fx - 36, 640);
  ctx.lineTo(fx + 36, 640);
  ctx.stroke();

  if (hasLipScar) {
    ctx.strokeStyle = mixHex(skinTone, '#ffffff', 0.36);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx + 12, 616);
    ctx.lineTo(fx + 16, 644);
    ctx.stroke();
  }

  // Fine Hair-Stroke Beard aligned cleanly with sculpted jaw (2400+ micro hairs!)
  if (beardStyle !== 'clean') {
    ctx.save();
    ctx.fillStyle = beardColor;
    ctx.globalAlpha = beardStyle === 'stubble_trim' ? 0.34 : 0.7;
    if (beardStyle === 'dagestani_chinstrap' || beardStyle === 'heavy_chechen') {
      ctx.beginPath();
      ctx.moveTo(fx - 154, 520);
      ctx.quadraticCurveTo(fx - 166, 790, fx, 875);
      ctx.quadraticCurveTo(fx + 166, 790, fx + 154, 520);
      ctx.lineTo(fx + 120, 612);
      ctx.quadraticCurveTo(fx + 86, 695, fx, 695);
      ctx.quadraticCurveTo(fx - 86, 695, fx - 120, 612);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(fx - 94, 688, 188, 165);
    } else if (
      beardStyle === 'notorious_ginger' ||
      beardStyle === 'full_short' ||
      beardStyle === 'stubble_trim'
    ) {
      ctx.beginPath();
      ctx.moveTo(fx - 146, 540);
      ctx.quadraticCurveTo(fx - 154, 788, fx, 855);
      ctx.quadraticCurveTo(fx + 154, 788, fx + 146, 540);
      ctx.lineTo(fx + 102, 612);
      ctx.lineTo(fx - 102, 612);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(fx - 50, 610, 100, 22);
    } else if (beardStyle === 'goatee' || beardStyle === 'mustache_goatee') {
      ctx.fillRect(fx - 46, 610, 92, 16);
      ctx.beginPath();
      ctx.ellipse(fx, 738, 42, 62, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = mixHex(beardColor, '#000000', 0.35);
    ctx.lineWidth = 2.2;
    const count = beardStyle === 'stubble_trim' ? 1200 : 2400;
    for (let i = 0; i < count; i++) {
      const bx = fx + (Math.random() - 0.5) * (beardStyle === 'goatee' ? 80 : 276);
      const distRatio = Math.abs(bx - fx) / 140;
      const byMin = 580 + (1 - distRatio) * 105;
      const by = byMin + Math.random() * 176;
      if (beardStyle === 'dagestani_chinstrap' && by < 665 && Math.abs(bx - fx) < 82) continue;
      ctx.globalAlpha = 0.28 + Math.random() * 0.45;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + (Math.random() - 0.5) * 7, by + 11 + Math.random() * 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Creates a live mutable face texture controller that draws realistic UFC eyebrow/cheek/nose cuts
 * when taking heavy repeated head trauma, and wipes them clean during the 30s corner break!
 */
export function createMutableFaceTexture(baseTex: THREE.CanvasTexture): {
  tex: THREE.CanvasTexture;
  setCutLevel: (level: number) => void;
} {
  const srcCanvas = baseTex.image as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = srcCanvas.width;
  canvas.height = srcCanvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(srcCanvas, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  let lastLevel = -1;

  const setCutLevel = (level: number) => {
    const clamped = Math.max(0, Math.min(1, level));
    if (Math.abs(clamped - lastLevel) < 0.04) return;
    lastLevel = clamped;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(srcCanvas, 0, 0);

    if (clamped > 0.08) {
      const s = canvas.width / 1024;
      ctx.scale(s, s);
      const fx = 512;
      ctx.save();
      // Sensitive facial bruising/redness on cheekbone & brow
      const cheekBrush = ctx.createRadialGradient(fx + 74, 535, 8, fx + 74, 535, 62);
      cheekBrush.addColorStop(0, `rgba(165, 28, 38, ${clamped * 0.55})`);
      cheekBrush.addColorStop(1, 'rgba(165, 28, 38, 0)');
      ctx.fillStyle = cheekBrush;
      ctx.beginPath();
      ctx.arc(fx + 74, 535, 62, 0, Math.PI * 2);
      ctx.fill();

      // Eyebrow laceration & trickle
      if (clamped > 0.25) {
        const cutAlpha = Math.min(1, (clamped - 0.2) * 1.15);
        ctx.strokeStyle = `rgba(130, 12, 22, ${cutAlpha * 0.92})`;
        ctx.lineWidth = 5 + clamped * 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx + 42, 444);
        ctx.quadraticCurveTo(fx + 66, 456, fx + 82, 474);
        ctx.stroke();

        // Thin realistic trickle down cheek
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(fx + 74, 470);
        ctx.quadraticCurveTo(fx + 82, 515, fx + 72, 520 + clamped * 80);
        ctx.stroke();
      }

      // Nose bridge abrasion at higher trauma
      if (clamped > 0.52) {
        ctx.strokeStyle = `rgba(145, 16, 28, ${(clamped - 0.45) * 0.95})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(fx - 8, 535);
        ctx.lineTo(fx + 8, 565);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    tex.needsUpdate = true;
  };

  return { tex, setCutLevel };
}

function createShortsTexture(fighter: FighterData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const { shortsColor, shortsTrim, shortsText } = fighter.appearance;

  ctx.fillStyle = shortsColor;
  ctx.fillRect(0, 0, 1024, 512);

  // Venum-style dynamic diagonal pattern
  ctx.strokeStyle = mixHex(shortsColor, '#ffffff', 0.16);
  ctx.lineWidth = 5;
  for (let i = -2; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110, 0);
    ctx.lineTo(i * 110 + 180, 512);
    ctx.stroke();
  }

  // Stitched seams & fabric crease shadows on UFC fight shorts
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 108);
  ctx.lineTo(1024, 108);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 476);
  ctx.lineTo(1024, 476);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = shortsTrim;
  ctx.fillRect(0, 88, 1024, 10);

  // Crisp gold/white embroidered UFC waistband emblem
  ctx.fillStyle = shortsTrim;
  ctx.fillRect(452, 16, 120, 60);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(456, 20, 112, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 44px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UFC', 512, 62);

  ctx.fillStyle = shortsTrim;
  ctx.fillRect(210, 110, 18, 390);
  ctx.fillRect(796, 110, 18, 390);
  ctx.fillRect(0, 488, 1024, 24);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px Arial Black, sans-serif';
  ctx.fillText(shortsText, 290, 320);
  ctx.fillText(shortsText, 734, 320);

  ctx.fillStyle = shortsTrim;
  ctx.font = 'italic 900 28px Impact, sans-serif';
  ctx.fillText('UFC', 360, 445);
  ctx.fillText('UFC', 664, 445);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRashguardTexture(fighter: FighterData): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const { rashguardPrimary, rashguardSecondary, shortsText } = fighter.appearance;

  const grad = ctx.createLinearGradient(0, 0, 0, 1024);
  grad.addColorStop(0, rashguardPrimary);
  grad.addColorStop(1, '#0b0c10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = rashguardSecondary;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(310, 220);
  ctx.lineTo(340, 960);
  ctx.moveTo(714, 220);
  ctx.lineTo(684, 960);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 66px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UFC', 512, 330);

  ctx.fillStyle = rashguardSecondary;
  ctx.font = '900 42px Arial Black, sans-serif';
  ctx.fillText(shortsText, 512, 405);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px Arial Black, sans-serif';
  ctx.fillText(shortsText, 120, 320);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedHairStrandTex: THREE.CanvasTexture | null = null;
export function getHairStrandTexture(): THREE.CanvasTexture {
  if (cachedHairStrandTex) return cachedHairStrandTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 14 + Math.random() * 26;
    const lum = 155 + Math.floor(Math.random() * 100);
    ctx.strokeStyle = `rgba(${lum},${lum},${lum},0.48)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHairStrandTex = tex;
  return tex;
}

function createGloveTexture(corner: 'red' | 'blue'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15151a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = corner === 'red' ? '#dc2626' : '#2563eb';
  ctx.fillRect(0, 185, 256, 65);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 48px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UFC', 128, 125);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
