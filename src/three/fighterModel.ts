import * as THREE from 'three';
import { FighterData } from '../data/fighters';
import { createMutableFaceTexture, getFighterTextures, getHairStrandTexture } from './textures';
import {
  getArmMuscleNormalMap,
  getFabricNormalMap,
  getHairNormalMap,
  getLeatherNormalMap,
  getSkinNormalMap,
  getSkinRoughnessMap,
  getTorsoMuscleNormalMap,
} from './normalMaps';
import {
  buildAnatomicalFootGeometry,
  buildAsymmetricLimbGeometry,
  buildMMAGloveMesh,
  buildSculptedHairGeometry,
  buildSculptedHeadGeometry,
  buildSculptedTorsoGeometry,
} from './sculptGeometry';

export interface FighterRig {
  fighter: FighterData;
  corner: 'red' | 'blue';
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  eyelids: THREE.Mesh[];
  papakhaGroup: THREE.Group | null;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  gloveL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  gloveR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  ankleL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  ankleR: THREE.Group;
  rashguardMeshes: THREE.Mesh[];
  skinMat: THREE.MeshPhysicalMaterial;
  setRashguardMode: (enabled: boolean) => void;
  setPapakhaVisible: (visible: boolean) => void;
  setSweatLevel: (amount: number) => void;
  setCutLevel: (amount: number) => void;
  painSquint: number;
  resetPose: () => void;
}

export interface CornerCoachRig {
  root: THREE.Group;
  armR: THREE.Group;
  armL: THREE.Group;
  torso: THREE.Group;
  prop: THREE.Group;
}

function makeLatheProfile(profile: Array<[number, number]>, segments = 32): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geom = new THREE.LatheGeometry(pts, segments, Math.PI, Math.PI * 2);
  geom.computeVertexNormals();
  return geom;
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedContactShadowTex = new THREE.CanvasTexture(c);
  return cachedContactShadowTex;
}

function createEyeWithLid(irisColor: string, eyelidMat: THREE.Material): {
  group: THREE.Group;
  upperLid: THREE.Mesh;
} {
  const g = new THREE.Group();
  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.0128, 18, 14),
    new THREE.MeshPhysicalMaterial({
      color: '#f1f5f9',
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  g.add(sclera);

  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(0.0068, 14, 10),
    new THREE.MeshPhysicalMaterial({
      color: irisColor,
      roughness: 0.06,
      clearcoat: 1.0,
    })
  );
  iris.position.set(0, 0, 0.008);
  g.add(iris);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(0.0036, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#050507' })
  );
  pupil.position.set(0, 0, 0.011);
  g.add(pupil);

  // Sculpted Upper & Lower Eyelids for an intense focused human gaze
  const upperLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
    eyelidMat
  );
  upperLid.rotation.x = -0.06;
  g.add(upperLid);

  const lowerLid = new THREE.Mesh(
    new THREE.SphereGeometry(0.0138, 16, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.4),
    eyelidMat
  );
  lowerLid.rotation.x = 0.02;
  g.add(lowerLid);

  return { group: g, upperLid };
}

