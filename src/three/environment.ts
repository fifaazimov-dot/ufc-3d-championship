import * as THREE from 'three';

/**
 * High-contrast 360° Arena Studio Environment Map via PMREMGenerator
 * creating sharp athletic specular highlights on sweat-sheened muscles, cheekbones, and gloves.
 */
export function buildStadiumEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0a0e18');

  const panelGeo = new THREE.PlaneGeometry(5.5, 2.8);
  const keyWarm = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 3.85, 3.5), side: THREE.DoubleSide });
  const coolFill = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.7, 2.4), side: THREE.DoubleSide });
  const redPanel = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.4, 0.4), side: THREE.DoubleSide });
  const bluePanel = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 0.78, 2.8), side: THREE.DoubleSide });
  const matBounce = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.72, 0.74, 0.78), side: THREE.DoubleSide });

  // Overhead Octagon lighting rig panels
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(panelGeo, i % 2 === 0 ? keyWarm : coolFill);
    p.position.set(Math.cos(a) * 9.5, 9.2, Math.sin(a) * 9.5);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  }

  // Red & Blue corner rim light bands
  const rStrip = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.6), redPanel);
  rStrip.position.set(-10.5, 3.2, -2);
  rStrip.lookAt(0, 1, 0);
  envScene.add(rStrip);

  const bStrip = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.6), bluePanel);
  bStrip.position.set(10.5, 3.2, -2);
  bStrip.lookAt(0, 1, 0);
  envScene.add(bStrip);

  // Canvas mat bounce light
  const floorBounce = new THREE.Mesh(new THREE.CircleGeometry(10, 24), matBounce);
  floorBounce.rotation.x = -Math.PI / 2;
  floorBounce.position.y = -3.2;
  envScene.add(floorBounce);

  const rt = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  return rt.texture;
}
