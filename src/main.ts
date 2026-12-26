import './style.css';
import { FIGHTERS, FighterData, FighterId, getFighterById } from './data/fighters';
import { CORE_MOVE_KEYS, KEYBOARD_MOVES } from './data/moves';
import { getFlagSvg } from './ui/flags';
import { generateAllPortraits, LiveTurntablePreview } from './three/portraitRenderer';
import {
  CameraMode,
  Difficulty,
  FightEngine,
  FightHudSnapshot,
  GameMode,
  GraphicsQuality,
} from './engine/fightEngine';
import { sfx } from './audio/sfx';
import { NetMessage, OnlineMatchClient } from './net/onlineMatch';

type ScreenState = 'roster' | 'fight';
type RosterTab = 'all' | 'part1' | 'part2';
type ControlDevice = 'pc' | 'mobile';

interface AppState {
  deviceChosen: boolean;
  controlDevice: ControlDevice;
  graphicsZoom: number;
  qualityPreset: GraphicsQuality;
  screen: ScreenState;
  rosterTab: RosterTab;
  pickingCorner: 'p1' | 'p2';
  p1Id: FighterId;
  p2Id: FighterId;
  mode: GameMode;
  difficulty: Difficulty;
  rashguardEnabled: boolean;
  khabibPapakhaInFight: boolean;
  gauntletIndex: number;
  showGuideModal: boolean;
  showKeyboardDock: boolean;
  cameraMode: CameraMode;
  paused: boolean;
}

const isCoarseOrSmallScreen =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 860);

const urlRoomCode =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('room')?.toUpperCase().replace(/[^A-Z0-9]/g, '') ?? ''
    : '';

const state: AppState = {
  deviceChosen: false,
  controlDevice: isCoarseOrSmallScreen ? 'mobile' : 'pc',
  graphicsZoom: 1.22,
  qualityPreset: isCoarseOrSmallScreen ? 'orta' : 'ultra',
  screen: 'roster',
  rosterTab: 'all',
  pickingCorner: 'p1',
  p1Id: 'conor_mcgregor', // Highlight Conor (boosted to 98!) by default
  p2Id: 'islam_makhachev', // Like Image 3 (Islam vs Conor)!
  mode: urlRoomCode ? 'online' : 'versus',
  difficulty: 'ortancha',
  rashguardEnabled: false,
  khabibPapakhaInFight: false,
  gauntletIndex: 0,
  showGuideModal: false,
  showKeyboardDock: true,
  cameraMode: 1,
  paused: false,
};

const appRoot = document.getElementById('app')!;
let p1Turntable: LiveTurntablePreview | null = null;
let p2Turntable: LiveTurntablePreview | null = null;
let fightEngine: FightEngine | null = null;
let lastHud: FightHudSnapshot | null = null;
let keyClearTimers = new Map<string, number>();

const netClient = new OnlineMatchClient();
let joinCodeDraft = urlRoomCode;
let copyNotice = '';
let deferredInstallPrompt: any = null;
let lastWalkoutSig = '';
let lastTaleSig = '';
let lastCalloutSig = '';

const isNativeCapacitor =
  typeof window !== 'undefined' &&
  Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (state.screen === 'roster') renderRosterScreen();
  });
  if ('serviceWorker' in navigator && !isNativeCapacitor) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function tryEnterFullscreen(): void {
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void>;
  };
  if (document.fullscreenElement) return;
  try {
    if (docEl.requestFullscreen) docEl.requestFullscreen().catch(() => {});
    else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
  } catch {
    // ignore permission rejections
  }
}

function toggleFullscreen(): void {
  const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> };
  if (document.fullscreenElement) {
    try {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    } catch {
      // noop
    }
  } else {
    tryEnterFullscreen();
  }
}

netClient.onStatusChange(() => {
  if (state.screen === 'roster') {
    if (netClient.isConnected() && netClient.role === 'host') {
      netClient.send({
        type: 'lobby_sync',
        p1Id: state.p1Id,
        p2Id: state.p2Id,
        rashguardEnabled: state.rashguardEnabled,
        khabibPapakhaInFight: state.khabibPapakhaInFight,
      });
    } else if (netClient.isConnected() && netClient.role === 'guest') {
      netClient.send({ type: 'guest_pick', p2Id: state.p2Id });
    }
    renderRosterScreen();
  } else {
    const pingEl = document.getElementById('hud-online-ping');
    if (pingEl) {
      pingEl.textContent =
        netClient.status === 'connected'
          ? `🟢 P2P • ${netClient.pingMs || '--'}ms`
          : `🔴 ${netClient.statusMessage || 'Uzildi'}`;
    }
  }
});

netClient.onMessage((msg: NetMessage) => {
  if (msg.type === 'lobby_sync' && netClient.role === 'guest') {
    state.p1Id = msg.p1Id;
    state.p2Id = msg.p2Id;
    state.rashguardEnabled = msg.rashguardEnabled;
    state.khabibPapakhaInFight = msg.khabibPapakhaInFight;
    if (state.screen === 'roster') renderRosterScreen();
  } else if (msg.type === 'guest_pick' && netClient.role === 'host') {
    state.p2Id = msg.p2Id;
    if (state.screen === 'roster') renderRosterScreen();
  } else if (msg.type === 'start_match' && netClient.role === 'guest') {
    state.mode = 'online';
    state.p1Id = msg.p1Id;
    state.p2Id = msg.p2Id;
    state.rashguardEnabled = msg.rashguardEnabled;
    state.khabibPapakhaInFight = msg.khabibPapakhaInFight;
    startFight();
  } else if (msg.type === 'rematch' && netClient.role === 'host') {
    netClient.send({
      type: 'start_match',
      p1Id: state.p1Id,
      p2Id: state.p2Id,
      rashguardEnabled: state.rashguardEnabled,
      khabibPapakhaInFight: state.khabibPapakhaInFight,
    });
    startFight();
  }
});

function cleanupRosterPreviews(): void {
  if (p1Turntable) {
    p1Turntable.destroy();
    p1Turntable = null;
  }
  if (p2Turntable) {
    p2Turntable.destroy();
    p2Turntable = null;
  }
}

function cleanupFight(): void {
  if (fightEngine) {
    fightEngine.destroy();
    fightEngine = null;
  }
  lastHud = null;
}

function formatFeetInches(cm: number): string {
  const totalIn = Math.round(cm / 2.54);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${ft}' ${inch}"`;
}

function kgToLbs(kg: number): number {
  return Math.round(kg * 2.20462);
}