function injectSkinShader(mat: THREE.MeshPhysicalMaterial): void {
  mat.customProgramCacheKey = () => 'ufc_skin_sss_v2';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      float sssFresnel = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 2.35);
      vec3 sssTint = diffuseColor.rgb * vec3(1.2, 0.46, 0.28);
      reflectedLight.indirectDiffuse += sssTint * (0.28 * sssFresnel + 0.09);
      reflectedLight.directSpecular += vec3(0.24, 0.25, 0.28) * pow(sssFresnel, 1.7) * material.clearcoat;`
    );
  };
}

export function buildFighterRig(fighter: FighterData, corner: 'red' | 'blue'): FighterRig {
  const app = fighter.appearance;
  const tex = getFighterTextures(fighter, corner);
  const skinNormal = getSkinNormalMap();
  const torsoMuscleNormal = getTorsoMuscleNormalMap();
  const armMuscleNormal = getArmMuscleNormalMap();
  const skinRough = getSkinRoughnessMap();
  const hairNormal = getHairNormalMap();
  const hairStrandTex = getHairStrandTexture();
  const fabricNormal = getFabricNormalMap();
  const leatherNormal = getLeatherNormalMap();

  const skinMat = new THREE.MeshPhysicalMaterial({
    map: tex.torsoTex,
    normalMap: torsoMuscleNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughnessMap: skinRough,
    roughness: 0.54,
    metalness: 0.01,
    envMapIntensity: 0.92,
    clearcoat: 0.2,
    clearcoatRoughness: 0.38,
    sheen: 0.58,
    sheenColor: new THREE.Color('#ff8566'),
    sheenRoughness: 0.72,
  });
  injectSkinShader(skinMat);

  const armSkinMat = new THREE.MeshPhysicalMaterial({
    map: tex.armTex,
    normalMap: armMuscleNormal,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap: skinRough,
    roughness: 0.54,
    metalness: 0.01,
    envMapIntensity: 0.9,
    clearcoat: 0.2,
    clearcoatRoughness: 0.38,
    sheen: 0.52,
    sheenColor: new THREE.Color('#ff8566'),
  });
  injectSkinShader(armSkinMat);

  const legSkinMat = new THREE.MeshPhysicalMaterial({
    map: tex.legTex,
    normalMap: skinNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: skinRough,
    roughness: 0.58,
    metalness: 0.01,
    envMapIntensity: 0.74,
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
    sheen: 0.45,
    sheenColor: new THREE.Color('#ff8566'),
  });
  injectSkinShader(legSkinMat);

  const plainSkinMat = new THREE.MeshPhysicalMaterial({
    color: app.skinTone,
    normalMap: skinNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: skinRough,
    roughness: 0.6,
    metalness: 0.01,
    envMapIntensity: 0.72,
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
    sheen: 0.45,
    sheenColor: new THREE.Color('#ff8566'),
  });
  injectSkinShader(plainSkinMat);

  const mutableFace = createMutableFaceTexture(tex.faceTex);
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: mutableFace.tex,
    normalMap: skinNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughnessMap: skinRough,
    roughness: 0.6,
    metalness: 0.01,
    envMapIntensity: 0.74,
    clearcoat: 0.14,
    clearcoatRoughness: 0.45,
    sheen: 0.5,
    sheenColor: new THREE.Color('#ff8566'),
  });
  injectSkinShader(faceMat);

  const shortsMat = new THREE.MeshStandardMaterial({
    map: tex.shortsTex,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.66,
    metalness: 0.08,
  });

  const spatsMat = new THREE.MeshStandardMaterial({
    color: '#101217',
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.46,
    metalness: 0.08,
  });

  const rashguardMat = new THREE.MeshStandardMaterial({
    map: tex.rashguardTex,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.46,
    metalness: 0.1,
  });

  const rashguardSleeveMat = new THREE.MeshStandardMaterial({
    color: app.rashguardPrimary,
    normalMap: fabricNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.48,
    metalness: 0.1,
  });

  const gloveMat = new THREE.MeshPhysicalMaterial({
    map: tex.gloveTex,
    normalMap: leatherNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.36,
    metalness: 0.14,
    clearcoat: 0.38,
    clearcoatRoughness: 0.38,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    map: hairStrandTex,
    color: app.hairColor,
    normalMap: hairNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.72,
    metalness: 0.05,
  });

  const root = new THREE.Group();
  root.scale.set(
    app.muscleScale * 0.98 + 0.02,
    app.heightScale,
    app.muscleScale * 0.98 + 0.02
  );

  // Soft Grounded Contact Shadow Disc under feet
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  root.add(contactShadow);

  // HIPS
  const hips = new THREE.Group();
  hips.position.set(0, 0.93, 0);
  root.add(hips);

  const pelvisGeo = makeLatheProfile(
    [
      [0.145, -0.11],
      [0.162, -0.04],
      [0.156, 0.05],
      [0.146, 0.14],
      [0.132, 0.18],
    ],
    32
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvisMesh.scale.set(1.06, 1, 0.83);
  hips.add(pelvisMesh);

  // Crisp white UFC shorts waistband drawstring cords
  const cordMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.7 });
  for (const cs of [-1, 1]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.095, 8), cordMat);
    cord.position.set(cs * 0.018, 0.095, 0.132);
    cord.rotation.z = cs * 0.24;
    hips.add(cord);
  }

  // SCULPTED ANATOMICAL TORSO
  const torso = new THREE.Group();
  torso.position.set(0, 0.1, 0);
  hips.add(torso);

  const torsoGeo = buildSculptedTorsoGeometry(app.shoulderWidth);
  const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
  torso.add(torsoMesh);

  const chest = new THREE.Group();
  chest.position.set(0, 0.34, 0);
  torso.add(chest);

  const rashguardMeshes: THREE.Mesh[] = [];
  const rashTorso = new THREE.Mesh(torsoGeo, rashguardMat);
  rashTorso.scale.set(1.032, 1.008, 1.04);
  rashTorso.visible = false;
  torso.add(rashTorso);
  rashguardMeshes.push(rashTorso);

  // NECK & SCULPTED HEAD (Integrated Jaw Beard — No Bowling Ball!)
  const head = new THREE.Group();
  head.position.set(0, 0.17, 0.01);
  chest.add(head);

  const neckScale =
    fighter.id === 'khabib_nurmagomedov' ||
    fighter.id === 'islam_makhachev' ||
    fighter.id === 'khamzat_chimaev'
      ? 1.1
      : fighter.id === 'sean_omalley'
        ? 0.92
        : 1.0;
  const neckGeo = makeLatheProfile(
    [
      [0.088 * neckScale, -0.06],
      [0.068 * neckScale, 0.02],
      [0.058 * neckScale, 0.08],
      [0.054 * neckScale, 0.13],
    ],
    26
  );
  const neckMesh = new THREE.Mesh(neckGeo, plainSkinMat);
  neckMesh.position.set(0, -0.01, -0.005);
  head.add(neckMesh);

  // Sternocleidomastoid V-tendons for lifelike athletic neck anatomy
  for (const ns of [-1, 1]) {
    const scm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.014, 0.095, 6, 10),
      plainSkinMat
    );
    scm.position.set(ns * 0.028, 0.03, 0.034);
    scm.rotation.set(0.32, 0, ns * -0.42);
    head.add(scm);
  }

  const headGeo = buildSculptedHeadGeometry(fighter);
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.position.set(0, 0.135, 0.006);
  head.add(headMesh);

  // Recessed 3D Eyeballs + Sculpted Upper Eyelids (exact per-fighter iris color!)
  const irisColor = app.eyeColor;
  const eyelids: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const { group: eyeGrp, upperLid } = createEyeWithLid(irisColor, plainSkinMat);
    eyeGrp.position.set(side * 0.03, 0.143, 0.079);
    head.add(eyeGrp);
    eyelids.push(upperLid);
  }

  // Sculpted Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 12), plainSkinMat);
    ear.position.set(side * 0.092, 0.135, -0.002);
    ear.scale.set(app.hasCauliflowerEar ? 0.65 : 0.4, 1.15, 0.78);
    ear.rotation.z = side * -0.15;
    head.add(ear);
  }

  // Organic Sculpted Hair & Iconic Headwear
  let papakhaGroup: THREE.Group | null = null;
  if (app.hairStyle === 'papakha') {
    const baseHair = new THREE.Mesh(buildSculptedHairGeometry('short_dagestani'), hairMat);
    baseHair.position.set(0, 0.136, 0.004);
    head.add(baseHair);

    papakhaGroup = new THREE.Group();
    papakhaGroup.position.set(0, 0.22, 0);
    const woolMat = new THREE.MeshStandardMaterial({
      color: '#f5f0e6',
      roughness: 0.95,
    });
    const innerCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.142, 0.135, 22),
      woolMat
    );
    papakhaGroup.add(innerCap);

    const tuftGeo = new THREE.SphereGeometry(0.036, 10, 10);
    for (let ring = 0; ring < 3; ring++) {
      const y = -0.042 + ring * 0.042;
      const rad = 0.138 - ring * 0.015;
      const count = 16 - ring * 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.25;
        const tuft = new THREE.Mesh(tuftGeo, woolMat);
        tuft.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
        tuft.scale.set(1.1, 0.95, 1.1);
        papakhaGroup.add(tuft);
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const topTuft = new THREE.Mesh(tuftGeo, woolMat);
      topTuft.position.set(Math.cos(a) * 0.055, 0.072, Math.sin(a) * 0.055);
      papakhaGroup.add(topTuft);
    }
    const centerTuft = new THREE.Mesh(tuftGeo, woolMat);
    centerTuft.position.set(0, 0.082, 0);
    papakhaGroup.add(centerTuft);
    head.add(papakhaGroup);
  } else if (app.hairStyle === 'rainbow_braids') {
    const colors = ['#ec4899', '#06b6d4', '#facc15', '#8b5cf6', '#22c55e', '#f97316'];
    for (let i = 0; i < 12; i++) {
      const c = colors[i % colors.length];
      const bMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.58 });
      const offsetX = ((i - 5.5) / 5.5) * 0.078;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(offsetX * 0.45, 0.245, 0.068),
        new THREE.Vector3(offsetX * 0.92, 0.268, -0.02),
        new THREE.Vector3(offsetX * 1.12, 0.205, -0.105),
        new THREE.Vector3(offsetX * 1.18, 0.098, -0.132),
      ]);
      const braid = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.014, 8, false), bMat);
      head.add(braid);
    }
  } else if (app.hairStyle !== 'bald') {
    if (app.hairStyle === 'blonde_crop') {
      // Dark tapered fade sides + bleached blonde sculpted top
      const darkSides = new THREE.Mesh(
        buildSculptedHairGeometry('buzz'),
        new THREE.MeshStandardMaterial({ color: '#241e18', roughness: 0.86 })
      );
      darkSides.position.set(0, 0.134, 0.004);
      head.add(darkSides);

      const blondeTop = new THREE.Mesh(buildSculptedHairGeometry('blonde_crop'), hairMat);
      blondeTop.position.set(0, 0.144, 0.004);
      blondeTop.scale.set(0.84, 1.0, 0.88);
      head.add(blondeTop);
    } else {
      const hairMesh = new THREE.Mesh(buildSculptedHairGeometry(app.hairStyle), hairMat);
      hairMesh.position.set(0, 0.136, 0.004);
      head.add(hairMesh);
    }
  }

  // SCULPTED ANATOMICAL ARMS (Seamless human shoulder-deltoid blend & bicep/forearm contours)
  function buildArm(side: -1 | 1): {
    shoulder: THREE.Group;
    elbow: THREE.Group;
    glove: THREE.Group;
  } {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.198 * app.shoulderWidth, 0.095, 0);
    chest.add(shoulder);

    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.072, 22, 18), armSkinMat);
    delt.scale.set(1.06, 1.15, 0.96);
    shoulder.add(delt);

    const rashDelt = new THREE.Mesh(new THREE.SphereGeometry(0.077, 18, 14), rashguardSleeveMat);
    rashDelt.scale.set(1.07, 1.16, 0.98);
    rashDelt.visible = false;
    shoulder.add(rashDelt);
    rashguardMeshes.push(rashDelt);

    const upperGeo = buildAsymmetricLimbGeometry(
      [
        [0.045, -0.28],
        [0.054, -0.2],
        [0.062, -0.12],
        [0.058, -0.02],
      ],
      { scaleX: 0.94, scaleZ: 1.05, frontCurve: 0.011, backCurve: 0.005, curveY: -0.14 }
    );
    const upperMesh = new THREE.Mesh(upperGeo, armSkinMat);
    shoulder.add(upperMesh);

    const rashUpper = new THREE.Mesh(upperGeo, rashguardSleeveMat);
    rashUpper.scale.set(1.09, 0.85, 1.09);
    rashUpper.visible = false;
    shoulder.add(rashUpper);
    rashguardMeshes.push(rashUpper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), armSkinMat);
    elbow.add(elbowCap);

    const foreGeo = buildAsymmetricLimbGeometry(
      [
        [0.034, -0.25],
        [0.044, -0.16],
        [0.053, -0.06],
        [0.046, 0],
      ],
      { scaleX: 0.92, scaleZ: 1.06, frontCurve: 0.008, curveY: -0.08 }
    );
    const foreMesh = new THREE.Mesh(foreGeo, armSkinMat);
    elbow.add(foreMesh);

    const glove = buildMMAGloveMesh(gloveMat, plainSkinMat, corner, side);
    glove.position.set(0, -0.26, 0);
    elbow.add(glove);

    return { shoulder, elbow, glove };
  }

  const armL = buildArm(-1);
  const armR = buildArm(1);

  // SCULPTED LEGS (Modest Knee-Length Shorts + Black Compression Spats covering past knee)
  const footGeoL = buildAnatomicalFootGeometry(-1);
  const footGeoR = buildAnatomicalFootGeometry(1);

  function buildLeg(side: -1 | 1): {
    hip: THREE.Group;
    knee: THREE.Group;
    ankle: THREE.Group;
  } {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.04, 0);
    hips.add(hip);

    // Top hip cap inside pelvis so wide stances & kicks never leave gaps
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), shortsMat);
    hip.add(hipCap);

    const shortsLegGeo = makeLatheProfile(
      [
        [0.109, -0.34],
        [0.114, -0.2],
        [0.118, -0.05],
        [0.112, 0.04],
      ],
      24
    );
    const shortsLegMesh = new THREE.Mesh(shortsLegGeo, shortsMat);
    hip.add(shortsLegMesh);

    const spatsThighGeo = makeLatheProfile(
      [
        [0.068, -0.44],
        [0.076, -0.36],
        [0.09, -0.2],
        [0.098, -0.04],
      ],
      22
    );
    const spatsThigh = new THREE.Mesh(spatsThighGeo, spatsMat);
    hip.add(spatsThigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const kneeCover = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), spatsMat);
    kneeCover.scale.set(0.98, 1.15, 0.98);
    knee.add(kneeCover);

    const shinSpats = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.06, 0.13, 18),
      spatsMat
    );
    shinSpats.position.set(0, -0.055, 0);
    knee.add(shinSpats);

    const shinGeo = buildAsymmetricLimbGeometry(
      [
        [0.039, -0.42],
        [0.047, -0.3],
        [0.064, -0.17],
        [0.062, -0.08],
      ],
      { scaleX: 0.92, scaleZ: 1.06, backCurve: 0.014, curveY: -0.18 }
    );
    const shinMesh = new THREE.Mesh(shinGeo, legSkinMat);
    knee.add(shinMesh);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.43, 0);
    knee.add(ankle);

    const footMesh = new THREE.Mesh(side === -1 ? footGeoL : footGeoR, legSkinMat);
    footMesh.position.set(0, -0.015, 0.015);
    ankle.add(footMesh);

    // 5 anatomical toes cleanly sculpted along the forefoot
    for (let t = 0; t < 5; t++) {
      const toeR = t === 0 ? 0.013 : 0.0088 - t * 0.0005;
      const toeLen = t === 0 ? 0.024 : 0.02 - t * 0.0022;
      const toeMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(toeR, toeLen, 6, 8),
        legSkinMat
      );
      const tx = side * (-0.02 + t * 0.0125);
      toeMesh.position.set(tx, -0.056, 0.158 - t * 0.004);
      toeMesh.rotation.x = Math.PI / 2;
      ankle.add(toeMesh);
    }

    return { hip, knee, ankle };
  }

  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  enableShadows(root);
  contactShadow.castShadow = false;
  contactShadow.receiveShadow = false;

  const rig: FighterRig = {
    fighter,
    corner,
    root,
    hips,
    torso,
    chest,
    head,
    eyelids,
    papakhaGroup,
    shoulderL: armL.shoulder,
    elbowL: armL.elbow,
    gloveL: armL.glove,
    shoulderR: armR.shoulder,
    elbowR: armR.elbow,
    gloveR: armR.glove,
    hipL: legL.hip,
    kneeL: legL.knee,
    ankleL: legL.ankle,
    hipR: legR.hip,
    kneeR: legR.knee,
    ankleR: legR.ankle,
    rashguardMeshes,
    skinMat,
    setRashguardMode: (enabled: boolean) => {
      rashguardMeshes.forEach((m) => {
        m.visible = enabled;
      });
    },
    setPapakhaVisible: (visible: boolean) => {
      if (papakhaGroup) papakhaGroup.visible = visible;
    },
    setSweatLevel: (amount: number) => {
      const clamped = Math.max(0, Math.min(1, amount));
      skinMat.clearcoat = 0.14 + clamped * 0.48;
      skinMat.roughness = 0.6 - clamped * 0.22;
      armSkinMat.clearcoat = 0.14 + clamped * 0.48;
      armSkinMat.roughness = 0.6 - clamped * 0.22;
      legSkinMat.clearcoat = 0.12 + clamped * 0.44;
      legSkinMat.roughness = 0.6 - clamped * 0.2;
      plainSkinMat.clearcoat = 0.12 + clamped * 0.42;
      faceMat.clearcoat = 0.12 + clamped * 0.44;
    },
    setCutLevel: (amount: number) => {
      mutableFace.setCutLevel(amount);
    },
    painSquint: 0,
    resetPose: () => {
      const mirror = fighter.stance === 'southpaw' ? -1 : 1;
      hips.position.set(0, 0.85, 0);
      hips.rotation.set(0.08, -0.45 * mirror, 0);
      torso.rotation.set(0.16, 0.24 * mirror, 0);
      chest.rotation.set(0.06, 0.08 * mirror, 0);
      head.rotation.set(-0.1, 0.18 * mirror, 0);

      // Wide athletic MMA guard stance matching Images 3–6!
      armL.shoulder.rotation.set(-0.88, 0.26 * mirror, 0.26);
      armL.elbow.rotation.set(-1.68, 0, -0.18);
      armR.shoulder.rotation.set(-0.96, -0.24 * mirror, -0.26);
      armR.elbow.rotation.set(-1.86, 0, 0.18);

      legL.hip.rotation.set(-0.36 * mirror - 0.15, 0.14, -0.18);
      legL.knee.rotation.set(0.42, 0, 0);
      legL.ankle.rotation.set(-0.1, 0, 0);

      legR.hip.rotation.set(0.28 * mirror - 0.12, -0.14, 0.18);
      legR.knee.rotation.set(0.38, 0, 0);
      legR.ankle.rotation.set(-0.1, 0, 0);
    },
  };

  rig.resetPose();
  return rig;
}

export function buildRefereeRig(): {
  root: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
} {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshPhysicalMaterial({ color: '#6b4631', roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: '#14151a',
    normalMap: getFabricNormalMap(),
    roughness: 0.7,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#101116', roughness: 0.78 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.36 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#181412', roughness: 0.9 });

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  root.add(contactShadow);

  const hips = new THREE.Group();
  hips.position.y = 0.95;
  root.add(hips);

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.9, 16), pantsMat);
    leg.position.set(s * 0.11, -0.45, 0);
    hips.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.2), gloveMat);
    shoe.position.set(s * 0.11, -0.92, 0.04);
    hips.add(shoe);
  }

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.54, 20), shirtMat);
  torso.position.set(0, 0.28, 0);
  torso.scale.set(1.12, 1, 0.78);
  hips.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  hips.add(head);

  const refDummyFighter = {
    id: 'jon_jones',
    appearance: { beardStyle: 'full_short' },
  } as FighterData;
  const skull = new THREE.Mesh(buildSculptedHeadGeometry(refDummyFighter), skinMat);
  skull.position.set(0, 0.11, 0);
  head.add(skull);

  for (let i = -3; i <= 3; i++) {
    const loc = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 0.22, 6), hairMat);
    loc.position.set(i * 0.024, 0.08, -0.088);
    loc.rotation.x = 0.25;
    head.add(loc);
  }

  const armL = new THREE.Group();
  armL.position.set(-0.22, 0.48, 0);
  hips.add(armL);
  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.22, 14), shirtMat);
  sleeveL.position.y = -0.1;
  armL.add(sleeveL);
  const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.26, 14), skinMat);
  foreL.position.set(0, -0.32, 0.06);
  foreL.rotation.x = -0.45;
  armL.add(foreL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), gloveMat);
  handL.position.set(0, -0.44, 0.14);
  armL.add(handL);

  const armR = new THREE.Group();
  armR.position.set(0.22, 0.48, 0);
  hips.add(armR);
  const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.22, 14), shirtMat);
  sleeveR.position.y = -0.1;
  armR.add(sleeveR);
  const foreR = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.26, 14), skinMat);
  foreR.position.set(0, -0.32, 0.06);
  foreR.rotation.x = -0.45;
  armR.add(foreR);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), gloveMat);
  handR.position.set(0, -0.44, 0.14);
  armR.add(handR);

  enableShadows(root);
  contactShadow.castShadow = false;
  contactShadow.receiveShadow = false;
  return { root, armL, armR, head };
}

/**
 * Builds an animated 3D UFC Corner Coach / Cutman holding either a Water Bottle or a White Cutman Towel!
 */
export function buildCornerCoachRig(
  role: 'water' | 'cutman',
  corner: 'red' | 'blue'
): CornerCoachRig {
  const root = new THREE.Group();
  const shirtColor = role === 'cutman' ? '#1f2937' : corner === 'red' ? '#991b1b' : '#1e3a8a';
  const skinColor = role === 'cutman' ? '#d4a281' : '#b88362';

  const skinMat = new THREE.MeshPhysicalMaterial({ color: skinColor, roughness: 0.58 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColor,
    normalMap: getFabricNormalMap(),
    roughness: 0.68,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#0f131a', roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1b1815', roughness: 0.85 });

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.9, 12), pantsMat);
    leg.position.set(s * 0.11, -0.45, 0);
    hips.add(leg);
  }

  const torso = new THREE.Group();
  torso.position.y = 0.06;
  hips.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.52, 16), shirtMat);
  chest.position.y = 0.25;
  chest.scale.set(1.12, 1, 0.78);
  torso.add(chest);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), skinMat);
  head.position.set(0, 0.62, 0.01);
  head.scale.set(0.9, 1.12, 0.98);
  torso.add(head);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.108, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: corner === 'red' ? '#dc2626' : '#2563eb', roughness: 0.7 })
  );
  cap.position.set(0, 0.64, 0.01);
  torso.add(cap);

  // Towel draped over left shoulder
  const shoulderTowel = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.32, 0.22),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9 })
  );
  shoulderTowel.position.set(-0.15, 0.44, 0.02);
  torso.add(shoulderTowel);

  const armL = new THREE.Group();
  armL.position.set(-0.22, 0.45, 0);
  torso.add(armL);
  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.24, 10), shirtMat);
  sleeveL.position.y = -0.11;
  armL.add(sleeveL);
  const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.26, 10), skinMat);
  foreL.position.set(0, -0.34, 0.05);
  armL.add(foreL);

  const armR = new THREE.Group();
  armR.position.set(0.22, 0.45, 0);
  torso.add(armR);
  const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.24, 10), shirtMat);
  sleeveR.position.y = -0.11;
  armR.add(sleeveR);
  const foreR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.26, 10), skinMat);
  foreR.position.set(0, -0.34, 0.05);
  armR.add(foreR);

  // Prop in right hand: Water Bottle or White Cutman Wipe Towel!
  const prop = new THREE.Group();
  prop.position.set(0, -0.47, 0.09);
  armR.add(prop);

  if (role === 'water') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.21, 14),
      new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.78,
        roughness: 0.15,
        clearcoat: 1.0,
      })
    );
    bottle.rotation.x = Math.PI / 2;
    prop.add(bottle);
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.025, 0.045, 10),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
    );
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = 0.125;
    prop.add(nozzle);
  } else {
    const wipe = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.06),
      new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.92 })
    );
    prop.add(wipe);
  }

  // Silence unused hairMat warning if any
  hairMat.needsUpdate = false;

  enableShadows(root);
  return { root, armR, armL, torso, prop };
}

export function buildCornerStool(corner: 'red' | 'blue'): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: corner === 'red' ? '#dc2626' : '#2563eb', roughness: 0.45 })
  );
  seat.position.y = 0.48;
  g.add(seat);
  const legMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.48, 8), legMat);
    leg.position.set(Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.16);
    g.add(leg);
  }
  enableShadows(g);
  return g;
}
