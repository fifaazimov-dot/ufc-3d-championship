import * as THREE from 'three';
import { FighterRig } from '../three/fighterModel';
import { HitZone, MoveDefinition } from '../data/moves';

export type FighterPoseState =
  | 'walkout'
  | 'warmup'
  | 'corner_sit'
  | 'idle'
  | 'move'
  | 'block'
  | 'attack'
  | 'hit'
  | 'ground_top'
  | 'ground_bottom'
  | 'knockdown'
  | 'victory';

export interface AnimParams {
  state: FighterPoseState;
  time: number;
  moveSpeed: number;
  moveDirX: number;
  activeMove: MoveDefinition | null;
  moveProgress: number;
  hitTimer: number;
  hitZone: HitZone;
  groundedElapsed: number;
  knockdownProgress: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function snappyStrikeCurve(progress: number, windupRatio = 0.18, peakEnd = 0.54): number {
  if (progress < windupRatio) {
    return THREE.MathUtils.smoothstep(progress, 0, windupRatio) * 0.16;
  }
  if (progress < peakEnd) {
    // Explosive fast punch/elbow snap out (pow < 1 accelerates instantly to peak!)
    const u = (progress - windupRatio) / (peakEnd - windupRatio);
    return 0.16 + Math.pow(u, 0.42) * 0.84;
  }
  return 1 - THREE.MathUtils.smoothstep(progress, peakEnd, 1);
}

/**
 * Three-phase kick envelope:
 * 0..chamberEnd: fast chamber (knee tucked, thigh rising)
 * chamberEnd..snapEnd: whip snap extension & impact
 * snapEnd..1: controlled recoil back to mat
 */
function kickPhase(t: number): { lift: number; snap: number } {
  if (t < 0.28) {
    const k = THREE.MathUtils.smoothstep(t, 0, 0.28);
    return { lift: k, snap: 0 };
  }
  if (t < 0.62) {
    const s = THREE.MathUtils.smoothstep(t, 0.28, 0.52);
    return { lift: 1.0, snap: s };
  }
  const r = THREE.MathUtils.smoothstep(t, 0.62, 1.0);
  return { lift: 1 - r, snap: Math.max(0, 1 - r * 1.45) };
}

export function applyFighterAnimation(rig: FighterRig, p: AnimParams, dt: number): void {
  const mirror = rig.fighter.stance === 'southpaw' ? -1 : 1;
  const blend = Math.min(1, dt * 18);

  // Neutral wide athletic UFC guard stance (supporting feet solidly grounded!)
  let hipY = 0.85;
  let hipZ = 0;
  let hipRx = 0.08;
  let hipRy = -0.44 * mirror;
  let hipRz = 0;

  let torsoRx = 0.16;
  let torsoRy = 0.24 * mirror;
  let torsoRz = 0;

  let headRx = -0.1;
  let headRy = 0.18 * mirror;
  let headRz = 0;

  let sLRx = -0.88;
  let sLRy = 0.26 * mirror;
  let sLRz = 0.26;
  let eLRx = -1.68;

  let sRRx = -0.96;
  let sRRy = -0.24 * mirror;
  let sRRz = -0.26;
  let eRRx = -1.86;

  let hLRx = -0.36 * mirror - 0.15;
  let hLRy = 0.14;
  let hLRz = -0.18;
  let kLRx = 0.42;

  let hRRx = 0.28 * mirror - 0.12;
  let hRRy = -0.14;
  let hRRz = 0.18;
  let kRRx = 0.38;

  if (p.state === 'walkout') {
    const stride = Math.sin(p.time * 6.5) * 0.42;
    hipY = 0.89 + Math.abs(Math.sin(p.time * 6.5)) * 0.025;
    hipRy = 0;
    torsoRy = -stride * 0.28;
    torsoRx = 0.06;
    headRx = -0.04;
    headRy = Math.sin(p.time * 2.1) * 0.14;
    sLRx = -0.15 + stride * 0.7;
    eLRx = -0.45;
    sRRx = -0.15 - stride * 0.7;
    eRRx = -0.45;
    hLRx = -stride;
    kLRx = 0.18 + Math.max(0, stride) * 0.55;
    hRRx = stride;
    kRRx = 0.18 + Math.max(0, -stride) * 0.55;
  } else if (p.state === 'warmup') {
    // 10s Octagon Warmup: rhythmic bounce, shadowboxing jabs/crosses, loosening shoulders!
    const bounce = Math.abs(Math.sin(p.time * 7.2)) * 0.04;
    const cycle = p.time % 2.4;
    hipY = 0.86 + bounce;
    hipRy = -0.35 * mirror + Math.sin(p.time * 1.8) * 0.15;
    torsoRy = Math.sin(p.time * 4.2) * 0.28;
    hLRx = -0.32 * mirror - 0.12;
    kLRx = 0.44;
    hRRx = 0.24 * mirror - 0.1;
    kRRx = 0.42;

    if (cycle < 0.45) {
      const punch = Math.sin((cycle / 0.45) * Math.PI);
      sLRx = lerp(-0.88, -1.62, punch);
      eLRx = lerp(-1.68, -0.1, punch);
    } else if (cycle > 0.7 && cycle < 1.15) {
      const punch = Math.sin(((cycle - 0.7) / 0.45) * Math.PI);
      sRRx = lerp(-0.96, -1.66, punch);
      eRRx = lerp(-1.86, -0.08, punch);
    } else if (cycle > 1.5 && cycle < 2.0) {
      const loosen = Math.sin(((cycle - 1.5) / 0.5) * Math.PI);
      sLRz = 0.26 + loosen * 0.45;
      sRRz = -0.26 - loosen * 0.45;
    }
  } else if (p.state === 'corner_sit') {
    // Seated on Red/Blue Corner Stool during 30s break receiving water & towel wipe!
    const drinkHeadTilt = Math.sin(p.time * 1.4) > 0.25 ? -0.32 : -0.05;
    hipY = 0.54;
    hipRy = 0;
    hipRx = 0.05;
    torsoRx = 0.1;
    torsoRy = 0;
    headRx = drinkHeadTilt;
    headRy = Math.sin(p.time * 0.9) * 0.12;
    hLRx = -1.38;
    hLRz = -0.18;
    kLRx = 1.45;
    hRRx = -1.38;
    hRRz = 0.18;
    kRRx = 1.45;
    // Arms resting comfortably on thighs
    sLRx = -0.55;
    sLRz = 0.18;
    eLRx = -0.95;
    sRRx = -0.55;
    sRRz = -0.18;
    eRRx = -0.95;
  } else if (p.state === 'idle' || p.state === 'move') {
    const bob = Math.sin(p.time * 4.8) * 0.02;
    const guardSway = Math.cos(p.time * 2.4) * 0.055;
    const weightShift = Math.sin(p.time * 2.4) * 0.035;
    hipY += bob;
    hipZ += weightShift;
    sLRx += guardSway;
    sRRx -= guardSway;
    torsoRz += Math.sin(p.time * 2.4) * 0.03;

    if (p.state === 'move' && p.moveSpeed > 0.1) {
      const stride = Math.sin(p.time * 13) * 0.36;
      hLRx += stride;
      hRRx -= stride;
      kLRx = 0.4 + Math.max(0, -stride) * 0.5;
      kRRx = 0.4 + Math.max(0, stride) * 0.5;
      torsoRx += p.moveDirX * 0.08;
      hipY += Math.abs(Math.sin(p.time * 13)) * 0.024;
    }
  } else if (p.state === 'block') {
    hipY = 0.82;
    torsoRx = 0.24;
    headRx = 0.18;
    sLRx = -1.32;
    sLRy = 0.42;
    sLRz = 0.12;
    eLRx = -2.18;
    sRRx = -1.32;
    sRRy = -0.42;
    sRRz = -0.12;
    eRRx = -2.18;
    kLRx = 0.48;
    kRRx = 0.46;
  } else if (p.state === 'hit') {
    const snap = Math.sin(Math.min(1, p.hitTimer * 4.2) * Math.PI);
    if (p.hitZone === 'legs') {
      // Visible painful knee buckle on Calf Kick!
      hipY = 0.85 - snap * 0.18;
      hLRx = -0.75 * snap - 0.25;
      kLRx = 0.42 + snap * 0.85;
      torsoRx = 0.16 + snap * 0.34;
      headRx = 0.25 * snap;
      sLRx = -0.65;
      sRRx = -0.65;
    } else if (p.hitZone === 'body') {
      // Folds forward clutching ribs in pain
      hipY = 0.85 - snap * 0.13;
      torsoRx = 0.16 + snap * 0.52;
      headRx = 0.22 * snap;
      sLRx = -1.05;
      sRRx = -1.05;
      eLRx = -1.8;
      eRRx = -1.8;
    } else {
      // Visceral directional head whiplash & arms shock drop!
      torsoRx = -0.38 * snap;
      torsoRy = 0.28 * snap * mirror;
      headRx = -0.62 * snap;
      headRy = 0.48 * snap * mirror;
      headRz = 0.22 * snap * mirror;
      hipZ = -0.22 * snap;
      sLRx = -0.35;
      sRRx = -0.35;
      eLRx = -0.95;
      eRRx = -0.95;
    }
  } else if (p.state === 'ground_top') {
    // Ground & Pound / Top Control posture
    hipY = 0.39;
    hipZ = 0.16;
    hipRx = 0.48;
    hipRy = 0;
    torsoRx = 0.44;
    torsoRy = 0;
    hLRx = -1.12;
    hLRz = -0.24;
    kLRx = 2.02;
    hRRx = -1.12;
    hRRz = 0.24;
    kRRx = 2.02;
    const gnp = Math.sin(p.groundedElapsed * 6);
    if (p.hitTimer > 0) {
      const snap = Math.sin(Math.min(1, p.hitTimer * 5) * Math.PI);
      torsoRx -= snap * 0.24;
      headRx -= snap * 0.32;
    } else if (p.activeMove) {
      const atk = snappyStrikeCurve(p.moveProgress, 0.18, 0.54);
      if (p.activeMove.isSubmission) {
        torsoRx = lerp(0.44, 0.78, atk);
        sLRx = lerp(-1.1, -1.55, atk);
        sRRx = lerp(-1.1, -1.55, atk);
        sLRy = -0.55 * atk;
        sRRy = 0.55 * atk;
        eLRx = -1.85;
        eRRx = -1.85;
      } else if (p.activeMove.key === 'J' || p.activeMove.key === 'L') {
        torsoRy = lerp(0, -0.45, atk);
        sLRx = lerp(-1.1, -2.15, p.moveProgress < 0.3 ? 1 - atk : 0) - atk * 0.6;
        eLRx = lerp(-1.45, -0.22, atk);
        torsoRx += atk * 0.28;
      } else {
        torsoRy = lerp(0, 0.45, atk);
        sRRx = lerp(-1.1, -2.15, p.moveProgress < 0.3 ? 1 - atk : 0) - atk * 0.6;
        eRRx = lerp(-1.45, -0.22, atk);
        torsoRx += atk * 0.28;
      }
    } else {
      sLRx = -1.05 + gnp * 0.12;
      sRRx = -1.05 - gnp * 0.12;
      eLRx = -1.35;
      eRRx = -1.35;
    }
  } else if (p.state === 'ground_bottom') {
    // Realistic MMA Guard on back + visible hit recoil & bottom elbows/punches!
    hipY = 0.16;
    hipRx = -1.44;
    hipRy = 0;
    torsoRx = 0.3;
    headRx = 0.34;
    hLRx = 0.62;
    hLRz = -0.26;
    kLRx = 1.35;
    hRRx = 0.62;
    hRRz = 0.26;
    kRRx = 1.35;
    if (p.hitTimer > 0) {
      // Clear visible head/chest snap when struck on the ground!
      const snap = Math.sin(Math.min(1, p.hitTimer * 5) * Math.PI);
      headRx -= snap * 0.48;
      headRy = 0.36 * snap * mirror;
      torsoRx -= snap * 0.18;
      sLRx = -0.7;
      sRRx = -0.7;
      eLRx = -1.1;
      eRRx = -1.1;
    } else if (p.activeMove) {
      // Bottom fighter actively throws elbows/punches up at top fighter!
      const atk = snappyStrikeCurve(p.moveProgress, 0.18, 0.54);
      torsoRx += atk * 0.34;
      sRRx = lerp(-1.05, -2.05, atk);
      eRRx = lerp(-1.55, -0.2, atk);
      sLRx = lerp(-1.05, -1.75, atk * 0.7);
      eLRx = lerp(-1.55, -0.45, atk * 0.7);
    } else {
      sLRx = -1.05;
      sRRx = -1.05;
      eLRx = -1.55;
      eRRx = -1.55;
    }
  } else if (p.state === 'knockdown') {
    const k = THREE.MathUtils.smoothstep(p.knockdownProgress, 0, 1);
    hipY = lerp(0.85, 0.14, k);
    hipRx = lerp(0.08, -1.54, k);
    hipRy = lerp(-0.44 * mirror, 0.18, k);
    torsoRx = lerp(0.16, -0.05, k);
    headRx = lerp(-0.1, 0.18, k);
    sLRx = lerp(-0.88, -0.15, k);
    sLRz = lerp(0.26, 0.95, k);
    eLRx = lerp(-1.68, -0.25, k);
    sRRx = lerp(-0.96, -0.25, k);
    sRRz = lerp(-0.26, -0.95, k);
    eRRx = lerp(-1.86, -0.3, k);
    hLRx = lerp(-0.3, 0.08, k);
    kLRx = lerp(0.42, 0.16, k);
    hRRx = lerp(0.15, 0.1, k);
    kRRx = lerp(0.38, 0.18, k);
  } else if (p.state === 'victory') {
    const wave = Math.sin(p.time * 4.2) * 0.1;
    hipY = 0.91 + Math.abs(Math.sin(p.time * 3)) * 0.025;
    hipRy = 0;
    torsoRy = 0;
    headRx = -0.16;
    sLRx = -2.6 + wave;
    sLRz = 0.55;
    eLRx = -0.35;
    sRRx = -2.6 - wave;
    sRRz = -0.55;
    eRRx = -0.35;
    kLRx = 0.1;
    kRRx = 0.1;
  } else if (p.state === 'attack' && p.activeMove) {
    const m = p.activeMove;
    const t = p.moveProgress;
    const atk = snappyStrikeCurve(t, 0.18, 0.54);
    const windup = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) * 2.2);