function cmToInches(cm: number): number {
  return Math.round(cm / 2.54);
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function syncDeviceBodyClass(): void {
  document.body.classList.toggle('device-mobile', state.controlDevice === 'mobile');
  document.body.classList.toggle('device-pc', state.controlDevice === 'pc');
}

function getZoomLabel(zoom: number): string {
  if (zoom >= 1.38) return 'Maksimal (1.42x)';
  if (zoom >= 1.18) return 'Katta (1.22x)';
  return 'Standart (1.0x)';
}

function renderDeviceChoiceModal(): string {
  return `
    <div class="modal-backdrop device-choice-backdrop" id="device-choice-backdrop">
      <div class="device-choice-card">
        <div class="dc-eyebrow">UFC 3D CHAMPIONSHIP • ULTRA HD</div>
        <h2 class="dc-title">O‘YINNI QAYSI QURILMADA O‘YNAYSIZ?</h2>
        <p class="dc-sub">
          Boshqaruv va ekran o‘lchami tanlovingizga qarab eng yuqori sifatda moslanadi
        </p>
        <div class="dc-grid">
          <button class="dc-option ${state.controlDevice === 'mobile' ? 'suggested' : ''}" id="choose-mobile-btn">
            <div class="dc-icon">📱</div>
            <div class="dc-opt-title">TELEFON / PLANSHET</div>
            <div class="dc-opt-desc">
              Ekranda qulay sensorli Joystik, katta UFC zarba tugmalari va mobil ekran moslashuvi
            </div>
            <span class="dc-pill">Telefon Rejimini Tanlash →</span>
          </button>

          <button class="dc-option ${state.controlDevice === 'pc' ? 'suggested' : ''}" id="choose-pc-btn">
            <div class="dc-icon">💻</div>
            <div class="dc-opt-title">KOMPYUTER / NOUTBUK</div>
            <div class="dc-opt-desc">
              Klaviatura boshqaruvi (W A S D / ← ↑ ↓ → + J K L U I O P H Z), Space Blok, Shift Tez
            </div>
            <span class="dc-pill pc">Kompyuter Rejimini Tanlash →</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderRosterScreen(): void {
  syncDeviceBodyClass();
  cleanupFight();
  cleanupRosterPreviews();

  const portraits = generateAllPortraits(state.rashguardEnabled);
  const visibleFighters =
    state.rosterTab === 'part1'
      ? FIGHTERS.slice(0, 5)
      : state.rosterTab === 'part2'
        ? FIGHTERS.slice(5)
        : FIGHTERS;

  const p1 = getFighterById(state.p1Id);
  const p2 = getFighterById(state.p2Id);

  const partText =
    state.rosterTab === 'part1'
      ? 'TOP 1–5 • PART 1'
      : state.rosterTab === 'part2'
        ? 'TOP 6–11 • PART 2 (CONOR 98 & OLIVEIRA 97)'
        : 'TOP 1–11 • BARCHA CHEMPIONLAR & OLIVEIRA (97)';

  appRoot.innerHTML = `
    <div class="roster-screen">
      <div class="roster-header">
        <div class="roster-banner">
          <h1>UFC GAME ROSTER • TOP 1–11 FIGHTERS</h1>
          <div class="sub">UFC TOP FIGHTERS SELECTION</div>
          <div class="part-tag">${partText}</div>
        </div>
      </div>

      <div class="top-controls-bar">
        <div class="btn-group">
          <button class="pill-btn ${state.rosterTab === 'all' ? 'active-gold' : ''}" data-tab="all">Hammasi (1–11)</button>
          <button class="pill-btn ${state.rosterTab === 'part1' ? 'active-gold' : ''}" data-tab="part1">Part 1 (Top 1–5)</button>
          <button class="pill-btn ${state.rosterTab === 'part2' ? 'active-gold' : ''}" data-tab="part2">Part 2 (Top 6–11)</button>
        </div>

        <div class="btn-group">
          <button class="pill-btn ${state.pickingCorner === 'p1' ? 'active' : ''}" id="pick-p1-btn">
            🔴 Sizning Jangchi: ${p1.name}
          </button>
          <button class="pill-btn ${state.pickingCorner === 'p2' ? 'active-blue' : ''}" id="pick-p2-btn">
            🔵 Raqib: ${p2.name}
          </button>
        </div>

        <div class="btn-group">
          <button class="pill-btn ${state.mode === 'online' ? 'active-green' : ''}" id="open-online-btn">
            🌐 Onlayn 1v1 (Do‘st Bilan)
          </button>
          <button class="pill-btn ${state.controlDevice === 'mobile' ? 'active-blue' : 'active-gold'}" id="toggle-device-btn">
            ${state.controlDevice === 'mobile' ? '📱 Qurilma: Telefon' : '💻 Qurilma: Kompyuter'}
          </button>
          <button class="pill-btn" id="toggle-fs-btn">⛶ To‘liq Ekran</button>
          ${
            deferredInstallPrompt
              ? `<button class="pill-btn active-green" id="install-pwa-btn">📲 Ilovani O‘rnatish (App)</button>`
              : ''
          }
          <button class="pill-btn ${state.rashguardEnabled ? 'active-green' : ''}" id="toggle-rashguard">
            👕 Libos: ${state.rashguardEnabled ? "To'liq Yopiq" : 'Pro MMA'}
          </button>
          <button class="pill-btn ${state.khabibPapakhaInFight ? 'active-gold' : ''}" id="toggle-papakha">
            🧢 Papakha: ${state.khabibPapakhaInFight ? 'Jangda ham' : 'Kirishda'}
          </button>
          <button class="pill-btn" id="open-guide-btn">⌨️ Usullar (9 ta)</button>
        </div>
      </div>

      <div class="roster-main">
        <div class="cards-grid">
          ${visibleFighters.map((f) => renderFighterCard(f, portraits.get(f.id)!)).join('')}
        </div>

        <aside class="matchup-panel">
          <div class="setting-title" style="text-align:center;color:#f8fafc;">
            3D JONLI KO‘RINISH • ${p1.name} vs ${p2.name}
          </div>

          <div class="turntable-pair">
            <div class="turntable-box">
              <div class="turntable-canvas" id="turntable-p1"></div>
              <div class="turntable-label red">${p1.rank}. ${p1.name} (${p1.rating})</div>
            </div>
            <div class="turntable-box">
              <div class="turntable-canvas" id="turntable-p2"></div>
              <div class="turntable-label blue">${p2.rank}. ${p2.name} (${p2.rating})</div>
            </div>
          </div>

          <div class="setting-block">
            <div class="setting-title">O‘yin Rejimi</div>
            <div class="btn-group">
              <button class="pill-btn ${state.mode === 'versus' ? 'active' : ''}" data-mode="versus">1v1 (AI)</button>
              <button class="pill-btn ${state.mode === 'online' ? 'active-green' : ''}" data-mode="online">🌐 Onlayn 1v1</button>
              <button class="pill-btn ${state.mode === 'gauntlet' ? 'active' : ''}" data-mode="gauntlet">Top 11 Turnir</button>
              <button class="pill-btn ${state.mode === 'training' ? 'active' : ''}" data-mode="training">Mashg‘ulot</button>
            </div>
          </div>

          ${
            state.mode === 'online'
              ? `
          <div class="online-box">
            <div class="setting-title" style="color:#4ade80;">🌐 ONLAYN 1v1 ARENA (P2P JONLI JANG)</div>
            <div class="online-status-line">
              ${
                netClient.status === 'connected'
                  ? `🟢 Ulandi • Ping: ${netClient.pingMs || '--'} ms • ${netClient.role === 'host' ? 'Siz: Qizil (Mezbon)' : 'Siz: Ko‘k (Mehmon)'}`
                  : netClient.status === 'waiting'
                    ? `🟡 ${netClient.statusMessage}`
                    : netClient.status === 'connecting'
                      ? `🟡 ${netClient.statusMessage}`
                      : netClient.status === 'error'
                        ? `🔴 ${netClient.statusMessage}`
                        : '⚪ Xona oching yoki do‘stingiz kodini kiriting'
              }
            </div>

            ${
              netClient.role === 'host'
                ? `
                <div class="online-room-display">
                  <div>
                    <small style="color:#94a3b8;font-size:0.6rem;display:block;">XONA KODI (DO‘STINGIZGA YUBORING):</small>
                    <strong class="online-code-badge">${netClient.roomCode}</strong>
                  </div>
                  <button class="pill-btn active-gold" id="copy-invite-btn">${copyNotice || '📋 Taklif Havolasi'}</button>
                </div>
                <div style="font-size:0.68rem;color:#cbd5e1;">
                  Siz <b>Qizil</b> jangchini tanlaysiz, do‘stingiz esa <b>Ko‘k</b> jangchini tanlaydi.
                </div>
                <button class="pill-btn" id="online-disconnect-btn">❌ Xonani Yopish</button>
              `
                : netClient.role === 'guest' && netClient.status !== 'error'
                  ? `
                  <div style="font-size:0.74rem;color:#93c5fd;font-weight:700;">
                    Siz: <b>Ko‘k burchak (${p2.name})</b> — chapdagi kartochkalardan jangchingizni tanlashingiz mumkin!
                  </div>
                  <button class="pill-btn" id="online-disconnect-btn">❌ Xonadan Chiqish</button>
                `
                  : `
                  <button class="pill-btn active" id="create-room-btn" style="width:100%;padding:9px;">
                    🏟️ Xona Yaratish (Mezbon — Qizil Burchak)
                  </button>
                  <div class="online-join-row">
                    <input type="text" id="online-room-input" class="online-input" placeholder="KOD (masalan: K7M3P)" maxlength="6" value="${joinCodeDraft}" />
                    <button class="pill-btn active-blue" id="join-room-btn">🔗 Qo‘shilish</button>
                  </div>
                `
            }
          </div>
          `
              : `
          <div class="setting-block">
            <div class="setting-title">Qiyinlik Darajasi (3 xil rejim)</div>
            <div class="btn-group">
              <button class="pill-btn ${state.difficulty === 'oson' ? 'active-blue' : ''}" data-diff="oson">Oson</button>
              <button class="pill-btn ${state.difficulty === 'ortancha' ? 'active-blue' : ''}" data-diff="ortancha">O‘rtancha</button>
              <button class="pill-btn ${state.difficulty === 'qiyin' ? 'active-blue' : ''}" data-diff="qiyin">Qiyin</button>
            </div>
          </div>
          `
          }

          <div class="setting-block">
            <div class="setting-title">🔍 Grafik Hajmi va Sifati (Kattalashtirish)</div>
            <div class="btn-group">
              <button class="pill-btn ${state.graphicsZoom < 1.1 ? 'active-gold' : ''}" data-zoom="1.0">Standart</button>
              <button class="pill-btn ${state.graphicsZoom >= 1.1 && state.graphicsZoom < 1.3 ? 'active-gold' : ''}" data-zoom="1.22">Katta (1.22x)</button>
              <button class="pill-btn ${state.graphicsZoom >= 1.3 ? 'active-gold' : ''}" data-zoom="1.42">Maksimal (1.42x)</button>
            </div>
            <div class="btn-group">
              <button class="pill-btn ${state.qualityPreset === 'ultra' ? 'active-green' : ''}" data-quality="ultra">Ultra HD (PK)</button>
              <button class="pill-btn ${state.qualityPreset === 'yuqori' ? 'active-green' : ''}" data-quality="yuqori">Yuqori</button>
              <button class="pill-btn ${state.qualityPreset === 'orta' ? 'active-green' : ''}" data-quality="orta">Silliq 60 FPS (Tel)</button>
            </div>
          </div>

          <div class="setting-block" style="background:rgba(255,255,255,0.04);padding:8px 10px;border-radius:8px;font-size:0.72rem;line-height:1.45;color:#cbd5e1;">
            ${
              state.controlDevice === 'mobile'
                ? `<strong style="color:#38bdf8;">📱 Telefon Boshqaruvi:</strong><br/>
                   • Chap barmoq: <b>Joystik</b> (Yurish) + <b>Blok / Tez</b><br/>
                   • O‘ng barmoq: <b>9 ta katta UFC tugma</b><br/>
                   • Maxsus: <b style="color:#fde047;">Z (${p1.signatureMove.nameUz})</b>`
                : `<strong style="color:#fde047;">⌨️ Kompyuter Boshqaruvi:</strong><br/>
                   • <b>W A S D</b> yoki <b>← ↑ ↓ →</b> : Yurish (+ <b>Shift</b> Tez)<br/>
                   • <b>Space</b> : Blok / Parry<br/>
                   • <b>J, K, L, U, I, O, P, H</b> : Asosiy UFC Usullari<br/>
                   • <b>Z</b> : Maxsus Finisher (${p1.signatureMove.nameUz})`
            }
          </div>

          ${
            state.mode === 'online'
              ? netClient.role === 'guest'
                ? `<button class="fight-cta" style="background:linear-gradient(135deg,#1e3a8a,#1d4ed8);opacity:0.9;" disabled>⏳ MEZBON JANGNI BOSHLASHINI KUTING...</button>`
                : `<button class="fight-cta" id="start-fight-btn" ${!netClient.isConnected() ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>${netClient.isConnected() ? '🌐 ONLAYN JANGNI BOSHLASH!' : 'DO‘STINGIZ ULANISHINI KUTING...'}</button>`
              : `<button class="fight-cta" id="start-fight-btn">JANGNI BOSHLASH • FIGHT!</button>`
          }
        </aside>
      </div>
    </div>
    ${!state.deviceChosen ? renderDeviceChoiceModal() : ''}
    ${state.showGuideModal ? renderGuideModal() : ''}
  `;

  // Bind upfront device choice buttons
  document.getElementById('choose-mobile-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.controlDevice = 'mobile';
    state.qualityPreset = 'orta';
    state.deviceChosen = true;
    tryEnterFullscreen();
    renderRosterScreen();
  });

  document.getElementById('choose-pc-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.controlDevice = 'pc';
    state.qualityPreset = 'ultra';
    state.deviceChosen = true;
    renderRosterScreen();
  });

  document.getElementById('toggle-fs-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    toggleFullscreen();
  });

  document.getElementById('install-pwa-btn')?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => {});
    deferredInstallPrompt = null;
    renderRosterScreen();
  });

  // Mount live 3D turntables
  const t1El = document.getElementById('turntable-p1');
  const t2El = document.getElementById('turntable-p2');
  if (t1El && t2El) {
    p1Turntable = new LiveTurntablePreview(t1El);
    p1Turntable.setFighter(p1, 'red', state.rashguardEnabled);
    p2Turntable = new LiveTurntablePreview(t2El);
    p2Turntable.setFighter(p2, 'blue', state.rashguardEnabled);
  }

  // Bind events
  appRoot.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      state.rosterTab = (btn as HTMLElement).dataset.tab as RosterTab;
      renderRosterScreen();
    });
  });

  document.getElementById('pick-p1-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.pickingCorner = 'p1';
    renderRosterScreen();
  });

  document.getElementById('pick-p2-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.pickingCorner = 'p2';
    renderRosterScreen();
  });

  document.getElementById('open-online-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.mode = state.mode === 'online' ? 'versus' : 'online';
    if (state.mode === 'online' && netClient.role === 'host') state.pickingCorner = 'p1';
    renderRosterScreen();
  });

  document.getElementById('create-room-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.mode = 'online';
    state.pickingCorner = 'p1';
    netClient.createHostRoom();
    renderRosterScreen();
  });

  document.getElementById('join-room-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    const inp = document.getElementById('online-room-input') as HTMLInputElement | null;
    joinCodeDraft = inp?.value ?? '';
    state.mode = 'online';
    state.pickingCorner = 'p2';
    netClient.joinRoom(joinCodeDraft);
    renderRosterScreen();
  });

  document.getElementById('online-room-input')?.addEventListener('input', (e) => {
    joinCodeDraft = (e.target as HTMLInputElement).value.toUpperCase();
  });

  document.getElementById('online-room-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      document.getElementById('join-room-btn')?.click();
    }
  });

  document.getElementById('copy-invite-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    const baseUrl = isNativeCapacitor || window.location.hostname === 'localhost'
      ? 'https://fifaazimov-dot.github.io/ufc-3d-championship/'
      : `${window.location.origin}${window.location.pathname}`;
    const url = `${baseUrl}?room=${netClient.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    copyNotice = '✅ Nusxalandi!';
    renderRosterScreen();
    window.setTimeout(() => {
      copyNotice = '';
      if (state.screen === 'roster') renderRosterScreen();
    }, 2000);
  });

  document.getElementById('online-disconnect-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    netClient.destroy();
    renderRosterScreen();
  });

  document.getElementById('toggle-device-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.controlDevice = state.controlDevice === 'mobile' ? 'pc' : 'mobile';
    state.qualityPreset = state.controlDevice === 'mobile' ? 'orta' : 'ultra';
    renderRosterScreen();
  });

  document.getElementById('toggle-rashguard')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.rashguardEnabled = !state.rashguardEnabled;
    if (netClient.role === 'host') {
      netClient.send({
        type: 'lobby_sync',
        p1Id: state.p1Id,
        p2Id: state.p2Id,
        rashguardEnabled: state.rashguardEnabled,
        khabibPapakhaInFight: state.khabibPapakhaInFight,
      });
    }
    renderRosterScreen();
  });

  document.getElementById('toggle-papakha')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.khabibPapakhaInFight = !state.khabibPapakhaInFight;
    if (netClient.role === 'host') {
      netClient.send({
        type: 'lobby_sync',
        p1Id: state.p1Id,
        p2Id: state.p2Id,
        rashguardEnabled: state.rashguardEnabled,
        khabibPapakhaInFight: state.khabibPapakhaInFight,
      });
    }
    renderRosterScreen();
  });

  document.getElementById('open-guide-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.showGuideModal = true;
    renderRosterScreen();
  });

  appRoot.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      state.mode = (btn as HTMLElement).dataset.mode as GameMode;
      renderRosterScreen();
    });
  });

  appRoot.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      state.difficulty = (btn as HTMLElement).dataset.diff as Difficulty;
      renderRosterScreen();
    });
  });

  appRoot.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      state.graphicsZoom = parseFloat((btn as HTMLElement).dataset.zoom || '1.22');
      renderRosterScreen();
    });
  });

  appRoot.querySelectorAll('[data-quality]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playUiClick();
      state.qualityPreset = (btn as HTMLElement).dataset.quality as GraphicsQuality;
      renderRosterScreen();
    });
  });

  appRoot.querySelectorAll('[data-fighter-id]').forEach((card) => {
    card.addEventListener('click', () => {
      sfx.playUiClick();
      const id = (card as HTMLElement).dataset.fighterId as FighterId;
      if (state.mode === 'online' && netClient.role === 'guest') {
        state.p2Id = id;
        netClient.send({ type: 'guest_pick', p2Id: id });
      } else if (state.mode === 'online' && netClient.role === 'host') {
        state.p1Id = id;
        netClient.send({
          type: 'lobby_sync',
          p1Id: state.p1Id,
          p2Id: state.p2Id,
          rashguardEnabled: state.rashguardEnabled,
          khabibPapakhaInFight: state.khabibPapakhaInFight,
        });
      } else if (state.pickingCorner === 'p1') {
        state.p1Id = id;
      } else {
        state.p2Id = id;
      }
      renderRosterScreen();
    });
  });

  document.getElementById('start-fight-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    if (state.mode === 'online') {
      if (!netClient.isConnected() || netClient.role !== 'host') return;
      netClient.send({
        type: 'start_match',
        p1Id: state.p1Id,
        p2Id: state.p2Id,
        rashguardEnabled: state.rashguardEnabled,
        khabibPapakhaInFight: state.khabibPapakhaInFight,
      });
    }
    state.gauntletIndex = 0;
    startFight();
  });

  bindModalClose();
}

