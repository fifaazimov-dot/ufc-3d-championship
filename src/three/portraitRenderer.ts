import * as THREE from 'three';
import { FighterData, FIGHTERS } from '../data/fighters';
import { buildFighterRig } from './fighterModel';
import { buildStadiumEnvironment } from './environment';

const portraitCache = new Map<string, string>();

/**
 * Renders crisp high-res studio upper-body 3D portraits with HDRI reflections
 * directly from each fighter's sculpted 3D rig so the cards match in-game models 1-to-1!
 */
export function generateAllPortraits(rashguardEnabled: boolean): Map<string, string> {
  const keyPrefix = rashguardEnabled ? 'v13_rash_' : 'v13_pro_';
  const results = new Map<string, string>();

  const needsRender = FIGHTERS.filter((f) => !portraitCache.has(keyPrefix + f.id));
  if (needsRender.length === 0) {
    FIGHTERS.forEach((f) => results.set(f.id, portraitCache.get(keyPrefix + f.id)!));
    return results;
  }

  const width = 460;
  const height = 520;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  const envTex = buildStadiumEnvironment(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(25, width / height, 0.1, 20);
  camera.position.set(0, 1.37, 2.15);
  camera.lookAt(0, 1.27, 0);

  scene.add(new THREE.AmbientLight('#b8c7e0', 0.6));

  const keyLight = new THREE.DirectionalLight('#fff8eb', 2.4);
  keyLight.position.set(1.4, 2.8, 2.6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#94a3b8', 1.15);
  fillLight.position.set(-2.2, 1.4, 2.0);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight('#ffffff', 12, 8);
  rimLight.position.set(0, 2.1, -1.2);
  scene.add(rimLight);

  for (const fighter of needsRender) {
    const rig = buildFighterRig(fighter, 'red');
    rig.setRashguardMode(rashguardEnabled);
    rig.setSweatLevel(0.45);
    if (fighter.appearance.hasPapakha) {
      rig.setPapakhaVisible(true);
    }

    rig.hips.rotation.y = 0.08;
    rig.torso.rotation.y = 0;
    rig.head.rotation.set(0.02, -0.04, 0);
    rig.shoulderL.rotation.set(-0.92, 0.25, 0.25);
    rig.elbowL.rotation.set(-1.95, 0, -0.15);
    rig.shoulderR.rotation.set(-0.95, -0.25, -0.25);
    rig.elbowR.rotation.set(-1.95, 0, 0.15);

    rimLight.color.set(fighter.accentColor);
    scene.add(rig.root);
    renderer.render(scene, camera);

    const dataUrl = renderer.domElement.toDataURL('image/png');
    portraitCache.set(keyPrefix + fighter.id, dataUrl);
    scene.remove(rig.root);
  }

  envTex.dispose();
  renderer.dispose();
  FIGHTERS.forEach((f) => results.set(f.id, portraitCache.get(keyPrefix + f.id)!));
  return results;
}

export class LiveTurntablePreview {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;
  private currentRoot: THREE.Group | null = null;
  private animId = 0;
  private angle = 0.22;
  private destroyed = false;

  constructor(container: HTMLElement) {
    const w = container.clientWidth || 320;
    const h = container.clientHeight || 360;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(29, w / h, 0.1, 20);
    this.camera.position.set(0, 1.12, 2.68);
    this.camera.lookAt(0, 0.96, 0);

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.envTex = buildStadiumEnvironment(this.renderer);
    this.scene.environment = this.envTex;

    this.scene.add(new THREE.AmbientLight('#a5b4fc', 0.65));
    const key = new THREE.DirectionalLight('#fffaf0', 2.3);
    key.position.set(1.8, 3.2, 2.5);
    this.scene.add(key);

    const rim = new THREE.PointLight('#f59e0b', 12, 8);
    rim.position.set(-1.5, 2.2, -1.5);
    this.scene.add(rim);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.82, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: '#181c26', metalness: 0.55, roughness: 0.3 })
    );
    disc.position.y = -0.04;
    this.scene.add(disc);

    this.loop();
  }

  public setFighter(fighter: FighterData, corner: 'red' | 'blue', rashguardEnabled: boolean): void {
    if (this.currentRoot) {
      this.scene.remove(this.currentRoot);
    }
    const rig = buildFighterRig(fighter, corner);
    rig.setRashguardMode(rashguardEnabled);
    rig.setSweatLevel(0.4);
    if (fighter.appearance.hasPapakha) rig.setPapakhaVisible(true);
    this.currentRoot = rig.root;
    this.scene.add(this.currentRoot);
  }

  private loop = (): void => {
    if (this.destroyed) return;
    this.animId = requestAnimationFrame(this.loop);
    this.angle += 0.008;
    if (this.currentRoot) {
      this.currentRoot.rotation.y = Math.sin(this.angle) * 0.65;
    }
    this.renderer.render(this.scene, this.camera);
  };

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.animId);
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