    switch (m.animType) {
      case 'jab': {
        // Full weight transfer + chin tucked behind shoulder + rear glove glued to jaw!
        hipY = lerp(0.85, 0.81, atk);
        hipZ = atk * 0.28;
        hipRy = lerp(-0.44 * mirror, -0.58 * mirror, atk);
        hLRx = lerp(-0.36 * mirror - 0.15, -0.52 * mirror - 0.2, atk);
        kLRx = lerp(0.42, 0.58, atk);
        torsoRy = lerp(0.24 * mirror, -0.45 * mirror, atk);
        torsoRz = 0.12 * atk * mirror;
        sLRx = lerp(-0.88, -1.72, atk);
        sLRy = lerp(0.26 * mirror, -0.14 * mirror, atk);
        eLRx = lerp(-1.68, -0.06, atk);
        // Tight rear jaw defense
        sRRx = -1.25;
        eRRx = -2.1;
        break;
      }
      case 'cross': {
        // Explosive rear hip pivot, knee drive, full torso torque & lead shoulder retraction!
        hipY = lerp(0.85, 0.79, atk);
        hipZ = atk * 0.36;
        hipRy = lerp(-0.44 * mirror, 0.38 * mirror, atk);
        hRRx = lerp(0.28 * mirror - 0.12, 0.45 * mirror, atk);
        kRRx = lerp(0.38, 0.55, atk);
        torsoRy = lerp(0.24 * mirror, 0.86 * mirror, atk);
        torsoRx = lerp(0.16, 0.28, atk);
        torsoRz = -0.16 * atk * mirror;
        sRRx = lerp(-0.96, -1.75, atk);
        sRRy = lerp(-0.24 * mirror, 0.16 * mirror, atk);
        eRRx = lerp(-1.86, -0.04, atk);
        // Pull lead hand back tight to cheek
        sLRx = -1.22;
        eLRx = -2.08;
        break;
      }
      case 'left_hook': {
        // Dynamic weight shift & hip snap into crisp 90-degree jaw hook!
        hipY = lerp(0.85, 0.8, atk);
        hipZ = atk * 0.28;
        hipRy = lerp(-0.44 * mirror, -0.72 * mirror, atk);
        torsoRy = lerp(0.24 * mirror, -0.84 * mirror, atk);
        torsoRz = -0.14 * atk * mirror;
        sLRx = lerp(-0.88, -1.6, atk);
        sLRz = lerp(0.26, 1.25, windup) - atk * 0.9;
        sLRy = lerp(0.26 * mirror, -0.98 * mirror, atk);
        eLRx = -1.42;
        sRRx = -1.28;
        eRRx = -2.12;
        break;
      }
      case 'elbow': {
        // Step-in slicing Muay Thai elbow with full shoulder torque!
        hipY = lerp(0.85, 0.78, atk);
        hipZ = atk * 0.38;
        hipRy = lerp(-0.44 * mirror, 0.32 * mirror, atk);
        torsoRy = lerp(0.15, 0.88 * mirror, atk);
        torsoRx = lerp(0.16, 0.3, atk);
        sRRx = lerp(-0.96, -1.64, atk);
        sRRy = lerp(0, 1.05 * mirror, atk);
        eRRx = -2.35;
        sLRx = -1.25;
        eLRx = -2.05;
        break;
      }
      case 'calf_kick': {
        // Authentic UFC Calf Kick: supporting foot pivots & plants straight, kicking leg whips forward-across!
        const { lift, snap } = kickPhase(t);
        hipY = lerp(0.85, 0.91, lift);
        // Grounded lead leg straightens cleanly
        hLRx = lerp(-0.36 * mirror - 0.15, -0.06, lift);
        hLRz = lerp(-0.18, -0.08, lift);
        kLRx = lerp(0.42, 0.1, lift);

        // Open hip forward toward target (-0.52) so legR whips smoothly across opponent's calf!
        hipRy = lerp(-0.44 * mirror, -0.52, lift);
        torsoRy = lerp(0.24 * mirror, -0.32, snap);
        torsoRx = lerp(0.16, 0.06, lift);
        torsoRz = lerp(0, 0.14, lift); // subtle counterbalance lean away from +X kick

        // Chamber knee then whip shin forward-across directly into opponent's calf
        hRRx = lerp(0.28 * mirror - 0.12, -0.68, lift);
        hRRy = lerp(-0.14, 0.25, snap);
        hRRz = lerp(0.18, 0.24, snap);
        kRRx = lerp(0.38, 1.05, lift * (1 - snap * 0.85)) + snap * 0.12;

        // Balance guard arms
        sLRx = -1.15;
        eLRx = -1.9;
        sRRx = lerp(-0.96, -0.25, snap);
        sRRz = lerp(-0.26, -0.55, snap);
        eRRx = lerp(-1.86, -0.8, snap);
        hipZ = snap * 0.22;
        break;
      }
      case 'head_kick': {
        // Authentic UFC High Roundhouse Kick (like Jon Jones in Image 4!):
        // Supporting leg stands tall, hip opens cleanly toward target, knee chambers then snaps straight to head height!
        const { lift, snap } = kickPhase(t);
        hipY = lerp(0.85, 0.92, lift);
        // Supporting left leg planted straight under center of mass
        hLRx = lerp(-0.36 * mirror - 0.15, -0.04, lift);
        hLRz = lerp(-0.18, -0.05, lift);
        kLRx = lerp(0.42, 0.08, lift);

        // Open kicking hip (+X) forward toward opponent (-0.62) & counterbalance lean torso toward -X (+0.28)!
        hipRy = lerp(-0.44 * mirror, -0.62, lift);
        hipRz = lerp(0, 0.14, lift);
        torsoRx = lerp(0.16, -0.14, lift);
        torsoRz = lerp(0, 0.28, lift);
        torsoRy = lerp(0.24 * mirror, -0.28, snap);
        headRx = lerp(-0.1, 0.1, lift);

        // Chamber knee forward (-1.45), mild hip turn (+0.26), then whip shin cleanly to head height!
        hRRx = lerp(0.28 * mirror - 0.12, -1.45, lift);
        hRRy = lerp(-0.14, 0.32, snap);
        hRRz = lerp(0.18, 0.26, snap);
        kRRx = lift * (1 - snap) * 1.45 + 0.08;

        // Realistic balance arms: lead hand high by chin, rear arm whips down/back
        sLRx = -1.25;
        eLRx = -1.95;
        sRRx = lerp(-0.96, 0.25, snap);
        sRRz = lerp(-0.26, -0.65, snap);
        eRRx = lerp(-1.86, -0.65, snap);
        hipZ = snap * 0.24;
        break;
      }
      case 'double_leg': {
        // Authentic 3-phase Wrestling Penetration Shot (lead knee drops cleanly, trail leg pushes behind!)
        const shot = t < 0.3 ? THREE.MathUtils.smoothstep(t, 0, 0.3) : t < 0.72 ? 1.0 : 1 - THREE.MathUtils.smoothstep(t, 0.72, 1.0);
        const wrap = t < 0.28 ? 0 : t < 0.68 ? THREE.MathUtils.smoothstep(t, 0.28, 0.5) : 1 - THREE.MathUtils.smoothstep(t, 0.68, 1.0);

        hipY = lerp(0.85, 0.62, shot);
        hipZ = lerp(0, 0.56, wrap);
        hipRy = lerp(-0.44 * mirror, 0, shot);
        torsoRx = lerp(0.16, 0.56, shot);
        headRx = lerp(-0.1, -0.28, shot); // head up pressing into opponent!

        // Lead knee penetrates forward; trail leg drives behind cleanly on mat
        hLRx = lerp(-0.36, -0.98, shot);
        kLRx = lerp(0.42, 1.48, shot);
        hRRx = lerp(0.22, 0.55 - wrap * 0.65, shot);
        kRRx = lerp(0.38, 0.32 + wrap * 0.45, shot);

        // Shoot arms open then wrap tightly behind thighs
        sLRx = lerp(-0.88, -1.38, shot);
        sRRx = lerp(-0.96, -1.38, shot);
        sLRy = lerp(0.26, 0.38 - wrap * 0.85, shot);
        sRRy = lerp(-0.24, -0.38 + wrap * 0.85, shot);
        eLRx = lerp(-1.68, -0.35 - wrap * 1.1, shot);
        eRRx = lerp(-1.86, -0.35 - wrap * 1.1, shot);
        break;
      }
      case 'guillotine': {
        hipY = lerp(0.85, 0.75, atk);
        torsoRx = lerp(0.16, 0.42, atk);
        sLRx = lerp(-0.88, -1.45, atk);
        sLRy = -0.75 * atk;
        eLRx = -2.1;
        sRRx = lerp(-0.96, -1.45, atk);
        sRRy = 0.75 * atk;
        eRRx = -2.1;
        hipZ = atk * 0.3;
        break;
      }
      case 'signature': {
        const fl = snappyStrikeCurve(t, 0.18, 0.6);
        hipZ = fl * 0.55;
        if (rig.fighter.id === 'conor_mcgregor') {
          hipY = lerp(0.85, 0.79, fl);
          torsoRy = lerp(-0.2, -0.85, fl);
          sLRx = lerp(-0.88, -1.75, fl);
          eLRx = lerp(-1.68, -0.05, fl);
          sRRx = -1.1;
        } else if (rig.fighter.id === 'alex_pereira') {
          torsoRy = lerp(0.3, -0.9, fl);
          sLRx = -1.6;
          sLRy = -1.05 * fl;
          eLRx = -1.35;
        } else if (rig.fighter.id === 'khabib_nurmagomedov' || rig.fighter.id === 'khamzat_chimaev') {
          const air = Math.sin(Math.min(1, t * 1.15) * Math.PI);
          hipY = 0.85 + air * 0.36;
          torsoRx = 0.52 * fl;
          sRRx = lerp(-0.96, -2.05, fl);
          eRRx = -0.35;
        } else if (rig.fighter.id === 'shavkat_rakhmonov' || rig.fighter.id === 'charles_oliveira') {
          // High dynamic knee/kick combo
          const { lift, snap } = kickPhase(t);
          hipY = lerp(0.85, 0.94, lift);
          hLRx = lerp(-0.36, -0.05, lift);
          kLRx = lerp(0.42, 0.1, lift);
          hipRy = lerp(-0.44, 0.55, lift);
          hRRx = lerp(0.2, -1.48, lift);
          kRRx = lift * (1 - snap) * 1.35 + 0.12;
          sLRx = -1.35;
          sRRx = -1.35;
        } else {
          const s1 = Math.sin(t * Math.PI * 4);
          sLRx = -1.55 + s1 * 0.35;
          sRRx = -1.55 - s1 * 0.35;
          eLRx = -0.25;
          eRRx = -0.25;
          torsoRy = s1 * 0.6;
        }
        break;
      }
    }
  }

  // Smoothly apply all joint rotations & root offsets
  rig.hips.position.y = lerp(rig.hips.position.y, hipY, blend);
  rig.hips.position.z = lerp(rig.hips.position.z, hipZ, blend);
  rig.hips.rotation.x = lerp(rig.hips.rotation.x, hipRx, blend);
  rig.hips.rotation.y = lerp(rig.hips.rotation.y, hipRy, blend);
  rig.hips.rotation.z = lerp(rig.hips.rotation.z, hipRz, blend);

  rig.torso.rotation.x = lerp(rig.torso.rotation.x, torsoRx, blend);
  rig.torso.rotation.y = lerp(rig.torso.rotation.y, torsoRy, blend);
  rig.torso.rotation.z = lerp(rig.torso.rotation.z, torsoRz, blend);

  rig.head.rotation.x = lerp(rig.head.rotation.x, headRx, blend);
  rig.head.rotation.y = lerp(rig.head.rotation.y, headRy, blend);
  rig.head.rotation.z = lerp(rig.head.rotation.z, headRz, blend);

  rig.shoulderL.rotation.x = lerp(rig.shoulderL.rotation.x, sLRx, blend);
  rig.shoulderL.rotation.y = lerp(rig.shoulderL.rotation.y, sLRy, blend);
  rig.shoulderL.rotation.z = lerp(rig.shoulderL.rotation.z, sLRz, blend);
  rig.elbowL.rotation.x = lerp(rig.elbowL.rotation.x, eLRx, blend);

  rig.shoulderR.rotation.x = lerp(rig.shoulderR.rotation.x, sRRx, blend);
  rig.shoulderR.rotation.y = lerp(rig.shoulderR.rotation.y, sRRy, blend);
  rig.shoulderR.rotation.z = lerp(rig.shoulderR.rotation.z, sRRz, blend);
  rig.elbowR.rotation.x = lerp(rig.elbowR.rotation.x, eRRx, blend);

  rig.hipL.rotation.x = lerp(rig.hipL.rotation.x, hLRx, blend);
  rig.hipL.rotation.y = lerp(rig.hipL.rotation.y, hLRy, blend);
  rig.hipL.rotation.z = lerp(rig.hipL.rotation.z, hLRz, blend);
  rig.kneeL.rotation.x = lerp(rig.kneeL.rotation.x, kLRx, blend);

  rig.hipR.rotation.x = lerp(rig.hipR.rotation.x, hRRx, blend);
  rig.hipR.rotation.y = lerp(rig.hipR.rotation.y, hRRy, blend);
  rig.hipR.rotation.z = lerp(rig.hipR.rotation.z, hRRz, blend);
  rig.kneeR.rotation.x = lerp(rig.kneeR.rotation.x, kRRx, blend);

  if (p.state !== 'knockdown') {
    const breath = (Math.sin(p.time * 2.8) + 1) * 0.5;
    rig.torso.scale.set(1 + breath * 0.022, 1 + breath * 0.01, 1 + breath * 0.03);

    const blinkCycle = (p.time + (rig.corner === 'blue' ? 1.7 : 0)) % 3.6;
    const blinkAmt = blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;
    const squintAmt = p.hitTimer > 0 ? 0.52 : 0;
    const lidRot = 0.14 + Math.max(blinkAmt * 0.72, squintAmt);
    rig.eyelids.forEach((lid) => {
      lid.rotation.x = lidRot;
    });
  }
}