function renderFighterCard(f: FighterData, portraitUrl: string): string {
  const isP1 = state.p1Id === f.id;
  const isP2 = state.p2Id === f.id;
  const cls = `${isP1 ? 'selected-p1' : ''} ${isP2 ? 'selected-p2' : ''}`;

  return `
    <div class="fighter-card ${cls}" data-fighter-id="${f.id}" style="--card-accent:${f.accentColor};--card-glow:${f.glowColor};">
      ${isP1 ? `<div class="card-corner-tag tag-p1">SIZ (QIZIL)</div>` : ''}
      ${isP2 ? `<div class="card-corner-tag tag-p2" style="${isP1 ? 'top:22px;' : ''}">RAQIB (KO‘K)</div>` : ''}
      <div class="card-top">
        <div>
          <div class="card-name">${f.rank}. ${f.name}</div>
          <div class="card-nick">${f.nickname}</div>
        </div>
        <div class="belt-icon">🏆</div>
      </div>

      <div class="card-hero">
        <div class="oct-ring"></div>
        <div class="card-rating">
          <span class="rating-num">${f.rating}</span>
          ${f.boostedFrom ? `<span class="boosted-pill">↑ ${f.boostedFrom}→98</span>` : ''}
        </div>
        <div class="card-flag">${getFlagSvg(f.countryCode)}</div>
        <img class="card-portrait" src="${portraitUrl}" alt="${f.name}" />
      </div>

      <div class="card-meta">
        <div class="meta-row">
          <div>
            <div class="meta-label">WEIGHT CLASS</div>
            <div class="meta-val">${f.weightClass}</div>
          </div>
          <div style="text-align:right;">
            <div class="meta-label">RECORD</div>
            <div class="meta-val">${f.record}</div>
          </div>
        </div>
        <div class="badge-pill">🏅 ${f.badge}</div>
        <div class="bio-mini-row">
          <span>📏 ${f.bio.heightCm} sm</span>
          <span>⚖️ ${f.bio.weightKg} kg</span>
          <span>🎂 ${f.bio.age} yosh</span>
          <span>🥊 ${f.bio.totalFights} jang</span>
        </div>
        <div class="stat-bars">
          ${renderStatRow('STRIKING', f.stats.striking)}
          ${renderStatRow('GRAPPLING', f.stats.grappling)}
          ${renderStatRow('STAMINA', f.stats.stamina)}
          ${renderStatRow('HEALTH', f.stats.health)}
        </div>
      </div>
    </div>
  `;
}

