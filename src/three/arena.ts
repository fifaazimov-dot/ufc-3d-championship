import * as THREE from 'three';
import { getOctagonMatNormalMap } from './normalMaps';

export interface ArenaController {
  group: THREE.Group;
  octagonRadius: number;
  update: (time: number, crowdExcitement: number, cameraPos?: THREE.Vector3) => void;
  triggerCameraFlash: () => void;
}

function createMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;

  // Authentic crisp UFC light-slate canvas with subtle spotlight gradient
  const radGrad = ctx.createRadialGradient(1024, 1024, 140, 1024, 1024, 980);
  radGrad.addColorStop(0, '#d8dee6');
  radGrad.addColorStop(0.58, '#c5cdd8');
  radGrad.addColorStop(1, '#9ba5b4');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, 2048, 2048);

  // Fine crisp canvas weave
  ctx.strokeStyle = 'rgba(0,0,0,0.028)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 2048; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 2048);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(2048, i);
    ctx.stroke();
  }

  const drawOct = (radius: number, lineWidth: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = 1024 + Math.cos(a) * radius;
      const y = 1024 + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  };

  drawOct(860, 30, '#0f172a');
  drawOct(790, 9, '#334155');
  drawOct(345, 10, '#64748b');

  // Center UFC Octagon Emblem
  ctx.save();
  ctx.translate(1024, 1024);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.font = 'italic 900 230px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('UFC', 0, 4);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.42)';
  ctx.font = 'bold 42px Arial Black, sans-serif';
  ctx.fillText('CHAMPIONSHIP OCTAGON', 0, 140);
  ctx.restore();

  const decals = [
    { x: 1024, y: 505, text: 'UFC', color: 'rgba(15,23,42,0.58)', rot: 0 },
    { x: 1024, y: 1545, text: 'UFC', color: 'rgba(15,23,42,0.58)', rot: Math.PI },
    { x: 505, y: 1024, text: 'CHAMPIONSHIP', color: 'rgba(29,78,216,0.48)', rot: -Math.PI / 2 },
    { x: 1545, y: 1024, text: 'CHAMPIONSHIP', color: 'rgba(185,28,28,0.48)', rot: Math.PI / 2 },
    { x: 655, y: 655, text: 'crypto.com', color: 'rgba(15,23,42,0.45)', rot: -Math.PI / 4 },
    { x: 1395, y: 1395, text: 'ESPN+', color: 'rgba(15,23,42,0.45)', rot: (3 * Math.PI) / 4 },
  ];

  for (const d of decals) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.fillStyle = d.color;
    ctx.font = 'italic 900 66px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.text, 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function createCornerPostTexture(bg: string, label: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 1024);

  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 496, 1008);

  ctx.save();
  ctx.translate(256, 512);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 112px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function createFenceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Ultra-crisp sleek black diamond chain-link fence wire
  ctx.strokeStyle = 'rgba(14, 18, 25, 0.92)';
  ctx.lineWidth = 3.8;
  const step = 64;
  for (let x = -512; x < 1024; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 512, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 512, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Sharp steel wire highlight edge
  ctx.strokeStyle = 'rgba(180, 195, 215, 0.36)';
  ctx.lineWidth = 2;
  for (let x = -512; x < 1024; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 2.5, 0);
    ctx.lineTo(x + 514.5, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 5.5);
  tex.anisotropy = 16;
  return tex;
}

function createRibbonBannerTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, 2048, 256);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 2048, 16);
  ctx.fillRect(0, 240, 2048, 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 108px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 1024, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function buildFanHeadGeo(lowPoly = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.114, lowPoly ? 12 : 16, lowPoly ? 9 : 12, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.87;
    let y = pos.getY(i) * 1.15;
    let z = pos.getZ(i) * 1.03;
    if (z > 0.015) {
      const brow = Math.exp(-(x * x) / 0.0025 - ((y - 0.035) * (y - 0.035)) / 0.0007);
      const nose = Math.exp(-(x * x) / 0.00045 - ((y + 0.012) * (y + 0.012)) / 0.00075);
      const chin = Math.exp(-(x * x) / 0.0012 - ((y + 0.088) * (y + 0.088)) / 0.001);
      z += brow * 0.01 + nose * 0.025 + chin * 0.017;
    }
    if (y < -0.02) x *= 0.83;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFanCapWithVisorGeo(lowPoly = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.118, lowPoly ? 12 : 16, lowPoly ? 8 : 11, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.91;
    let y = pos.getY(i) * 0.96;
    let z = pos.getZ(i) * 1.03;
    // Extend front rim into an authentic curved baseball cap visor
    if (y < 0.024 && z > 0.03) {
      const brimFactor = (0.024 - y) / 0.045;
      z += (z - 0.03) * (1.15 + brimFactor * 0.95);
      y -= (z - 0.03) * 0.08;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFanBentArmGeo(lowPoly = false): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.175, 0.045),
    new THREE.Vector3(0, -0.275, 0.21),
  ]);
  return new THREE.TubeGeometry(curve, lowPoly ? 6 : 9, 0.047, lowPoly ? 6 : 8, false);
}

function createFanFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f3eae4';
  ctx.fillRect(0, 0, 512, 512);

  const fx = 256;
  const g = ctx.createRadialGradient(fx, 248, 36, fx, 260, 185);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.7, '#e7d8ce');
  g.addColorStop(1, '#ae998e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cheekbone & brow socket depth
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.ellipse(fx - 34, 238, 22, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(fx + 34, 238, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural eyebrows
  ctx.fillStyle = '#201814';
  ctx.beginPath();
  ctx.roundRect(fx - 54, 206, 38, 9, 4);
  ctx.roundRect(fx + 16, 206, 38, 9, 4);
  ctx.fill();

  // Expressive eyes + specular glints
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(fx + s * 33, 238, 16, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.arc(fx + s * 33, 238, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fx + s * 33 - 2, 236, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose shadow & nostrils
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.arc(fx - 8, 286, 4.5, 0, Math.PI * 2);
  ctx.arc(fx + 8, 286, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Mouth / cheering expression
  ctx.fillStyle = '#8b524d';
  ctx.beginPath();
  ctx.ellipse(fx, 330, 26, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildOctagonArena(scene: THREE.Scene, mobileMode = false): ArenaController {
  const group = new THREE.Group();
  const octagonRadius = 5.65;

  // Arena Floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(40, 48),
    new THREE.MeshStandardMaterial({ color: '#05070c', roughness: 0.88 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.64;
  floor.receiveShadow = true;
  group.add(floor);

  // Octagon Platform Base & Padded Skirt + Glowing Red/Blue Corner Apron Accent Strips
  const stageGeo = new THREE.CylinderGeometry(octagonRadius + 0.56, octagonRadius + 0.74, 0.62, 8);
  const stageMat = new THREE.MeshStandardMaterial({
    color: '#0e121a',
    roughness: 0.58,
    metalness: 0.28,
  });
  const stage = new THREE.Mesh(stageGeo, stageMat);
  stage.position.y = -0.33;
  stage.rotation.y = Math.PI / 8;
  stage.receiveShadow = true;
  group.add(stage);

  // Thin crisp LED apron ring around Octagon base
  const apronGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(octagonRadius + 0.61, octagonRadius + 0.61, 0.045, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#dc2626', side: THREE.DoubleSide })
  );
  apronGlow.position.y = -0.05;
  apronGlow.rotation.y = Math.PI / 8;
  group.add(apronGlow);

  // Crisp High-Res Octagon Mat
  const matGeo = new THREE.CylinderGeometry(octagonRadius + 0.14, octagonRadius + 0.14, 0.04, 8);
  const matMaterial = new THREE.MeshStandardMaterial({
    map: createMatTexture(),
    normalMap: getOctagonMatNormalMap(),
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.82,
    metalness: 0.02,
  });
  const matMesh = new THREE.Mesh(matGeo, matMaterial);
  matMesh.position.y = -0.02;
  matMesh.rotation.y = Math.PI / 8;
  matMesh.receiveShadow = true;
  group.add(matMesh);

  // Exact Octagon Perimeter Vertices
  const vertices: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const theta = (i / 8) * Math.PI * 2 + Math.PI / 8;
    vertices.push(
      new THREE.Vector3(Math.sin(theta) * octagonRadius, 0, Math.cos(theta) * octagonRadius)
    );
  }

  const fenceTex = createFenceTexture();
  const wallPanels: Array<{ mid: THREE.Vector3; mat: THREE.MeshStandardMaterial }> = [];

  const blackPadMat = new THREE.MeshStandardMaterial({
    map: createCornerPostTexture('#11141c', 'UFC'),
    roughness: 0.48,
  });
  const redPadMat = new THREE.MeshStandardMaterial({
    map: createCornerPostTexture('#b91c1c', 'ESPN+'),
    roughness: 0.44,
  });
  const bluePadMat = new THREE.MeshStandardMaterial({
    map: createCornerPostTexture('#1d4ed8', 'ESPN+'),
    roughness: 0.44,
  });
  const railTex = createRibbonBannerTexture('UFC   •   CHAMPIONSHIP   •   UFC', '#dc2626');
  const topRailMat = new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.4 });
  const botPadMat = new THREE.MeshStandardMaterial({ color: '#11141b', roughness: 0.5 });

  const wallHeight = 1.78;
  const xAxis = new THREE.Vector3(1, 0, 0);
  const yAxis = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < 8; i++) {
    const v1 = vertices[i];
    const v2 = vertices[(i + 1) % 8];
    const mid = v1.clone().add(v2).multiplyScalar(0.5);
    const dir = v2.clone().sub(v1);
    const len = dir.length();
    dir.normalize();

    let postMat = blackPadMat;
    if (v1.x < -3.5) postMat = redPadMat;
    else if (v1.x > 3.5) postMat = bluePadMat;

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, wallHeight + 0.18, 20),
      postMat
    );
    post.position.set(v1.x, (wallHeight + 0.08) / 2, v1.z);
    post.castShadow = true;
    group.add(post);

    // Each panel gets its own material so whichever cage panel is between camera & fighters stays transparent!
    const wallMat = new THREE.MeshStandardMaterial({
      map: fenceTex,
      transparent: true,
      opacity: mid.z > 2.2 ? 0.14 : 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      metalness: 0.45,
      roughness: 0.35,
    });
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(len, wallHeight - 0.16),
      wallMat
    );
    wall.position.set(mid.x, wallHeight / 2, mid.z);
    wall.quaternion.setFromUnitVectors(xAxis, dir);
    group.add(wall);
    wallPanels.push({ mid: mid.clone(), mat: wallMat });

    const topRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, len, 16),
      topRailMat
    );
    topRail.position.set(mid.x, wallHeight, mid.z);
    topRail.quaternion.setFromUnitVectors(yAxis, dir);
    topRail.castShadow = true;
    group.add(topRail);

    const botRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, len, 14),
      botPadMat
    );
    botRail.position.set(mid.x, 0.055, mid.z);
    botRail.quaternion.setFromUnitVectors(yAxis, dir);
    group.add(botRail);
  }

  // Red & Blue Corner Stools + Ringside Commentator Desks
  const stoolMatRed = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.45 });
  const stoolMatBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45 });
  const redStool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.48, 16), stoolMatRed);
  redStool.position.set(-5.8, -0.38, -2.5);
  group.add(redStool);
  const blueStool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.48, 16), stoolMatBlue);
  blueStool.position.set(5.8, -0.38, -2.5);
  group.add(blueStool);

  // Ringside Commentator / Press Desks & VIP Photographers around the Octagon perimeter
  const deskMat = new THREE.MeshStandardMaterial({ color: '#131823', roughness: 0.6 });
  const screenMat = new THREE.MeshBasicMaterial({ color: '#2563eb' });
  const camBodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const dx = Math.sin(a) * (octagonRadius + 1.45);
    const dz = Math.cos(a) * (octagonRadius + 1.45);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.65), deskMat);
    desk.position.set(dx, -0.28, dz);
    desk.lookAt(0, -0.28, 0);
    group.add(desk);

    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.04), screenMat);
    monitor.position.set(dx * 0.96, 0.18, dz * 0.96);
    monitor.lookAt(0, 0.5, 0);
    group.add(monitor);

    // VIP Press Camera on Tripod
    const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.36, 12), camBodyMat);
    cam.position.set(dx * 0.94 + 0.55, 0.38, dz * 0.94);
    cam.lookAt(0, 1.1, 0);
    cam.rotateX(Math.PI / 2);
    group.add(cam);
  }

  // Tiered Arena Bowl (VIP ringside + stadium rows)
  const tiersCount = mobileMode ? 4 : 5;
  for (let tier = 0; tier < tiersCount; tier++) {
    const innerR = 6.65 + tier * 1.48;
    const outerR = 8.05 + tier * 1.48;
    const bowl = new THREE.Mesh(
      new THREE.RingGeometry(innerR, outerR, 40),
      new THREE.MeshLambertMaterial({
        color: tier % 2 === 0 ? '#0d1320' : '#131b2c',
        side: THREE.DoubleSide,
      })
    );
    bowl.rotation.x = -Math.PI / 2;
    bowl.position.y = -0.52 + tier * 0.64;
    group.add(bowl);

    // Subtle warm aisle handrail light ring per tier
    const stepLight = new THREE.Mesh(
      new THREE.RingGeometry(innerR - 0.02, innerR + 0.04, 40),
      new THREE.MeshBasicMaterial({
        color: tier === 0 ? '#3b82f6' : '#f59e0b',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    stepLight.rotation.x = -Math.PI / 2;
    stepLight.position.y = -0.5 + tier * 0.64;
    group.add(stepLight);
  }

  // Entrance Walkway Tunnels (Red Left & Blue Right) behind Octagon
  for (const side of [-1, 1]) {
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.8, 1.8),
      new THREE.MeshStandardMaterial({ color: '#0b0f18', roughness: 0.7 })
    );
    arch.position.set(side * 6.5, 0.7, -7.2);
    arch.lookAt(0, 0.7, 0);
    group.add(arch);

    const glowGate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 2.3),
      new THREE.MeshBasicMaterial({ color: side === -1 ? '#b91c1c' : '#1d4ed8' })
    );
    glowGate.position.set(side * 5.9, 0.65, -6.55);
    glowGate.lookAt(0, 0.65, 0);
    group.add(glowGate);
  }

  // Overhead Truss, Stadium Spotlights & 4 Hanging Jumbotron Broadcast Screens
  const trussRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.8, 0.13, 12, 8),
    new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.8, roughness: 0.3 })
  );
  trussRing.rotation.x = Math.PI / 2;
  trussRing.position.y = 6.4;
  group.add(trussRing);

  const jumbotronTex = createRibbonBannerTexture('UFC LIVE PPV  •  MAIN EVENT', '#dc2626');
  const jumboMat = new THREE.MeshBasicMaterial({ map: jumbotronTex });
  for (let j = 0; j < 4; j++) {
    const ang = (j / 4) * Math.PI * 2;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 0.12), jumboMat);
    screen.position.set(Math.sin(ang) * 4.7, 5.2, Math.cos(ang) * 4.7);
    screen.lookAt(0, 5.2, 0);
    group.add(screen);
  }

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lx = Math.cos(a) * 4.65;
    const lz = Math.sin(a) * 4.65;
    const lampCol = i % 2 === 0 ? '#fffbeb' : i % 4 === 1 ? '#ef4444' : '#3b82f6';
    const fixture = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.25, 0.26, 14),
      new THREE.MeshBasicMaterial({ color: lampCol })
    );
    fixture.position.set(lx, 6.2, lz);
    group.add(fixture);
  }

  // Crisp Upper Arena LED Ribbon Boards
  const ribbonTex = createRibbonBannerTexture(
    'UFC CHAMPIONSHIP   •   TOP 11 FIGHTERS   •   MAIN EVENT',
    '#e11d48'
  );
  ribbonTex.wrapS = THREE.RepeatWrapping;
  ribbonTex.repeat.set(4, 1);
  const ribbon = new THREE.Mesh(
    new THREE.CylinderGeometry(17.5, 17.5, 1.35, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: ribbonTex, side: THREE.BackSide })
  );
  ribbon.position.y = 5.0;
  group.add(ribbon);

  // HIGH-FPS ARTICULATED ARENA FANS (Fast MeshLambert instancing, static seated torso/heads + throttled cheering arms!)
  const perTier = mobileMode ? 55 : 76;
  const crowdCount = perTier * tiersCount;
  const seatGeo = new THREE.BoxGeometry(0.5, 0.64, 0.11);
  const seatMat = new THREE.MeshLambertMaterial({ color: '#141a28' });
  const crowdSeats = new THREE.InstancedMesh(seatGeo, seatMat, crowdCount);

  const fanTorsoPts = [
    new THREE.Vector2(0.148, -0.26),
    new THREE.Vector2(0.168, -0.05),
    new THREE.Vector2(0.21, 0.15),
    new THREE.Vector2(0.178, 0.25),
    new THREE.Vector2(0.082, 0.295),
  ];
  const fanTorsoGeo = new THREE.LatheGeometry(fanTorsoPts, mobileMode ? 9 : 12);
  const fanTorsoMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const crowdBodies = new THREE.InstancedMesh(fanTorsoGeo, fanTorsoMat, crowdCount);

  const fanShirtGeo = new THREE.CylinderGeometry(0.088, 0.112, 0.34, 8);
  const fanShirtMat = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
  const crowdShirts = new THREE.InstancedMesh(fanShirtGeo, fanShirtMat, crowdCount);

  const fanNeckGeo = new THREE.CylinderGeometry(0.054, 0.064, 0.14, 7);
  const fanNeckMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const crowdNecks = new THREE.InstancedMesh(fanNeckGeo, fanNeckMat, crowdCount);

  const fanHeadGeo = buildFanHeadGeo(mobileMode);
  const fanHeadMat = new THREE.MeshLambertMaterial({
    map: createFanFaceTexture(),
    color: '#ffffff',
  });
  const crowdHeads = new THREE.InstancedMesh(fanHeadGeo, fanHeadMat, crowdCount);

  const fanHairGeo = new THREE.SphereGeometry(0.116, mobileMode ? 10 : 12, mobileMode ? 8 : 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const fanHairMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const crowdHairs = new THREE.InstancedMesh(fanHairGeo, fanHairMat, crowdCount);

  const fanCapGeo = buildFanCapWithVisorGeo(mobileMode);
  const fanCapMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const capCount = Math.floor(crowdCount * 0.28);
  const crowdCaps = new THREE.InstancedMesh(fanCapGeo, fanCapMat, capCount);

  const fanBeardGeo = new THREE.SphereGeometry(0.104, 8, 7, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.42);
  const fanBeardMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const beardCount = Math.floor(crowdCount * 0.35);
  const crowdBeards = new THREE.InstancedMesh(fanBeardGeo, fanBeardMat, beardCount);

  const fanShadesGeo = new THREE.BoxGeometry(0.125, 0.028, 0.024);
  const fanShadesMat = new THREE.MeshBasicMaterial({ color: '#09090b' });
  const shadesCount = Math.floor(crowdCount * 0.18);
  const crowdShades = new THREE.InstancedMesh(fanShadesGeo, fanShadesMat, shadesCount);

  const fanArmGeo = buildFanBentArmGeo(mobileMode);
  const fanArmMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const crowdArmsL = new THREE.InstancedMesh(fanArmGeo, fanArmMat, crowdCount);
  const crowdArmsR = new THREE.InstancedMesh(fanArmGeo, fanArmMat, crowdCount);

  const phoneGeo = new THREE.BoxGeometry(0.046, 0.075, 0.01);
  const phoneMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const phoneCount = Math.floor(crowdCount / 5);
  const crowdPhones = new THREE.InstancedMesh(phoneGeo, phoneMat, phoneCount);

  const jacketPalette = [
    '#111827',
    '#1e293b',
    '#334155',
    '#7f1d1d',
    '#1e3a8a',
    '#14532d',
    '#4c1d95',
    '#3f3f46',
    '#991b1b',
    '#0f766e',
    '#92400e',
    '#18181b',
  ];
  const skinPalette = ['#e4b698', '#cf9a78', '#b07854', '#724931', '#dcb08d', '#8c5a3d'];
  const hairPalette = ['#171412', '#2d1e15', '#523a28', '#8a5a32', '#0b0b0d', '#b45309', '#64748b'];

  const basePositions: Array<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    rightX: number;
    rightZ: number;
    fwdX: number;
    fwdZ: number;
    phase: number;
    cheerer: boolean;
  }> = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < crowdCount; i++) {
    const tier = Math.floor(i / perTier);
    const idxInTier = i % perTier;
    const angle = (idxInTier / perTier) * Math.PI * 2 + tier * 0.055;
    const rad = 7.05 + tier * 1.48;
    const y = -0.14 + tier * 0.64;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const cheerer = i % 2 === 0 || i % 3 === 0;
    const yaw = Math.atan2(-x, -z);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const lean = cheerer ? 0.1 : 0.03;
    const headY = y + 0.44;
    basePositions.push({ x, y, z, yaw, rightX, rightZ, fwdX, fwdZ, phase: Math.random() * Math.PI * 2, cheerer });

    const jCol =
      tier === 0 && i % 2 === 0
        ? new THREE.Color(i % 4 === 0 ? '#0f172a' : '#1e1b2e')
        : new THREE.Color(jacketPalette[i % jacketPalette.length]);
    const sCol = new THREE.Color(skinPalette[i % skinPalette.length]);
    const hCol = new THREE.Color(hairPalette[i % hairPalette.length]);

    crowdBodies.setColorAt(i, jCol);
    crowdArmsL.setColorAt(i, jCol);
    crowdArmsR.setColorAt(i, jCol);
    crowdNecks.setColorAt(i, sCol);
    crowdHeads.setColorAt(i, sCol);
    crowdHairs.setColorAt(i, hCol);
    if (i < capCount) {
      crowdCaps.setColorAt(
        i,
        new THREE.Color(i % 4 === 0 ? '#dc2626' : i % 4 === 1 ? '#1d4ed8' : i % 4 === 2 ? '#18181b' : '#ca8a04')
      );
    }
    if (i < beardCount) {
      crowdBeards.setColorAt(i, hCol);
    }
    crowdShirts.setColorAt(
      i,
      new THREE.Color(tier === 0 ? '#f8fafc' : i % 4 === 0 ? '#e2e8f0' : i % 4 === 1 ? '#dc2626' : '#1e293b')
    );

    dummy.position.set(x - fwdX * 0.22, y + 0.05, z - fwdZ * 0.22);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crowdSeats.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y, z);
    dummy.rotation.set(lean, yaw, 0);
    dummy.scale.set(1.18, 1, 0.76);
    dummy.updateMatrix();
    crowdBodies.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + fwdX * 0.04, y + 0.06, z + fwdZ * 0.04);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crowdShirts.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 0.31, z);
    dummy.rotation.set(lean * 0.5, yaw, 0);
    dummy.updateMatrix();
    crowdNecks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + fwdX * lean * 0.18, headY, z + fwdZ * lean * 0.18);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crowdHeads.setMatrixAt(i, dummy.matrix);

    dummy.scale.set(0.9, 1.12, 0.98);
    dummy.updateMatrix();
    crowdHairs.setMatrixAt(i, dummy.matrix);

    if (i < capCount) {
      dummy.position.set(x + fwdX * lean * 0.18, headY + 0.032, z + fwdZ * lean * 0.18);
      dummy.rotation.set(-0.08, yaw, 0);
      dummy.scale.set(1.03, 1.02, 1.03);
      dummy.updateMatrix();
      crowdCaps.setMatrixAt(i, dummy.matrix);
    }

    if (i < beardCount) {
      dummy.position.set(x + fwdX * lean * 0.18, headY - 0.006, z + fwdZ * lean * 0.18);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(0.93, 1.15, 1.09);
      dummy.updateMatrix();
      crowdBeards.setMatrixAt(i, dummy.matrix);
    }

    if (i < shadesCount) {
      dummy.position.set(
        x + fwdX * (lean * 0.18 + 0.118),
        headY + 0.014,
        z + fwdZ * (lean * 0.18 + 0.118)
      );
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crowdShades.setMatrixAt(i, dummy.matrix);
    }
  }
  group.add(crowdSeats);
  group.add(crowdBodies);
  group.add(crowdShirts);
  group.add(crowdNecks);
  group.add(crowdHeads);
  group.add(crowdHairs);
  group.add(crowdCaps);
  group.add(crowdBeards);
  group.add(crowdShades);
  group.add(crowdArmsL);
  group.add(crowdArmsR);
  group.add(crowdPhones);

  const crowdFill = new THREE.PointLight('#f1f5f9', mobileMode ? 95 : 85, 32, 1.05);
  crowdFill.position.set(0, 5.2, -9.8);
  group.add(crowdFill);
  if (!mobileMode) {
    const crowdFillSideL = new THREE.PointLight('#fef3c7', 42, 26, 1.15);
    crowdFillSideL.position.set(-9.5, 4.4, -4.5);
    group.add(crowdFillSideL);
    const crowdFillSideR = new THREE.PointLight('#e0f2fe', 42, 26, 1.15);
    crowdFillSideR.position.set(9.5, 4.4, -4.5);
    group.add(crowdFillSideR);
  }

  // Crisp Studio Broadcast Lighting (Sculpted Key + Eye Fill + Athlete Rim Kickers!)
  const ambient = new THREE.AmbientLight('#a9bddf', 0.65);
  group.add(ambient);

  const hemi = new THREE.HemisphereLight('#ffffff', '#1e293b', 0.8);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fffaf2', 2.95);
  keyLight.position.set(1.8, 8.8, 4.6);
  keyLight.castShadow = true;
  const shadowSize = mobileMode ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.camera.left = -5.5;
  keyLight.shadow.camera.right = 5.5;
  keyLight.shadow.camera.top = 5.5;
  keyLight.shadow.camera.bottom = -5.5;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.bias = -0.0004;
  group.add(keyLight);

  const redRim = new THREE.SpotLight('#ff4d4d', 74, 18, Math.PI / 3, 0.55, 1.25);
  redRim.position.set(-5.0, 3.8, -2.5);
  group.add(redRim);

  const blueRim = new THREE.SpotLight('#3b82f6', 74, 18, Math.PI / 3, 0.55, 1.25);
  blueRim.position.set(5.0, 3.8, -2.5);
  group.add(blueRim);

  if (!mobileMode) {
    const rimKickerL = new THREE.SpotLight('#fff7ed', 82, 16, Math.PI / 3.2, 0.45, 1.2);
    rimKickerL.position.set(-3.6, 3.6, -3.5);
    group.add(rimKickerL);

    const rimKickerR = new THREE.SpotLight('#f0f9ff', 82, 16, Math.PI / 3.2, 0.45, 1.2);
    rimKickerR.position.set(3.6, 3.6, -3.5);
    group.add(rimKickerR);
  }

  const frontFillLight = new THREE.DirectionalLight('#f8fafc', mobileMode ? 1.7 : 1.55);
  frontFillLight.position.set(0, 2.5, 6.8);
  group.add(frontFillLight);

  const flashLight = new THREE.PointLight('#ffffff', 0, 18, 1.4);
  flashLight.position.set(4, 2.5, -7);
  group.add(flashLight);
  let flashIntensity = 0;
  let lastCrowdAnim = -1;

  scene.add(group);

  return {
    group,
    octagonRadius,
    triggerCameraFlash: () => {
      const a = Math.random() * Math.PI * 2;
      flashLight.position.set(Math.cos(a) * 8.5, 1.8 + Math.random() * 2, Math.sin(a) * 8.5);
      flashIntensity = 42;
    },
    update: (time: number, crowdExcitement: number, cameraPos?: THREE.Vector3) => {
      ribbonTex.offset.x = (time * 0.025) % 1;
      if (cameraPos) {
        const camDirX = cameraPos.x;
        const camDirZ = cameraPos.z;
        const camLen = Math.hypot(camDirX, camDirZ) || 1;
        for (const p of wallPanels) {
          const wallLen = Math.hypot(p.mid.x, p.mid.z) || 1;
          const dot = (p.mid.x * camDirX + p.mid.z * camDirZ) / (wallLen * camLen);
          p.mat.opacity = dot > 0.2 ? 0.14 : 0.84;
        }
      }
      if (flashIntensity > 0.1) {
        flashIntensity *= 0.84;
        flashLight.intensity = flashIntensity;
      } else {
        flashLight.intensity = 0;
      }

      const crowdStep = mobileMode ? 0.05 : 0.033;
      if (time - lastCrowdAnim < crowdStep) return;
      lastCrowdAnim = time;

      for (let i = 0; i < crowdCount; i++) {
        const b = basePositions[i];
        const cheerWave =
          b.cheerer || crowdExcitement > 0.35
            ? Math.sin(time * (4.5 + crowdExcitement * 6) + b.phase) * 0.35
            : 0;
        const raise = b.cheerer || crowdExcitement > 0.35 ? 2.45 + cheerWave : 0.22;
        const armOffX = 0.23;
        const armY = b.y + 0.22;
        dummy.position.set(b.x - b.rightX * armOffX, armY, b.z - b.rightZ * armOffX);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(raise > 1 ? -0.45 : -0.1, b.yaw, raise);
        dummy.updateMatrix();
        crowdArmsL.setMatrixAt(i, dummy.matrix);

        dummy.position.set(b.x + b.rightX * armOffX, armY, b.z + b.rightZ * armOffX);
        dummy.rotation.set(raise > 1 ? -0.45 : -0.1, b.yaw, -raise);
        dummy.updateMatrix();
        crowdArmsR.setMatrixAt(i, dummy.matrix);

        if (i % 5 === 0) {
          const pIdx = Math.floor(i / 5);
          if (pIdx < phoneCount) {
            const visible = crowdExcitement > 0.35 && Math.sin(time * 9 + b.phase) > 0.1;
            const handFwd = raise > 1 ? 0.14 : 0.18;
            dummy.position.set(b.x - b.rightX * armOffX + b.fwdX * handFwd, armY + 0.36, b.z - b.rightZ * armOffX + b.fwdZ * handFwd);
            dummy.rotation.set(0, b.yaw, 0);
            dummy.scale.setScalar(visible ? 1.1 : 0.001);
            dummy.updateMatrix();
            crowdPhones.setMatrixAt(pIdx, dummy.matrix);
          }
        }
      }
      crowdArmsL.instanceMatrix.needsUpdate = true;
      crowdArmsR.instanceMatrix.needsUpdate = true;
      crowdPhones.instanceMatrix.needsUpdate = true;
    },
  };
}
