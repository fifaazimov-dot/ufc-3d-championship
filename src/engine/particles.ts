import * as THREE from 'three';

export type HitEffectKind = 'light' | 'heavy' | 'blocked' | 'parry' | 'signature' | 'dust' | 'cut';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  isRing?: boolean;
  isStreak?: boolean;
}

export class ImpactEffects {
  private particles: Particle[] = [];
  private scene: THREE.Scene;
  private dropGeo = new THREE.SphereGeometry(0.022, 6, 6);
  private ringGeo = new THREE.RingGeometry(0.08, 0.14, 24);
  private streakGeo = new THREE.TorusGeometry(0.36, 0.016, 6, 18, Math.PI * 0.68);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public spawnHit(pos: THREE.Vector3, kind: HitEffectKind): void {
    const count =
      kind === 'signature'
        ? 24
        : kind === 'heavy' || kind === 'cut'
          ? 16
          : kind === 'dust'
            ? 12
            : 8;
    const color =
      kind === 'parry'
        ? '#facc15'
        : kind === 'signature'
          ? '#f97316'
          : kind === 'cut'
            ? '#b91c1c'
            : kind === 'blocked'
              ? '#60a5fa'
              : kind === 'dust'
                ? '#cbd5e1'
                : '#e2e8f0';

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(this.dropGeo, mat);
      mesh.position.copy(pos);
      const speed = kind === 'heavy' || kind === 'signature' ? 4.1 : 2.3;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.8 + 0.45,
        (Math.random() - 0.5) * speed
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: 0,
        maxLife: kind === 'dust' ? 0.55 : 0.36,
        gravity: kind === 'dust' ? 1.5 : 8.5,
      });
    }

    if (kind === 'heavy' || kind === 'parry' || kind === 'signature' || kind === 'cut') {
      const ringMat = new THREE.MeshBasicMaterial({
        color:
          kind === 'parry'
            ? '#facc15'
            : kind === 'signature'
              ? '#fb7185'
              : kind === 'cut'
                ? '#ef4444'
                : '#ffffff',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(this.ringGeo, ringMat);
      ring.position.copy(pos);
      ring.lookAt(pos.x, pos.y + 0.2, pos.z + 5);
      this.scene.add(ring);
      this.particles.push({
        mesh: ring,
        vel: new THREE.Vector3(0, 0, 0),
        life: 0,
        maxLife: 0.26,
        gravity: 0,
        isRing: true,
      });
    }
  }

  /**
   * Spawns a fast kinetic arc motion streak on punches, hooks, elbows & head kicks!
   */
  public spawnStrikeTrail(pos: THREE.Vector3, isKick: boolean, isSpecial: boolean): void {
    const mat = new THREE.MeshBasicMaterial({
      color: isSpecial ? '#f59e0b' : isKick ? '#38bdf8' : '#f8fafc',
      transparent: true,
      opacity: isSpecial ? 0.72 : 0.45,
      side: THREE.DoubleSide,
    });
    const arc = new THREE.Mesh(this.streakGeo, mat);
    arc.position.copy(pos);
    arc.rotation.set(
      isKick ? 0.45 : (Math.random() - 0.5) * 0.6,
      Math.random() * Math.PI,
      (Math.random() - 0.5) * 0.8
    );
    arc.scale.setScalar(isKick ? 1.55 : isSpecial ? 1.4 : 1.0);
    this.scene.add(arc);
    this.particles.push({
      mesh: arc,
      vel: new THREE.Vector3(0, 0, 0),
      life: 0,
      maxLife: 0.16,
      gravity: 0,
      isStreak: true,
    });
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }

      if (p.isRing) {
        const s = 1 + t * 4.5;
        p.mesh.scale.set(s, s, s);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
      } else if (p.isStreak) {
        p.mesh.scale.multiplyScalar(1 + dt * 2.5);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
      } else {
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
      }
    }
  }
}