function renderStatRow(label: string, val: number): string {
  return `
    <div class="stat-line">
      <span class="stat-name">${label}</span>
      <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
      <span class="stat-num">${val}</span>
    </div>
  `;
}

function renderGuideModal(): string {
  const allMoves = CORE_MOVE_KEYS.map((k) => KEYBOARD_MOVES[k]);
  return `
    <div class="modal-backdrop" id="guide-modal-backdrop">
      <div class="modal-card" style="max-width:720px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <h2 style="font-family:'Teko',sans-serif;font-size:2rem;line-height:1;letter-spacing:1.5px;">
              ASOSIY UFC USULLARI (SODDA BOSHQARUV)
            </h2>
            <p style="font-size:0.8rem;color:#94a3b8;">
              Harakat: W A S D yoki ← ↑ ↓ → | Blok/Parry: Space | Kamera: 1-4
            </p>
          </div>
          <button class="pill-btn active" id="close-guide-btn">Yopish [ESC / Tab]</button>
        </div>

        <div class="move-grid-26">
          ${allMoves
            .map(
              (m) => `
            <div class="move-doc-item">
              <div class="move-doc-key">${m.key}</div>
              <div>
                <div style="font-size:0.82rem;font-weight:800;color:#f8fafc;">${m.nameEn}</div>
                <div style="font-size:0.72rem;color:#fde047;font-weight:700;">${m.nameUz}</div>
                <div style="font-size:0.64rem;color:#94a3b8;">Zarar: ${m.damage} • Stamina: ${m.staminaCost}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function bindModalClose(): void {
  document.getElementById('close-guide-btn')?.addEventListener('click', () => {
    state.showGuideModal = false;
    if (state.screen === 'roster') renderRosterScreen();
    else {
      state.paused = false;
      fightEngine?.setPaused(false);
      updateFightOverlays();
    }
  });
}

function bindMobileTouchControls(): void {
  const joyEl = document.getElementById('mobile-joystick');
  const knobEl = document.getElementById('mobile-joystick-knob');
  const dashBtn = document.getElementById('mobile-dash-btn');
  const blockBtn = document.getElementById('mobile-block-btn');
  let activePointerId: number | null = null;
  let touchDash = false;
  let joyX = 0;
  let joyY = 0;

  if (joyEl && knobEl) {
    const updateStick = (clientX: number, clientY: number) => {
      const rect = joyEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
      joyX = clamped / maxR ? kx / maxR : 0;
      joyY = clamped / maxR ? -ky / maxR : 0; // Up on screen = forward (+camFwd)
      fightEngine?.setTouchMoveVector(joyX, joyY, touchDash);
    };

    joyEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activePointerId = e.pointerId;
      joyEl.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    joyEl.addEventListener('pointermove', (e) => {
      if (activePointerId !== e.pointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    const releaseStick = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      joyX = 0;
      joyY = 0;
      knobEl.style.transform = 'translate(0px, 0px)';
      fightEngine?.setTouchMoveVector(0, 0, touchDash);
    };

    joyEl.addEventListener('pointerup', releaseStick);
    joyEl.addEventListener('pointercancel', releaseStick);
  }

  if (dashBtn) {
    dashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchDash = true;
      dashBtn.classList.add('active-touch');
      fightEngine?.setTouchMoveVector(joyX, joyY, true);
    });
    const endDash = () => {
      touchDash = false;
      dashBtn.classList.remove('active-touch');
      fightEngine?.setTouchMoveVector(joyX, joyY, false);
    };
    dashBtn.addEventListener('pointerup', endDash);
    dashBtn.addEventListener('pointercancel', endDash);
    dashBtn.addEventListener('pointerleave', endDash);
  }

  if (blockBtn) {
    blockBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      blockBtn.classList.add('active-touch');
      fightEngine?.setTouchBlocking(true);
    });
    const endBlock = () => {
      blockBtn.classList.remove('active-touch');
      fightEngine?.setTouchBlocking(false);
    };
    blockBtn.addEventListener('pointerup', endBlock);
    blockBtn.addEventListener('pointercancel', endBlock);
    blockBtn.addEventListener('pointerleave', endBlock);
  }

  appRoot.querySelectorAll('[data-touch-key]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const letter = (btn as HTMLElement).dataset.touchKey!;
      btn.classList.add('pressed');
      window.setTimeout(() => btn.classList.remove('pressed'), 160);
      fightEngine?.triggerMoveByKey(letter);
    });
  });
}

