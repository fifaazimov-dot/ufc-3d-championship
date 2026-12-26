import * as THREE from 'three';
import { FighterData } from '../data/fighters';
import { KEYBOARD_MOVES, MoveDefinition } from '../data/moves';
import {
  buildCornerCoachRig,
  buildCornerStool,
  buildFighterRig,
  buildRefereeRig,
  CornerCoachRig,
  FighterRig,
} from '../three/fighterModel';
import { ArenaController, buildOctagonArena } from '../three/arena';
import { buildStadiumEnvironment } from '../three/environment';
import { applyFighterAnimation, FighterPoseState } from './animations';
import { HitZone } from '../data/moves';
import { ImpactEffects } from './particles';
import { sfx } from '../audio/sfx';
import {
  NetFighterSnapshot,
  NetMessage,
  NetStatePacket,
  OnlineMatchClient,
  OnlineRole,
} from '../net/onlineMatch';

export type GameMode = 'versus' | 'gauntlet' | 'training' | 'online';
export type Difficulty = 'oson' | 'ortancha' | 'qiyin';
export type CameraMode = 1 | 2 | 3 | 4;
export type GraphicsQuality = 'ultra' | 'yuqori' | 'orta';

export interface FighterMatchStats {
  strikesThrown: number;
  strikesLanded: number;
  takedowns: number;
  parries: number;
  maxCombo: number;
}

export interface FighterRuntime {
  data: FighterData;
  rig: FighterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  adrenaline: number; // 0..100
  legDamage: number; // 0..100 slows movement slightly
  state: FighterPoseState;
  isBlocking: boolean;
  blockPressedAt: number;
  activeMove: MoveDefinition | null;
  moveTimerMs: number;
  moveHitDone: number; // bitmask/count for multi-hit
  hitTimer: number;
  hitZone: HitZone;
  headHits: number;
  cutLevel: number;
  timeSinceCombat: number;
  isHealing: boolean;
  comboCount: number;
  comboResetTimer: number;
  groundedRole: 'none' | 'top' | 'bottom';
  groundedTimer: number;
  knockdownProgress: number;
  stats: FighterMatchStats;
}

export interface WalkoutBioHud {
  corner: 'red' | 'blue';
  name: string;
  nickname: string;
  rating: number;
  countryCode: string;
  heightCm: number;
  weightKg: number;
  age: number;
  totalFights: number;
  record: string;
  chantText: string;
}

export interface TaleOfTapeHud {
  eventTitle: string;
  weightClassTitle: string;
  p1: {
    id: string;
    name: string;
    nickname: string;
    age: number;
    heightCm: number;
    weightKg: number;
    reachCm: number;
    record: string;
    rating: number;
  };
  p2: {
    id: string;
    name: string;
    nickname: string;
    age: number;
    heightCm: number;
    weightKg: number;
    reachCm: number;
    record: string;
    rating: number;
  };
  countdown: number;
}

export interface FightHudSnapshot {
  round: number;
  maxRounds: number;
  clockSeconds: number;
  breakSeconds: number;
  cornerView: 'red' | 'blue';
  phase:
    | 'walkout_red'
    | 'walkout_red_warmup'
    | 'walkout_blue'
    | 'tale_of_tape'
    | 'intro'
    | 'fighting'
    | 'round_end'
    | 'ko_slowmo'
    | 'finished';
  bannerText: string;
  announcerText: string;
  walkoutBio: WalkoutBioHud | null;
  taleOfTape: TaleOfTapeHud | null;
  p1: {
    name: string;
    nickname: string;
    rating: number;
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    adrenaline: number;
    cutLevel: number;
    isHealing: boolean;
    combo: number;
    isBlocking: boolean;
    groundedRole: string;
    lastMoveKey: string;
    lastMoveLabel: string;
    stats: FighterMatchStats;
  };
  p2: {
    name: string;
    nickname: string;
    rating: number;
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    adrenaline: number;
    cutLevel: number;
    isHealing: boolean;
    combo: number;
    isBlocking: boolean;
    groundedRole: string;
    lastMoveKey: string;
    lastMoveLabel: string;
    stats: FighterMatchStats;
  };
  callouts: Array<{ id: number; text: string; color: string; sub?: string }>;
  winnerCorner: 'red' | 'blue' | 'draw' | null;
  finishMethod: string;
}

