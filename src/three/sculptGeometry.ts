import * as THREE from 'three';
import { FighterData, HairStyle } from '../data/fighters';

function gaussian2D(x: number, y: number, cx: number, cy: number, sx: number, sy: number): number {
  const dx = (x - cx) / sx;
  const dy = (y - cy) / sy;
  return Math.exp(-(dx * dx + dy * dy));
}

/**
 * Fighter-specific high-poly human head sculpted to each UFC star's real-life
 * skull shape, cheekbones, nose bridge/width, brow ridge, and jawline.
 * Oriented so u=0.5 faces +Z.
 */
export function buildSculptedHeadGeometry(fighter: FighterData): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.105, 64, 52, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  const id = fighter.id;
  const beardStyle = fighter.appearance.beardStyle;

  const beardBulge =
    beardStyle === 'heavy_chechen'
      ? 0.013
      : beardStyle === 'dagestani_chinstrap' || beardStyle === 'notorious_ginger'
        ? 0.0095
        : beardStyle === 'full_short'
          ? 0.006
          : beardStyle === 'goatee' || beardStyle === 'stubble_trim'
            ? 0.003
            : 0;

  // Real-life facial bone structure parameters per fighter
  const jawWidth =
    id === 'alex_pereira' || id === 'conor_mcgregor'
      ? 1.12
      : id === 'sean_omalley' || id === 'max_holloway' || id === 'charles_oliveira'
        ? 0.9
        : 1.0;
  const noseWidth = id === 'jon_jones' ? 1.32 : id === 'shavkat_rakhmonov' ? 1.12 : 0.95;
  const noseHeight = id === 'shavkat_rakhmonov' ? 0.65 : id === 'khamzat_chimaev' || id === 'alex_pereira' ? 1.18 : 1.0;
  const browDepth = id === 'alex_pereira' || id === 'khamzat_chimaev' || id === 'khabib_nurmagomedov' ? 0.015 : 0.011;
  const cheekBoost = id === 'shavkat_rakhmonov' ? 0.018 : id === 'alex_pereira' || id === 'ilia_topuria' ? 0.014 : 0.01;
  const skullW = id === 'sean_omalley' ? 0.82 : id === 'khabib_nurmagomedov' || id === 'conor_mcgregor' ? 0.89 : 0.86;
  const skullH = id === 'alex_pereira' || id === 'jon_jones' ? 1.2 : 1.15;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const v = uv.getY(i);

    x *= skullW;
    y *= skullH;
    z *= 1.03;

    if (Math.abs(x) > 0.055 && y > -0.01) {
      x *= 0.94;
    }

    if (z > 0.0) {
      const fx = x / 0.1;
      const fy = y / 0.12;

      const eyeWidth = id === 'shavkat_rakhmonov' ? 0.17 : 0.19;
      const eyeL = gaussian2D(fx, fy, -0.33, 0.06, eyeWidth, 0.125);
      const eyeR = gaussian2D(fx, fy, 0.33, 0.06, eyeWidth, 0.125);
      z -= (eyeL + eyeR) * 0.019;

      const brow = gaussian2D(fx, fy, 0, 0.21, 0.48, 0.095);
      z += brow * browDepth;

      const cheekL = gaussian2D(fx, fy, -0.43, -0.12, 0.22, 0.15);
      const cheekR = gaussian2D(fx, fy, 0.43, -0.12, 0.22, 0.15);
      z += (cheekL + cheekR) * cheekBoost;
      x += Math.sign(fx) * (cheekL + cheekR) * (cheekBoost * 0.65);

      const noseBridge = gaussian2D(fx, fy, 0, -0.01, 0.08 * noseWidth, 0.2);
      const noseTip = gaussian2D(fx, fy, 0, -0.17, 0.09 * noseWidth, 0.075);
      const wings = gaussian2D(fx, fy, 0, -0.2, 0.155 * noseWidth, 0.05);
      z += (noseBridge * 0.02 + noseTip * 0.026) * noseHeight + wings * 0.007;

      const philtrum = gaussian2D(fx, fy, 0, -0.28, 0.045, 0.05);
      const upperLip = gaussian2D(fx, fy, 0, -0.35, 0.17, 0.055);
      const lowerLip = gaussian2D(fx, fy, 0, -0.44, 0.15, 0.055);
      const mouthLine = gaussian2D(fx, fy, 0, -0.395, 0.16, 0.022);
      z += (upperLip + lowerLip) * 0.01 - mouthLine * 0.008 - philtrum * 0.003;

      const chin = gaussian2D(fx, fy, 0, -0.71, 0.21, 0.19);
      z += chin * (0.021 + beardBulge * 0.85);
      y -= chin * (0.014 + beardBulge * 1.25);

      if (beardBulge > 0) {
        const jawMask = gaussian2D(fx, fy, 0, -0.58, 0.58, 0.24);
        z += jawMask * beardBulge;
        x += Math.sign(fx) * jawMask * beardBulge * 0.55;
      }
    }

    if (y < -0.02) {
      const jawT = Math.min(1, (-0.02 - y) / 0.1);
      x *= 1 - jawT * (0.24 / jawWidth);
      if (z < 0) z *= 1 - jawT * 0.36;
      if (Math.abs(x) > 0.042 && z > -0.02) {
        x += Math.sign(x) * 0.008 * jawWidth * (1 - jawT * 0.45);
      }
    }

    if (v > 0.65 && z > 0) {
      z -= (v - 0.65) * 0.042;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Hair cap with feathered rim tapering smoothly to 0 thickness at the hairline
 * so there is no hard helmet step on the forehead/temples.
 */
export function buildSculptedHairGeometry(style: HairStyle): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.1045, 48, 36, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 0.87;
    y *= 1.16;
    z *= 1.035;

    // Taper hairline rim inward smoothly toward skull surface
    const rimT = Math.min(1, Math.max(0, (y - 0.01) / 0.055));
    const topMask = Math.max(0, y / 0.115);

    if (style === 'styled_fade' || style === 'ginger_fade' || style === 'blonde_crop') {
      const crown = gaussian2D(x / 0.09, z / 0.1, 0, 0.1, 0.6, 0.68);
      y += crown * 0.021 * rimT;
      z += crown * 0.005 * rimT;
      y += Math.sin(x * 180 + z * 110) * 0.002 * topMask;
    } else if (style === 'fringe') {
      const crown = gaussian2D(x / 0.09, z / 0.1, 0, 0.18, 0.7, 0.75);
      y += crown * 0.014 * rimT;
      if (z > 0.03 && y > 0.035) {
        z += 0.01 * rimT;
        y -= 0.01 * rimT;
      }
    } else if (style === 'short_taper' || style === 'short_dagestani') {
      const crown = gaussian2D(x / 0.09, z / 0.1, 0, 0.0, 0.78, 0.82);
      y += crown * 0.007 * rimT;
    } else {
      y += 0.002 * rimT;
    }

    // Pull very bottom rim slightly inward to blend seamlessly
    if (y < 0.028) {
      x *= 0.975;
      z *= 0.975;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Muscular athletic torso with smooth trapezius-to-neck slope, collarbone ridge,
 * pectoral relief, serratus taper, and 6-pack abs.
 */
export function buildSculptedTorsoGeometry(shoulderWidth = 1.0): THREE.BufferGeometry {
  const pts = [
    [0.128, -0.02],
    [0.136, 0.05],
    [0.145, 0.13],
    [0.156, 0.21],
    [0.17 * shoulderWidth, 0.29],
    [0.188 * shoulderWidth, 0.37],
    [0.182 * shoulderWidth, 0.44],
    [0.142, 0.495], // fuller trapezius shelf
    [0.092, 0.535], // trap slope into neck
    [0.066, 0.57],
  ].map(([r, y]) => new THREE.Vector2(r, y));

  const geo = new THREE.LatheGeometry(pts, 48, Math.PI, Math.PI * 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    x *= 1.16;
    z *= 0.76;

    if (z > 0.01) {
      const fx = x / 0.2;
      const fy = y;

      const pecL = gaussian2D(fx, fy, -0.44, 0.36, 0.33, 0.075);
      const pecR = gaussian2D(fx, fy, 0.44, 0.36, 0.33, 0.075);
      z += (pecL + pecR) * 0.032;

      const clavL = gaussian2D(fx, fy, -0.38, 0.47, 0.28, 0.032);
      const clavR = gaussian2D(fx, fy, 0.38, 0.47, 0.28, 0.032);
      z += (clavL + clavR) * 0.011;

      const sternum = gaussian2D(fx, fy, 0, 0.36, 0.085, 0.07);
      z -= sternum * 0.015;

      for (let row = 0; row < 3; row++) {
        const ay = 0.23 - row * 0.055;
        const abL = gaussian2D(fx, fy, -0.18, ay, 0.14, 0.024);
        const abR = gaussian2D(fx, fy, 0.18, ay, 0.14, 0.024);
        z += (abL + abR) * 0.014;
      }
    } else if (z < -0.01) {
      const fx = x / 0.2;
      const spine = gaussian2D(fx, y, 0, 0.29, 0.1, 0.22);
      const latL = gaussian2D(fx, y, -0.52, 0.33, 0.28, 0.12);
      const latR = gaussian2D(fx, y, 0.52, 0.33, 0.28, 0.12);
      z += spine * 0.018 - (latL + latR) * 0.014;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds asymmetrical human limb muscle geometry (e.g. bicep peak, calf gastrocnemius, quad sweep)
 * rather than a symmetrical lathe cylinder.
 */
export function buildAsymmetricLimbGeometry(
  profile: Array<[number, number]>,
  options: { scaleX?: number; scaleZ?: number; frontCurve?: number; backCurve?: number; curveY?: number }
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 26, Math.PI, Math.PI * 2);
  const pos = geo.attributes.position;
  const sx = options.scaleX ?? 1.0;
  const sz = options.scaleZ ?? 1.0;
  const fc = options.frontCurve ?? 0;
  const bc = options.backCurve ?? 0;
  const cy = options.curveY ?? -0.2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * sx;
    const y = pos.getY(i);
    let z = pos.getZ(i) * sz;
    const bell = Math.exp(-Math.pow((y - cy) / 0.12, 2));
    if (z > 0) z += fc * bell;
    else z -= bc * bell;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildAnatomicalFootGeometry(side: -1 | 1 = 1): THREE.BufferGeometry {
  const s = side === -1 ? 1 : -1;
  const shape = new THREE.Shape();
  shape.moveTo(s * -0.036, -0.055);
  shape.quadraticCurveTo(s * -0.042, 0.02, s * -0.044, 0.095);
  shape.quadraticCurveTo(s * -0.036, 0.145, s * 0.012, 0.15);
  shape.quadraticCurveTo(s * 0.042, 0.135, s * 0.04, 0.06);
  shape.quadraticCurveTo(s * 0.036, -0.02, s * 0.032, -0.055);
  shape.quadraticCurveTo(0, -0.068, s * -0.036, -0.055);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.02 && y > -0.02) {
      const t = Math.min(1, (z - 0.02) / 0.13);
      pos.setY(i, y - t * 0.024);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic 4oz Open-Finger UFC Fight Glove:
 * white athletic wrist tape + colored corner band + contoured knuckle foam + articulated curled fingers & thumb!
 */
export function buildMMAGloveMesh(
  gloveMat: THREE.Material,
  skinMat: THREE.Material,
  corner: 'red' | 'blue' = 'red',
  side: -1 | 1 = 1
): THREE.Group {
  const g = new THREE.Group();

  const tapeMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.72,
  });
  const cornerBandMat = new THREE.MeshStandardMaterial({
    color: corner === 'red' ? '#dc2626' : '#2563eb',
    roughness: 0.45,
  });

  // White wrist tape wrap + UFC red/blue corner band
  const wristTape = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.038, 0.034, 18), tapeMat);
  wristTape.position.set(0, 0.008, 0);
  g.add(wristTape);

  const cornerBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0415, 0.0405, 0.016, 18), cornerBandMat);
  cornerBand.position.set(0, -0.008, 0);
  g.add(cornerBand);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.039, 0.052, 18), gloveMat);
  cuff.position.set(0, -0.025, 0);
  g.add(cuff);

  const pad = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 16), gloveMat);
  pad.position.set(0, -0.075, 0.014);
  pad.scale.set(0.95, 1.02, 0.76);
  g.add(pad);

  // Knuckle ridge protection cushion
  const knuckleRidge = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.024, 0.026), gloveMat);
  knuckleRidge.position.set(0, -0.102, 0.024);
  g.add(knuckleRidge);

  // Open skin-colored two-joint fingers protruding cleanly out of the glove!
  const proxGeo = new THREE.CapsuleGeometry(0.0092, 0.018, 6, 8);
  const tipGeo = new THREE.CapsuleGeometry(0.0082, 0.014, 6, 8);
  for (let i = 0; i < 4; i++) {
    const fLen = i === 1 || i === 2 ? 1.08 : 0.92;
    const fx = -0.0255 + i * 0.017;
    const fProx = new THREE.Mesh(proxGeo, skinMat);
    fProx.position.set(fx, -0.114, 0.009);
    fProx.scale.y = fLen;
    fProx.rotation.x = 0.48;
    g.add(fProx);

    const fTip = new THREE.Mesh(tipGeo, skinMat);
    fTip.position.set(fx, -0.128, -0.006);
    fTip.rotation.x = 1.05;
    g.add(fTip);
  }

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, 0.028, 6, 8), skinMat);
  thumb.position.set(-side * 0.039, -0.084, 0.024);
  thumb.rotation.set(0.42, 0, side * 0.58);
  g.add(thumb);

  return g;
}