function startFight(): void {
  syncDeviceBodyClass();
  cleanupRosterPreviews();
  cleanupFight();
  lastWalkoutSig = '';
  lastTaleSig = '';
  lastCalloutSig = '';
  state.screen = 'fight';
  state.paused = false;
  state.showGuideModal = false;
  if (state.controlDevice === 'mobile') {
    tryEnterFullscreen();
  }

  const p1 = getFighterById(state.p1Id);
  let p2 = getFighterById(state.p2Id);
  if (state.mode === 'gauntlet') {
    const opponents = FIGHTERS.filter((f) => f.id !== state.p1Id);
    p2 = opponents[state.gauntletIndex % opponents.length];
    state.p2Id = p2.id;
  }

  appRoot.innerHTML = `
    <div class="fight-screen">
      <div class="arena-canvas-wrap" id="arena-canvas-wrap"></div>
      <div class="hud-layer">
        <div class="hud-top">
          <div class="fighter-hud red">
            <div class="hud-name-row">
              <div class="hud-name-wrap">
                <div class="hud-flag">${getFlagSvg(p1.countryCode)}</div>
                <div>
                  <div class="hud-fname">${p1.name}</div>
                  <div style="font-size:0.62rem;color:#94a3b8;font-weight:700;">${p1.nickname}</div>
                </div>
              </div>
              <div class="hud-ovr">${p1.rating}</div>
            </div>
            <div class="bar-wrap"><div class="hp-fill red" id="p1-hp-bar" style="width:100%"></div></div>
            <div class="bar-wrap small"><div class="stam-fill" id="p1-stam-bar" style="width:100%"></div></div>
            <div class="bar-wrap small"><div class="adr-fill" id="p1-adr-bar" style="width:25%"></div></div>
            <div class="hud-substats">
              <span id="p1-hp-text">HP 100%</span>
              <span id="p1-move-tag" style="color:#fde047;">Tayyor</span>
              <span id="p1-combo-tag"></span>
            </div>
          </div>

          <div class="clock-box">
            <div class="round-tag" id="hud-round-tag">1 ROUND / 5</div>
            ${
              state.mode === 'online'
                ? `<div id="hud-online-ping" style="font-size:0.62rem;font-weight:900;color:#4ade80;">🟢 P2P • ${netClient.pingMs || '--'}ms</div>`
                : ''
            }
            <div class="clock-time" id="hud-clock">${state.mode === 'training' ? '∞' : '0:45'}</div>
            <div class="hud-toolbar">
              <button class="mini-btn" id="btn-cam" title="Kamera 1-4">📷 Kam ${state.cameraMode}</button>
              <button class="mini-btn" id="btn-zoom" title="Grafikani kattalashtirish">🔍 ${getZoomLabel(state.graphicsZoom).split(' ')[0]}</button>
              <button class="mini-btn" id="btn-fs" title="To'liq ekran">⛶</button>
              <button class="mini-btn" id="btn-device-switch" title="Telefon / Kompyuter">${state.controlDevice === 'mobile' ? '📱 Tel' : '💻 PK'}</button>
              <button class="mini-btn" id="btn-kit" title="Kiyim rejimi">👕 ${state.rashguardEnabled ? 'Rash' : 'Pro'}</button>
              <button class="mini-btn" id="btn-mute">🔊</button>
              <button class="mini-btn" id="btn-kb-toggle">ℹ️</button>
              <button class="mini-btn" id="btn-exit">✖</button>
            </div>
          </div>

          <div class="fighter-hud blue">
            <div class="hud-name-row">
              <div class="hud-name-wrap">
                <div class="hud-flag">${getFlagSvg(p2.countryCode)}</div>
                <div>
                  <div class="hud-fname">${p2.name}</div>
                  <div style="font-size:0.62rem;color:#94a3b8;font-weight:700;">${p2.nickname}</div>
                </div>
              </div>
              <div class="hud-ovr">${p2.rating}</div>
            </div>
            <div class="bar-wrap"><div class="hp-fill blue" id="p2-hp-bar" style="width:100%"></div></div>
            <div class="bar-wrap small"><div class="stam-fill" id="p2-stam-bar" style="width:100%"></div></div>
            <div class="bar-wrap small"><div class="adr-fill" id="p2-adr-bar" style="width:25%"></div></div>
            <div class="hud-substats">
              <span id="p2-combo-tag"></span>
              <span id="p2-move-tag" style="color:#93c5fd;">Tayyor</span>
              <span id="p2-hp-text">HP 100%</span>
            </div>
          </div>
        </div>

        <div class="center-overlay">
          <div class="announcer-bar" id="hud-announcer-bar" style="display:none;"></div>
          <div class="walkout-bio-card" id="hud-walkout-card" style="display:none;"></div>
          <div class="tale-of-tape-overlay" id="hud-tale-of-tape" style="display:none;"></div>
          <div class="corner-break-panel" id="hud-corner-panel" style="display:none;">
            <div class="cb-title" id="cb-title">30s TANAFFUS • QIZIL BURCHAK</div>
            <div class="cb-sub">💧 Murabbiy suv ichirmoqda • 🩹 Katmen yuzini artmoqda</div>
            <div class="btn-group" style="justify-content:center;margin-top:6px;">
              <button class="mini-btn" id="btn-switch-corner" style="pointer-events:auto;">🔄 Boshqa burchak</button>
              <button class="mini-btn" id="btn-skip-break" style="pointer-events:auto;background:#dc2626;border-color:#f87171;">⏭ Keyingi raund</button>
            </div>
          </div>
          <div class="big-banner" id="hud-big-banner" style="display:none;"></div>
          <button class="mini-btn" id="btn-skip-walkout" style="display:none;pointer-events:auto;background:rgba(15,23,42,0.9);padding:7px 16px;font-size:0.8rem;">⏭ Kirishni o'tkazish</button>
          <div class="callouts-stack" id="hud-callouts"></div>
        </div>

        <div class="keyboard-dock compact" id="keyboard-dock" style="${state.controlDevice === 'pc' && state.showKeyboardDock ? '' : 'display:none;'}">
          <div class="dock-top">
            <div>
              <b>W A S D / ← ↑ ↓ →</b> Yurish &nbsp;|&nbsp;
              <b>Space</b> Blok/Parry &nbsp;|&nbsp;
              <span style="color:#fde047;font-weight:800;">Z = ${
                state.mode === 'online' && netClient.role === 'guest'
                  ? p2.signatureMove.nameUz
                  : p1.signatureMove.nameUz
              }</span>
            </div>
            <div style="color:#94a3b8;font-size:0.68rem;">${
              state.mode === 'online'
                ? netClient.role === 'guest'
                  ? 'Siz: KO‘K BURCHAK'
                  : 'Siz: QIZIL BURCHAK'
                : "Tab: To'liq ma'lumot"
            }</div>
          </div>
          <div class="kb-row">
            ${CORE_MOVE_KEYS.map((letter) => {
              const m = KEYBOARD_MOVES[letter];
              return `
                <button class="kb-key cat-${m.category}" data-kb-key="${letter}" title="${m.nameEn} — ${m.nameUz}">
                  <span class="kb-letter">${letter}</span>
                  <span class="kb-move">${m.nameUz}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="mobile-controls-layer" id="mobile-controls-layer" style="${state.controlDevice === 'mobile' ? '' : 'display:none;'}">
          <div class="touch-left-zone">
            <div class="touch-mod-row">
              <button class="touch-mod-btn block" id="mobile-block-btn">🛡️ BLOK</button>
              <button class="touch-mod-btn dash" id="mobile-dash-btn">⚡ TEZ</button>
            </div>
            <div class="touch-joystick" id="mobile-joystick">
              <div class="touch-joystick-ring"></div>
              <div class="touch-joystick-knob" id="mobile-joystick-knob">🥊</div>
            </div>
          </div>

          <div class="touch-right-zone">
            <div class="touch-moves-grid">
              ${CORE_MOVE_KEYS.map((letter) => {
                const m = KEYBOARD_MOVES[letter];
                return `
                  <button class="touch-move-btn cat-${m.category} ${letter === 'Z' ? 'is-finisher' : ''}" data-touch-key="${letter}">
                    <span class="tm-title">${m.nameUz}</span>
                    <span class="tm-key">${letter}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
      <div id="fight-modal-slot"></div>
    </div>
  `;

  // Bind dock clickable keys
  appRoot.querySelectorAll('[data-kb-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const letter = (btn as HTMLElement).dataset.kbKey!;
      highlightKey(letter);
      fightEngine?.triggerMoveByKey(letter);
    });
  });

  bindMobileTouchControls();

  document.getElementById('btn-cam')?.addEventListener('click', () => {
    state.cameraMode = (((state.cameraMode % 4) + 1) as CameraMode);
    fightEngine?.setCameraMode(state.cameraMode);
    const el = document.getElementById('btn-cam');
    if (el) el.textContent = `📷 Kam ${state.cameraMode}`;
  });

  document.getElementById('btn-zoom')?.addEventListener('click', () => {
    state.graphicsZoom =
      state.graphicsZoom < 1.1 ? 1.22 : state.graphicsZoom < 1.3 ? 1.42 : 1.0;
    fightEngine?.setGraphicsZoom(state.graphicsZoom);
    const el = document.getElementById('btn-zoom');
    if (el) el.textContent = `🔍 ${getZoomLabel(state.graphicsZoom).split(' ')[0]}`;
  });

  document.getElementById('btn-fs')?.addEventListener('click', () => {
    toggleFullscreen();
  });

  document.getElementById('btn-device-switch')?.addEventListener('click', () => {
    state.controlDevice = state.controlDevice === 'mobile' ? 'pc' : 'mobile';
    syncDeviceBodyClass();
    const kb = document.getElementById('keyboard-dock');
    const mob = document.getElementById('mobile-controls-layer');
    const btn = document.getElementById('btn-device-switch');
    if (kb) kb.style.display = state.controlDevice === 'pc' && state.showKeyboardDock ? '' : 'none';
    if (mob) mob.style.display = state.controlDevice === 'mobile' ? '' : 'none';
    if (btn) btn.textContent = state.controlDevice === 'mobile' ? '📱 Tel' : '💻 PK';
  });

  document.getElementById('btn-kit')?.addEventListener('click', () => {
    state.rashguardEnabled = !state.rashguardEnabled;
    fightEngine?.setRashguardMode(state.rashguardEnabled);
    const el = document.getElementById('btn-kit');
    if (el) el.textContent = `👕 ${state.rashguardEnabled ? 'Rash' : 'Pro'}`;
  });

  document.getElementById('btn-mute')?.addEventListener('click', () => {
    sfx.muted = !sfx.muted;
    const el = document.getElementById('btn-mute');
    if (el) el.textContent = sfx.muted ? '🔇' : '🔊';
  });

  document.getElementById('btn-kb-toggle')?.addEventListener('click', () => {
    state.showGuideModal = !state.showGuideModal;
    state.paused = state.showGuideModal;
    fightEngine?.setPaused(state.paused);
    updateFightOverlays();
  });

  document.getElementById('btn-exit')?.addEventListener('click', () => {
    state.screen = 'roster';
    renderRosterScreen();
  });

  document.getElementById('btn-skip-walkout')?.addEventListener('click', () => {
    fightEngine?.skipWalkout();
  });

  document.getElementById('btn-switch-corner')?.addEventListener('click', () => {
    fightEngine?.toggleCornerView();
  });

  document.getElementById('btn-skip-break')?.addEventListener('click', () => {
    fightEngine?.skipWalkout();
  });

  const canvasWrap = document.getElementById('arena-canvas-wrap')!;
  fightEngine = new FightEngine(canvasWrap, p1, p2, {
    mode: state.mode,
    difficulty: state.difficulty,
    rashguardEnabled: state.rashguardEnabled,
    khabibPapakhaInFight: state.khabibPapakhaInFight,
    graphicsZoom: state.graphicsZoom,
    qualityPreset: state.qualityPreset,
    onlineRole: state.mode === 'online' ? netClient.role ?? undefined : undefined,
    netClient: state.mode === 'online' ? netClient : null,
    onHudUpdate: updateHudDom,
    onMoveKeyVisual: highlightKey,
    onFightComplete: showPostFightModal,
  });
}