export class FightEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private envTex: THREE.Texture;
  private arena: ArenaController;
  private fx: ImpactEffects;
  private refRig: ReturnType<typeof buildRefereeRig>;
  private cornerGroup: THREE.Group;
  private redStool: THREE.Group;
  private blueStool: THREE.Group;
  private redWaterCoach: CornerCoachRig;
  private redCutman: CornerCoachRig;
  private blueWaterCoach: CornerCoachRig;
  private blueCutman: CornerCoachRig;
  private cornerView: 'red' | 'blue' = 'red';

  private p1!: FighterRuntime;
  private p2!: FighterRuntime;

  private mode: GameMode = 'versus';
  private difficulty: Difficulty = 'ortancha';
  private cameraMode: CameraMode = 1;
  private rashguardEnabled = false;
  private khabibPapakhaInFight = false;
  private graphicsZoom = 1.22;
  private qualityPreset: GraphicsQuality = 'ultra';

  private keysHeld = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchDash = false;
  private touchBlocking = false;
  private paused = false;
  private destroyed = false;
  private animFrameId = 0;
  private lastTimestamp = 0;
  private totalTime = 0;

  private round = 1;
  private maxRounds = 5;
  private clockSeconds = 45;
  private phase: FightHudSnapshot['phase'] = 'walkout_red';
  private phaseTimer = 14.0;
  private bannerText = '';
  private announcerText = '';
  private redAnnounced = false;
  private redWarmupAnnounced = false;
  private blueAnnounced = false;
  private taleAnnounced = false;
  private round1Announced = false;
  private hitStopTimer = 0;
  private cameraShake = 0;
  private crowdExcitement = 0.1;
  private timeScale = 1;
  private winnerCorner: 'red' | 'blue' | 'draw' | null = null;
  private finishMethod = '';

  private aiDecisionTimer = 0;
  private aiWantBlockTimer = 0;
  private aiStrafeDir = 1;

  private onlineRole: OnlineRole | null = null;
  private netClient: OnlineMatchClient | null = null;
  private netUnsubMessage: (() => void) | null = null;
  private netSyncTimer = 0;
  private netInputTimer = 0;
  private guestFinishNotified = false;
  private guestInput = { worldMoveX: 0, worldMoveZ: 0, dash: false, blocking: false };
  private latestNetState: NetStatePacket | null = null;
  private p1NetMoveProgress = 0;
  private p2NetMoveProgress = 0;

  private callouts: Array<{ id: number; text: string; color: string; sub?: string; ttl: number }> = [];
  private nextCalloutId = 1;
  private p1LastKey = '';
  private p1LastLabel = '';
  private p2LastKey = '';
  private p2LastLabel = '';

  private onHudUpdate: (snap: FightHudSnapshot) => void;
  private onMoveKeyVisual: (key: string) => void;
  private onFightComplete: (winner: 'red' | 'blue' | 'draw', method: string) => void;

  constructor(
    container: HTMLElement,
    p1Data: FighterData,
    p2Data: FighterData,
    opts: {
      mode: GameMode;
      difficulty: Difficulty;
      rashguardEnabled: boolean;
      khabibPapakhaInFight: boolean;
      graphicsZoom?: number;
      qualityPreset?: GraphicsQuality;
      onlineRole?: OnlineRole;
      netClient?: OnlineMatchClient | null;
      onHudUpdate: (snap: FightHudSnapshot) => void;
      onMoveKeyVisual: (key: string) => void;
      onFightComplete: (winner: 'red' | 'blue' | 'draw', method: string) => void;
    }
  ) {
    this.container = container;
    this.mode = opts.mode;
    this.difficulty = opts.difficulty;
    this.rashguardEnabled = opts.rashguardEnabled;
    this.khabibPapakhaInFight = opts.khabibPapakhaInFight;
    this.graphicsZoom = opts.graphicsZoom ?? 1.22;
    this.qualityPreset = opts.qualityPreset ?? 'ultra';
    this.onlineRole = opts.onlineRole ?? null;
    this.netClient = opts.netClient ?? null;
    this.onHudUpdate = opts.onHudUpdate;
    this.onMoveKeyVisual = opts.onMoveKeyVisual;
    this.onFightComplete = opts.onFightComplete;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04060b');

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 80);
    this.camera.position.set(0, 1.9, 5.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.applyQualityPixelRatio();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type =
      this.qualityPreset === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.envTex = buildStadiumEnvironment(this.renderer);
    this.scene.environment = this.envTex;

    this.arena = buildOctagonArena(this.scene, this.qualityPreset !== 'ultra');
    this.fx = new ImpactEffects(this.scene);

    // Referee
    this.refRig = buildRefereeRig();
    this.refRig.root.position.set(0, 0, -2.5);
    this.scene.add(this.refRig.root);

    // 3D Corner Stools & Coaches (Visible during 30s Between-Round Corner Break!)
    this.cornerGroup = new THREE.Group();
    this.cornerGroup.visible = false;

    this.redStool = buildCornerStool('red');
    this.redStool.position.set(-3.65, 0, 0);
    this.cornerGroup.add(this.redStool);

    this.blueStool = buildCornerStool('blue');
    this.blueStool.position.set(3.65, 0, 0);
    this.cornerGroup.add(this.blueStool);

    this.redWaterCoach = buildCornerCoachRig('water', 'red');
    this.redWaterCoach.root.position.set(-3.2, 0, -0.68);
    this.redWaterCoach.root.lookAt(-3.65, 0, 0);
    this.cornerGroup.add(this.redWaterCoach.root);

    this.redCutman = buildCornerCoachRig('cutman', 'red');
    this.redCutman.root.position.set(-3.15, 0, 0.65);
    this.redCutman.root.lookAt(-3.65, 0, 0);
    this.cornerGroup.add(this.redCutman.root);

    this.blueWaterCoach = buildCornerCoachRig('water', 'blue');
    this.blueWaterCoach.root.position.set(3.2, 0, -0.68);
    this.blueWaterCoach.root.lookAt(3.65, 0, 0);
    this.cornerGroup.add(this.blueWaterCoach.root);

    this.blueCutman = buildCornerCoachRig('cutman', 'blue');
    this.blueCutman.root.position.set(3.15, 0, 0.65);
    this.blueCutman.root.lookAt(3.65, 0, 0);
    this.cornerGroup.add(this.blueCutman.root);

    this.scene.add(this.cornerGroup);

    this.setupFighters(p1Data, p2Data);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    if (this.netClient) {
      this.netUnsubMessage = this.netClient.onMessage(this.handleNetMessage);
    }

    sfx.playWalkoutDrum();
    sfx.playCrowdCheer();
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private createRuntime(data: FighterData, corner: 'red' | 'blue', startX: number): FighterRuntime {
    const rig = buildFighterRig(data, corner);
    rig.setRashguardMode(this.rashguardEnabled);
    // In intro Khabib wears Papakha, during fight respects toggle
    rig.setPapakhaVisible(data.appearance.hasPapakha ? true : false);
    rig.root.position.set(startX, 0, 0);
    this.scene.add(rig.root);

    const maxHp = Math.round(920 + (data.stats.health - 85) * 18);
    const maxStamina = Math.round(145 + (data.stats.stamina - 85) * 3.0);

    return {
      data,
      rig,
      pos: new THREE.Vector3(startX, 0, 0),
      vel: new THREE.Vector3(),
      hp: maxHp,
      maxHp,
      stamina: maxStamina,
      maxStamina,
      adrenaline: 25,
      legDamage: 0,
      state: 'idle',
      isBlocking: false,
      blockPressedAt: 0,
      activeMove: null,
      moveTimerMs: 0,
      moveHitDone: 0,
      hitTimer: 0,
      hitZone: 'head',
      headHits: 0,
      cutLevel: 0,
      timeSinceCombat: 0,
      isHealing: false,
      comboCount: 0,
      comboResetTimer: 0,
      groundedRole: 'none',
      groundedTimer: 0,
      knockdownProgress: 0,
      stats: {
        strikesThrown: 0,
        strikesLanded: 0,
        takedowns: 0,
        parries: 0,
        maxCombo: 0,
      },
    };
  }

  private setupFighters(p1Data: FighterData, p2Data: FighterData): void {
    // Walkout starting positions at Red & Blue entrance gates
    this.p1 = this.createRuntime(p1Data, 'red', -4.2);
    this.p2 = this.createRuntime(p2Data, 'blue', 4.2);
    this.p1.pos.set(-4.1, 0, -3.5);
    this.p2.pos.set(4.1, 0, -3.5);
    this.p1.rig.root.position.copy(this.p1.pos);
    this.p2.rig.root.position.copy(this.p2.pos);
    this.p1.state = 'walkout';
    this.p2.state = 'idle';
    this.p1.rig.root.lookAt(-1.4, 0, 0);
    this.p2.rig.root.lookAt(1.4, 0, 0);
  }

  public skipWalkout(): void {
    if (this.onlineRole === 'guest') {
      this.netClient?.send({ type: 'guest_action', skip: true });
      return;
    }
    if (
      this.phase === 'walkout_red' ||
      this.phase === 'walkout_red_warmup' ||
      this.phase === 'walkout_blue' ||
      this.phase === 'tale_of_tape'
    ) {
      sfx.stopAnnounce();
      this.p1.pos.set(-1.45, 0, 0);
      this.p2.pos.set(1.45, 0, 0);
      this.p1.state = 'idle';
      this.p2.state = 'idle';
      this.faceEachOther();
      this.phase = 'intro';
      this.phaseTimer = 1.8;
      this.bannerText = '1 ROUND • FIGHT!';
      this.announcerText = '🎙️ BOSHLOVCHI: 1 ROUND — BOSHLANG!';
      sfx.announce('1 Round! Fight!');
      sfx.playBell(1);
      this.emitNetFx({ announceText: '1 Round! Fight!', bellCount: 1 });
    } else if (this.phase === 'round_end') {
      this.phaseTimer = 0.05;
    }
  }

  public toggleCornerView(): void {
    this.cornerView = this.cornerView === 'red' ? 'blue' : 'red';
  }

  public setRashguardMode(enabled: boolean): void {
    this.rashguardEnabled = enabled;
    this.p1.rig.setRashguardMode(enabled);
    this.p2.rig.setRashguardMode(enabled);
  }

  public setKhabibPapakhaInFight(enabled: boolean): void {
    this.khabibPapakhaInFight = enabled;
    if (this.phase === 'fighting') {
      if (this.p1.data.appearance.hasPapakha) this.p1.rig.setPapakhaVisible(enabled);
      if (this.p2.data.appearance.hasPapakha) this.p2.rig.setPapakhaVisible(enabled);
    }
  }

  private applyQualityPixelRatio(): void {
    const dpr = window.devicePixelRatio || 1;
    const pr =
      this.qualityPreset === 'ultra'
        ? Math.min(Math.max(dpr, 1.35), 2.5)
        : this.qualityPreset === 'yuqori'
          ? Math.min(dpr, 1.6)
          : Math.min(dpr, 1.15);
    this.renderer.setPixelRatio(pr);
  }

  public setGraphicsZoom(zoom: number): void {
    this.graphicsZoom = Math.max(0.85, Math.min(1.55, zoom));
  }

  public setQualityPreset(preset: GraphicsQuality): void {
    this.qualityPreset = preset;
    this.applyQualityPixelRatio();
  }

  public setTouchMoveVector(x: number, y: number, dash = false): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
    this.touchDash = dash;
  }

  public setTouchBlocking(blocking: boolean): void {
    if (blocking && !this.touchBlocking) {
      const target = this.onlineRole === 'guest' ? this.p2 : this.p1;
      target.blockPressedAt = performance.now();
    }
    this.touchBlocking = blocking;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public setPaused(val: boolean): void {
    this.paused = val;
  }

  public triggerMoveByKey(letter: string): void {
    const key = letter.toUpperCase();
    const move = KEYBOARD_MOVES[key];
    if (!move) return;
    if (this.phase !== 'fighting' || this.paused) return;
    this.onMoveKeyVisual(key);
    if (this.onlineRole === 'guest') {
      this.netClient?.send({ type: 'guest_action', key });
      return;
    }
    this.executeMove(this.p1, this.p2, move, true);
  }

  private handleResize = (): void => {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.destroyed) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) {
      e.preventDefault();
    }
    if (e.repeat) return;

    this.keysHeld.add(e.code);

    // Camera switch keys 1-4
    if (e.code === 'Digit1') this.cameraMode = 1;
    if (e.code === 'Digit2') this.cameraMode = 2;
    if (e.code === 'Digit3') this.cameraMode = 3;
    if (e.code === 'Digit4') this.cameraMode = 4;

    if (e.code === 'Space') {
      const target = this.onlineRole === 'guest' ? this.p2 : this.p1;
      target.blockPressedAt = performance.now();
    }

    // All 26 Letter keys A-Z execute UFC techniques!
    if (e.code.startsWith('Key') && e.code.length === 4) {
      const letter = e.code.slice(3).toUpperCase();
      if (KEYBOARD_MOVES[letter] && this.phase === 'fighting' && !this.paused) {
        this.onMoveKeyVisual(letter);
        if (this.onlineRole === 'guest') {
          this.netClient?.send({ type: 'guest_action', key: letter });
        } else {
          this.executeMove(this.p1, this.p2, KEYBOARD_MOVES[letter], true);
        }
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private emitNetFx(
    ev: Omit<Extract<NetMessage, { type: 'fx_event' }>, 'type'>
  ): void {
    if (this.onlineRole === 'host' && this.netClient) {
      this.netClient.send({ type: 'fx_event', ...ev });
    }
  }

  private handleNetMessage = (msg: NetMessage): void => {
    if (this.destroyed) return;
    if (this.onlineRole === 'host') {
      if (msg.type === 'guest_input') {
        if (msg.blocking && !this.guestInput.blocking) {
          this.p2.blockPressedAt = performance.now();
        }
        this.guestInput = {
          worldMoveX: msg.worldMoveX,
          worldMoveZ: msg.worldMoveZ,
          dash: msg.dash,
          blocking: msg.blocking,
        };
      } else if (msg.type === 'guest_action') {
        if (msg.skip) {
          this.skipWalkout();
        } else if (msg.key && KEYBOARD_MOVES[msg.key] && this.phase === 'fighting') {
          this.executeMove(this.p2, this.p1, KEYBOARD_MOVES[msg.key], false);
        }
      }
    } else if (this.onlineRole === 'guest') {
      if (msg.type === 'state_sync') {
        this.latestNetState = msg;
      } else if (msg.type === 'fx_event') {
        if (msg.hitKind && msg.x !== undefined && msg.y !== undefined && msg.z !== undefined) {
          this.fx.spawnHit(new THREE.Vector3(msg.x, msg.y, msg.z), msg.hitKind);
        }
        if (msg.trailPos) {
          this.fx.spawnStrikeTrail(
            new THREE.Vector3(msg.trailPos[0], msg.trailPos[1], msg.trailPos[2]),
            Boolean(msg.trailKick),
            Boolean(msg.trailSpecial)
          );
        }
        if (msg.sfxKind === 'whoosh_high') sfx.playWhoosh(1.15);
        else if (msg.sfxKind === 'whoosh_low') sfx.playWhoosh(0.85);
        else if (msg.sfxKind === 'hit_heavy') sfx.playHit(true, false);
        else if (msg.sfxKind === 'hit_light') sfx.playHit(false, false);
        else if (msg.sfxKind === 'hit_block') sfx.playHit(false, true);
        else if (msg.sfxKind === 'parry') sfx.playParry();
        else if (msg.sfxKind === 'cheer') sfx.playCrowdCheer();

        if (msg.bellCount) sfx.playBell(msg.bellCount);
        if (msg.announceText) sfx.announce(msg.announceText);
        if (msg.chantWord) sfx.playCrowdNameChant(msg.chantWord);
        if (msg.cameraFlash) this.arena.triggerCameraFlash();
        if (msg.cameraShake) this.cameraShake = Math.max(this.cameraShake, msg.cameraShake);
        if (msg.callout) {
          this.pushCallout(msg.callout.text, msg.callout.color, msg.callout.sub);
        }
      }
    }
  };

  private pushCallout(text: string, color: string, sub?: string): void {
    this.callouts.unshift({ id: this.nextCalloutId++, text, color, sub, ttl: 1.55 });
    if (this.callouts.length > 4) this.callouts.pop();
    this.emitNetFx({ callout: { text, color, sub } });
  }

  private executeMove(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    baseMove: MoveDefinition,
    isPlayer: boolean
  ): void {
    if (attacker.state === 'knockdown' || attacker.state === 'victory') return;
    if (attacker.activeMove) return;

    // Ground state handling: both fighters actively trade blows on the mat!
    let move = baseMove;
    if (attacker.groundedRole === 'bottom') {
      // O Head Kick or I Calf Kick scrambles back to feet; J/K/L/U/H/Z strike or choke from bottom!
      if (baseMove.key === 'O' || baseMove.key === 'I') {
        this.standUpBoth(attacker.data.name + ' TURIB KETDI!');
        return;
      }
    }

    const minStamina = Math.max(3, move.staminaCost * 0.45);
    if (attacker.stamina < minStamina) {
      if (isPlayer) {
        this.pushCallout('STAMINA KAM!', '#f59e0b', 'Nafas rostlang...');
      }
      return;
    }

    attacker.stamina = Math.max(0, attacker.stamina - move.staminaCost);
    attacker.isBlocking = false;
    attacker.activeMove = move;
    attacker.moveTimerMs = 0;
    attacker.moveHitDone = 0;
    attacker.timeSinceCombat = 0;
    attacker.isHealing = false;
    attacker.stats.strikesThrown++;

    if (attacker.groundedRole === 'none') {
      attacker.state = 'attack';
    }

    if (isPlayer) {
      this.p1LastKey = move.key;
      this.p1LastLabel = `${move.nameUz}`;
    } else {
      this.p2LastKey = move.key;
      this.p2LastLabel = `${move.nameUz}`;
    }

    sfx.playWhoosh(move.category === 'kick' ? 0.85 : 1.15);
    this.emitNetFx({ sfxKind: move.category === 'kick' ? 'whoosh_low' : 'whoosh_high' });

    // Physical Step-In into true glove/shin contact distance so strikes visibly connect!
    if (attacker.groundedRole === 'none') {
      const toOpp = defender.pos.clone().sub(attacker.pos);
      toOpp.y = 0;
      const dist = toOpp.length();
      const targetContact =
        move.category === 'kick' ? 1.12 : move.isTakedown ? 0.86 : 0.94;
      if (dist > targetContact && dist <= move.range + 0.45) {
        toOpp.normalize();
        const step = Math.min(dist - targetContact, move.isTakedown ? 0.72 : 0.56);
        attacker.pos.addScaledVector(toOpp, step);
        if (move.isTakedown) {
          this.fx.spawnHit(attacker.pos.clone().setY(0.06), 'dust');
        }
      }
    }
  }

  private standUpBoth(msg: string): void {
    this.p1.groundedRole = 'none';
    this.p2.groundedRole = 'none';
    this.p1.groundedTimer = 0;
    this.p2.groundedTimer = 0;
    this.p1.state = 'idle';
    this.p2.state = 'idle';
    this.p1.activeMove = null;
    this.p2.activeMove = null;
    const sep = this.p2.pos.clone().sub(this.p1.pos);
    sep.y = 0;
    if (sep.length() < 1.35) {
      const dir = sep.length() > 0.01 ? sep.normalize() : new THREE.Vector3(1, 0, 0);
      this.p1.pos.addScaledVector(dir, -0.55);
      this.p2.pos.addScaledVector(dir, 0.55);
    }
    this.pushCallout(msg, '#38bdf8');
  }

  private resolveMoveHit(attacker: FighterRuntime, defender: FighterRuntime, move: MoveDefinition): void {
    const dist = attacker.pos.distanceTo(defender.pos);
    const reachBonus = (attacker.data.appearance.heightScale - 1) * 0.65;
    const effectiveRange = move.range + reachBonus + (attacker.groundedRole === 'top' ? 0.9 : 0);

    if (dist > effectiveRange) return;

    // Evasion check if defender is executing X Slip & Rip
    if (
      defender.activeMove?.evadeFrames &&
      defender.moveTimerMs < defender.activeMove.windupMs + 140
    ) {
      this.pushCallout('SLIP EVADE!', '#38bdf8', defender.data.name);
      sfx.playWhoosh(1.4);
      return;
    }

    // Check Perfect Parry or Block
    const now = performance.now();
    const blocked = defender.isBlocking && !move.breaksGuard && !move.isTakedown && !move.isSubmission;
    const isParry =
      defender.isBlocking &&
      now - defender.blockPressedAt < 210 &&
      !move.isTakedown &&
      !move.isSubmission;

    const hitPos = defender.pos
      .clone()
      .add(
        new THREE.Vector3(
          0,
          defender.groundedRole !== 'none'
            ? 0.36
            : move.zone === 'legs'
              ? 0.45
              : move.zone === 'body'
                ? 1.05
                : 1.48,
          0
        )
      );

    if (isParry) {
      sfx.playParry();
      this.fx.spawnHit(hitPos, 'parry');
      this.emitNetFx({
        sfxKind: 'parry',
        hitKind: 'parry',
        x: hitPos.x,
        y: hitPos.y,
        z: hitPos.z,
      });
      defender.stats.parries++;
      defender.adrenaline = Math.min(100, defender.adrenaline + 18);
      attacker.hitTimer = 0.45;
      attacker.activeMove = null;
      attacker.state = 'hit';
      this.hitStopTimer = 0.06;
      this.pushCallout('PERFECT PARRY!', '#facc15', 'QARSHI ZARBA OCHILDI!');
      return;
    }

    // Calculate Damage scaled by Striking/Grappling rating
    const atkStat =
      move.category === 'grapple' ? attacker.data.stats.grappling : attacker.data.stats.striking;
    let dmg = move.damage * (0.78 + (atkStat - 80) * 0.015);
    if (move.isMultiHit) {
      dmg = dmg / move.isMultiHit;
    }

    // Supercharged Z Signature Finisher bonus!
    let isSuperZ = false;
    if (move.key === 'Z' && attacker.adrenaline >= 50) {
      isSuperZ = true;
      dmg = attacker.data.signatureMove.damage * 1.18;
      attacker.adrenaline = Math.max(0, attacker.adrenaline - 55);
    } else {
      attacker.adrenaline = Math.min(100, attacker.adrenaline + move.adrenalineGain);
    }

    if (blocked) {
      dmg *= 0.24;
      defender.stamina = Math.max(0, defender.stamina - move.staminaDrain * 0.8);
      sfx.playHit(false, true);
      this.fx.spawnHit(hitPos, 'blocked');
      this.emitNetFx({
        sfxKind: 'hit_block',
        hitKind: 'blocked',
        x: hitPos.x,
        y: hitPos.y,
        z: hitPos.z,
      });
      this.pushCallout('BLOK!', '#60a5fa', move.nameEn);
    } else {
      // Clean landed strike!
      attacker.stats.strikesLanded++;
      attacker.comboCount++;
      attacker.comboResetTimer = 1.6;
      attacker.timeSinceCombat = 0;
      defender.timeSinceCombat = 0;
      defender.isHealing = false;
      if (attacker.comboCount > attacker.stats.maxCombo) {
        attacker.stats.maxCombo = attacker.comboCount;
      }

      if (move.zone === 'legs') {
        defender.legDamage = Math.min(100, defender.legDamage + 18);
      }

      defender.stamina = Math.max(0, defender.stamina - move.staminaDrain);
      defender.adrenaline = Math.min(100, defender.adrenaline + 7);
      defender.hitZone = move.zone;

      // Sensitive facial area bleeding on repeated head strikes!
      let causedCut = false;
      if (move.zone === 'head') {
        defender.headHits++;
        if (defender.headHits >= 3) {
          const prevCut = defender.cutLevel;
          defender.cutLevel = Math.min(1, defender.cutLevel + (dmg >= 24 ? 0.26 : 0.16));
          defender.rig.setCutLevel(defender.cutLevel);
          causedCut = defender.cutLevel > 0.22;
          if (prevCut < 0.25 && defender.cutLevel >= 0.25) {
            this.pushCallout('🩸 YUZI QONADI!', '#ef4444', `${defender.data.name} nozik joyidan zarba yedi!`);
          }
        }
      }

      const isHeavy = dmg >= 22 || isSuperZ;
      sfx.playHit(isHeavy, false);
      const hitKind = causedCut ? 'cut' : isSuperZ ? 'signature' : isHeavy ? 'heavy' : 'light';
      this.fx.spawnHit(hitPos, hitKind);
      this.emitNetFx({
        sfxKind: isHeavy ? 'hit_heavy' : 'hit_light',
        hitKind,
        x: hitPos.x,
        y: hitPos.y,
        z: hitPos.z,
        cameraFlash: isHeavy,
        cameraShake: isHeavy ? (isSuperZ ? 0.18 : 0.11) : 0,
      });

      if (isHeavy) {
        this.hitStopTimer = isSuperZ ? 0.08 : 0.048;
        this.cameraShake = isSuperZ ? 0.18 : 0.11;
        this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.48);
        this.arena.triggerCameraFlash();
        if (Math.random() < 0.55) sfx.playCrowdCheer();
      }

      // Takedown transition to Ground Game
      if (move.isTakedown && defender.groundedRole === 'none') {
        const tdProb =
          0.62 + (attacker.data.stats.grappling - defender.data.stats.grappling) * 0.025;
        if (Math.random() < Math.max(0.4, Math.min(0.95, tdProb))) {
          attacker.stats.takedowns++;
          attacker.groundedRole = 'top';
          defender.groundedRole = 'bottom';
          attacker.groundedTimer = 0;
          defender.groundedTimer = 0;
          attacker.state = 'ground_top';
          defender.state = 'ground_bottom';
          const axis = defender.pos.clone().sub(attacker.pos).setY(0);
          if (axis.lengthSq() < 0.001) axis.set(1, 0, 0);
          axis.normalize();
          const mid = attacker.pos.clone().add(defender.pos).multiplyScalar(0.5);
          attacker.pos.copy(mid).addScaledVector(axis, -0.36);
          defender.pos.copy(mid).addScaledVector(axis, 0.36);
          this.cameraShake = 0.15;
          this.fx.spawnHit(mid.clone().setY(0.08), 'dust');
          this.pushCallout('TAKEDOWN!', '#f59e0b', `${attacker.data.name} parterga oldi!`);
        }
      } else {
        // Painful visceral reaction both standing AND on the ground!
        defender.hitTimer = isHeavy ? 0.38 : 0.26;
        if (defender.groundedRole === 'none') {
          defender.state = 'hit';
          defender.activeMove = null;
          const pushDir = defender.pos.clone().sub(attacker.pos);
          pushDir.y = 0;
          if (pushDir.lengthSq() > 0.001) {
            pushDir.normalize();
            defender.pos.addScaledVector(pushDir, move.knockback);
          }
        }
      }

      if (isSuperZ) {
        this.pushCallout(
          attacker.data.signatureMove.nameEn.toUpperCase(),
          '#f97316',
          attacker.data.signatureMove.nameUz
        );
      } else if (attacker.comboCount >= 3) {
        this.pushCallout(`${attacker.comboCount} HIT COMBO!`, '#fbbf24', move.nameEn);
      }
    }

    defender.hp = Math.max(0, defender.hp - dmg);

    // Training mode auto-heal below 65 HP so user can test all 26 moves freely
    if (this.mode === 'training' && defender.hp <= 65) {
      defender.hp = defender.maxHp;
      this.pushCallout('TRAINING RESET HP', '#22c55e', 'Mashg‘ulot davom etmoqda');
    }

    // Check KO / Submission Finish!
    if (defender.hp <= 0 && this.mode !== 'training') {
      const winner = attacker === this.p1 ? 'red' : 'blue';
      const method = move.isSubmission
        ? `SUBMISSION (${move.nameEn})`
        : isSuperZ
          ? `KO • ${attacker.data.signatureMove.nameEn}`
          : move.category === 'kick'
            ? `KO (${move.nameEn})`
            : `TKO (${move.nameEn})`;
      this.triggerFinish(winner, defender, method);
    }
  }

  private triggerFinish(
    winner: 'red' | 'blue' | 'draw',
    loser: FighterRuntime | null,
    method: string
  ): void {
    this.phase = 'ko_slowmo';
    this.phaseTimer = 2.4;
    this.timeScale = 0.32;
    this.winnerCorner = winner;
    this.finishMethod = method;
    this.bannerText = winner === 'draw' ? 'DRAW!' : "IT'S ALL OVER!";
    this.crowdExcitement = 1;
    sfx.playBell(3);
    sfx.playCrowdCheer();
    this.emitNetFx({ bellCount: 3, sfxKind: 'cheer' });

    if (loser) {
      loser.state = 'knockdown';
      loser.groundedRole = 'none';
      loser.activeMove = null;
      loser.knockdownProgress = 0;
    }
    const victor = winner === 'red' ? this.p1 : winner === 'blue' ? this.p2 : null;
    if (victor) {
      victor.groundedRole = 'none';
      victor.activeMove = null;
      victor.state = 'victory';
      if (victor.data.appearance.hasPapakha) {
        victor.rig.setPapakhaVisible(true);
      }
    }
  }

  private updatePlayerMovement(dt: number): void {
    if (this.p1.groundedRole !== 'none' || this.p1.activeMove || this.p1.hitTimer > 0) return;

    this.p1.isBlocking = this.keysHeld.has('Space') || this.touchBlocking;
    if (this.p1.isBlocking) {
      this.p1.state = 'block';
      return;
    }

    // Screen-projected movement from camera basis so Arrows & Mobile Touch Stick always match screen directions
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);
    camFwd.y = 0;
    camFwd.normalize();
    const camRight = new THREE.Vector3().crossVectors(camFwd, new THREE.Vector3(0, 1, 0)).normalize();

    const moveVec = new THREE.Vector3();
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) moveVec.add(camRight);
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) moveVec.sub(camRight);
    if (this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW')) moveVec.add(camFwd);
    if (this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS')) moveVec.sub(camFwd);

    if (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.12) {
      moveVec.addScaledVector(camRight, this.touchMoveX);
      moveVec.addScaledVector(camFwd, this.touchMoveY);
    }

    if (moveVec.lengthSq() > 0.001) {
      const mag = Math.min(1, moveVec.length());
      moveVec.normalize();
      const dashMult =
        this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.touchDash
          ? 1.55
          : 1.0;
      const legPenalty = 1 - (this.p1.legDamage / 100) * 0.25;
      const speed = 2.45 * mag * dashMult * legPenalty;
      this.p1.pos.addScaledVector(moveVec, speed * dt);
      this.p1.state = 'move';
      this.p1.vel.copy(moveVec).multiplyScalar(speed);
    } else {
      this.p1.state = 'idle';
      this.p1.vel.set(0, 0, 0);
    }
  }

  private updateRemoteP2Movement(dt: number): void {
    const p2 = this.p2;
    if (p2.state === 'knockdown' || p2.state === 'victory') return;
    if (p2.groundedRole !== 'none' || p2.activeMove || p2.hitTimer > 0) return;

    p2.isBlocking = this.guestInput.blocking;
    if (p2.isBlocking) {
      p2.state = 'block';
      return;
    }

    const mv = new THREE.Vector3(this.guestInput.worldMoveX, 0, this.guestInput.worldMoveZ);
    if (mv.lengthSq() > 0.015) {
      const mag = Math.min(1, mv.length());
      mv.normalize();
      const dashMult = this.guestInput.dash ? 1.55 : 1.0;
      const legPenalty = 1 - (p2.legDamage / 100) * 0.25;
      const speed = 2.45 * mag * dashMult * legPenalty;
      p2.pos.addScaledVector(mv, speed * dt);
      p2.state = 'move';
      p2.vel.copy(mv).multiplyScalar(speed);
    } else {
      p2.state = 'idle';
      p2.vel.set(0, 0, 0);
    }
  }

  private updateAI(dt: number): void {
    const ai = this.p2;
    const player = this.p1;
    if (ai.state === 'knockdown' || ai.state === 'victory') return;

    if (this.mode === 'training') {
      ai.hp = Math.min(ai.maxHp, ai.hp + dt * 4);
      if (ai.hitTimer <= 0 && !ai.activeMove && ai.groundedRole === 'none') {
        ai.state = 'idle';
      }
      return;
    }

    const diffMult = this.difficulty === 'qiyin' ? 1.28 : this.difficulty === 'ortancha' ? 1.0 : 0.65;
    const dist = ai.pos.distanceTo(player.pos);

    if (this.aiWantBlockTimer > 0) {
      this.aiWantBlockTimer -= dt;
      ai.isBlocking = true;
      if (ai.groundedRole === 'none' && !ai.activeMove) ai.state = 'block';
    } else {
      ai.isBlocking = false;
    }

    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0 && !ai.activeMove && ai.hitTimer <= 0) {
      this.aiDecisionTimer =
        (this.difficulty === 'qiyin' ? 0.22 : this.difficulty === 'ortancha' ? 0.42 : 0.72) +
        Math.random() * 0.25;

      if (Math.random() < 0.25) this.aiStrafeDir *= -1;

      // Ground AI behavior (both top AND bottom throw strikes so takedowns show active combat!)
      if (ai.groundedRole === 'top') {
        const gMoves = ['J', 'K', 'L', 'U', 'H'];
        const chosen = gMoves[Math.floor(Math.random() * gMoves.length)];
        this.executeMove(ai, player, KEYBOARD_MOVES[chosen], false);
        return;
      }
      if (ai.groundedRole === 'bottom') {
        if (Math.random() < 0.28 * diffMult) {
          this.standUpBoth(`${ai.data.name} TURIB KETDI!`);
        } else {
          const bMoves = ['J', 'K', 'L', 'U'];
          const chosen = bMoves[Math.floor(Math.random() * bMoves.length)];
          this.executeMove(ai, player, KEYBOARD_MOVES[chosen], false);
        }
        return;
      }

      // React to player attacking with occasional block
      if (player.activeMove && dist < 2.4 && Math.random() < 0.36 * diffMult) {
        this.aiWantBlockTimer = 0.42;
        return;
      }

      // Choose profile-authentic UFC move from core 9 techniques!
      if (dist < 2.35 && ai.stamina > 18) {
        const profile = ai.data.aiProfile;
        let pool: string[];
        if (ai.adrenaline >= 65 && Math.random() < 0.45) {
          pool = ['Z'];
        } else if (profile === 'grappler') {
          pool = dist < 1.95 ? ['P', 'H', 'U', 'K', 'J'] : ['J', 'K', 'P'];
        } else if (profile === 'striker') {
          pool = dist < 1.95 ? ['J', 'K', 'L', 'U'] : ['I', 'O', 'K', 'J'];
        } else if (profile === 'volume') {
          pool = ['J', 'K', 'L', 'U', 'I', 'O'];
        } else if (profile === 'pressure') {
          pool = ['K', 'L', 'P', 'H', 'U', 'O'];
        } else {
          pool = ['J', 'K', 'L', 'U', 'I', 'O', 'P'];
        }
        const key = pool[Math.floor(Math.random() * pool.length)];
        this.executeMove(ai, player, KEYBOARD_MOVES[key], false);
        return;
      }
    }

    // AI footwork
    if (ai.groundedRole === 'none' && !ai.activeMove && !ai.isBlocking && ai.hitTimer <= 0) {
      const toPlayer = player.pos.clone().sub(ai.pos);
      toPlayer.y = 0;
      const d = toPlayer.length();
      if (d > 0.01) toPlayer.normalize();
      const perp = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(this.aiStrafeDir);

      const desiredDist = ai.data.aiProfile === 'striker' ? 1.75 : 1.45;
      const move = new THREE.Vector3();
      if (d > desiredDist + 0.18) {
        move.addScaledVector(toPlayer, 1.0);
      } else if (d < desiredDist - 0.35) {
        move.addScaledVector(toPlayer, -0.75);
      }
      move.addScaledVector(perp, 0.55);

      if (move.lengthSq() > 0.05) {
        move.normalize();
        const spd = 2.0 * (1 - (ai.legDamage / 100) * 0.25);
        ai.pos.addScaledVector(move, spd * dt);
        ai.state = 'move';
        ai.vel.copy(move).multiplyScalar(spd);
      } else {
        ai.state = 'idle';
      }
    }
  }

  private updateFighterRuntime(f: FighterRuntime, opp: FighterRuntime, dt: number): void {
    // Stamina regen
    const regenRate = (f.isBlocking ? 4 : 11) * (0.85 + f.data.stats.stamina / 250);
    if (!f.activeMove && f.state !== 'knockdown') {
      f.stamina = Math.min(f.maxStamina, f.stamina + regenRate * dt);
    }

    // 5-second peaceful HP recovery when neither taking hits nor throwing attacks!
    if (this.phase === 'fighting' && f.state !== 'knockdown') {
      f.timeSinceCombat += dt;
      if (f.timeSinceCombat >= 5.0 && f.hp < f.maxHp) {
        f.hp = Math.min(f.maxHp, f.hp + 12 * dt);
        f.isHealing = true;
      } else {
        f.isHealing = false;
      }
    } else {
      f.isHealing = false;
    }

    const work = 1 - Math.min(f.hp / f.maxHp, f.stamina / f.maxStamina);
    f.rig.setSweatLevel(Math.min(1, work * 1.1 + this.round * 0.2));

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboCount = 0;
    }

    if (f.hitTimer > 0) {
      f.hitTimer -= dt;
      if (f.hitTimer <= 0 && f.groundedRole === 'none' && f.state === 'hit') {
        f.state = 'idle';
      }
    }

    if (f.state === 'knockdown') {
      f.knockdownProgress = Math.min(1, f.knockdownProgress + dt * 2.5);
    }

    if (f.groundedRole !== 'none') {
      f.groundedTimer += dt;
      if (f.groundedRole === 'top' && f.groundedTimer > 6.5) {
        this.standUpBoth('REFEREE: STAND UP!');
      }
    }

    // Active move timeline (resolve impact right at exact visual peak contact frame!)
    let moveProgress = 0;
    if (f.activeMove) {
      const m = f.activeMove;
      const totalMs = m.windupMs + m.activeMs + m.recoveryMs;
      const impactStartMs = m.windupMs + m.activeMs * 0.42;
      f.moveTimerMs += dt * 1000;
      moveProgress = Math.min(1, f.moveTimerMs / totalMs);

      const hitsTarget = m.isMultiHit ?? 1;
      if (f.moveTimerMs >= impactStartMs && f.moveHitDone < hitsTarget) {
        const hitStep = (m.activeMs * 0.58) / hitsTarget;
        const expectedHits = Math.min(
          hitsTarget,
          Math.floor((f.moveTimerMs - impactStartMs) / Math.max(1, hitStep)) + 1
        );
        while (f.moveHitDone < expectedHits) {
          f.moveHitDone++;
          if (f.moveHitDone === 1) {
            const trailPos = f.pos
              .clone()
              .lerp(opp.pos, 0.55)
              .add(new THREE.Vector3(0, m.zone === 'legs' ? 0.5 : 1.32, 0));
            this.fx.spawnStrikeTrail(trailPos, m.category === 'kick', m.key === 'Z');
            this.emitNetFx({
              trailPos: [trailPos.x, trailPos.y, trailPos.z],
              trailKick: m.category === 'kick',
              trailSpecial: m.key === 'Z',
            });
          }
          this.resolveMoveHit(f, opp, m);
        }
      }

      if (f.moveTimerMs >= totalMs) {
        f.activeMove = null;
        f.moveTimerMs = 0;
        f.state =
          f.groundedRole === 'top'
            ? 'ground_top'
            : f.groundedRole === 'bottom'
              ? 'ground_bottom'
              : 'idle';
      }
    }

    applyFighterAnimation(
      f.rig,
      {
        state: f.state,
        time: this.totalTime,
        moveSpeed: f.vel.length(),
        moveDirX: 1,
        activeMove: f.activeMove,
        moveProgress,
        hitTimer: f.hitTimer,
        hitZone: f.hitZone,
        groundedElapsed: f.groundedTimer,
        knockdownProgress: f.knockdownProgress,
      },
      dt
    );
  }

  private constrainToOctagonAndSeparate(): void {
    const minDist = this.p1.groundedRole === 'none' ? 0.86 : 0.68;
    const diff = this.p2.pos.clone().sub(this.p1.pos);
    diff.y = 0;
    const d = diff.length();
    if (d < minDist && d > 0.001) {
      const push = diff.normalize().multiplyScalar((minDist - d) * 0.5);
      this.p1.pos.sub(push);
      this.p2.pos.add(push);
    }

    const maxR = this.arena.octagonRadius - 0.65;
    for (const f of [this.p1, this.p2]) {
      const r = Math.hypot(f.pos.x, f.pos.z);
      if (r > maxR) {
        f.pos.x = (f.pos.x / r) * maxR;
        f.pos.z = (f.pos.z / r) * maxR;
      }
      f.rig.root.position.copy(f.pos);
    }
  }

  private faceEachOther(): void {
    if (
      this.phase === 'walkout_red' ||
      this.phase === 'walkout_red_warmup' ||
      this.phase === 'walkout_blue' ||
      this.phase === 'tale_of_tape' ||
      this.phase === 'round_end'
    )
      return;
    if (this.p1.state !== 'knockdown' && this.p1.state !== 'victory') {
      this.p1.rig.root.lookAt(this.p2.pos.x, 0, this.p2.pos.z);
    }
    if (this.p2.state !== 'knockdown' && this.p2.state !== 'victory') {
      this.p2.rig.root.lookAt(this.p1.pos.x, 0, this.p1.pos.z);
    }
  }

  private updateReferee(dt: number): void {
    const mid = this.p1.pos.clone().add(this.p2.pos).multiplyScalar(0.5);
    const axis = this.p2.pos.clone().sub(this.p1.pos);
    axis.y = 0;
    if (axis.lengthSq() < 0.001) axis.set(1, 0, 0);
    axis.normalize();
    const side = new THREE.Vector3(-axis.z, 0, axis.x);

    // Stay on the far/back side of the fight line like Images 3-6!
    const distBack = this.phase === 'ko_slowmo' || this.phase === 'finished' ? 1.05 : 2.25;
    const target = mid.clone().addScaledVector(side, -distBack);
    const maxR = this.arena.octagonRadius - 0.9;
    const r = Math.hypot(target.x, target.z);
    if (r > maxR) target.multiplyScalar(maxR / r);

    this.refRig.root.position.lerp(target, Math.min(1, dt * 4));
    this.refRig.root.lookAt(mid.x, 0, mid.z);

    if (this.phase === 'ko_slowmo' || this.phase === 'finished') {
      // Wave arms to stop the fight!
      const wave = Math.sin(this.totalTime * 12) * 0.65;
      this.refRig.armL.rotation.set(-1.7, 0, wave - 0.4);
      this.refRig.armR.rotation.set(-1.7, 0, -wave + 0.4);
    } else {
      this.refRig.armL.rotation.set(-0.35, 0, 0.15);
      this.refRig.armR.rotation.set(-0.35, 0, -0.15);
    }
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'round_end') {
      // Cinematic close-up of Fighter on Stool + Coaches giving Water & Wiping Facial Cuts!
      const fPos = this.cornerView === 'red' ? this.p1.pos : this.p2.pos;
      const offset =
        this.cornerView === 'red'
          ? new THREE.Vector3(1.55, 1.32, 1.65)
          : new THREE.Vector3(-1.55, 1.32, 1.65);
      const targetPos = fPos.clone().add(offset);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 4));
      this.camera.lookAt(fPos.x, 1.02, fPos.z);
      return;
    }

    if (this.phase === 'walkout_red') {
      const targetPos = this.p1.pos.clone().add(new THREE.Vector3(1.8, 1.65, 3.2));
      this.camera.position.lerp(targetPos, Math.min(1, dt * 4));
      this.camera.lookAt(this.p1.pos.x, 1.25, this.p1.pos.z);
      return;
    }
    if (this.phase === 'walkout_red_warmup') {
      // Orbit around Fighter 1 shadowing & warming up inside the Octagon!
      const a = this.totalTime * 0.55;
      const targetPos = this.p1.pos.clone().add(new THREE.Vector3(Math.cos(a) * 2.8, 1.48, Math.sin(a) * 2.8));
      this.camera.position.lerp(targetPos, Math.min(1, dt * 4));
      this.camera.lookAt(this.p1.pos.x, 1.15, this.p1.pos.z);
      return;
    }
    if (this.phase === 'walkout_blue') {
      const targetPos = this.p2.pos.clone().add(new THREE.Vector3(-1.8, 1.65, 3.2));
      this.camera.position.lerp(targetPos, Math.min(1, dt * 4));
      this.camera.lookAt(this.p2.pos.x, 1.25, this.p2.pos.z);
      return;
    }
    if (this.phase === 'tale_of_tape') {
      this.camera.position.lerp(new THREE.Vector3(0, 1.55, 4.4), Math.min(1, dt * 4));
      this.camera.lookAt(0, 1.15, 0);
      return;
    }

    const mid = this.p1.pos.clone().add(this.p2.pos).multiplyScalar(0.5);
    const sep = this.p1.pos.distanceTo(this.p2.pos);
    const axis = this.p2.pos.clone().sub(this.p1.pos);
    axis.y = 0;
    if (axis.lengthSq() < 0.001) axis.set(1, 0, 0);
    axis.normalize();
    const side = new THREE.Vector3(-axis.z, 0, axis.x);
    if (side.z < 0) side.negate();

    const targetPos = new THREE.Vector3();
    const lookTarget = mid.clone().add(
      new THREE.Vector3(0, this.p1.groundedRole !== 'none' ? 0.45 : 1.08, 0)
    );
    // Hero Zoom multiplier (larger on screen!) + automatic portrait mobile framing safety
    const aspectPad =
      this.camera.aspect < 0.9 ? 1.0 + (0.9 - Math.max(0.42, this.camera.aspect)) * 0.72 : 1.0;
    const zoomScale = aspectPad / this.graphicsZoom;

    if (this.cameraMode === 1) {
      if (this.p1.groundedRole !== 'none') {
        targetPos.copy(mid).addScaledVector(side, 2.5 * zoomScale);
        targetPos.y = 1.18;
      } else {
        const dist = (3.15 + sep * 0.44) * zoomScale;
        targetPos.copy(mid).addScaledVector(side, dist);
        targetPos.y = 1.48 + sep * 0.1;
      }
    } else if (this.cameraMode === 2) {
      // Close Action Pocket Cam
      const dist = (2.45 + sep * 0.36) * zoomScale;
      targetPos.copy(mid).addScaledVector(side, dist);
      targetPos.y = 1.38;
    } else if (this.cameraMode === 3) {
      // Side Through-The-Cage Cam (Images 3-6 angle!)
      targetPos.set(mid.x, 1.42, 5.45 * zoomScale);
      lookTarget.set(mid.x, 1.04, mid.z);
    } else {
      // Cinematic Low Orbit Cam
      const a = this.totalTime * 0.32;
      const orbR = 3.85 * zoomScale;
      targetPos.set(mid.x + Math.cos(a) * orbR, 1.78, mid.z + Math.sin(a) * orbR);
    }

    if (this.phase === 'ko_slowmo') {
      targetPos.lerp(lookTarget, 0.28);
      targetPos.y = Math.max(1.1, targetPos.y - 0.35);
    }

    if (this.cameraShake > 0.001) {
      targetPos.x += (Math.random() - 0.5) * this.cameraShake;
      targetPos.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= 0.85;
    }

    this.camera.position.lerp(targetPos, Math.min(1, dt * 6));
    this.camera.lookAt(lookTarget);
  }

  private emitHudSnapshot(): void {
    let walkoutBio: WalkoutBioHud | null = null;
    if (this.phase === 'walkout_red') {
      const f = this.p1.data;
      walkoutBio = {
        corner: 'red',
        name: f.name,
        nickname: f.nickname,
        rating: f.rating,
        countryCode: f.countryCode,
        heightCm: f.bio.heightCm,
        weightKg: f.bio.weightKg,
        age: f.bio.age,
        totalFights: f.bio.totalFights,
        record: f.record,
        chantText: `${f.chantWord}! ${f.chantWord}! ${f.chantWord}!`,
      };
    } else if (this.phase === 'walkout_blue') {
      const f = this.p2.data;
      walkoutBio = {
        corner: 'blue',
        name: f.name,
        nickname: f.nickname,
        rating: f.rating,
        countryCode: f.countryCode,
        heightCm: f.bio.heightCm,
        weightKg: f.bio.weightKg,
        age: f.bio.age,
        totalFights: f.bio.totalFights,
        record: f.record,
        chantText: `${f.chantWord}! ${f.chantWord}! ${f.chantWord}!`,
      };
    }

    let taleOfTape: TaleOfTapeHud | null = null;
    if (this.phase === 'tale_of_tape') {
      taleOfTape = {
        eventTitle: 'UFC 329',
        weightClassTitle: `${this.p1.data.weightClass} CHAMPIONSHIP`,
        p1: {
          id: this.p1.data.id,
          name: this.p1.data.name,
          nickname: this.p1.data.nickname,
          age: this.p1.data.bio.age,
          heightCm: this.p1.data.bio.heightCm,
          weightKg: this.p1.data.bio.weightKg,
          reachCm: this.p1.data.bio.reachCm,
          record: this.p1.data.record,
          rating: this.p1.data.rating,
        },
        p2: {
          id: this.p2.data.id,
          name: this.p2.data.name,
          nickname: this.p2.data.nickname,
          age: this.p2.data.bio.age,
          heightCm: this.p2.data.bio.heightCm,
          weightKg: this.p2.data.bio.weightKg,
          reachCm: this.p2.data.bio.reachCm,
          record: this.p2.data.record,
          rating: this.p2.data.rating,
        },
        countdown: Math.max(0, Math.ceil(this.phaseTimer)),
      };
    }

    this.onHudUpdate({
      round: this.round,
      maxRounds: this.maxRounds,
      clockSeconds: Math.max(0, Math.ceil(this.clockSeconds)),
      breakSeconds: this.phase === 'round_end' ? Math.max(0, Math.ceil(this.phaseTimer)) : 0,
      cornerView: this.cornerView,
      phase: this.phase,
      bannerText: this.bannerText,
      announcerText: this.announcerText,
      walkoutBio,
      taleOfTape,
      p1: {
        name: this.p1.data.name,
        nickname: this.p1.data.nickname,
        rating: this.p1.data.rating,
        hp: Math.ceil(this.p1.hp),
        maxHp: this.p1.maxHp,
        stamina: Math.round(this.p1.stamina),
        maxStamina: this.p1.maxStamina,
        adrenaline: Math.round(this.p1.adrenaline),
        cutLevel: this.p1.cutLevel,
        isHealing: this.p1.isHealing,
        combo: this.p1.comboCount,
        isBlocking: this.p1.isBlocking,
        groundedRole: this.p1.groundedRole,
        lastMoveKey: this.p1LastKey,
        lastMoveLabel: this.p1LastLabel,
        stats: { ...this.p1.stats },
      },
      p2: {
        name: this.p2.data.name,
        nickname: this.p2.data.nickname,
        rating: this.p2.data.rating,
        hp: Math.ceil(this.p2.hp),
        maxHp: this.p2.maxHp,
        stamina: Math.round(this.p2.stamina),
        maxStamina: this.p2.maxStamina,
        adrenaline: Math.round(this.p2.adrenaline),
        cutLevel: this.p2.cutLevel,
        isHealing: this.p2.isHealing,
        combo: this.p2.comboCount,
        isBlocking: this.p2.isBlocking,
        groundedRole: this.p2.groundedRole,
        lastMoveKey: this.p2LastKey,
        lastMoveLabel: this.p2LastLabel,
        stats: { ...this.p2.stats },
      },
      callouts: this.callouts.map(({ id, text, color, sub }) => ({ id, text, color, sub })),
      winnerCorner: this.winnerCorner,
      finishMethod: this.finishMethod,
    });
  }

  private snapshotNetFighter(f: FighterRuntime, lastKey: string, lastLabel: string): NetFighterSnapshot {
    let moveProgress = 0;
    if (f.activeMove) {
      const m = f.activeMove;
      const totalMs = m.windupMs + m.activeMs + m.recoveryMs;
      moveProgress = Math.min(1, f.moveTimerMs / Math.max(1, totalMs));
    }
    return {
      x: Number(f.pos.x.toFixed(3)),
      z: Number(f.pos.z.toFixed(3)),
      ry: Number(f.rig.root.rotation.y.toFixed(3)),
      hp: Math.round(f.hp),
      maxHp: f.maxHp,
      stamina: Math.round(f.stamina),
      maxStamina: f.maxStamina,
      adrenaline: Math.round(f.adrenaline),
      cutLevel: Number(f.cutLevel.toFixed(2)),
      isHealing: f.isHealing,
      comboCount: f.comboCount,
      isBlocking: f.isBlocking,
      groundedRole: f.groundedRole,
      groundedTimer: Number(f.groundedTimer.toFixed(2)),
      knockdownProgress: Number(f.knockdownProgress.toFixed(2)),
      state: f.state,
      activeMoveKey: f.activeMove ? f.activeMove.key : null,
      moveProgress: Number(moveProgress.toFixed(3)),
      hitTimer: Number(f.hitTimer.toFixed(3)),
      hitZone: f.hitZone,
      lastKey,
      lastLabel,
      stats: { ...f.stats },
    };
  }

  private broadcastNetState(): void {
    if (this.onlineRole !== 'host' || !this.netClient || !this.netClient.isConnected()) return;
    this.netClient.send({
      type: 'state_sync',
      phase: this.phase,
      phaseTimer: Number(this.phaseTimer.toFixed(2)),
      round: this.round,
      clockSeconds: Number(this.clockSeconds.toFixed(2)),
      bannerText: this.bannerText,
      announcerText: this.announcerText,
      cornerView: this.cornerView,
      crowdExcitement: Number(this.crowdExcitement.toFixed(2)),
      winnerCorner: this.winnerCorner,
      finishMethod: this.finishMethod,
      p1: this.snapshotNetFighter(this.p1, this.p1LastKey, this.p1LastLabel),
      p2: this.snapshotNetFighter(this.p2, this.p2LastKey, this.p2LastLabel),
    });
  }

  private sendGuestInputState(): void {
    if (this.onlineRole !== 'guest' || !this.netClient || !this.netClient.isConnected()) return;
    const blocking = this.keysHeld.has('Space') || this.touchBlocking;
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);
    camFwd.y = 0;
    camFwd.normalize();
    const camRight = new THREE.Vector3().crossVectors(camFwd, new THREE.Vector3(0, 1, 0)).normalize();

    const mv = new THREE.Vector3();
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) mv.add(camRight);
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) mv.sub(camRight);
    if (this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW')) mv.add(camFwd);
    if (this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS')) mv.sub(camFwd);
    if (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.12) {
      mv.addScaledVector(camRight, this.touchMoveX);
      mv.addScaledVector(camFwd, this.touchMoveY);
    }
    if (mv.lengthSq() > 1) mv.normalize();

    const dash =
      this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.touchDash;

    this.netClient.send({
      type: 'guest_input',
      worldMoveX: Number(mv.x.toFixed(3)),
      worldMoveZ: Number(mv.z.toFixed(3)),
      dash,
      blocking,
    });
  }

  private applyNetSnapshotToFighter(f: FighterRuntime, s: NetFighterSnapshot, dt: number): void {
    const target = new THREE.Vector3(s.x, 0, s.z);
    f.pos.lerp(target, Math.min(1, dt * 18));
    f.rig.root.position.copy(f.pos);
    f.hp = s.hp;
    f.maxHp = s.maxHp;
    f.stamina = s.stamina;
    f.maxStamina = s.maxStamina;
    f.adrenaline = s.adrenaline;
    f.cutLevel = s.cutLevel;
    f.isHealing = s.isHealing;
    f.comboCount = s.comboCount;
    f.isBlocking = s.isBlocking;
    f.groundedRole = s.groundedRole;
    f.groundedTimer = s.groundedTimer;
    f.knockdownProgress = s.knockdownProgress;
    f.state = s.state;
    f.hitTimer = s.hitTimer;
    f.hitZone = s.hitZone;
    f.activeMove = s.activeMoveKey ? KEYBOARD_MOVES[s.activeMoveKey] ?? null : null;
    f.stats = { ...s.stats };
    f.rig.setCutLevel(s.cutLevel);
    const work = 1 - Math.min(f.hp / f.maxHp, f.stamina / f.maxStamina);
    f.rig.setSweatLevel(Math.min(1, work * 1.1 + this.round * 0.2));
  }

  private stepGuestClient(rawDt: number, dt: number): void {
    this.netInputTimer += rawDt;
    if (this.netInputTimer >= 0.035) {
      this.netInputTimer = 0;
      this.sendGuestInputState();
    }

    const snap = this.latestNetState;
    if (snap) {
      this.phase = snap.phase;
      this.phaseTimer = snap.phaseTimer;
      this.round = snap.round;
      this.clockSeconds = snap.clockSeconds;
      this.bannerText = snap.bannerText;
      this.announcerText = snap.announcerText;
      this.crowdExcitement = snap.crowdExcitement;
      this.winnerCorner = snap.winnerCorner;
      this.finishMethod = snap.finishMethod;
      this.p1LastKey = snap.p1.lastKey;
      this.p1LastLabel = snap.p1.lastLabel;
      this.p2LastKey = snap.p2.lastKey;
      this.p2LastLabel = snap.p2.lastLabel;
      this.p1NetMoveProgress = snap.p1.moveProgress;
      this.p2NetMoveProgress = snap.p2.moveProgress;

      this.applyNetSnapshotToFighter(this.p1, snap.p1, rawDt);
      this.applyNetSnapshotToFighter(this.p2, snap.p2, rawDt);

      this.cornerGroup.visible = this.phase === 'round_end';
      if (this.phase === 'fighting' && !this.khabibPapakhaInFight) {
        if (this.p1.data.appearance.hasPapakha) this.p1.rig.setPapakhaVisible(false);
        if (this.p2.data.appearance.hasPapakha) this.p2.rig.setPapakhaVisible(false);
      } else if (this.phase === 'finished' && this.winnerCorner) {
        const victor =
          this.winnerCorner === 'red' ? this.p1 : this.winnerCorner === 'blue' ? this.p2 : null;
        if (victor?.data.appearance.hasPapakha) victor.rig.setPapakhaVisible(true);
        if (!this.guestFinishNotified) {
          this.guestFinishNotified = true;
          this.onFightComplete(this.winnerCorner, this.finishMethod);
        }
      }
    }

    if (this.phase === 'round_end') {
      const waterCycle = Math.sin(this.totalTime * 1.4);
      this.redWaterCoach.armR.rotation.set(-1.35 + waterCycle * 0.25, 0.2, 0);
      this.blueWaterCoach.armR.rotation.set(-1.35 + waterCycle * 0.25, -0.2, 0);
      const wipeSwing = Math.sin(this.totalTime * 6.5) * 0.25;
      this.redCutman.armR.rotation.set(-1.35, -0.15 + wipeSwing, 0);
      this.blueCutman.armR.rotation.set(-1.35, 0.15 - wipeSwing, 0);
    }

    this.faceEachOther();
    if (this.phase === 'walkout_red' || this.phase === 'walkout_red_warmup') {
      this.p1.rig.root.lookAt(1.45, 0, 0);
    }
    if (this.phase === 'walkout_blue') {
      this.p1.rig.root.lookAt(this.p2.pos.x, 0, this.p2.pos.z);
      this.p2.rig.root.lookAt(1.45, 0, 0);
    }
    if (this.phase === 'round_end') {
      this.p1.rig.root.lookAt(0, 0, 0);
      this.p2.rig.root.lookAt(0, 0, 0);
    }

    applyFighterAnimation(
      this.p1.rig,
      {
        state: this.p1.state,
        time: this.totalTime,
        moveSpeed: this.p1.state === 'move' ? 2.2 : 0,
        moveDirX: 1,
        activeMove: this.p1.activeMove,
        moveProgress: this.p1NetMoveProgress,
        hitTimer: this.p1.hitTimer,
        hitZone: this.p1.hitZone,
        groundedElapsed: this.p1.groundedTimer,
        knockdownProgress: this.p1.knockdownProgress,
      },
      dt
    );
    applyFighterAnimation(
      this.p2.rig,
      {
        state: this.p2.state,
        time: this.totalTime,
        moveSpeed: this.p2.state === 'move' ? 2.2 : 0,
        moveDirX: 1,
        activeMove: this.p2.activeMove,
        moveProgress: this.p2NetMoveProgress,
        hitTimer: this.p2.hitTimer,
        hitZone: this.p2.hitZone,
        groundedElapsed: this.p2.groundedTimer,
        knockdownProgress: this.p2.knockdownProgress,
      },
      dt
    );

    this.updateReferee(dt);
    this.arena.update(this.totalTime, this.crowdExcitement, this.camera.position);
    this.fx.update(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;
    this.animFrameId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;

    if (this.onlineRole === 'guest') {
      const gDt = rawDt * (this.phase === 'ko_slowmo' ? 0.32 : 1);
      this.totalTime += gDt;
      this.crowdExcitement = Math.max(0.08, this.crowdExcitement - gDt * 0.18);
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        this.callouts[i].ttl -= rawDt;
        if (this.callouts[i].ttl <= 0) this.callouts.splice(i, 1);
      }
      this.stepGuestClient(rawDt, gDt);
      return;
    }
    if (this.paused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    const dt = rawDt * this.timeScale;
    this.totalTime += dt;
    this.crowdExcitement = Math.max(0.08, this.crowdExcitement - dt * 0.18);

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].ttl -= rawDt;
      if (this.callouts[i].ttl <= 0) this.callouts.splice(i, 1);
    }

    // Choreographed 1-Minute Entrance:
    // 1. Red Announced & Walk In -> 2. Red 10s Warmup -> 3. Blue Announced & 10s Walk In -> 4. UFC 329 Tale of the Tape -> 5. 1 ROUND FIGHT!
    if (this.phase === 'walkout_red') {
      if (!this.redAnnounced) {
        this.redAnnounced = true;
        this.crowdExcitement = 0.85;
        this.announcerText = `🎙️ HAKAM / BOSHLOVCHI: QIZIL BURCHAKDAN — ${this.p1.data.name}!`;
        this.bannerText = '';
        sfx.announce(
          `Ladies and gentlemen! Entering the Octagon first, from the red corner... ${this.p1.data.name}!`
        );
        sfx.playCrowdNameChant(this.p1.data.chantWord);
        this.emitNetFx({
          announceText: `Ladies and gentlemen! Entering the Octagon first, from the red corner... ${this.p1.data.name}!`,
          chantWord: this.p1.data.chantWord,
        });
      }
      const target = new THREE.Vector3(-1.45, 0, 0);
      this.p1.pos.lerp(target, Math.min(1, rawDt * 0.25));
      this.p1.rig.root.lookAt(target.x, 0, target.z);
      this.p1.state = this.p1.pos.distanceTo(target) > 0.2 ? 'walkout' : 'warmup';
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        this.p1.pos.copy(target);
        this.p1.state = 'warmup';
        this.phase = 'walkout_red_warmup';
        this.phaseTimer = 10.0; // Exact 10 seconds warmup showcase!
      }
    } else if (this.phase === 'walkout_red_warmup') {
      if (!this.redWarmupAnnounced) {
        this.redWarmupAnnounced = true;
        this.announcerText = `🥊 ${this.p1.data.name} OKTAGONDA MASHQ QILMOQDA (${Math.ceil(this.phaseTimer)}s)`;
      } else {
        this.announcerText = `🥊 ${this.p1.data.name} RAQIBINI KUTIB MASHQ QILMOQDA (${Math.max(1, Math.ceil(this.phaseTimer))}s)`;
      }
      this.p1.state = 'warmup';
      this.p1.rig.root.lookAt(1.45, 0, 0);
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        this.phase = 'walkout_blue';
        this.phaseTimer = 10.0; // Exact 10 seconds showing second fighter walking in!
        sfx.playWalkoutDrum();
      }
    } else if (this.phase === 'walkout_blue') {
      if (!this.blueAnnounced) {
        this.blueAnnounced = true;
        this.crowdExcitement = 0.88;
        this.announcerText = `🎙️ HAKAM / BOSHLOVCHI: KO‘K BURCHAKDAN — ${this.p2.data.name}!`;
        sfx.announce(
          `And his opponent! Entering the blue corner... ${this.p2.data.name}!`
        );
        sfx.playCrowdNameChant(this.p2.data.chantWord);
        this.emitNetFx({
          announceText: `And his opponent! Entering the blue corner... ${this.p2.data.name}!`,
          chantWord: this.p2.data.chantWord,
        });
      }
      // Red keeps warming up in Octagon while Blue walks in!
      this.p1.state = 'warmup';
      this.p1.rig.root.lookAt(this.p2.pos.x, 0, this.p2.pos.z);

      const target = new THREE.Vector3(1.45, 0, 0);
      this.p2.pos.lerp(target, Math.min(1, rawDt * 0.25));
      this.p2.rig.root.lookAt(target.x, 0, target.z);
      this.p2.state = this.p2.pos.distanceTo(target) > 0.2 ? 'walkout' : 'idle';
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        this.p2.pos.copy(target);
        this.p1.state = 'idle';
        this.p2.state = 'idle';
        this.faceEachOther();
        this.phase = 'tale_of_tape';
        this.phaseTimer = 8.0; // Tale of the Tape screen (matching uploaded UFC 329 graphic!)
      }
    } else if (this.phase === 'tale_of_tape') {
      if (!this.taleAnnounced) {
        this.taleAnnounced = true;
        this.announcerText = '📊 TALE OF THE TAPE • JANGCHILAR MA’LUMOTI';
        sfx.announce(
          `Tale of the tape! ${this.p1.data.name} versus ${this.p2.data.name}, five rounds for the championship!`
        );
      }
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        this.phase = 'intro';
        this.phaseTimer = 2.0;
      }
    } else if (this.phase === 'intro') {
      if (!this.round1Announced) {
        this.round1Announced = true;
        this.bannerText = '1 ROUND • FIGHT!';
        this.announcerText = '🎙️ BOSHLOVCHI: 1 ROUND — BOSHLANG!';
        sfx.announce('1 Round! Fight!');
        sfx.playBell(1);
        this.emitNetFx({ announceText: '1 Round! Fight!', bellCount: 1 });
      }
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        this.phase = 'fighting';
        this.bannerText = '';
        this.announcerText = '';
        if (!this.khabibPapakhaInFight) {
          if (this.p1.data.appearance.hasPapakha) this.p1.rig.setPapakhaVisible(false);
          if (this.p2.data.appearance.hasPapakha) this.p2.rig.setPapakhaVisible(false);
        }
      }
    } else if (this.phase === 'fighting') {
      this.cornerGroup.visible = false;
      if (this.mode !== 'training') {
        this.clockSeconds -= dt;
        if (this.clockSeconds <= 0) {
          sfx.playBell(2);
          this.emitNetFx({ bellCount: 2 });
          if (this.round < this.maxRounds) {
            this.phase = 'round_end';
            this.phaseTimer = 30.0;
            this.round++;
            this.cornerView = 'red';
            this.cornerGroup.visible = true;
            this.standUpBoth(`${this.round - 1}-RAUND TUGADI • TANAFFUS`);
            this.p1.pos.set(-3.65, 0, 0);
            this.p2.pos.set(3.65, 0, 0);
            this.p1.rig.root.lookAt(0, 0, 0);
            this.p2.rig.root.lookAt(0, 0, 0);
            this.p1.state = 'corner_sit';
            this.p2.state = 'corner_sit';
            this.p1.activeMove = null;
            this.p2.activeMove = null;
            this.bannerText = `TANAFFUS • ${this.round} ROUNDGA TAYYORGARLIK`;
            this.announcerText = '💧 Murabbiylar suv bermoqda va jarohatlarni artmoqda...';
          } else {
            const p1Pct = this.p1.hp / this.p1.maxHp;
            const p2Pct = this.p2.hp / this.p2.maxHp;
            const winner = Math.abs(p1Pct - p2Pct) < 0.02 ? 'draw' : p1Pct > p2Pct ? 'red' : 'blue';
            this.triggerFinish(
              winner,
              null,
              winner === 'draw' ? 'MAJORITY DRAW' : 'UNANIMOUS DECISION (49-46)'
            );
          }
        }
      }
      this.updatePlayerMovement(dt);
      if (this.onlineRole === 'host') {
        this.updateRemoteP2Movement(dt);
      } else {
        this.updateAI(dt);
      }
    } else if (this.phase === 'round_end') {
      this.phaseTimer -= rawDt;
      const waterCycle = Math.sin(this.totalTime * 1.4);
      this.redWaterCoach.armR.rotation.set(-1.35 + waterCycle * 0.25, 0.2, 0);
      this.blueWaterCoach.armR.rotation.set(-1.35 + waterCycle * 0.25, -0.2, 0);

      const wipeSwing = Math.sin(this.totalTime * 6.5) * 0.25;
      this.redCutman.armR.rotation.set(-1.35, -0.15 + wipeSwing, 0);
      this.blueCutman.armR.rotation.set(-1.35, 0.15 - wipeSwing, 0);

      this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + 3.2 * rawDt);
      this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + 3.2 * rawDt);
      this.p1.stamina = this.p1.maxStamina;
      this.p2.stamina = this.p2.maxStamina;
      this.p1.cutLevel = Math.max(0.05, this.p1.cutLevel - 0.032 * rawDt);
      this.p2.cutLevel = Math.max(0.05, this.p2.cutLevel - 0.032 * rawDt);
      this.p1.rig.setCutLevel(this.p1.cutLevel);
      this.p2.rig.setCutLevel(this.p2.cutLevel);

      if (waterCycle > 0.7 && Math.random() < 0.25) {
        this.fx.spawnHit(this.p1.pos.clone().add(new THREE.Vector3(0.18, 1.05, 0)), 'blocked');
        this.fx.spawnHit(this.p2.pos.clone().add(new THREE.Vector3(-0.18, 1.05, 0)), 'blocked');
      }

      if (this.phaseTimer <= 0) {
        this.cornerGroup.visible = false;
        this.phase = 'fighting';
        this.clockSeconds = 45;
        this.bannerText = `${this.round} ROUND • FIGHT!`;
        this.announcerText = '';
        this.p1.pos.set(-1.35, 0, 0);
        this.p2.pos.set(1.35, 0, 0);
        this.p1.state = 'idle';
        this.p2.state = 'idle';
        this.faceEachOther();
        sfx.announce(`${this.round} Round! Fight!`);
        sfx.playBell(1);
        this.emitNetFx({ announceText: `${this.round} Round! Fight!`, bellCount: 1 });
        window.setTimeout(() => {
          if (this.phase === 'fighting') this.bannerText = '';
        }, 1400);
      }
    } else if (this.phase === 'ko_slowmo') {
      this.phaseTimer -= rawDt;
      if (this.phaseTimer <= 0) {
        this.timeScale = 1;
        this.phase = 'finished';
        this.onFightComplete(this.winnerCorner ?? 'red', this.finishMethod);
      }
    }

    this.updateFighterRuntime(this.p1, this.p2, dt);
    this.updateFighterRuntime(this.p2, this.p1, dt);
    this.constrainToOctagonAndSeparate();
    this.faceEachOther();
    this.updateReferee(dt);
    this.arena.update(this.totalTime, this.crowdExcitement, this.camera.position);
    this.fx.update(dt);
    this.updateCamera(dt);

    if (this.onlineRole === 'host') {
      this.netSyncTimer += rawDt;
      if (this.netSyncTimer >= 0.033) {
        this.netSyncTimer = 0;
        this.broadcastNetState();
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();
  };

  public destroy(): void {
    this.destroyed = true;
    this.netUnsubMessage?.();
    sfx.stopAnnounce();
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
