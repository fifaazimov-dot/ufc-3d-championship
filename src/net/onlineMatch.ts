import Peer, { DataConnection } from 'peerjs';
import { FighterId } from '../data/fighters';
import { FighterMatchStats, FightHudSnapshot } from '../engine/fightEngine';
import { FighterPoseState } from '../engine/animations';
import { HitZone } from '../data/moves';
import { HitEffectKind } from '../engine/particles';

export type OnlineRole = 'host' | 'guest';
export type OnlineConnStatus = 'idle' | 'connecting' | 'waiting' | 'connected' | 'error';

export interface NetFighterSnapshot {
  x: number;
  z: number;
  ry: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  adrenaline: number;
  cutLevel: number;
  isHealing: boolean;
  comboCount: number;
  isBlocking: boolean;
  groundedRole: 'none' | 'top' | 'bottom';
  groundedTimer: number;
  knockdownProgress: number;
  state: FighterPoseState;
  activeMoveKey: string | null;
  moveProgress: number;
  hitTimer: number;
  hitZone: HitZone;
  lastKey: string;
  lastLabel: string;
  stats: FighterMatchStats;
}

export interface NetStatePacket {
  type: 'state_sync';
  phase: FightHudSnapshot['phase'];
  phaseTimer: number;
  round: number;
  clockSeconds: number;
  bannerText: string;
  announcerText: string;
  cornerView: 'red' | 'blue';
  crowdExcitement: number;
  winnerCorner: 'red' | 'blue' | 'draw' | null;
  finishMethod: string;
  p1: NetFighterSnapshot;
  p2: NetFighterSnapshot;
}

export type NetMessage =
  | {
      type: 'lobby_sync';
      p1Id: FighterId;
      p2Id: FighterId;
      rashguardEnabled: boolean;
      khabibPapakhaInFight: boolean;
    }
  | {
      type: 'guest_pick';
      p2Id: FighterId;
    }
  | {
      type: 'start_match';
      p1Id: FighterId;
      p2Id: FighterId;
      rashguardEnabled: boolean;
      khabibPapakhaInFight: boolean;
    }
  | {
      type: 'guest_input';
      worldMoveX: number;
      worldMoveZ: number;
      dash: boolean;
      blocking: boolean;
    }
  | {
      type: 'guest_action';
      key?: string;
      skip?: boolean;
    }
  | NetStatePacket
  | {
      type: 'fx_event';
      hitKind?: HitEffectKind;
      x?: number;
      y?: number;
      z?: number;
      trailPos?: [number, number, number];
      trailKick?: boolean;
      trailSpecial?: boolean;
      sfxKind?: 'whoosh_high' | 'whoosh_low' | 'hit_heavy' | 'hit_light' | 'hit_block' | 'parry' | 'cheer';
      bellCount?: number;
      announceText?: string;
      chantWord?: string;
      cameraFlash?: boolean;
      cameraShake?: number;
      callout?: { text: string; color: string; sub?: string };
    }
  | { type: 'rematch' }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number };

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'ufc3d-pvp-';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

export function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export class OnlineMatchClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  public role: OnlineRole | null = null;
  public roomCode = '';
  public status: OnlineConnStatus = 'idle';
  public statusMessage = '';
  public pingMs = 0;
  private pingInterval = 0;

  private messageListeners = new Set<(msg: NetMessage) => void>();
  private statusListeners = new Set<() => void>();

  public onMessage(cb: (msg: NetMessage) => void): () => void {
    this.messageListeners.add(cb);
    return () => this.messageListeners.delete(cb);
  }

  public onStatusChange(cb: () => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  private emitStatus(status: OnlineConnStatus, msg: string): void {
    this.status = status;
    this.statusMessage = msg;
    this.statusListeners.forEach((cb) => cb());
  }

  public createHostRoom(): string {
    this.destroy();
    this.role = 'host';
    this.roomCode = generateRoomCode();
    this.emitStatus('connecting', 'Onlayn xona ochilmoqda...');

    this.peer = new Peer(PEER_PREFIX + this.roomCode, {
      config: ICE_CONFIG,
      debug: 1,
    });

    this.peer.on('open', () => {
      this.emitStatus('waiting', `Xona tayyor (${this.roomCode}) — do‘stingiz kutilmoqda...`);
    });

    this.peer.on('connection', (incoming) => {
      if (this.conn && this.conn.open) {
        incoming.close();
        return;
      }
      this.attachConnection(incoming);
    });

    this.peer.on('error', (err) => {
      this.emitStatus('error', `Tarmoq xatosi: ${err.type || err.message}`);
    });

    return this.roomCode;
  }

  public joinRoom(codeRaw: string): void {
    const clean = codeRaw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (clean.length < 4) {
      this.emitStatus('error', 'Xona kodini to‘g‘ri kiriting (masalan: K7M3P)');
      return;
    }

    this.destroy();
    this.role = 'guest';
    this.roomCode = clean;
    this.emitStatus('connecting', `${clean} xonasiga ulanilmoqda...`);

    this.peer = new Peer({
      config: ICE_CONFIG,
      debug: 1,
    });

    this.peer.on('open', () => {
      if (!this.peer) return;
      const outgoing = this.peer.connect(PEER_PREFIX + clean, {
        reliable: true,
        serialization: 'json',
      });
      this.attachConnection(outgoing);
    });

    this.peer.on('error', (err) => {
      const msg =
        err.type === 'peer-unavailable'
          ? `Xona "${clean}" topilmadi! Kodni tekshiring yoki do‘stingiz avval xona ochsin.`
          : `Ulanish xatosi: ${err.type || err.message}`;
      this.emitStatus('error', msg);
    });
  }

  private attachConnection(conn: DataConnection): void {
    this.conn = conn;

    conn.on('open', () => {
      this.emitStatus('connected', 'Ulandi! Do‘stingiz bilan jonli 1v1 aloqa faol.');
      this.startPingLoop();
    });

    conn.on('data', (raw) => {
      const msg = raw as NetMessage;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'ping') {
        this.send({ type: 'pong', ts: msg.ts });
        return;
      }
      if (msg.type === 'pong') {
        this.pingMs = Math.max(1, Math.round(performance.now() - msg.ts));
        this.statusListeners.forEach((cb) => cb());
        return;
      }
      this.messageListeners.forEach((cb) => cb(msg));
    });

    conn.on('close', () => {
      this.stopPingLoop();
      this.conn = null;
      this.emitStatus('error', 'Raqib aloqadan uzildi.');
    });

    conn.on('error', () => {
      this.stopPingLoop();
      this.emitStatus('error', 'Aloqa uzildi. Qaytadan urinib ko‘ring.');
    });
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingInterval = window.setInterval(() => {
      if (this.isConnected()) {
        this.send({ type: 'ping', ts: performance.now() });
      }
    }, 2000);
  }

  private stopPingLoop(): void {
    if (this.pingInterval) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = 0;
    }
  }

  public isConnected(): boolean {
    return Boolean(this.conn && this.conn.open && this.status === 'connected');
  }

  public send(msg: NetMessage): void {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(msg);
      } catch {
        // Ignore transient close race
      }
    }
  }

  public destroy(): void {
    this.stopPingLoop();
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // noop
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // noop
      }
      this.peer = null;
    }
    this.role = null;
    this.roomCode = '';
    this.pingMs = 0;
    this.status = 'idle';
    this.statusMessage = '';
  }
}