function highlightKey(letter: string): void {
  const btn = appRoot.querySelector(`[data-kb-key="${letter}"]`);
  if (!btn) return;
  btn.classList.add('pressed');
  const prev = keyClearTimers.get(letter);
  if (prev) window.clearTimeout(prev);
  const t = window.setTimeout(() => btn.classList.remove('pressed'), 160);
  keyClearTimers.set(letter, t);
}

function updateHudDom(snap: FightHudSnapshot): void {
  lastHud = snap;

  const p1HpPct = Math.max(0, (snap.p1.hp / snap.p1.maxHp) * 100);
  const p2HpPct = Math.max(0, (snap.p2.hp / snap.p2.maxHp) * 100);
  const p1StamPct = Math.max(0, (snap.p1.stamina / snap.p1.maxStamina) * 100);
  const p2StamPct = Math.max(0, (snap.p2.stamina / snap.p2.maxStamina) * 100);

  const setW = (id: string, pct: number) => {
    const el = document.getElementById(id);
    if (el) el.style.width = `${pct.toFixed(1)}%`;
  };
  const setTxt = (id: string, txt: string) => {
    const el = document.getElementById(id);
    if (el && el.textContent !== txt) el.textContent = txt;
  };

  setW('p1-hp-bar', p1HpPct);
  setW('p2-hp-bar', p2HpPct);
  setW('p1-stam-bar', p1StamPct);
  setW('p2-stam-bar', p2StamPct);
  setW('p1-adr-bar', snap.p1.adrenaline);
  setW('p2-adr-bar', snap.p2.adrenaline);

  setTxt(
    'p1-hp-text',
    `HP ${Math.round(p1HpPct)}%${snap.p1.isHealing ? ' 💚 Tiklanmoqda' : ''}${snap.p1.cutLevel >= 0.25 ? ' 🩸' : ''}`
  );
  setTxt(
    'p2-hp-text',
    `HP ${Math.round(p2HpPct)}%${snap.p2.isHealing ? ' 💚 Tiklanmoqda' : ''}${snap.p2.cutLevel >= 0.25 ? ' 🩸' : ''}`
  );
  setTxt(
    'p1-move-tag',
    snap.p1.isBlocking
      ? '🛡️ BLOK'
      : snap.p1.lastMoveKey
        ? `[${snap.p1.lastMoveKey}] ${snap.p1.lastMoveLabel}`
        : 'Tayyor'
  );
  setTxt(
    'p2-move-tag',
    snap.p2.isBlocking
      ? '🛡️ BLOK'
      : snap.p2.lastMoveKey
        ? `[${snap.p2.lastMoveKey}] ${snap.p2.lastMoveLabel}`
        : 'Tayyor'
  );
  setTxt('p1-combo-tag', snap.p1.combo >= 2 ? `🔥 ${snap.p1.combo}x KOMBO` : '');
  setTxt('p2-combo-tag', snap.p2.combo >= 2 ? `🔥 ${snap.p2.combo}x KOMBO` : '');

  setTxt(
    'hud-round-tag',
    state.mode === 'training'
      ? 'MASHG‘ULOT REJIMI'
      : snap.phase === 'round_end'
        ? `TANAFFUS • ${snap.round} ROUND OLDIN`
        : `${snap.round} ROUND / ${snap.maxRounds}`
  );
  setTxt(
    'hud-clock',
    state.mode === 'training'
      ? '∞'
      : snap.phase === 'round_end'
        ? formatClock(snap.breakSeconds)
        : formatClock(snap.clockSeconds)
  );

  const walkCard = document.getElementById('hud-walkout-card');
  if (walkCard) {
    if (snap.walkoutBio) {
      const b = snap.walkoutBio;
      const sig = `${b.corner}_${b.name}`;
      walkCard.style.display = 'block';
      if (sig !== lastWalkoutSig) {
        lastWalkoutSig = sig;
        walkCard.className = `walkout-bio-card ${b.corner}`;
        walkCard.innerHTML = `
          <div class="wb-top-name">${b.name}</div>
          <div class="wb-sub-row">
            <span>${b.nickname}</span>
            <span class="wb-ovr">OVR ${b.rating}</span>
          </div>
          <div class="wb-grid">
            <div class="wb-cell"><small>BO‘YI</small><b>${b.heightCm} sm</b></div>
            <div class="wb-cell"><small>VAZNI</small><b>${b.weightKg} kg</b></div>
            <div class="wb-cell"><small>YOSHI</small><b>${b.age} yosh</b></div>
            <div class="wb-cell"><small>JANGLARI</small><b>${b.totalFights} (${b.record})</b></div>
          </div>
          <div class="wb-chant">📣 MUXLISLAR: "${b.chantText}"</div>
        `;
      }
    } else if (lastWalkoutSig !== '') {
      lastWalkoutSig = '';
      walkCard.style.display = 'none';
    }
  }

  const cornerPanel = document.getElementById('hud-corner-panel');
  if (cornerPanel) {
    if (snap.phase === 'round_end') {
      cornerPanel.style.display = 'block';
      setTxt(
        'cb-title',
        `⏱️ TANAFFUS ${formatClock(snap.breakSeconds)} • ${snap.cornerView === 'red' ? 'QIZIL BURCHAK' : 'KO‘K BURCHAK'}`
      );
    } else {
      cornerPanel.style.display = 'none';
    }
  }

  const annEl = document.getElementById('hud-announcer-bar');
  if (annEl) {
    if (snap.announcerText) {
      annEl.style.display = 'block';
      if (annEl.textContent !== snap.announcerText) annEl.textContent = snap.announcerText;
    } else {
      annEl.style.display = 'none';
    }
  }

  const taleEl = document.getElementById('hud-tale-of-tape');
  if (taleEl) {
    if (snap.taleOfTape) {
      const t = snap.taleOfTape;
      const sig = `${t.p1.id}_${t.p2.id}_${state.rashguardEnabled}`;
      taleEl.style.display = 'grid';
      if (sig !== lastTaleSig) {
        lastTaleSig = sig;
        const portraits = generateAllPortraits(state.rashguardEnabled);
        const p1Img = portraits.get(t.p1.id) ?? '';
        const p2Img = portraits.get(t.p2.id) ?? '';
        taleEl.innerHTML = `
          <div class="tot-fighter left">
            <img src="${p1Img}" alt="${t.p1.name}" />
            <div class="tot-fname red">${t.p1.name}</div>
            <div class="tot-fnick">${t.p1.nickname} • OVR ${t.p1.rating}</div>
          </div>

          <div class="tot-center">
            <div class="tot-gold-head">
              <div class="tot-ufc">UFC</div>
              <div class="tot-num">329</div>
            </div>
            <div class="tot-wclass">${t.weightClassTitle}</div>

            <div class="tot-row">
              <span>${t.p1.age}</span>
              <small>AGE / YOSHI</small>
              <span>${t.p2.age}</span>
            </div>
            <div class="tot-row">
              <span>${formatFeetInches(t.p1.heightCm)} <em class="tot-sub">(${t.p1.heightCm} sm)</em></span>
              <small>HEIGHT / BO‘YI</small>
              <span>${formatFeetInches(t.p2.heightCm)} <em class="tot-sub">(${t.p2.heightCm} sm)</em></span>
            </div>
            <div class="tot-row">
              <span>${kgToLbs(t.p1.weightKg)} lbs <em class="tot-sub">(${t.p1.weightKg} kg)</em></span>
              <small>WEIGHT / VAZNI</small>
              <span>${kgToLbs(t.p2.weightKg)} lbs <em class="tot-sub">(${t.p2.weightKg} kg)</em></span>
            </div>
            <div class="tot-row">
              <span>${cmToInches(t.p1.reachCm)}" <em class="tot-sub">(${t.p1.reachCm} sm)</em></span>
              <small>REACH / QULOG‘I</small>
              <span>${cmToInches(t.p2.reachCm)}" <em class="tot-sub">(${t.p2.reachCm} sm)</em></span>
            </div>
            <div class="tot-row">
              <span>${t.p1.record}</span>
              <small>RECORD</small>
              <span>${t.p2.record}</span>
            </div>
          </div>

          <div class="tot-fighter right">
            <img src="${p2Img}" alt="${t.p2.name}" />
            <div class="tot-fname blue">${t.p2.name}</div>
            <div class="tot-fnick">${t.p2.nickname} • OVR ${t.p2.rating}</div>
          </div>
        `;
      }
    } else if (lastTaleSig !== '') {
      lastTaleSig = '';
      taleEl.style.display = 'none';
    }
  }

  const skipBtn = document.getElementById('btn-skip-walkout');
  if (skipBtn) {
    skipBtn.style.display =
      snap.phase === 'walkout_red' ||
      snap.phase === 'walkout_red_warmup' ||
      snap.phase === 'walkout_blue' ||
      snap.phase === 'tale_of_tape'
        ? 'inline-block'
        : 'none';
  }

  const bannerEl = document.getElementById('hud-big-banner');
  if (bannerEl) {
    if (snap.bannerText) {
      bannerEl.style.display = 'block';
      if (bannerEl.textContent !== snap.bannerText) bannerEl.textContent = snap.bannerText;
    } else {
      bannerEl.style.display = 'none';
    }
  }

  const calloutEl = document.getElementById('hud-callouts');
  if (calloutEl) {
    const sig = snap.callouts.map((c) => c.id).join(',');
    if (sig !== lastCalloutSig) {
      lastCalloutSig = sig;
      calloutEl.innerHTML = snap.callouts
        .map(
          (c) =>
            `<div class="callout-badge" style="color:${c.color};border-color:${c.color}66;">${c.text}${c.sub ? `<small>${c.sub}</small>` : ''}</div>`
        )
        .join('');
    }
  }
}

function updateFightOverlays(): void {
  const slot = document.getElementById('fight-modal-slot');
  if (!slot) return;
  slot.innerHTML = state.showGuideModal ? renderGuideModal() : '';
  bindModalClose();
}

function showPostFightModal(winner: 'red' | 'blue' | 'draw', method: string): void {
  const slot = document.getElementById('fight-modal-slot');
  if (!slot || !lastHud) return;
  const p1 = lastHud.p1;
  const p2 = lastHud.p2;
  const winnerName =
    winner === 'red' ? p1.name : winner === 'blue' ? p2.name : 'DURRANG (DRAW)';

  const p1Acc =
    p1.stats.strikesThrown > 0
      ? Math.round((p1.stats.strikesLanded / p1.stats.strikesThrown) * 100)
      : 0;
  const p2Acc =
    p2.stats.strikesThrown > 0
      ? Math.round((p2.stats.strikesLanded / p2.stats.strikesThrown) * 100)
      : 0;

  const canAdvanceGauntlet = state.mode === 'gauntlet' && winner === 'red';

  slot.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card" style="max-width:640px;text-align:center;">
        <div style="font-size:0.78rem;font-weight:900;letter-spacing:2.5px;color:#eab308;">
          OFFICIAL UFC RESULT
        </div>
        <h2 style="font-family:'Teko',sans-serif;font-size:3rem;line-height:0.95;color:${winner === 'red' ? '#4ade80' : winner === 'blue' ? '#f87171' : '#facc15'};">
          ${winner === 'draw' ? 'DURRANG!' : `🏆 G‘OLIB: ${winnerName}`}
        </h2>
        <div style="font-weight:800;color:#e2e8f0;font-size:0.95rem;">
          Usul: ${method} • Raund ${lastHud.round}
        </div>

        <div class="stats-table">
          <div style="color:#ef4444;">${p1.name}</div>
          <div style="color:#94a3b8;">KO‘RSATKICH</div>
          <div style="color:#3b82f6;">${p2.name}</div>

          <div>${p1.stats.strikesLanded} / ${p1.stats.strikesThrown} (${p1Acc}%)</div>
          <div style="color:#94a3b8;">Aniq Zarbalar</div>
          <div>${p2.stats.strikesLanded} / ${p2.stats.strikesThrown} (${p2Acc}%)</div>

          <div>${p1.stats.takedowns}</div>
          <div style="color:#94a3b8;">Takedownlar</div>
          <div>${p2.stats.takedowns}</div>

          <div>${p1.stats.parries}</div>
          <div style="color:#94a3b8;">Perfect Parry</div>
          <div>${p2.stats.parries}</div>

          <div>${p1.stats.maxCombo}x</div>
          <div style="color:#94a3b8;">Eng Katta Kombo</div>
          <div>${p2.stats.maxCombo}x</div>
        </div>

        <div class="btn-group" style="justify-content:center;">
          ${
            canAdvanceGauntlet
              ? `<button class="pill-btn active-green" id="next-gauntlet-btn">KEYINGI RAQIB (${state.gauntletIndex + 2}/${FIGHTERS.length - 1}) →</button>`
              : ''
          }
          <button class="pill-btn active" id="rematch-btn">🔄 Qayta Jang (Rematch)</button>
          <button class="pill-btn" id="back-roster-btn">📋 Jangchi Tanlash</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('next-gauntlet-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.gauntletIndex++;
    startFight();
  });

  document.getElementById('rematch-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    if (state.mode === 'online') {
      if (netClient.role === 'host') {
        netClient.send({
          type: 'start_match',
          p1Id: state.p1Id,
          p2Id: state.p2Id,
          rashguardEnabled: state.rashguardEnabled,
          khabibPapakhaInFight: state.khabibPapakhaInFight,
        });
        startFight();
      } else {
        netClient.send({ type: 'rematch' });
        const btn = document.getElementById('rematch-btn');
        if (btn) btn.textContent = '⏳ Mezbon kutilmoqda...';
      }
      return;
    }
    startFight();
  });

  document.getElementById('back-roster-btn')?.addEventListener('click', () => {
    sfx.playUiClick();
    state.screen = 'roster';
    renderRosterScreen();
  });
}

// Global Tab / Esc shortcut for A–Z Encyclopedia
window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') {
    e.preventDefault();
    state.showGuideModal = !state.showGuideModal;
    if (state.screen === 'roster') {
      renderRosterScreen();
    } else {
      state.paused = state.showGuideModal;
      fightEngine?.setPaused(state.paused);
      updateFightOverlays();
    }
  } else if (e.code === 'Enter' && state.screen === 'fight') {
    fightEngine?.skipWalkout();
  } else if (e.code === 'Escape' && state.showGuideModal) {
    state.showGuideModal = false;
    if (state.screen === 'roster') renderRosterScreen();
    else {
      state.paused = false;
      fightEngine?.setPaused(false);
      updateFightOverlays();
    }
  }
});

renderRosterScreen();
