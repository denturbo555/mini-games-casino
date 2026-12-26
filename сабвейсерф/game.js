import * as THREE from './assets/vendor/three/three.module.js';
import { GLTFLoader } from './assets/vendor/three/addons/loaders/GLTFLoader.js';

// ============================================================================
// Subway Cash — Authentic Mobile 3D Subway Surfers
// Grounded on official Subway Surfers 2025 gameplay & RomShemer Level.fbx:
// - Open 3D Menu with graffiti train_start, backpack bag, sprayCan idlePaint
// - Exact CameraPosition/CameraAim intro sweep + Guard & Dog chase entry
// - Elevated downward-pitched chase camera (ground & train-top)
// - 6 cycling biomes (City, Red-Brick Arches, Steel Bridge, Park, Tunnel, Station)
// - Moving oncoming trains with headlights + parked cargo/passenger trains + ramps
// ============================================================================

const LANES = [2.0, 0.0, -2.0]; // Screen LEFT = +2, CENTER = 0, RIGHT = -2
const LEVEL_SCALE = 10.0;
const ROAD_STEP = 18.0;
const TRAIN_TOP_Y = 2.88;
const TRAIN_BOUNDS = {
    1: { back: -2.76, front: 2.76 },
    3: { back: -2.76, front: 14.76 },
    5: { back: -2.76, front: 26.76 }
};
const RAMP_BACK = -3.79;
const RAMP_FRONT = 2.76;
const START_BALANCE = 0;
const _urlGoal = Number(new URLSearchParams(window.location.search).get('goal') || 0);
const FINISH_DISTANCE = _urlGoal >= 25 ? _urlGoal : 400;

const STORAGE_BANK_KEY = 'subway_casino_bank_v1';
const STORAGE_VIP_KEY = 'subway_casino_vip_v1';
const STORAGE_BET_KEY = 'subway_casino_bet_v1';
const STARTING_BANK = 200;
const TARGET_BANK = 1000;
const MIN_BET = 10;
const CASHOUT_MIN_DIST = 150;
const START_CASINO_MULT = 0.40;
const HOUSE_RAKE = 0.10;

const container = document.getElementById('game-container');
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loaderBar = document.getElementById('loader-bar');
const loaderText = document.getElementById('loader-text');
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const hudEl = document.getElementById('hud');
const pauseBtn = document.getElementById('pause-btn');
const recordPillMenu = document.getElementById('record-pill-menu');
const centerScorePill = document.getElementById('center-score-pill');
const hudMultTag = document.getElementById('hud-mult-tag');
const hudCoinPill = document.getElementById('hud-coin-pill');
const hudCashMini = document.getElementById('hud-cash-mini');
const powerGaugeWrap = document.getElementById('power-gauge-wrap');
const powerGaugeFill = document.getElementById('power-gauge-fill');
const speedLinesEl = document.getElementById('speed-lines');
const milestoneToast = document.getElementById('milestone-toast');
const milestoneToastTxt = document.getElementById('milestone-toast-txt');
const runnerBalanceWrap = document.getElementById('runner-balance-wrap');
const runnerBalanceEl = document.getElementById('runner-balance');
const scoreEl = document.getElementById('score');
const multiplierBadge = document.getElementById('multiplier-badge');
const bestBalanceEl = document.getElementById('best-balance');
const distanceValEl = document.getElementById('distance-val');
const popupsLayer = document.getElementById('popups-layer');
const screenFlash = document.getElementById('screen-flash');
const guardMeterEl = document.getElementById('guard-meter');
const guardBarFill = document.getElementById('guard-bar-fill');
const muteBtn = document.getElementById('mute-btn');

const bankBalanceTop = document.getElementById('bank-balance-top');
const cashoutBtn = document.getElementById('cashout-btn');
const casinoStatusRow = document.getElementById('casino-status-row');
const shieldStatusPill = document.getElementById('shield-status-pill');
const casinoPotPill = document.getElementById('casino-pot-pill');

const slotPopup = document.getElementById('slot-popup');
const slotReelEls = [
    document.getElementById('slot-reel-0'),
    document.getElementById('slot-reel-1'),
    document.getElementById('slot-reel-2')
];
const slotResultText = document.getElementById('slot-result-text');

const startBankVal = document.getElementById('start-bank-val');
const startBetVal = document.getElementById('start-bet-val');
const bankruptStartBanner = document.getElementById('bankrupt-start-banner');
const startBtnLabel = document.getElementById('start-btn-label');

const overBankVal = document.getElementById('over-bank-val');
const overBetVal = document.getElementById('over-bet-val');
const bankruptOverBanner = document.getElementById('bankrupt-over-banner');
const restartBtnLabel = document.getElementById('restart-btn-label');

const riskScreen = document.getElementById('risk-screen');
const riskTag = document.getElementById('risk-tag');
const riskTitle = document.getElementById('risk-title');
const riskRakeNote = document.getElementById('risk-rake-note');
const riskPotVal = document.getElementById('risk-pot-val');
const riskWheelBox = document.getElementById('risk-wheel-box');
const riskWheelIco = document.getElementById('risk-wheel-ico');
const riskStatusTxt = document.getElementById('risk-status-txt');
const riskRedBtn = document.getElementById('risk-red-btn');
const riskBlackBtn = document.getElementById('risk-black-btn');
const riskCollectBtn = document.getElementById('risk-collect-btn');
const riskCollectLabel = document.getElementById('risk-collect-label');

const victoryScreen = document.getElementById('victory-screen');
const victoryBankVal = document.getElementById('victory-bank-val');
const victoryVipBtn = document.getElementById('victory-vip-btn');
const victoryResetBtn = document.getElementById('victory-reset-btn');
const allBetButtons = document.querySelectorAll('.bet-chip-2026');

// Curve Shader Uniforms (ShaderController.cs / WorldCurveManager.cs)
const curveUniforms = {
    uBendX: { value: 0.00055 },
    uBendY: { value: -0.00028 }
};

let curveState = {
    curX: 0.00055,
    curY: -0.00028,
    targetX: 0.0009,
    targetY: -0.00035,
    timer: 0,
    nextSwitch: 5.5
};

function applyCurveShader(material) {
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uBendX = curveUniforms.uBendX;
        shader.uniforms.uBendY = curveUniforms.uBendY;
        shader.vertexShader = `
            uniform float uBendX;
            uniform float uBendY;
        ` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <project_vertex>',
            `
            vec4 mvPosition = vec4( transformed, 1.0 );
            #ifdef USE_INSTANCING
                mvPosition = instanceMatrix * mvPosition;
            #endif
            mvPosition = modelViewMatrix * mvPosition;
            float distZ = max(0.0, -mvPosition.z);
            mvPosition.x += uBendX * distZ * distZ;
            mvPosition.y += uBendY * distZ * distZ;
            gl_Position = projectionMatrix * mvPosition;
            `
        );
    };
    material.customProgramCacheKey = () => 'curved-world-v2';
    return material;
}

// ============================================================================
// Audio Manager
// ============================================================================
class SoundManager {
    constructor() {
        this.muted = false;
        this.unlocked = false;
        this.sounds = {};
        this.theme = null;
        this.ac = null;
        this.loadAll();
    }

    ensureAC() {
        if (this.muted) return null;
        try {
            if (!this.ac) {
                const Ctor = window.AudioContext || window.webkitAudioContext;
                if (!Ctor) return null;
                this.ac = new Ctor();
            }
            if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
            return this.ac;
        } catch (_) {
            return null;
        }
    }

    playTone(f1, f2, dur, type = 'sine', vol = 0.09, delay = 0) {
        const ac = this.ensureAC();
        if (!ac) return;
        try {
            const now = ac.currentTime + delay;
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(f1, now);
            if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(vol, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        } catch (_) {}
    }

    playChip() {
        this.playTone(1580, 1960, 0.055, 'sine', 0.08, 0);
        this.playTone(2260, 2580, 0.065, 'sine', 0.07, 0.045);
    }

    playSlotTick() {
        this.playTone(690, 420, 0.032, 'square', 0.05, 0);
    }

    playJackpot() {
        this.playTone(523.25, 523.25, 0.09, 'triangle', 0.12, 0);
        this.playTone(659.25, 659.25, 0.09, 'triangle', 0.12, 0.075);
        this.playTone(783.99, 783.99, 0.09, 'triangle', 0.12, 0.15);
        this.playTone(1046.5, 1180, 0.24, 'sine', 0.14, 0.225);
    }

    playPenalty() {
        this.playTone(185, 105, 0.18, 'sawtooth', 0.11, 0);
        this.playTone(135, 82, 0.22, 'sawtooth', 0.1, 0.11);
    }

    playShieldBreak() {
        this.playTone(900, 320, 0.2, 'triangle', 0.12, 0);
        this.playTone(520, 780, 0.12, 'sine', 0.09, 0.08);
    }

    loadAll() {
        const files = {
            coin: './assets/sounds/coin.mp3',
            crash: './assets/sounds/crash.mp3',
            swap: './assets/sounds/swap.mp3',
            dodge: './assets/sounds/dodge.wav',
            jump: './assets/sounds/jump.wav',
            roll: './assets/sounds/roll.wav',
            guardStart: './assets/sounds/guard_start.mp3',
            guardClose: './assets/sounds/guard_close.mp3'
        };
        for (const [key, src] of Object.entries(files)) {
            const a = new Audio(src);
            a.preload = 'auto';
            a.volume = key === 'coin' ? 0.45 : 0.6;
            this.sounds[key] = a;
        }
        this.theme = new Audio('./assets/sounds/theme.mp3');
        this.theme.loop = true;
        this.theme.volume = 0.28;
    }

    unlock() {
        if (this.unlocked) return;
        this.unlocked = true;
        this.ensureAC();
        if (!this.muted && this.theme) {
            this.theme.play().catch(() => {});
        }
    }

    play(name, volume = null) {
        if (this.muted || !this.sounds[name]) return;
        try {
            const clone = this.sounds[name].cloneNode();
            clone.volume = volume !== null ? volume : this.sounds[name].volume;
            clone.play().catch(() => {});
        } catch (_) {}
    }

    toggleMute() {
        this.muted = !this.muted;
        muteBtn.textContent = this.muted ? '🔇' : '🔊';
        if (this.theme) {
            if (this.muted) this.theme.pause();
            else if (this.unlocked && gameState === 'playing') this.theme.play().catch(() => {});
        }
    }

    startMusic() {
        if (!this.muted && this.theme) {
            this.theme.currentTime = 0;
            this.theme.play().catch(() => {});
        }
    }

    stopMusic() {
        if (this.theme) this.theme.pause();
    }
}

const sfx = new SoundManager();
muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.toggleMute();
});

// ============================================================================
// Three.js Scene, Sky Dome & Particles
// ============================================================================
let scene, camera, renderer;
let worldGroup, skyDome, particlesGroup;
let hemiLight, sunLight, fillLight;
let templates = {};
let materials = {};
let badgeTextures = {};
let glowTexture = null;
let sparkTexture = null;
let exitDoorTexture = null;
let exitSignTexture = null;
let finishGateSpawned = false;
let finishTimer = 0;

let playerRoot = null;
let playerModel = null;
let playerMixer = null;
let playerActions = {};
let currentPlayerAction = null;
let sprayCanMesh = null;
let speedTrailMesh = null;
let boostAuraMesh = null;
let bubbleShieldMesh = null;
let dustTimer = 0;
let nextToastIdx = 0;
const TOAST_TARGETS = [1000, 5000, 15000, 50000, 100000];

let guardRoot = null;
let guardMixer = null;
let guardActions = {};
let currentGuardAction = null;
let currentDogAction = null;

let gameState = 'loading'; // 'loading' | 'menu' | 'playing' | 'gameover'
let balance = START_BALANCE;
let peakBalance = START_BALANCE;
function safeGetBest() {
    try { return Number(localStorage.getItem('subway_cash_best') || 0); } catch (_) { return 0; }
}
function safeSetBest(val) {
    try { localStorage.setItem('subway_cash_best', String(val)); } catch (_) {}
}
let bestRecord = safeGetBest();
let distanceMeters = 0;
let speed = 13.5;

// Camera transition & shake
let camBlend = 0;
let camShake = 0;
let camPosVec = new THREE.Vector3();
let camLookAtPos = new THREE.Vector3(0, 1.0, 0);

// Player movement state
let targetLane = 1;
let prevLane = 1;
let playerX = 0;
let playerY = 0;
let playerZ = 0;
let playerVY = 0;
let isGrounded = true;
let isRolling = false;
let rollTimer = 0;
let jumpQueued = false;
let rollQueued = false;
let stumbleTimer = 0;
let guardDistance = 2.5;
let invulnTimer = 0;
let leanAngle = 0;

let doubleTimer = 0;

// Casino state
function safeLoadInt(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        const n = parseInt(raw, 10);
        return Number.isFinite(n) && n >= 0 ? n : fallback;
    } catch (_) {
        return fallback;
    }
}
function safeSaveVal(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (_) {}
}
let bank = safeLoadInt(STORAGE_BANK_KEY, STARTING_BANK);
let vipMode = (() => { try { return localStorage.getItem(STORAGE_VIP_KEY) === '1'; } catch (_) { return false; } })();
let betPreset = (() => { try { return localStorage.getItem(STORAGE_BET_KEY) || '25'; } catch (_) { return '25'; } })();
let activeBet = 0;
let casinoMult = START_CASINO_MULT;
let bonusChips = 0;
let hasCrashShield = false;
let slotAnim = null;
let riskPot = 0;
let riskSpinning = false;
let riskResolved = false;

// World chunks & entities
// 0 = City (buildings), 1 = Open Red Walls + Bushes, 2 = Park (forest_3),
// 3 = Steel Bridge (bridge), 4 = Brick Tunnel (tunnel_m), 5 = Station (subway_3)
let roadChunks = [];
let nextChunkZ = -ROAD_STEP * 2;
let chunkCounter = 0;
let biomeIndex = 0;
let biomeTileIndex = 0;
const BIOME_LENGTHS = [6, 4, 6, 6, 2, 6];

let obstacles = [];
let pickups = [];
let particles = [];

function formatRubles(val) {
    return Math.max(0, Math.floor(val)).toLocaleString('en-US');
}

function createSkyTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#1373e6');
    grad.addColorStop(0.45, '#3cb5ff');
    grad.addColorStop(0.76, '#96e5ff');
    grad.addColorStop(1.0, '#daf8ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    const clouds = [
        [80, 250, 42], [115, 245, 52], [155, 255, 36],
        [330, 220, 46], [372, 212, 56], [418, 224, 38],
        [220, 285, 34], [252, 280, 42], [285, 288, 30]
    ];
    for (const [cx, cy, r] of clouds) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createRadialGlowTexture(inner, mid, outer) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createBadgeTexture(text, bgStart, bgEnd, textColor = '#ffffff', strokeColor = '#07140b') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.clearRect(0, 0, 256, 128);
    ctx.save();
    ctx.shadowColor = bgStart;
    ctx.shadowBlur = 16;
    const grad = ctx.createLinearGradient(0, 14, 0, 114);
    grad.addColorStop(0, bgStart);
    grad.addColorStop(1, bgEnd);
    ctx.fillStyle = grad;
    roundRect(ctx, 18, 20, 220, 88, 26);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 6;
    ctx.strokeStyle = strokeColor;
    roundRect(ctx, 18, 20, 220, 88, 26);
    ctx.stroke();

    ctx.font = text === '÷2'
        ? '900 62px "Arial Black", Arial, sans-serif'
        : '900 54px Montserrat, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(text, 128, 66);
    ctx.fillStyle = textColor;
    ctx.fillText(text, 128, 66);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function initBadgeTextures() {
    badgeTextures['+100'] = createBadgeTexture('+100', '#2dff7a', '#06993d', '#ffffff', '#052b12');
    badgeTextures['+250'] = createBadgeTexture('+250', '#38ff99', '#00a859', '#ffffff', '#052b12');
    badgeTextures['+500'] = createBadgeTexture('+500', '#00f59b', '#008c6b', '#fff8b3', '#03291b');
    badgeTextures['+1000'] = createBadgeTexture('+1000', '#ffd93b', '#ff8800', '#ffffff', '#3d1c00');
    badgeTextures['-500'] = createBadgeTexture('-500', '#ff4757', '#a80018', '#ffffff', '#290005');
    badgeTextures['-1500'] = createBadgeTexture('-1500', '#ff3045', '#870011', '#ffd6d6', '#290005');
    badgeTextures['-5000'] = createBadgeTexture('-5000', '#ff1736', '#5e000b', '#ffffff', '#1a0003');
    badgeTextures['÷2'] = createBadgeTexture('÷2', '#ff2942', '#940014', '#ffffff', '#2b0005');
    badgeTextures['2X'] = createBadgeTexture('2X ★', '#ffe347', '#ff7b00', '#ffffff', '#3d1800');
    badgeTextures['🎰'] = createBadgeTexture('🎰 СЛОТ', '#ffe347', '#d97706', '#ffffff', '#3d1c00');
    badgeTextures['🛡️'] = createBadgeTexture('🛡️ ЩИТ', '#4df5ff', '#0284c7', '#ffffff', '#042038');
    badgeTextures['☠️'] = createBadgeTexture('☠️ НАЛОГ', '#ff3b4e', '#6e0014', '#ffffff', '#290005');
    glowTexture = createRadialGlowTexture('rgba(255,244,150,0.85)', 'rgba(255,200,40,0.35)', 'rgba(255,180,0,0)');
    sparkTexture = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0)');
    exitDoorTexture = createExitDoorTexture();
    exitSignTexture = createExitSignTexture();
}

function createExitDoorTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Brushed metro bulkhead wall around the open doorway
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 512);
    wallGrad.addColorStop(0, '#23324d');
    wallGrad.addColorStop(0.5, '#172338');
    wallGrad.addColorStop(1, '#0e1726');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle metallic wall panel grid lines
    ctx.strokeStyle = 'rgba(130, 175, 255, 0.14)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }

    // Yellow-black hazard threshold stripes on lower piers
    ctx.fillStyle = '#f5b800';
    ctx.fillRect(0, 446, 512, 66);
    ctx.fillStyle = '#111622';
    for (let sx = -64; sx < 576; sx += 36) {
        ctx.beginPath();
        ctx.moveTo(sx, 512);
        ctx.lineTo(sx + 18, 512);
        ctx.lineTo(sx + 48, 446);
        ctx.lineTo(sx + 30, 446);
        ctx.closePath();
        ctx.fill();
    }

    // Glowing emerald archway surround
    const dx = 92, dy = 86, dw = 328, dh = 426;
    ctx.fillStyle = '#073b29';
    ctx.fillRect(dx - 16, dy - 16, dw + 32, dh + 16);
    ctx.strokeStyle = '#38ff99';
    ctx.lineWidth = 8;
    ctx.strokeRect(dx - 8, dy - 8, dw + 16, dh + 8);

    // Deep open dark metro doorway interior (inviting the runner inside)
    const innerGrad = ctx.createRadialGradient(256, 360, 20, 256, 290, 250);
    innerGrad.addColorStop(0, '#13573d');
    innerGrad.addColorStop(0.55, '#071b24');
    innerGrad.addColorStop(1, '#02070d');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(dx, dy, dw, dh);

    // Swung-open heavy subway exit door leaves with glass windows on left & right sides
    for (const side of [0, 1]) {
        const lx = side === 0 ? dx + 4 : dx + dw - 54;
        ctx.fillStyle = '#2c3d59';
        ctx.fillRect(lx, dy + 8, 50, dh - 14);
        ctx.strokeStyle = '#7ea6e0';
        ctx.lineWidth = 3;
        ctx.strokeRect(lx + 2, dy + 10, 46, dh - 18);
        // Glass porthole inside swung door leaf
        ctx.fillStyle = '#5be8ff';
        ctx.globalAlpha = 0.35;
        ctx.fillRect(lx + 10, dy + 36, 30, 128);
        ctx.globalAlpha = 1;
        // Push crash-bar
        ctx.fillStyle = '#d9e4f5';
        ctx.fillRect(lx + 6, dy + 220, 38, 14);
    }

    // Glowing floor entry chevrons inside threshold
    ctx.fillStyle = 'rgba(56, 255, 153, 0.72)';
    for (let cy = 468; cy >= 330; cy -= 48) {
        ctx.beginPath();
        ctx.moveTo(256, cy - 22);
        ctx.lineTo(316, cy);
        ctx.lineTo(298, cy + 12);
        ctx.lineTo(256, cy - 4);
        ctx.lineTo(214, cy + 12);
        ctx.lineTo(196, cy);
        ctx.closePath();
        ctx.fill();
    }

    // Small header label right on the door lintel
    ctx.fillStyle = '#062617';
    ctx.fillRect(156, 24, 200, 48);
    ctx.strokeStyle = '#38ff99';
    ctx.lineWidth = 4;
    ctx.strokeRect(156, 24, 200, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px Montserrat, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', 256, 49);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function createExitSignTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 176;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#0c1526';
    roundRect(ctx, 4, 4, 504, 168, 22);
    ctx.fill();

    const g = ctx.createLinearGradient(0, 14, 0, 162);
    g.addColorStop(0, '#1dff8a');
    g.addColorStop(0.5, '#07b85a');
    g.addColorStop(1, '#047a3b');
    ctx.fillStyle = g;
    roundRect(ctx, 14, 14, 484, 148, 16);
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = '#eafff3';
    roundRect(ctx, 18, 18, 476, 140, 14);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#033319';
    ctx.font = '900 106px Montserrat, Arial Black, sans-serif';
    ctx.strokeText('EXIT', 256, 92);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('EXIT', 256, 92);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

function initThree() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6cc6ff);
    scene.fog = new THREE.Fog(0x9ce2ff, 52, 155);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 220);
    camera.position.set(-1.3, 1.45, 2.3);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x4b5878, 1.58);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff4d6, 1.75);
    sunLight.position.set(14, 28, -12);
    scene.add(sunLight);

    fillLight = new THREE.DirectionalLight(0x9ad8ff, 0.65);
    fillLight.position.set(-10, 8, 18);
    scene.add(fillLight);

    // Lightweight procedural sky-city environment for 2026 PBR specular highlights
    const envCanvas = document.createElement('canvas');
    envCanvas.width = 64;
    envCanvas.height = 32;
    const ectx = envCanvas.getContext('2d');
    const eg = ectx.createLinearGradient(0, 0, 0, 32);
    eg.addColorStop(0.0, '#5ec8ff');
    eg.addColorStop(0.45, '#e8f7ff');
    eg.addColorStop(0.55, '#a8b8d8');
    eg.addColorStop(1.0, '#3a4664');
    ectx.fillStyle = eg;
    ectx.fillRect(0, 0, 64, 32);
    const envTex = new THREE.CanvasTexture(envCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    envTex.colorSpace = THREE.SRGBColorSpace;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;

    const skyGeo = new THREE.SphereGeometry(175, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
        map: createSkyTexture(),
        color: 0xffffff,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
    });
    skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    particlesGroup = new THREE.Group();
    scene.add(particlesGroup);

    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(onResize).observe(container);
    }
    window.addEventListener('resize', onResize);
}

function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
}

// ============================================================================
// Asset Loading
// ============================================================================
async function loadAssets() {
    initBadgeTextures();

    const texLoader = new THREE.TextureLoader();
    const loadTex = (url) => new Promise((resolve, reject) => {
        texLoader.load(url, (t) => {
            t.flipY = false;
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = 4;
            resolve(t);
        }, undefined, reject);
    });

    const gltfLoader = new GLTFLoader();
    const loadGLB = (url, progressWeight, baseProgress) => new Promise((resolve, reject) => {
        gltfLoader.load(
            url,
            resolve,
            (xhr) => {
                if (xhr.total > 0) {
                    const pct = Math.min(99, Math.round(baseProgress + (xhr.loaded / xhr.total) * progressWeight));
                    loaderBar.style.width = `${pct}%`;
                    loaderText.textContent = `Загрузка 3D моделей... ${pct}%`;
                }
            },
            reject
        );
    });

    loaderBar.style.width = '10%';
    loaderText.textContent = 'Загрузка текстур...';

    const [mainTex, trainsTex, trainStartTex, slickTex, enemiesTex, shadowTex] = await Promise.all([
        loadTex('./assets/textures/maintx.png'),
        loadTex('./assets/textures/trains.png'),
        loadTex('./assets/textures/train_start.png'),
        loadTex('./assets/textures/avatar_slick.png'),
        loadTex('./assets/textures/enemies.png'),
        loadTex('./assets/textures/shadow.png')
    ]);

    materials.main = applyCurveShader(new THREE.MeshStandardMaterial({ map: mainTex, side: THREE.DoubleSide, roughness: 0.90, metalness: 0.02 }));
    materials.trains = applyCurveShader(new THREE.MeshStandardMaterial({ map: trainsTex, side: THREE.DoubleSide, roughness: 0.34, metalness: 0.28 }));
    materials.trainStart = applyCurveShader(new THREE.MeshStandardMaterial({ map: trainStartTex, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.22 }));
    materials.shadow = applyCurveShader(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.68 }));
    materials.slick = applyCurveShader(new THREE.MeshStandardMaterial({ map: slickTex, roughness: 0.55, metalness: 0.08 }));
    materials.guard = applyCurveShader(new THREE.MeshStandardMaterial({ map: enemiesTex, roughness: 0.58, metalness: 0.08 }));
    materials.trainMetal = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0x3b4863, roughness: 0.30, metalness: 0.62 }));
    materials.trainLedCyan = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0x52f5ff }));
    materials.trainLedAmber = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0xffb830 }));
    materials.cityDarkMetal = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0x1e2536, roughness: 0.34, metalness: 0.72 }));
    materials.citySilver = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0xc8d4e6, roughness: 0.26, metalness: 0.62 }));
    materials.cityNavy = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0x1642a8, roughness: 0.36, metalness: 0.28 }));
    materials.cityTeal = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0x0d889c, roughness: 0.38, metalness: 0.32 }));
    materials.cityCoral = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0xff3b58, roughness: 0.36, metalness: 0.12 }));
    materials.cityWhiteMatte = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0xf4f7fc, roughness: 0.45, metalness: 0.05 }));
    materials.cityWindshield = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0x0b1529, roughness: 0.08, metalness: 0.55 }));
    materials.cityGold = applyCurveShader(new THREE.MeshStandardMaterial({ color: 0xffc82b, roughness: 0.24, metalness: 0.78 }));
    materials.cityLedRed = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0xff2b4a }));
    materials.cityWhiteGlow = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0xf4fcff }));
    materials.headlight = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0xf4fcff }));
    materials.headlightGlow = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }));
    materials.coinGlow = applyCurveShader(new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));

    const [levelGltf, playerGltf, guardGltf] = await Promise.all([
        loadGLB('./assets/models/level_props.glb', 45, 15),
        loadGLB('./assets/models/player.glb', 25, 60),
        loadGLB('./assets/models/guard.glb', 15, 85)
    ]);

    loaderBar.style.width = '100%';
    loaderText.textContent = 'Готово!';

    const mapGltfMaterial = (m, fallbackMat) => {
        const n = m?.name;
        if (n === 'trains' || n === 'train_glass') return materials.trains;
        if (n === 'train_start') return materials.trainStart;
        if (n === 'shadow') return materials.shadow;
        if (n === 'avatar_slick') return materials.slick;
        if (n === 'guard_texture') return materials.guard;
        if (n === 'city_dark_metal') return materials.cityDarkMetal;
        if (n === 'city_silver') return materials.citySilver;
        if (n === 'city_navy') return materials.cityNavy;
        if (n === 'city_teal') return materials.cityTeal;
        if (n === 'city_coral') return materials.cityCoral;
        if (n === 'city_white_matte') return materials.cityWhiteMatte;
        if (n === 'city_windshield') return materials.cityWindshield;
        if (n === 'city_gold') return materials.cityGold;
        if (n === 'city_led_cyan') return materials.trainLedCyan;
        if (n === 'city_led_amber') return materials.trainLedAmber;
        if (n === 'city_led_red') return materials.cityLedRed;
        if (n === 'city_white_glow') return materials.cityWhiteGlow;
        return fallbackMat;
    };
    materials._resolve = mapGltfMaterial;

    levelGltf.scene.traverse((obj) => {
        if (obj.isMesh) {
            obj.frustumCulled = false;
            if (Array.isArray(obj.material)) {
                obj.material = obj.material.map(m => mapGltfMaterial(m, materials.main));
            } else {
                obj.material = mapGltfMaterial(obj.material, materials.main);
            }
        }
    });
    for (const child of levelGltf.scene.children) {
        templates[child.name] = child;
    }

    setupPlayer(playerGltf);
    setupGuard(guardGltf);

    bestBalanceEl.textContent = `${formatRubles(bestRecord)} ₽`;
}

function setupPlayer(gltf) {
    playerRoot = new THREE.Group();
    playerModel = gltf.scene;
    playerModel.scale.setScalar(13.0);
    playerModel.traverse((obj) => {
        if (obj.isMesh) {
            obj.frustumCulled = false;
            if (obj.name === 'jumpBooster' || obj.parent?.name === 'jumpBooster') {
                obj.visible = false;
            } else if (obj.name === 'sprayCan' || obj.parent?.name === 'sprayCan') {
                obj.material = materials._resolve(obj.material, materials.main);
                sprayCanMesh = obj;
            } else {
                obj.material = Array.isArray(obj.material)
                    ? obj.material.map(m => materials._resolve(m, materials.slick))
                    : materials._resolve(obj.material, materials.slick);
            }
        }
    });
    playerRoot.add(playerModel);

    const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMesh = new THREE.Mesh(shadowGeo, materials.shadow);
    shadowMesh.position.y = 0.04;
    playerRoot.add(shadowMesh);

    // 2026 Neon Cyan Speed Ribbon Trail under feet (visible during 2X / high speed)
    const trailCanvas = document.createElement('canvas');
    trailCanvas.width = 64;
    trailCanvas.height = 128;
    const tCtx = trailCanvas.getContext('2d');
    const tGrad = tCtx.createLinearGradient(0, 0, 0, 128);
    tGrad.addColorStop(0.0, 'rgba(80, 245, 255, 0.92)');
    tGrad.addColorStop(0.45, 'rgba(0, 180, 255, 0.45)');
    tGrad.addColorStop(1.0, 'rgba(0, 120, 255, 0.0)');
    tCtx.fillStyle = tGrad;
    tCtx.fillRect(14, 0, 36, 128);
    const trailTex = new THREE.CanvasTexture(trailCanvas);
    trailTex.colorSpace = THREE.SRGBColorSpace;
    const trailGeo = new THREE.PlaneGeometry(0.95, 3.8);
    trailGeo.rotateX(-Math.PI / 2);
    const trailMat = applyCurveShader(new THREE.MeshBasicMaterial({
        map: trailTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    }));
    speedTrailMesh = new THREE.Mesh(trailGeo, trailMat);
    speedTrailMesh.position.set(0, 0.08, -1.9);
    speedTrailMesh.visible = false;
    speedTrailMesh.frustumCulled = false;
    playerRoot.add(speedTrailMesh);

    // 2026 Golden/Cyan Boost Aura Halo around runner
    const auraGeo = new THREE.PlaneGeometry(1.9, 1.9);
    const auraMat = applyCurveShader(new THREE.MeshBasicMaterial({
        map: glowTexture,
        color: 0x4df5ff,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    }));
    boostAuraMesh = new THREE.Mesh(auraGeo, auraMat);
    boostAuraMesh.position.set(0, 0.85, -0.05);
    boostAuraMesh.visible = false;
    boostAuraMesh.frustumCulled = false;
    playerRoot.add(boostAuraMesh);

    // 2026 Subway Surfers City Bubble Energy Shield around runner during 2X
    const shieldGeo = new THREE.SphereGeometry(0.95, 20, 14);
    const shieldMat = applyCurveShader(new THREE.MeshBasicMaterial({
        color: 0x62f2ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }));
    bubbleShieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    bubbleShieldMesh.position.set(0, 0.78, 0);
    bubbleShieldMesh.visible = false;
    bubbleShieldMesh.frustumCulled = false;
    playerRoot.add(bubbleShieldMesh);

    scene.add(playerRoot);

    playerMixer = new THREE.AnimationMixer(playerModel);
    for (const clip of gltf.animations) {
        const action = playerMixer.clipAction(clip);
        if (
            clip.name === 'jump' || clip.name === 'dodgeLeft' || clip.name === 'dodgeRight' ||
            clip.name === 'roll' || clip.name === 'landing' || clip.name === 'introRun' ||
            clip.name.startsWith('stumble') || clip.name.startsWith('death_') || clip.name === 'caught'
        ) {
            action.setLoop(THREE.LoopOnce);
            action.clampWhenFinished = true;
        }
        playerActions[clip.name] = action;
    }

    playerMixer.addEventListener('finished', (e) => {
        if (gameState !== 'playing') return;
        const finishedName = e.action.getClip().name;
        if (finishedName === 'jump') {
            if (!isGrounded) playPlayerAnim('hangtime', 0.08);
        } else if (!finishedName.startsWith('death_') && finishedName !== 'caught') {
            if (isGrounded && !isRolling) {
                playPlayerAnim('run', 0.08);
            }
        }
    });

    playPlayerAnim(playerActions['idlePaint'] ? 'idlePaint' : 'run', 0);
}

function playPlayerAnim(name, fade = 0.09) {
    const next = playerActions[name] || playerActions['run'];
    if (!next || next === currentPlayerAction) return;
    if (currentPlayerAction) currentPlayerAction.fadeOut(fade);
    next.reset().fadeIn(fade).play();
    currentPlayerAction = next;
}

function setupGuard(gltf) {
    guardRoot = new THREE.Group();
    const model = gltf.scene;
    model.scale.setScalar(10.5);
    model.traverse((obj) => {
        if (obj.isMesh) {
            obj.frustumCulled = false;
            obj.material = Array.isArray(obj.material)
                ? obj.material.map(m => materials._resolve(m, materials.guard))
                : materials._resolve(obj.material, materials.guard);
        }
        if (obj.name === 'dog_prefab') {
            obj.position.x = -0.06;
            obj.position.z = 0.02;
        }
    });
    guardRoot.add(model);

    const shadowGeo = new THREE.PlaneGeometry(1.5, 1.3);
    shadowGeo.rotateX(-Math.PI / 2);
    const gShadow = new THREE.Mesh(shadowGeo, materials.shadow);
    gShadow.position.set(0, 0.04, -0.8);
    guardRoot.add(gShadow);

    scene.add(guardRoot);

    guardMixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
        const action = guardMixer.clipAction(clip);
        if (
            clip.name === 'Guard_jump' || clip.name === 'Guard_dodgeLeft' || clip.name === 'Guard_dodgeRigth' ||
            clip.name === 'Guard_grap after' || clip.name === 'catch_1' || clip.name === 'catchPlayer' ||
            clip.name === 'Dog_jump' || clip.name === 'catch' ||
            clip.name === 'playIntro_1' || clip.name === 'playIntro'
        ) {
            action.setLoop(THREE.LoopOnce);
            action.clampWhenFinished = true;
        }
        guardActions[clip.name] = action;
    }

    guardMixer.addEventListener('finished', (e) => {
        if (gameState !== 'playing') return;
        const n = e.action.getClip().name;
        if ((n.startsWith('Guard_') || n === 'playIntro_1') && n !== 'catch_1' && n !== 'catchPlayer') {
            playGuardAnim('Guard_Run', 0.12);
        } else if ((n.startsWith('Dog_') || n === 'playIntro') && n !== 'catch') {
            playDogAnim('Dog_Run', 0.12);
        }
    });

    playGuardAnim('Guard_Run', 0);
    playDogAnim('Dog_Run', 0);
}

function playGuardAnim(name, fade = 0.1) {
    const next = guardActions[name] || guardActions['Guard_Run'];
    if (!next || next === currentGuardAction) return;
    if (currentGuardAction) currentGuardAction.fadeOut(fade);
    next.reset().fadeIn(fade).play();
    currentGuardAction = next;
}

function playDogAnim(name, fade = 0.1) {
    const next = guardActions[name] || guardActions['Dog_Run'];
    if (!next || next === currentDogAction) return;
    if (currentDogAction) currentDogAction.fadeOut(fade);
    next.reset().fadeIn(fade).play();
    currentDogAction = next;
}

// ============================================================================
// 3D Particles
// ============================================================================
function spawnBurst(x, y, z, colorHex, count = 8, spread = 1.6, isDust = false) {
    for (let i = 0; i < count; i++) {
        const mat = applyCurveShader(new THREE.MeshBasicMaterial({
            map: sparkTexture,
            color: colorHex,
            transparent: true,
            opacity: isDust ? 0.32 : 0.95,
            blending: isDust ? THREE.NormalBlending : THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        }));
        const sz = isDust ? 0.24 : 0.32;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
        mesh.position.set(x, y, z);
        mesh.frustumCulled = false;
        particlesGroup.add(mesh);

        particles.push({
            mesh,
            vx: (Math.random() - 0.5) * spread * 2.0,
            vy: isDust ? (0.45 + Math.random() * 0.5) : (1.5 + Math.random() * spread * 2.2),
            vz: (Math.random() - 0.5) * spread * 1.8,
            life: isDust ? (0.28 + Math.random() * 0.14) : (0.42 + Math.random() * 0.2),
            maxLife: isDust ? 0.42 : 0.62
        });
    }
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
            particlesGroup.remove(p.mesh);
            p.mesh.material.dispose();
            particles.splice(i, 1);
            continue;
        }
        p.vy -= 9.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const alpha = THREE.MathUtils.clamp(p.life / p.maxLife, 0, 1);
        p.mesh.material.opacity = alpha;
        p.mesh.scale.setScalar(0.6 + (1 - alpha) * 0.7);
    }
}

// ============================================================================
// World Generation — Exact Intro Environment + 6 Cycling Subway Surfers Biomes
// ============================================================================
function spawnMesh(name, scale = LEVEL_SCALE) {
    const src = templates[name];
    if (!src) return null;
    const clone = src.clone();
    clone.scale.set(scale, scale, scale);
    clone.frustumCulled = false;
    return clone;
}

function createBadgeMesh(key) {
    const tex = badgeTextures[key];
    const mat = applyCurveShader(new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false
    }));
    const geo = new THREE.PlaneGeometry(1.45, 0.72);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    return mesh;
}

function spawnIntroEnvironment() {
    // Authentic Intro_environment from Level.glb:
    // Graffiti train_start + train_sub on left track (+2.0) ONLY — right side open for camera sweep!
    const introGroup = new THREE.Group();

    const tStart = spawnMesh('train_start');
    if (tStart) {
        tStart.position.set(2.0, 0, -2.2);
        introGroup.add(tStart);
    }
    const tSub1 = spawnMesh('train_sub');
    if (tSub1) {
        tSub1.position.set(2.0, 0, -2.2);
        introGroup.add(tSub1);
    }
    const tSub2 = spawnMesh('train_sub');
    if (tSub2) {
        tSub2.position.set(2.0, 0, 3.66);
        introGroup.add(tSub2);
    }
    const bag = spawnMesh('bag');
    if (bag) {
        bag.position.set(0.55, 0.08, -1.55);
        bag.rotation.y = 0.5;
        introGroup.add(bag);
    }
    const sig = spawnMesh('lightSignal');
    if (sig) {
        sig.position.set(-1.0, 0, 10.5);
        introGroup.add(sig);
    }

    worldGroup.add(introGroup);
    roadChunks.push({ group: introGroup, zStart: -18, zEnd: 6 });
}

function spawnRoadTile(zStart, spawnContent = true) {
    const group = new THREE.Group();
    group.position.set(0, 0, zStart);

    // First 6 tiles (108m) are always Red-Brick Arches + City so Intro & Opening look authentic
    if (chunkCounter >= 6) {
        if (biomeTileIndex >= BIOME_LENGTHS[biomeIndex]) {
            biomeIndex = (biomeIndex + 1) % BIOME_LENGTHS.length;
            biomeTileIndex = 0;
        }
    }

    // 0: City, 1: Red-Brick Arches, 2: Park/Trees, 3: Steel Truss Bridge, 4: Brick Tunnel, 5: Station
    if (biomeIndex === 4) {
        // Brick Tunnel (36m = 2 tiles)
        if (biomeTileIndex === 0) {
            const roadT = spawnMesh('road_tunnels');
            if (roadT) group.add(roadT);
            const tun = spawnMesh('tunnel_m');
            if (tun) group.add(tun);
            obstacles.push(
                { kind: 'wall', isMoving: false, movingActive: false, triggerZ: 0, speedZ: 0, lane: 0, mesh: tun, zMin: zStart + 10.6, zMax: zStart + 24.2, topY: 9.0, hit: false },
                { kind: 'wall', isMoving: false, movingActive: false, triggerZ: 0, speedZ: 0, lane: 2, mesh: tun, zMin: zStart + 10.6, zMax: zStart + 24.2, topY: 9.0, hit: false }
            );
            spawnBonusLine(1, zStart + 12.5, 2, 4.5, 0.95, '+250');
        }
    } else if (biomeIndex === 1) {
        // Open-sky red retaining walls with green bushes along the top ledges
        const roadMesh = spawnMesh('road');
        if (roadMesh) group.add(roadMesh);
        for (const bz of [4.0, 13.0]) {
            const b1 = spawnMesh('bush');
            if (b1) { b1.position.set(3.6, 3.2, bz); group.add(b1); }
            const b2 = spawnMesh('bush');
            if (b2) { b2.position.set(-3.6, 3.2, bz + 2.0); group.add(b2); }
        }
        if (biomeTileIndex % 2 === 0) addTrackSignals(group, biomeTileIndex);
    } else if (biomeIndex === 2) {
        // Tree-lined Park Curve (108m)
        const roadMesh = spawnMesh('road');
        if (roadMesh) group.add(roadMesh);
        if (biomeTileIndex === 0) {
            const forest = spawnMesh('forest_3');
            if (forest) group.add(forest);
        }
        if (biomeTileIndex % 2 === 0) addTrackSignals(group, biomeTileIndex);
    } else if (biomeIndex === 3) {
        // Blue Steel Truss Bridge (108m)
        const roadMesh = spawnMesh('road');
        if (roadMesh) group.add(roadMesh);
        if (biomeTileIndex === 0) {
            const br = spawnMesh('bridge');
            if (br) group.add(br);
        }
    } else if (biomeIndex === 5) {
        // Subway Station (108m)
        const roadMesh = spawnMesh('road');
        if (roadMesh) group.add(roadMesh);
        if (biomeTileIndex === 0) {
            const sub = spawnMesh('subway_3');
            if (sub) group.add(sub);
        }
        if (biomeTileIndex % 2 === 0) addTrackSignals(group, biomeTileIndex);
    } else {
        // City Buildings + Red Walls (108m)
        const roadMesh = spawnMesh('road');
        if (roadMesh) group.add(roadMesh);
        if (biomeTileIndex % 2 === 0) {
            const bRight = spawnMesh('buildings');
            if (bRight) group.add(bRight);

            const bLeft = spawnMesh('buildings');
            if (bLeft) {
                bLeft.scale.set(-LEVEL_SCALE, LEVEL_SCALE, LEVEL_SCALE);
                group.add(bLeft);
            }
        }
        if (biomeTileIndex % 2 === 1) addTrackSignals(group, biomeTileIndex);
    }

    worldGroup.add(group);
    roadChunks.push({ group, zStart, zEnd: zStart + ROAD_STEP });

    // Clear runway in the last 36m before EXIT finish gate so the doorway is clearly visible and unobstructed
    const nearFinish = zStart >= FINISH_DISTANCE - 38;
    const pastFinish = zStart >= FINISH_DISTANCE + 8;

    // First ~54m after player (chunks 0..4) are smooth intro runway before obstacles start!
    if (spawnContent && chunkCounter >= 5 && biomeIndex !== 4 && !nearFinish && !pastFinish) {
        populateTile(zStart, chunkCounter);
    } else if (spawnContent && chunkCounter === 3) {
        // Intro starter coin/bonus arc like in the 2025 video (0:15)
        spawnBonusLine(1, zStart + 4.0, 3, 3.0, 0.95, '+100');
    } else if (spawnContent && nearFinish && !pastFinish && zStart < FINISH_DISTANCE - 4) {
        spawnBonusLine(1, zStart + 2.0, 3, 3.2, 0.95, '+250');
    }

    if (!finishGateSpawned && zStart <= FINISH_DISTANCE && zStart + ROAD_STEP > FINISH_DISTANCE) {
        finishGateSpawned = true;
        spawnExitGate(FINISH_DISTANCE);
    }
    chunkCounter++;
    if (chunkCounter > 6) biomeTileIndex++;
}

function spawnExitGate(zPos) {
    const gate = new THREE.Group();
    gate.position.set(0, 0, zPos);

    const doorMat = applyCurveShader(new THREE.MeshBasicMaterial({
        map: exitDoorTexture,
        side: THREE.DoubleSide
    }));
    const signMat = applyCurveShader(new THREE.MeshBasicMaterial({
        map: exitSignTexture,
        side: THREE.DoubleSide
    }));
    const pillarMat = materials.cityDarkMetal || applyCurveShader(new THREE.MeshStandardMaterial({ color: 0x1e2536, roughness: 0.35, metalness: 0.65 }));
    const rimMat = materials.trainLedCyan || applyCurveShader(new THREE.MeshBasicMaterial({ color: 0x38ff99 }));
    const darkInteriorMat = applyCurveShader(new THREE.MeshBasicMaterial({ color: 0x02060c, side: THREE.DoubleSide }));

    // Textured EXIT doorway wall spanning the tracks
    const doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.4), doorMat);
    doorMesh.rotation.y = Math.PI;
    doorMesh.position.set(0, 2.2, 0);
    gate.add(doorMesh);

    // 3D dark corridor box immediately behind the door so entering feels 3D
    const tunnelBack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.9, 3.2), darkInteriorMat);
    tunnelBack.position.set(0, 1.95, 1.65);
    gate.add(tunnelBack);

    // Left & Right 3D station pillars and top beam
    const pillarGeo = new THREE.BoxGeometry(0.48, 4.7, 0.62);
    const pLeft = new THREE.Mesh(pillarGeo, pillarMat);
    pLeft.position.set(-3.55, 2.35, -0.05);
    gate.add(pLeft);

    const pRight = new THREE.Mesh(pillarGeo, pillarMat);
    pRight.position.set(3.55, 2.35, -0.05);
    gate.add(pRight);

    const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.45, 0.72), pillarMat);
    headerBeam.position.set(0, 4.55, -0.05);
    gate.add(headerBeam);

    // Glowing overhead EXIT sign above the door
    const exitSignBack = new THREE.Mesh(new THREE.BoxGeometry(3.55, 1.25, 0.28), pillarMat);
    exitSignBack.position.set(0, 5.25, -0.08);
    gate.add(exitSignBack);

    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 1.12), signMat);
    exitSign.rotation.y = Math.PI;
    exitSign.position.set(0, 5.25, -0.24);
    gate.add(exitSign);

    // Glowing green side neon strips along the doorway jambs
    const stripGeo = new THREE.BoxGeometry(0.12, 3.7, 0.16);
    const sL = new THREE.Mesh(stripGeo, rimMat);
    sL.position.set(-2.28, 1.85, -0.08);
    gate.add(sL);
    const sR = new THREE.Mesh(stripGeo, rimMat);
    sR.position.set(2.28, 1.85, -0.08);
    gate.add(sR);

    gate.traverse((o) => { o.frustumCulled = false; });
    worldGroup.add(gate);
}

function addTrackSignals(group, idx) {
    // Signal poles stand on the narrow dividers BETWEEN tracks (x = +1.0 or -1.0), just like the 2025 video!
    const xPos = idx % 4 === 0 ? 1.0 : -1.0;
    const sig = spawnMesh('lightSignal');
    if (sig) {
        sig.position.set(xPos, 0, 9.0);
        group.add(sig);
    }
}

function shuffledLanes() {
    const arr = [0, 1, 2];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function isLaneOccupied(lane, zMin, zMax, padding = 3.5) {
    for (const obs of obstacles) {
        if (obs.lane !== lane) continue;
        if (zMax + padding >= obs.zMin && zMin - padding <= obs.zMax) return true;
    }
    return false;
}

function populateTile(zStart, tileIdx) {
    if (tileIdx % 2 === 1) return;

    const [laneA, laneB, laneC] = shuffledLanes();
    let patternPool;
    if (tileIdx === 6) {
        patternPool = [1]; // First obstacle chunk: gentle ramp + parked train + open lane
    } else if (tileIdx === 8) {
        patternPool = [2]; // First oncoming moving train with 100% open lane
    } else if (distanceMeters < 200) {
        patternPool = [0, 1, 2, 3, 5];
    } else {
        patternPool = [0, 1, 2, 3, 4, 5];
    }
    const pattern = patternPool[Math.floor(Math.random() * patternPool.length)];

    const pickMinus = () => {
        const r = Math.random();
        if (r < 0.36) return '-500';
        if (r < 0.62) return '-1500';
        if (r < 0.78) return '☠️';
        if (r < 0.90) return '÷2';
        return '-5000';
    };
    const pickBonus = () => {
        const r = Math.random();
        if (r < 0.40) return '+100';
        if (r < 0.64) return '+250';
        if (r < 0.78) return '+500';
        if (r < 0.87) return '🛡️';
        if (r < 0.94) return '🎰';
        return Math.random() < 0.45 ? '2X' : '+1000';
    };

    if (pattern === 0) {
        // Ramped 3-car cargo train + 1 jump barrier + 1 clean lane
        spawnRampWithTrain(laneA, zStart + 6.0, 3);
        spawnBarrier(laneB, zStart + 14.0, 'blocker_jump');
        if (Math.random() < 0.45) spawnSinglePickup(laneB, zStart + 14.0, 2.1, '+250');
        if (Math.random() < 0.45) {
            spawnBonusLine(laneC, zStart + 6.0, 2, 2.6, 0.95, '+100');
        } else if (Math.random() < 0.35) {
            spawnSinglePickup(laneC, zStart + 20.0, 1.05, pickMinus());
        }
    } else if (pattern === 1) {
        // Ramp onto 3-car cargo train + 1 barrier + 1 clean lane
        spawnRampWithTrain(laneA, zStart + 6.0, 3);
        spawnBarrier(laneB, zStart + 15.0, Math.random() < 0.5 ? 'blocker_standard' : 'blocker_roll');
        if (Math.random() < 0.45) {
            spawnBonusLine(laneC, zStart + 8.0, 2, 2.5, 0.95, '+100');
        } else if (Math.random() < 0.35) {
            spawnSinglePickup(laneC, zStart + 18.0, 1.05, pickMinus());
        }
    } else if (pattern === 2) {
        // 1 LONG oncoming passenger train (3 or 5 cars) + 1 climbable train/barrier + 1 100% open lane
        const cars = distanceMeters > 340 && Math.random() < 0.38 ? 5 : 3;
        spawnTrain(laneA, zStart + 30.0, cars, false, true);
        if (Math.random() < 0.55) {
            spawnRampWithTrain(laneB, zStart + 6.0, 3);
        } else {
            spawnBarrier(laneB, zStart + 14.0, 'blocker_jump');
        }
        if (Math.random() < 0.45) {
            spawnSinglePickup(laneC, zStart + 12.0, 1.0, pickBonus());
        } else if (Math.random() < 0.35) {
            spawnSinglePickup(laneB, zStart + 24.0, 1.05, pickMinus());
        }
    } else if (pattern === 3) {
        // Classic s-b-s-b: Ramped 5-car train, spaced jump+roll barriers, parked 1-car train (no orphaned roof pickups)
        spawnRampWithTrain(laneA, zStart + 5.0, 5);
        spawnBarrier(laneB, zStart + 8.5, 'blocker_jump');
        if (Math.random() < 0.45) spawnSinglePickup(laneB, zStart + 8.5, 2.1, '+250');
        spawnBarrier(laneB, zStart + 24.5, 'blocker_roll');
        const adj = Math.abs(laneC - laneA) === 1;
        spawnTrain(laneC, zStart + 16.0, 1, adj, false);
        if (Math.random() < 0.35) {
            spawnSinglePickup(laneC, zStart + 6.0, 1.05, pickMinus());
        }
    } else if (pattern === 4) {
        // 2 staggered LONG 3-car oncoming trains + 1 ramp/open lane
        spawnTrain(laneA, zStart + 26.0, 3, false, true);
        spawnTrain(laneB, zStart + 46.0, 3, false, true);
        if (Math.random() < 0.55) {
            spawnRampWithTrain(laneC, zStart + 5.0, 3);
        } else {
            spawnBonusLine(laneC, zStart + 10.0, 2, 2.6, 0.95, '+100');
        }
        if (Math.random() < 0.4) {
            spawnSinglePickup(laneC, zStart + 26.0, 1.05, pickBonus());
        }
    } else {
        // Guaranteed Adjacent Roof-Hopping: Ramp + 3-car train right next to parallel 3-car train
        const adjLane = laneA === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1;
        const openLane = 3 - laneA - adjLane;
        spawnRampWithTrain(laneA, zStart + 5.0, 3);
        spawnTrain(adjLane, zStart + 11.0, 3, true, false, false, 'train_cargo_3');
        if (Math.random() < 0.45) {
            spawnSinglePickup(openLane, zStart + 14.0, 1.05, Math.random() < 0.55 ? pickBonus() : pickMinus());
        }
    }
}

function spawnRampWithTrain(lane, rampZ, cars = 3) {
    const trainZ = rampZ + 5.45; // Flush seam where train_ramp top (+2.67) meets train back (-2.76 + 5.45 = +2.69)
    const totalMin = rampZ + RAMP_BACK;
    const totalMax = trainZ + TRAIN_BOUNDS[cars].front;
    if (isLaneOccupied(lane, totalMin, totalMax, 2.0)) return;
    spawnRamp(lane, rampZ, totalMin, trainZ + TRAIN_BOUNDS[cars].back + 0.55, rampZ + 2.62);
    spawnTrain(lane, trainZ, cars, true, false, true, cars === 3 ? 'train_cargo_3' : (cars === 5 ? 'train_cargo_5' : 'train_cargo'));
}

function spawnTrain(lane, zPivot, cars = 3, spawnRoofPickups = false, isMoving = false, skipOverlapCheck = false, forcedKind = null) {
    const bounds = TRAIN_BOUNDS[cars] || TRAIN_BOUNDS[3];
    const zMin = zPivot + bounds.back;
    const zMax = zPivot + bounds.front;
    if (!skipOverlapCheck && isLaneOccupied(lane, zMin, zMax, isMoving ? 10.0 : 4.0)) return;

    const suffix = cars === 1 ? '' : `_${cars}`;
    const types = isMoving ? ['train_sub', 'train_standard'] : ['train_cargo', 'train_sub', 'train_standard'];
    const kind = forcedKind || (types[Math.floor(Math.random() * types.length)] + suffix);
    const baseMesh = spawnMesh(kind, LEVEL_SCALE);
    if (!baseMesh) return;

    const containerGroup = new THREE.Group();
    containerGroup.position.set(LANES[lane], 0, zPivot);
    containerGroup.add(baseMesh);

    const isPassengerTrain = !kind.startsWith('train_cargo');
    if (isPassengerTrain) {
        // 2026 Subway Surfers City: sleek front LED destination bar + low-profile roof HVAC pods
        const ledMat = kind.startsWith('train_sub') ? materials.trainLedAmber : materials.trainLedCyan;
        const ledBar = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.13), ledMat);
        ledBar.rotation.y = Math.PI;
        ledBar.position.set(0, 2.08, bounds.back - 0.04);
        containerGroup.add(ledBar);

        const carSpan = (bounds.front - bounds.back) / cars;
        const hvacGeo = new THREE.BoxGeometry(0.92, 0.09, 1.35);
        for (let c = 0; c < cars; c++) {
            const pod = new THREE.Mesh(hvacGeo, materials.trainMetal);
            pod.position.set(0, TRAIN_TOP_Y + 0.02, bounds.back + carSpan * (c + 0.5));
            containerGroup.add(pod);
        }
    }

    let speedZ = 0;
    if (isMoving) {
        speedZ = -(6.8 + Math.min(3.2, distanceMeters * 0.004));
        const hlGeo = new THREE.PlaneGeometry(0.32, 0.14);
        const hlLeft = new THREE.Mesh(hlGeo, materials.headlight);
        hlLeft.rotation.y = Math.PI;
        hlLeft.position.set(0.46, 0.94, bounds.back - 0.05);
        containerGroup.add(hlLeft);

        const hlRight = new THREE.Mesh(hlGeo, materials.headlight);
        hlRight.rotation.y = Math.PI;
        hlRight.position.set(-0.46, 0.94, bounds.back - 0.05);
        containerGroup.add(hlRight);

        const grilleBar = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.07), materials.trainLedCyan);
        grilleBar.rotation.y = Math.PI;
        grilleBar.position.set(0, 0.72, bounds.back - 0.05);
        containerGroup.add(grilleBar);

        const beamGeo = new THREE.PlaneGeometry(1.55, 4.4);
        beamGeo.rotateX(-Math.PI / 2);
        const beam = new THREE.Mesh(beamGeo, materials.headlightGlow);
        beam.position.set(0, 0.06, bounds.back - 2.2);
        containerGroup.add(beam);
    }

    worldGroup.add(containerGroup);

    obstacles.push({
        kind: 'train',
        isMoving,
        movingActive: false,
        triggerZ: zMin - 48.0,
        speedZ,
        lane,
        mesh: containerGroup,
        zMin,
        zMax,
        topY: TRAIN_TOP_Y,
        hit: false
    });

    if (spawnRoofPickups) {
        const midZ = (zMin + zMax) * 0.5;
        const r = Math.random();
        if (cars >= 3) {
            if (r < 0.34) {
                spawnBonusLine(lane, zMin + 3.5, 2, 3.2, TRAIN_TOP_Y + 0.85, '+250');
            } else if (r < 0.50) {
                spawnSinglePickup(lane, midZ, TRAIN_TOP_Y + 0.95, r < 0.42 ? '+500' : '2X');
            } else if (r < 0.65) {
                spawnSinglePickup(lane, midZ, TRAIN_TOP_Y + 0.95, r < 0.57 ? '🎰' : '🛡️');
            } else if (r < 0.82) {
                spawnSinglePickup(lane, zMax - 3.0, TRAIN_TOP_Y + 0.95, r < 0.74 ? '-500' : '☠️');
            }
        } else {
            if (r < 0.32) {
                spawnSinglePickup(lane, midZ, TRAIN_TOP_Y + 0.95, r < 0.22 ? '+250' : '2X');
            } else if (r < 0.48) {
                spawnSinglePickup(lane, midZ, TRAIN_TOP_Y + 0.95, '-500');
            }
        }
    }
}

function spawnRamp(lane, zPivot, colMin = null, colMax = null, slopeEndZ = null) {
    const mesh = spawnMesh('train_ramp', LEVEL_SCALE);
    if (!mesh) return;
    mesh.position.set(LANES[lane], 0, zPivot);
    worldGroup.add(mesh);

    obstacles.push({
        kind: 'ramp',
        isMoving: false,
        movingActive: false,
        triggerZ: 0,
        speedZ: 0,
        lane,
        mesh,
        zMin: colMin !== null ? colMin : (zPivot + RAMP_BACK),
        zMax: colMax !== null ? colMax : (zPivot + RAMP_FRONT),
        slopeEndZ: slopeEndZ !== null ? slopeEndZ : (zPivot + 2.65),
        topY: TRAIN_TOP_Y,
        hit: false
    });
}

function spawnBarrier(lane, zCenter, kind) {
    if (isLaneOccupied(lane, zCenter - 0.8, zCenter + 0.8, 3.0)) return;
    const group = new THREE.Group();
    group.position.set(LANES[lane], 0, zCenter);

    const mesh = spawnMesh(kind, LEVEL_SCALE);
    if (!mesh) return;
    group.add(mesh);

    const sGeo = new THREE.PlaneGeometry(1.75, 0.9);
    sGeo.rotateX(-Math.PI / 2);
    const sMesh = new THREE.Mesh(sGeo, materials.shadow);
    sMesh.position.y = 0.03;
    group.add(sMesh);

    worldGroup.add(group);

    obstacles.push({
        kind,
        isMoving: false,
        movingActive: false,
        triggerZ: 0,
        speedZ: 0,
        lane,
        mesh: group,
        zMin: zCenter - 0.75,
        zMax: zCenter + 0.75,
        topY: kind === 'blocker_roll' ? 2.9 : 1.35,
        hit: false
    });
}

function spawnBonusLine(lane, zStart, count, spacing, y, key) {
    for (let i = 0; i < count; i++) {
        spawnSinglePickup(lane, zStart + i * spacing, y, key);
    }
}

function spawnSinglePickup(lane, z, y, key) {
    const group = new THREE.Group();
    group.position.set(LANES[lane], y, z);

    const isMinus = key.startsWith('-') || key === '÷2' || key === '☠️';
    const isDouble = key === '2X';
    const isSpecial = key === '🎰' || key === '🛡️';

    if (isDouble) {
        const star = spawnMesh('doubleScoreMultiplier', LEVEL_SCALE * 1.35);
        if (star) group.add(star);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), materials.coinGlow);
        halo.position.z = -0.05;
        group.add(halo);
        const badge = createBadgeMesh('2X');
        badge.position.y = 0.85;
        badge.rotation.y = Math.PI;
        group.add(badge);
    } else if (isSpecial) {
        const badge = createBadgeMesh(key);
        badge.scale.setScalar(1.16);
        badge.position.y = 0.32;
        badge.rotation.y = Math.PI;
        group.add(badge);
    } else if (!isMinus) {
        const coin = spawnMesh('coin', LEVEL_SCALE * 1.15);
        if (coin) group.add(coin);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), materials.coinGlow);
        halo.position.z = -0.04;
        group.add(halo);
        const badge = createBadgeMesh(key);
        badge.scale.setScalar(0.75);
        badge.position.y = 0.62;
        badge.rotation.y = Math.PI;
        group.add(badge);
    } else {
        const badge = createBadgeMesh(key);
        badge.scale.setScalar(1.08);
        badge.position.y = 0.25;
        badge.rotation.y = Math.PI;
        group.add(badge);
    }

    worldGroup.add(group);

    let op = 'add';
    let value = 100;
    if (key === '2X') { op = 'mul'; value = 2; }
    else if (key === '🎰') { op = 'slot'; value = 0; }
    else if (key === '🛡️') { op = 'shield'; value = 1; }
    else if (key === '☠️') { op = 'tax'; value = 0; }
    else if (key === '÷2') { op = 'div'; value = 2; }
    else if (key.startsWith('-')) { op = 'sub'; value = Math.abs(parseInt(key, 10)); }
    else { op = 'add'; value = parseInt(key, 10); }

    pickups.push({
        kind: isMinus ? 'minus' : (isDouble ? 'double' : 'bonus'),
        key,
        op,
        value,
        lane,
        mesh: group,
        spinTarget: !isMinus && !isSpecial ? group.children[0] : null,
        collected: false,
        baseY: y,
        phase: z * 0.45
    });
}

// ============================================================================
// Controls — Finger Swipe / Drag across screen + Keyboard
// ============================================================================
let dragActive = false;
let dragStartX = 0;
let dragStartY = 0;
let dragTriggered = false;

function handleSwipeLeft() {
    if (gameState !== 'playing' || stumbleTimer > 0) return;
    if (targetLane > 0) {
        prevLane = targetLane;
        targetLane--;
        sfx.play('dodge', 0.45);
        if (isGrounded && !isRolling) playPlayerAnim('dodgeLeft', 0.05);
        if (guardActions['Guard_dodgeLeft']) playGuardAnim('Guard_dodgeLeft', 0.08);
    }
}

function handleSwipeRight() {
    if (gameState !== 'playing' || stumbleTimer > 0) return;
    if (targetLane < 2) {
        prevLane = targetLane;
        targetLane++;
        sfx.play('dodge', 0.45);
        if (isGrounded && !isRolling) playPlayerAnim('dodgeRight', 0.05);
        if (guardActions['Guard_dodgeRigth']) playGuardAnim('Guard_dodgeRigth', 0.08);
    }
}

function handleSwipeUp() {
    if (gameState !== 'playing') return;
    if (isGrounded) {
        triggerJump();
    } else {
        jumpQueued = true;
    }
}

function handleSwipeDown() {
    if (gameState !== 'playing') return;
    if (isGrounded) {
        if (!isRolling) triggerRoll();
        else rollQueued = true;
    } else {
        playerVY = Math.min(playerVY, -28);
        rollQueued = true;
    }
}

function triggerJump() {
    isGrounded = false;
    isRolling = false;
    rollTimer = 0;
    jumpQueued = false;
    playerVY = 14.6;
    sfx.play('jump', 0.5);
    playPlayerAnim('jump', 0.04);
    if (guardActions['Guard_jump']) playGuardAnim('Guard_jump', 0.08);
    if (guardActions['Dog_jump']) playDogAnim('Dog_jump', 0.08);
}

function triggerRoll() {
    isRolling = true;
    rollTimer = 0.65;
    rollQueued = false;
    sfx.play('roll', 0.5);
    playPlayerAnim('roll', 0.04);
    spawnBurst(playerX, playerY + 0.15, playerZ, 0xd8e2ec, 5, 0.9);
}

function isInteractiveButton(target) {
    return Boolean(target && target.closest && target.closest('button'));
}

function beginGesture(x, y) {
    dragActive = true;
    dragStartX = x;
    dragStartY = y;
    dragTriggered = false;
}

function moveGesture(x, y, threshold = 22) {
    if (!dragActive || dragTriggered || gameState !== 'playing') return;
    const dx = x - dragStartX;
    const dy = y - dragStartY;

    if (Math.abs(dx) >= threshold || Math.abs(dy) >= threshold) {
        dragTriggered = true;
        if (Math.abs(dx) >= Math.abs(dy)) {
            if (dx < 0) handleSwipeLeft();
            else handleSwipeRight();
        } else {
            if (dy < 0) handleSwipeUp();
            else handleSwipeDown();
        }
    }
}

function endGesture(x, y) {
    if (!dragActive) return;
    if (!dragTriggered) moveGesture(x, y, 16);
    dragActive = false;
    dragTriggered = false;
}

container.addEventListener('contextmenu', (e) => e.preventDefault());
container.addEventListener('dragstart', (e) => e.preventDefault());

if (window.PointerEvent) {
    container.addEventListener('pointerdown', (e) => {
        if (isInteractiveButton(e.target)) return;
        beginGesture(e.clientX, e.clientY);
    });
    container.addEventListener('pointermove', (e) => {
        if (!dragActive) return;
        moveGesture(e.clientX, e.clientY, 22);
    });
    container.addEventListener('pointerup', (e) => endGesture(e.clientX, e.clientY));
    container.addEventListener('pointercancel', () => { dragActive = false; dragTriggered = false; });
}

container.addEventListener('touchstart', (e) => {
    if (isInteractiveButton(e.target) || e.touches.length === 0) return;
    if (gameState === 'playing') e.preventDefault();
    if (!window.PointerEvent) beginGesture(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: false });

container.addEventListener('touchmove', (e) => {
    if (gameState === 'playing') e.preventDefault();
    if (!window.PointerEvent && e.touches.length > 0) {
        moveGesture(e.touches[0].clientX, e.touches[0].clientY, 22);
    }
}, { passive: false });

container.addEventListener('touchend', (e) => {
    if (!window.PointerEvent && e.changedTouches.length > 0) {
        endGesture(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }
}, { passive: true });

window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
    }
    if ((gameState === 'menu' || gameState === 'gameover') && (e.key === ' ' || e.key === 'Enter')) {
        startGame();
        return;
    }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (gameState === 'playing') pauseGame();
        else if (gameState === 'paused') resumeGame();
        return;
    }
    if ((e.key === 'c' || e.key === 'C' || e.key === 'с' || e.key === 'С') && gameState === 'playing') {
        if (distanceMeters >= CASHOUT_MIN_DIST) {
            initiateSubwayCashOut(false);
        }
        return;
    }
    if (gameState !== 'playing') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') handleSwipeLeft();
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') handleSwipeRight();
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') handleSwipeUp();
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') handleSwipeDown();
});

// ============================================================================
// Game Flow & Visual Feedback
// ============================================================================
function showFlash(type) {
    screenFlash.className = type;
    clearTimeout(showFlash._t);
    showFlash._t = setTimeout(() => { screenFlash.className = ''; }, 160);
}

function spawnPopup(text, type) {
    const el = document.createElement('div');
    el.className = `delta-popup ${type}`;
    el.textContent = text;
    const rect = runnerBalanceWrap.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    el.style.left = `${rect.left - cRect.left + rect.width * 0.5 + (Math.random() * 40 - 20)}px`;
    el.style.top = `${rect.top - cRect.top - 10}px`;
    popupsLayer.appendChild(el);
    setTimeout(() => el.remove(), 860);
}

function showMilestoneToast(amount) {
    milestoneToastTxt.textContent = `Цель: ${formatRubles(amount)} ₽`;
    milestoneToast.classList.remove('hidden');
    clearTimeout(showMilestoneToast._t);
    showMilestoneToast._t = setTimeout(() => milestoneToast.classList.add('hidden'), 2300);
}

function updateBalanceUI(pop = false, danger = false) {
    scoreEl.textContent = formatRubles(balance);
    runnerBalanceEl.classList.toggle('danger', danger);
    if (pop) {
        runnerBalanceEl.classList.remove('pop-up');
        void runnerBalanceEl.offsetWidth;
        runnerBalanceEl.classList.add('pop-up');
    }
    if (balance > peakBalance) peakBalance = balance;
    while (nextToastIdx < TOAST_TARGETS.length && balance >= TOAST_TARGETS[nextToastIdx]) {
        showMilestoneToast(TOAST_TARGETS[nextToastIdx]);
        nextToastIdx++;
    }
}

function resetWorld() {
    while (worldGroup.children.length > 0) {
        worldGroup.remove(worldGroup.children[0]);
    }
    while (particlesGroup.children.length > 0) {
        particlesGroup.remove(particlesGroup.children[0]);
    }
    roadChunks = [];
    obstacles = [];
    pickups = [];
    particles = [];
    nextChunkZ = -ROAD_STEP * 3;
    chunkCounter = 0;
    biomeIndex = 0; // Start in bright City buildings biome
    biomeTileIndex = 0;
    finishGateSpawned = false;
    finishTimer = 0;

    balance = START_BALANCE;
    peakBalance = START_BALANCE;
    nextToastIdx = 0;
    milestoneToast.classList.add('hidden');
    distanceMeters = 0;
    speed = 13.5;
    targetLane = 1;
    prevLane = 1;
    playerX = 0;
    playerY = 0;
    playerZ = 0;
    playerVY = 0;
    isGrounded = true;
    isRolling = false;
    rollTimer = 0;
    jumpQueued = false;
    rollQueued = false;
    stumbleTimer = 0;
    guardDistance = 2.4;
    invulnTimer = 0;
    leanAngle = 0;
    doubleTimer = 0;
    camShake = 0;

    casinoMult = START_CASINO_MULT;
    bonusChips = 0;
    hasCrashShield = false;
    slotAnim = null;
    slotPopup.classList.add('hidden');

    if (playerRoot) {
        playerRoot.position.set(0, 0, 0);
        playerRoot.rotation.set(0, 0, 0);
    }
    if (playerModel) {
        playerModel.scale.setScalar(13.0);
        playerModel.visible = true;
    }
    if (guardRoot) {
        guardRoot.position.set(0, 0, -2.4);
        guardRoot.visible = false;
    }
    if (sprayCanMesh) sprayCanMesh.visible = true;

    spawnIntroEnvironment();

    for (let i = 0; i < 12; i++) {
        spawnRoadTile(nextChunkZ, i >= 2);
        nextChunkZ += ROAD_STEP;
    }

    updateBalanceUI(false, false);
}

function resolveSubwayBet() {
    if (bank < MIN_BET) return 0;
    if (betPreset === 'allin') return bank;
    const val = parseInt(betPreset, 10) || 25;
    return Math.min(bank, val);
}

function getSubwayPot() {
    if (activeBet <= 0) return 0;
    return Math.max(0, Math.round(activeBet * casinoMult) + bonusChips);
}

function syncSubwayCasinoUI() {
    bankBalanceTop.textContent = String(bank);
    startBankVal.textContent = bank + ' / ' + TARGET_BANK + ' 🪙';
    overBankVal.textContent = bank + ' / ' + TARGET_BANK + ' 🪙';

    const isBankrupt = bank < MIN_BET;
    const bet = resolveSubwayBet();
    startBetVal.textContent = isBankrupt ? '0 🪙' : (bet + ' 🪙');
    overBetVal.textContent = isBankrupt ? '0 🪙' : (bet + ' 🪙');

    bankruptStartBanner.classList.toggle('hidden', !isBankrupt);
    bankruptOverBanner.classList.toggle('hidden', !isBankrupt);

    for (let i = 0; i < allBetButtons.length; i++) {
        const b = allBetButtons[i];
        const key = b.dataset.bet;
        const num = key === 'allin' ? MIN_BET : parseInt(key, 10);
        b.disabled = isBankrupt || bank < num;
        b.classList.toggle('active', key === betPreset);
    }

    startBtnLabel.textContent = isBankrupt ? 'НОВАЯ СЕССИЯ (СБРОС 200 🪙)' : ('ПОСТАВИТЬ ' + bet + ' 🪙 И БЕЖАТЬ');
    restartBtnLabel.textContent = isBankrupt ? 'НОВАЯ СЕССИЯ (СБРОС 200)' : ('СТАВКА ' + bet + ' 🪙 И ЕЩЁ РАЗ');
}

function resetSubwaySession() {
    bank = STARTING_BANK;
    vipMode = false;
    betPreset = '25';
    safeSaveVal(STORAGE_BANK_KEY, bank);
    safeSaveVal(STORAGE_VIP_KEY, '0');
    safeSaveVal(STORAGE_BET_KEY, '25');
    sfx.playChip();
    quitToMenu();
    syncSubwayCasinoUI();
}

function startGame() {
    sfx.unlock();
    if (bank < MIN_BET) {
        resetSubwaySession();
        return;
    }
    const bet = resolveSubwayBet();
    if (bet < MIN_BET) {
        sfx.playPenalty();
        syncSubwayCasinoUI();
        return;
    }

    bank -= bet;
    safeSaveVal(STORAGE_BANK_KEY, bank);
    activeBet = bet;
    sfx.playChip();

    sfx.play('guardStart', 0.6);
    sfx.startMusic();
    resetWorld();
    gameState = 'playing';
    camBlend = 0;

    if (sprayCanMesh) sprayCanMesh.visible = false;
    if (guardRoot) guardRoot.visible = true;

    startScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    riskScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    hudEl.classList.remove('hidden');
    recordPillMenu.classList.add('hidden');
    pauseBtn.classList.remove('hidden');
    centerScorePill.classList.remove('hidden');
    hudCoinPill.classList.remove('hidden');
    cashoutBtn.classList.remove('hidden');
    casinoStatusRow.classList.remove('hidden');
    runnerBalanceWrap.classList.remove('hidden');
    guardMeterEl.classList.remove('hidden');
    syncSubwayCasinoUI();
    playPlayerAnim('run', 0.06);
    playGuardAnim(guardActions['playIntro_1'] ? 'playIntro_1' : 'Guard_Run', 0.08);
    playDogAnim(guardActions['playIntro'] ? 'playIntro' : 'Dog_Run', 0.08);
}

function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    pauseScreen.classList.remove('hidden');
    sfx.stopMusic();
}

function resumeGame() {
    if (gameState !== 'paused') return;
    gameState = 'playing';
    pauseScreen.classList.add('hidden');
    clock.getDelta();
    if (!sfx.muted && sfx.theme) sfx.theme.play().catch(() => {});
}

function quitToMenu() {
    sfx.stopMusic();
    resetWorld();
    gameState = 'menu';
    pauseScreen.classList.add('hidden');
    riskScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    pauseBtn.classList.add('hidden');
    centerScorePill.classList.add('hidden');
    hudCoinPill.classList.add('hidden');
    cashoutBtn.classList.add('hidden');
    casinoStatusRow.classList.add('hidden');
    slotPopup.classList.add('hidden');
    powerGaugeWrap.classList.add('hidden');
    speedLinesEl.classList.add('hidden');
    runnerBalanceWrap.classList.add('hidden');
    guardMeterEl.classList.add('hidden');
    recordPillMenu.classList.remove('hidden');
    startScreen.classList.remove('hidden');
    syncSubwayCasinoUI();
    if (speedTrailMesh) speedTrailMesh.visible = false;
    if (boostAuraMesh) boostAuraMesh.visible = false;
    if (bubbleShieldMesh) bubbleShieldMesh.visible = false;
    playPlayerAnim(playerActions['idlePaint'] ? 'idlePaint' : 'run', 0);
}

function showEndScreen(isVictory, reasonText) {
    gameOverScreen.classList.toggle('is-victory', isVictory);
    gameOverScreen.classList.toggle('is-defeat', !isVictory);

    const earned = balance > 0 ? balance : (balance < 0 ? Math.abs(balance) : peakBalance);
    const bigEl = document.getElementById('final-score');
    const labelEl = document.getElementById('summary-label');
    const badgeEl = document.getElementById('spotlight-badge');

    if (isVictory) {
        if (balance > bestRecord) {
            bestRecord = balance;
            safeSetBest(bestRecord);
            bestBalanceEl.textContent = `${formatRubles(bestRecord)} ₽`;
        }
        const winText = `${balance >= 0 ? '+' : ''}${formatRubles(balance)} ₽`;
        document.getElementById('gameover-reason').textContent = reasonText || 'EXIT · ВЫХОД ПРОЙДЕН!';
        if (labelEl) labelEl.textContent = 'ЗАРАБОТАНО НА ФИНИШЕ';
        if (badgeEl) badgeEl.innerHTML = `🚪 EXIT · ${winText}`;
        bigEl.textContent = winText;
    } else {
        const isBankrupt = bank < MIN_BET;
        const lostText = `-${activeBet} 🪙`;
        document.getElementById('gameover-reason').textContent = isBankrupt
            ? 'БАНКРОТСТВО · ФИШКИ ЗАКОНЧИЛИСЬ!'
            : (reasonText || 'ПОРАЖЕНИЕ');
        if (labelEl) labelEl.textContent = isBankrupt ? 'ВЫ ПРОИГРАЛИ КАЗИНО' : 'СТАВКА И КУШ СГОРЕЛИ';
        if (badgeEl) badgeEl.innerHTML = `💸 ${lostText}`;
        bigEl.textContent = lostText;
    }

    syncSubwayCasinoUI();

    document.getElementById('summary-best').textContent = `${formatRubles(bestRecord)} ₽`;
    const shownDist = isVictory ? FINISH_DISTANCE : Math.min(FINISH_DISTANCE, Math.floor(distanceMeters));
    document.getElementById('final-distance').textContent = `${shownDist} / ${FINISH_DISTANCE} м`;

    const milestones = [1000, 5000, 15000, 50000];
    const progressBase = isVictory ? Math.max(0, balance) : 0;
    let reachedCount = 0;
    document.querySelectorAll('.m-node').forEach((el, idx) => {
        const hit = progressBase >= milestones[idx];
        el.classList.toggle('reached', hit);
        if (hit) reachedCount++;
    });
    document.getElementById('milestone-fill').style.width = `${(reachedCount / milestones.length) * 100}%`;
    gameOverScreen.classList.remove('hidden');
}

function startFinishEntry() {
    if (gameState !== 'playing') return;
    gameState = 'finishing';
    finishTimer = 0;
    isRolling = false;
    rollTimer = 0;
    sfx.play('coin', 0.7);
    sfx.stopMusic();
    showFlash('good');
    spawnBurst(0, 1.5, FINISH_DISTANCE, 0x38ff99, 16, 2.8);
    if (speedTrailMesh) speedTrailMesh.visible = false;
    if (boostAuraMesh) boostAuraMesh.visible = false;
    if (bubbleShieldMesh) bubbleShieldMesh.visible = false;
    speedLinesEl.classList.add('hidden');
    powerGaugeWrap.classList.add('hidden');
    playPlayerAnim('run', 0.05);
}

function triggerGameOver(reasonText, titleText, deathAnim = 'caught') {
    if (gameState === 'gameover' || gameState === 'finishing') return;
    gameState = 'gameover';
    camShake = 0.45;
    sfx.play('crash', 0.7);
    sfx.play('guardClose', 0.65);
    sfx.stopMusic();

    if (speedTrailMesh) speedTrailMesh.visible = false;
    if (boostAuraMesh) boostAuraMesh.visible = false;
    if (bubbleShieldMesh) bubbleShieldMesh.visible = false;
    speedLinesEl.classList.add('hidden');
    powerGaugeWrap.classList.add('hidden');

    spawnBurst(playerX, playerY + 1.0, playerZ, 0xff4757, 14, 2.5);
    playPlayerAnim(deathAnim, 0.08);
    playGuardAnim('catch_1', 0.08);
    playDogAnim('catch', 0.08);

    setTimeout(() => {
        if (gameState === 'gameover') {
            showEndScreen(false, reasonText);
        }
    }, 580);
}

function initiateSubwayCashOut(fromExit) {
    if (gameState !== 'playing' && gameState !== 'finishing') return;
    if (!fromExit && distanceMeters < CASHOUT_MIN_DIST) return;
    sfx.stopMusic();
    gameState = 'risk';
    riskSpinning = false;
    riskResolved = false;

    const rawPot = getSubwayPot();
    if (fromExit) {
        // EXIT 400m finisher: +25% bonus, NO rake!
        riskPot = Math.max(10, Math.round(rawPot * 1.25));
        riskTag.textContent = '🚪 ФИНИШ EXIT 400м (+25% БОНУС!)';
        riskTitle.textContent = 'ФИНИШНЫЙ КУШ!';
        riskRakeNote.textContent = 'Без комиссии зала! Базовый куш ' + rawPot + ' + 25% бонус EXIT';
    } else {
        // Mid-run evacuation: 10% house rake
        riskPot = Math.floor(rawPot * (1 - HOUSE_RAKE));
        riskTag.textContent = 'УДАЧНАЯ ЭВАКУАЦИЯ!';
        riskTitle.textContent = 'КУШ НА КОНУ';
        riskRakeNote.textContent = 'Комиссия зала 10%: ' + rawPot + ' → ' + riskPot + ' 🪙';
    }

    riskPotVal.textContent = riskPot + ' 🪙';
    riskWheelIco.textContent = '🎲';
    riskWheelBox.classList.remove('spinning');
    riskStatusTxt.textContent = 'Шанс ×2: 42.5% • 🟢 ЗЕРО (15%)';
    riskRedBtn.disabled = false;
    riskBlackBtn.disabled = false;
    riskCollectBtn.disabled = false;
    riskCollectLabel.textContent = 'ЗАБРАТЬ ' + riskPot + ' 🪙 В БАНК';

    cashoutBtn.classList.add('hidden');
    casinoStatusRow.classList.add('hidden');
    slotPopup.classList.add('hidden');
    powerGaugeWrap.classList.add('hidden');
    speedLinesEl.classList.add('hidden');
    runnerBalanceWrap.classList.add('hidden');
    guardMeterEl.classList.add('hidden');
    riskScreen.classList.remove('hidden');
    sfx.playJackpot();
}

function playSubwayRisk(choice) {
    if (gameState !== 'risk' || riskSpinning || riskResolved || riskPot <= 0) return;
    riskSpinning = true;
    riskRedBtn.disabled = true;
    riskBlackBtn.disabled = true;
    riskCollectBtn.disabled = true;
    riskWheelBox.classList.add('spinning');
    riskStatusTxt.textContent = 'Дилер крутит рулетку...';

    let ticks = 0;
    const icons = ['🔴', '⚫', '🟢'];
    const iv = setInterval(() => {
        ticks++;
        sfx.playSlotTick();
        riskWheelIco.textContent = icons[ticks % icons.length];
        if (ticks >= 8) {
            clearInterval(iv);
            riskSpinning = false;
            riskWheelBox.classList.remove('spinning');

            const roll = Math.random();
            let result = 'zero';
            if (roll < 0.425) result = 'red';
            else if (roll < 0.85) result = 'black';

            riskWheelIco.textContent = result === 'red' ? '🔴' : (result === 'black' ? '⚫' : '🟢');
            if (result === choice) {
                riskPot *= 2;
                sfx.playJackpot();
                riskPotVal.textContent = riskPot + ' 🪙';
                riskStatusTxt.textContent = 'ПОБЕДА ×2! Куш удвоен до ' + riskPot + ' 🪙!';
                riskCollectLabel.textContent = 'ЗАБРАТЬ ' + riskPot + ' 🪙 В БАНК';
                riskRedBtn.disabled = false;
                riskBlackBtn.disabled = false;
                riskCollectBtn.disabled = false;
            } else {
                riskPot = 0;
                riskResolved = true;
                sfx.playPenalty();
                riskPotVal.textContent = '0 🪙';
                riskStatusTxt.textContent = result === 'zero'
                    ? 'Выпало 🟢 ЗЕРО (0)! Весь куш сгорел!'
                    : 'Увы, выпал другой цвет — куш сгорел!';
                setTimeout(() => {
                    riskScreen.classList.add('hidden');
                    gameState = 'gameover';
                    showEndScreen(false, result === 'zero' ? 'ЗЕРО (0) В РУЛЕТКЕ!' : 'КУШ СГОРЕЛ В РУЛЕТКЕ!');
                }, 900);
            }
        }
    }, 85);
}

function collectSubwayRiskPot() {
    if (gameState !== 'risk' || riskSpinning || riskResolved) return;
    riskResolved = true;
    bank += riskPot;
    safeSaveVal(STORAGE_BANK_KEY, bank);
    if (balance > bestRecord) {
        bestRecord = balance;
        safeSetBest(bestRecord);
        bestBalanceEl.textContent = `${formatRubles(bestRecord)} ₽`;
    }
    sfx.playChip();
    riskScreen.classList.add('hidden');
    syncSubwayCasinoUI();

    if (bank >= TARGET_BANK && !vipMode) {
        gameState = 'victory';
        victoryBankVal.textContent = bank + ' 🪙';
        victoryScreen.classList.remove('hidden');
        sfx.playJackpot();
        return;
    }

    gameState = 'gameover';
    showEndScreen(true, 'ВЫПЛАТА ЗАЧИСЛЕНА: +' + riskPot + ' 🪙');
}

const SUBWAY_SLOT_PRIZES = [
    { icon: '🪙', label: '+35 фишек в куш!', isBad: false, apply: () => {
        bonusChips += 35;
        spawnPopup('+35 🪙', 'gold');
    }},
    { icon: '🛡️', label: 'Щит от аварии!', isBad: false, apply: () => {
        hasCrashShield = true;
        spawnPopup('🛡️ ЩИТ!', 'gold');
    }},
    { icon: '⚡', label: '2X Кэш + 20 🪙!', isBad: false, apply: () => {
        doubleTimer = 8.0;
        bonusChips += 20;
        spawnPopup('2X + 20 🪙!', 'gold');
    }},
    { icon: '💀', label: 'Налог зала: -40% куша и ₽!', isBad: true, apply: () => {
        balance = Math.floor(balance * 0.6);
        casinoMult = Math.max(0.10, +(casinoMult * 0.6).toFixed(2));
        bonusChips = Math.floor(bonusChips * 0.6);
        updateBalanceUI(true, true);
        spawnPopup('-40% НАЛОГ!', 'bad');
    }},
    { icon: '👮', label: 'Охранник догнал вплотную!', isBad: true, apply: () => {
        guardDistance = Math.min(guardDistance, 1.35);
        sfx.play('guardClose', 0.6);
        spawnPopup('👮 РЯДОМ!', 'bad');
    }}
];

function startSubwaySlot() {
    const outcome = SUBWAY_SLOT_PRIZES[Math.floor(Math.random() * SUBWAY_SLOT_PRIZES.length)];
    slotAnim = { elapsed: 0, tickAcc: 0, outcome, applied: false };
    slotPopup.classList.remove('hidden');
    slotResultText.textContent = 'Крутим барабан...';
}

function updateSubwaySlot(dt) {
    if (!slotAnim) return;
    slotAnim.elapsed += dt;
    slotAnim.tickAcc += dt;
    if (slotAnim.tickAcc >= 0.085 && slotAnim.elapsed < 1.0) {
        slotAnim.tickAcc = 0;
        sfx.playSlotTick();
        const icons = ['🎰', '🪙', '🛡️', '⚡', '💀', '👮'];
        for (let i = 0; i < 3; i++) {
            slotReelEls[i].textContent = icons[Math.floor(Math.random() * icons.length)];
        }
    }
    if (slotAnim.elapsed >= 1.0 && !slotAnim.applied) {
        slotAnim.applied = true;
        for (let i = 0; i < 3; i++) slotReelEls[i].textContent = slotAnim.outcome.icon;
        slotResultText.textContent = slotAnim.outcome.label;
        slotAnim.outcome.apply();
        if (slotAnim.outcome.isBad) sfx.playPenalty();
        else sfx.playJackpot();
    }
    if (slotAnim.elapsed >= 2.6) {
        slotPopup.classList.add('hidden');
        slotAnim = null;
    }
}

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('gameover-menu-btn').addEventListener('click', quitToMenu);
pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
document.getElementById('resume-btn').addEventListener('click', resumeGame);
document.getElementById('quit-btn').addEventListener('click', quitToMenu);
cashoutBtn.addEventListener('click', (e) => { e.stopPropagation(); initiateSubwayCashOut(false); });
riskRedBtn.addEventListener('click', () => playSubwayRisk('red'));
riskBlackBtn.addEventListener('click', () => playSubwayRisk('black'));
riskCollectBtn.addEventListener('click', collectSubwayRiskPot);
victoryVipBtn.addEventListener('click', () => {
    vipMode = true;
    safeSaveVal(STORAGE_VIP_KEY, '1');
    victoryScreen.classList.add('hidden');
    quitToMenu();
});
victoryResetBtn.addEventListener('click', () => {
    victoryScreen.classList.add('hidden');
    resetSubwaySession();
});
for (let i = 0; i < allBetButtons.length; i++) {
    allBetButtons[i].addEventListener('click', () => {
        sfx.unlock();
        betPreset = allBetButtons[i].dataset.bet;
        safeSaveVal(STORAGE_BET_KEY, betPreset);
        sfx.playChip();
        syncSubwayCasinoUI();
    });
}

// ============================================================================
// Main Simulation & Render Loop
// ============================================================================
const clock = new THREE.Clock();
const projVec = new THREE.Vector3();

function updateCurve(dt) {
    curveState.timer += dt;
    if (curveState.timer >= curveState.nextSwitch) {
        curveState.timer = 0;
        curveState.nextSwitch = 4.5 + Math.random() * 4;
        curveState.targetX = (Math.random() > 0.5 ? 1 : -1) * (0.0004 + Math.random() * 0.0010);
        curveState.targetY = -(0.00018 + Math.random() * 0.00042);
    }
    curveState.curX += (curveState.targetX - curveState.curX) * Math.min(1, dt * 0.7);
    curveState.curY += (curveState.targetY - curveState.curY) * Math.min(1, dt * 0.7);
    curveUniforms.uBendX.value = curveState.curX;
    curveUniforms.uBendY.value = curveState.curY;
}

function getSupportYAt(laneIdx, z) {
    let support = 0;
    for (const obs of obstacles) {
        if (obs.lane !== laneIdx) continue;
        if (z < obs.zMin || z > obs.zMax) continue;
        if (obs.kind === 'train') {
            if (playerY >= obs.topY - 0.85) {
                support = Math.max(support, obs.topY);
            }
        } else if (obs.kind === 'ramp') {
            const rampEnd = obs.slopeEndZ || obs.zMax;
            const t = THREE.MathUtils.clamp((z - obs.zMin) / Math.max(0.5, rampEnd - obs.zMin), 0, 1);
            support = Math.max(support, t * obs.topY);
        }
    }
    return support;
}

function updateMovingTrains(dt) {
    for (const obs of obstacles) {
        if (!obs.isMoving) continue;
        if (!obs.movingActive) {
            if (playerZ >= obs.triggerZ) obs.movingActive = true;
            else continue;
        }
        const delta = obs.speedZ * dt;
        obs.zMin += delta;
        obs.zMax += delta;
        obs.mesh.position.z += delta;
    }
}

function triggerStumble(reason, sideAnim = 'stumble_low') {
    invulnTimer = 0.5;
    stumbleTimer = 0.22;
    camShake = 0.25;
    playPlayerAnim(sideAnim, 0.05);
    playGuardAnim('Guard_grap after', 0.08);
    playDogAnim('Dog_Fast Run', 0.08);
    sfx.play('crash', 0.38);
    showFlash('bad');

    if (guardDistance <= 1.85) {
        triggerGameOver('ДОГНАЛ ОХРАННИК', reason, 'caught');
        return true;
    }
    guardDistance = 1.2;
    sfx.play('guardClose', 0.55);
    return false;
}

function updatePlayer(dt) {
    const prevZ = playerZ;
    const prevX = playerX;

    const dz = speed * dt;
    playerZ += dz;
    distanceMeters += dz;
    speed = Math.min(29.0, speed + dt * 0.22);
    if (playerMixer) {
        playerMixer.timeScale = 0.95 + (speed - 13.5) * 0.025;
    }

    const desiredX = LANES[targetLane];
    const diffX = desiredX - playerX;
    playerX += diffX * Math.min(1, dt * 15.5);

    const targetLean = THREE.MathUtils.clamp(-diffX * 0.18, -0.26, 0.26);
    leanAngle += (targetLean - leanAngle) * Math.min(1, dt * 14);
    playerRoot.rotation.z = leanAngle;

    if (isRolling) {
        rollTimer -= dt;
        if (rollTimer <= 0) {
            isRolling = false;
            if (rollQueued && isGrounded) {
                triggerRoll();
            } else if (isGrounded) {
                playPlayerAnim('run', 0.08);
            }
        }
    }
    if (stumbleTimer > 0) stumbleTimer -= dt;
    if (invulnTimer > 0) invulnTimer -= dt;
    if (doubleTimer > 0) doubleTimer = Math.max(0, doubleTimer - dt);

    const supportY = getSupportYAt(targetLane, playerZ);
    if (!isGrounded || playerY > supportY + 0.02) {
        playerVY -= 34.5 * dt;
        playerY += playerVY * dt;
        if (playerY <= supportY) {
            const impactVY = playerVY;
            playerY = supportY;
            playerVY = 0;
            isGrounded = true;
            if (impactVY < -8) {
                spawnBurst(playerX, playerY + 0.12, playerZ, 0xe8eff5, 4, 0.7);
            }
            if (rollQueued) {
                triggerRoll();
            } else if (jumpQueued) {
                triggerJump();
            } else {
                playPlayerAnim(playerActions['landing'] ? 'landing' : 'run', 0.04);
            }
        }
    } else {
        playerY = supportY;
        playerVY = 0;
        isGrounded = true;
    }

    playerRoot.position.set(playerX, playerY, playerZ);

    // Subtle running sneaker dust puffs (like Subway Surfers City)
    if (isGrounded && !isRolling) {
        dustTimer -= dt;
        if (dustTimer <= 0) {
            dustTimer = 0.14;
            spawnBurst(playerX + (Math.random() - 0.5) * 0.25, playerY + 0.08, playerZ - 0.15, 0xc8c2b4, 2, 0.45, true);
        }
    }

    guardDistance = Math.min(4.0, guardDistance + dt * 0.22);
    const gx = guardRoot.position.x + (playerX - guardRoot.position.x) * Math.min(1, dt * 7.5);
    const gy = guardRoot.position.y + (playerY - guardRoot.position.y) * Math.min(1, dt * 8.5);
    guardRoot.position.set(gx, gy, playerZ - guardDistance);

    // Obstacles collision
    for (const obs of obstacles) {
        if (obs.hit || obs.kind === 'ramp') continue;
        if (playerZ < obs.zMin - 0.35 || playerZ > obs.zMax + 0.35) continue;

        const laneCenter = LANES[obs.lane];
        const dx = Math.abs(playerX - laneCenter);

        if (obs.kind === 'train') {
            if (dx < 0.85 && playerY < obs.topY - 0.82) {
                if (hasCrashShield) {
                    hasCrashShield = false;
                    obs.hit = true;
                    invulnTimer = 1.25;
                    playerY = obs.topY + 0.35;
                    playerVY = 4.5;
                    isGrounded = false;
                    sfx.playShieldBreak();
                    showFlash('gold');
                    spawnBurst(playerX, playerY + 0.8, playerZ, 0x4df5ff, 14, 2.5);
                    spawnPopup('🛡️ ЩИТ СПАС!', 'gold');
                    continue;
                }
                const wasInFront = prevZ <= obs.zMin + 0.55 && Math.abs(prevX - laneCenter) < 0.95;
                if (wasInFront || (obs.isMoving && Math.abs(prevX - laneCenter) < 0.85)) {
                    const anim = obs.isMoving ? 'death_movingTrain' : 'caught';
                    triggerGameOver(
                        obs.isMoving ? 'ВСТРЕЧНЫЙ ПОЕЗД' : 'СТОЛКНОВЕНИЕ С ПОЕЗДОМ',
                        'ВРЕЗАЛСЯ В ПОЕЗД!',
                        anim
                    );
                    return;
                } else if (invulnTimer <= 0) {
                    obs.hit = true;
                    const sideAnim = targetLane > prevLane ? 'stumbleSideRight' : 'stumbleSideLeft';
                    targetLane = prevLane;
                    if (triggerStumble('ПОЙМАН НА ОШИБКЕ!', sideAnim)) return;
                }
            }
        } else if (dx < 0.66) {
            if (obs.kind === 'wall') {
                if (hasCrashShield) {
                    hasCrashShield = false;
                    obs.hit = true;
                    invulnTimer = 1.25;
                    targetLane = 1;
                    sfx.playShieldBreak();
                    showFlash('gold');
                    spawnBurst(playerX, playerY + 0.8, playerZ, 0x4df5ff, 14, 2.5);
                    spawnPopup('🛡️ ЩИТ СПАС!', 'gold');
                    continue;
                }
                obs.hit = true;
                triggerGameOver('СТЕНА ТУННЕЛЯ', 'ВРЕЗАЛСЯ В СТЕНУ!', 'caught');
                return;
            } else if (obs.kind === 'blocker_jump' || obs.kind === 'blocker_standard') {
                if (playerY < 1.05) {
                    obs.hit = true;
                    if (hasCrashShield) {
                        hasCrashShield = false;
                        invulnTimer = 1.15;
                        sfx.playShieldBreak();
                        showFlash('gold');
                        spawnBurst(playerX, playerY + 0.8, playerZ, 0x4df5ff, 14, 2.5);
                        spawnPopup('🛡️ ЩИТ СПАС!', 'gold');
                        continue;
                    }
                    if (obs.kind === 'blocker_jump' && playerY > 0.72 && invulnTimer <= 0) {
                        if (triggerStumble('СПОТКНУЛСЯ О БАРЬЕР!', 'stumble')) return;
                    } else {
                        triggerGameOver('ПРЕПЯТСТВИЕ НА ПУТЯХ', 'СБИТ БАРЬЕРОМ!', 'death_lower');
                        return;
                    }
                }
            } else if (obs.kind === 'blocker_roll') {
                if (!isRolling && playerY < 2.25) {
                    obs.hit = true;
                    if (hasCrashShield) {
                        hasCrashShield = false;
                        invulnTimer = 1.15;
                        sfx.playShieldBreak();
                        showFlash('gold');
                        spawnBurst(playerX, playerY + 0.8, playerZ, 0x4df5ff, 14, 2.5);
                        spawnPopup('🛡️ ЩИТ СПАС!', 'gold');
                        continue;
                    }
                    triggerGameOver('ВЫСОКИЙ БАРЬЕР', 'НУЖЕН БЫЛ ПОДКАТ!', 'death_upper');
                    return;
                }
            }
        }
    }

    if (playerZ >= FINISH_DISTANCE - 0.8) {
        startFinishEntry();
        return;
    }

    const tNow = clock.elapsedTime;
    for (const p of pickups) {
        if (p.collected) continue;
        p.mesh.position.y = p.baseY + Math.sin(tNow * 3.8 + p.phase) * 0.08;
        if (p.spinTarget) p.spinTarget.rotation.y += dt * 3.4;

        const dx = Math.abs(p.mesh.position.x - playerX);
        const dy = Math.abs(p.mesh.position.y - (playerY + (isRolling ? 0.45 : 0.85)));
        const dzDist = Math.abs(p.mesh.position.z - playerZ);

        if (dx < 0.95 && dy < 1.15 && dzDist < 1.05) {
            p.collected = true;
            p.mesh.visible = false;
            handlePickup(p);
        }
    }
}

function handlePickup(p) {
    if (p.op === 'add') {
        const mult = doubleTimer > 0 ? 2 : 1;
        const gained = p.value * mult;
        balance += gained;
        const multGain = (p.value / 1000) * 0.14 * mult;
        casinoMult = +(casinoMult + multGain).toFixed(2);
        bonusChips += Math.max(1, Math.round((p.value / 250) * mult));
        sfx.play('coin', 0.42);
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.2, p.mesh.position.z, mult > 1 ? 0xffd43b : 0x4dff88, 7, 1.5);
        updateBalanceUI(true, false);
        spawnPopup(`+${formatRubles(gained)} ₽`, mult > 1 ? 'gold' : 'good');
        if (gained >= 500) showFlash('good');
    } else if (p.op === 'slot') {
        sfx.playChip();
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.3, p.mesh.position.z, 0xffd43b, 14, 2.2);
        startSubwaySlot();
    } else if (p.op === 'shield') {
        hasCrashShield = true;
        sfx.playJackpot();
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.3, p.mesh.position.z, 0x4df5ff, 12, 2.0);
        spawnPopup('🛡️ ЩИТ!', 'gold');
        showFlash('gold');
    } else if (p.op === 'tax') {
        balance = Math.floor(balance * 0.65);
        casinoMult = Math.max(0.10, +(casinoMult * 0.65).toFixed(2));
        bonusChips = Math.floor(bonusChips * 0.65);
        guardDistance = Math.max(1.15, guardDistance - 0.85);
        camShake = 0.24;
        sfx.playPenalty();
        sfx.play('guardClose', 0.55);
        showFlash('bad');
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.2, p.mesh.position.z, 0xff2238, 12, 2.0);
        spawnPopup('☠️ -35% НАЛОГ!', 'bad');
        updateBalanceUI(true, true);
    } else if (p.op === 'mul') {
        balance = balance > 0 ? balance * 2 : 1000;
        doubleTimer = 8.0;
        casinoMult = +(casinoMult + 0.35).toFixed(2);
        sfx.play('swap', 0.7);
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.3, p.mesh.position.z, 0xffe040, 12, 2.0);
        updateBalanceUI(true, false);
        spawnPopup(balance === 1000 ? '+1,000 ₽ · 2X!' : '2X КЭШ!', 'gold');
        showFlash('gold');
    } else if (p.op === 'sub') {
        balance = Math.max(0, balance - p.value);
        casinoMult = Math.max(0.10, +(casinoMult * 0.82).toFixed(2));
        bonusChips = Math.floor(bonusChips * 0.8);
        if (balance === 0 && distanceMeters > 80) {
            guardDistance = Math.max(1.15, guardDistance - 0.75);
        }
        camShake = 0.18;
        sfx.play('crash', 0.42);
        showFlash('bad');
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.2, p.mesh.position.z, 0xff3b4e, 8, 1.6);
        spawnPopup(`-${formatRubles(p.value)} ₽`, 'bad');
        updateBalanceUI(true, true);
    } else if (p.op === 'div') {
        balance = Math.floor(balance / 2);
        casinoMult = Math.max(0.10, +(casinoMult * 0.60).toFixed(2));
        bonusChips = Math.floor(bonusChips * 0.5);
        if (balance === 0 && distanceMeters > 80) {
            guardDistance = Math.max(1.15, guardDistance - 0.85);
        }
        camShake = 0.22;
        sfx.play('crash', 0.48);
        showFlash('bad');
        spawnBurst(p.mesh.position.x, p.mesh.position.y + 0.2, p.mesh.position.z, 0xff2238, 10, 1.8);
        spawnPopup('÷2 КЭШ!', 'bad');
        updateBalanceUI(true, true);
    }
}

function recycleWorld() {
    while (nextChunkZ < playerZ + 165) {
        spawnRoadTile(nextChunkZ, true);
        nextChunkZ += ROAD_STEP;
    }

    while (roadChunks.length > 0 && roadChunks[0].zEnd < playerZ - 38) {
        const old = roadChunks.shift();
        worldGroup.remove(old.group);
    }
    obstacles = obstacles.filter(o => {
        if (o.zMax < playerZ - 20) {
            if (o.kind !== 'wall') worldGroup.remove(o.mesh);
            return false;
        }
        return true;
    });
    pickups = pickups.filter(p => {
        if (p.mesh.position.z < playerZ - 14 || p.collected) {
            worldGroup.remove(p.mesh);
            return false;
        }
        return true;
    });
}

function updateHUD() {
    distanceValEl.textContent = `${Math.min(FINISH_DISTANCE, Math.floor(distanceMeters))}/${FINISH_DISTANCE}м`;
    const curPot = getSubwayPot();
    const netPot = Math.floor(curPot * (1 - HOUSE_RAKE));
    hudCashMini.textContent = String(curPot);
    casinoPotPill.textContent = `Ставка: ${activeBet} → Куш: ${curPot} 🪙`;
    shieldStatusPill.classList.toggle('hidden', !hasCrashShield);

    const canEvac = distanceMeters >= CASHOUT_MIN_DIST;
    cashoutBtn.disabled = !canEvac;
    cashoutBtn.textContent = canEvac
        ? `Куш +${netPot} (C)`
        : `Куш (${Math.max(0, Math.ceil(CASHOUT_MIN_DIST - distanceMeters))}м)`;

    const boosted = doubleTimer > 0;
    hudMultTag.textContent = `×${casinoMult.toFixed(2)}` + (boosted ? ' · 2X' : '');
    hudMultTag.classList.toggle('boosted', boosted);

    multiplierBadge.classList.toggle('hidden', !boosted);
    if (boosted) {
        multiplierBadge.textContent = `2X · ${doubleTimer.toFixed(1)}с`;
    }

    // 2026 Right-Edge Vertical Charge Gauge & Neon Speed Trail
    powerGaugeWrap.classList.toggle('hidden', !boosted);
    if (boosted) {
        powerGaugeFill.style.height = `${THREE.MathUtils.clamp((doubleTimer / 8.0) * 100, 0, 100)}%`;
    }
    if (speedTrailMesh) {
        speedTrailMesh.visible = boosted || speed > 18.5;
        speedTrailMesh.material.opacity = boosted ? 0.95 : 0.45;
    }
    if (boostAuraMesh) {
        boostAuraMesh.visible = boosted;
        if (boosted) {
            const s = 1.0 + Math.sin(clock.elapsedTime * 10) * 0.08;
            boostAuraMesh.scale.setScalar(s);
        }
    }
    if (bubbleShieldMesh) {
        bubbleShieldMesh.visible = boosted || hasCrashShield;
        if (boosted || hasCrashShield) {
            const bs = 1.0 + Math.sin(clock.elapsedTime * 6) * 0.04;
            bubbleShieldMesh.scale.setScalar(bs);
        }
    }
    speedLinesEl.classList.toggle('hidden', !boosted && speed < 19.0);

    const dangerPct = THREE.MathUtils.clamp(((4.0 - guardDistance) / 2.8) * 100, 10, 100);
    guardBarFill.style.width = `${dangerPct}%`;

    projVec.set(playerX, playerY + 1.85, playerZ);
    projVec.project(camera);
    const sx = (projVec.x * 0.5 + 0.5) * container.clientWidth;
    const sy = (-projVec.y * 0.5 + 0.5) * container.clientHeight;
    const halfPad = Math.min(110, container.clientWidth * 0.27);
    runnerBalanceWrap.style.left = `${THREE.MathUtils.clamp(sx, halfPad, container.clientWidth - halfPad)}px`;
    runnerBalanceWrap.style.top = `${THREE.MathUtils.clamp(sy, 84, container.clientHeight - 150)}px`;
}

// Quadratic Bezier evaluation matching Curve (CameraPosition) / Curve (CameraAim) from Level.glb
function evalIntroCamera(t, chaseX, chaseY, chaseZ) {
    const u = 1 - t;
    const p0x = -1.75, p0y = 1.45, p0z = 2.4;
    const p1x = -2.4, p1y = 2.75, p1z = playerZ - 2.2;
    const x = u * u * p0x + 2 * u * t * p1x + t * t * chaseX;
    const y = u * u * p0y + 2 * u * t * p1y + t * t * chaseY;
    const z = u * u * p0z + 2 * u * t * p1z + t * t * chaseZ;
    camPosVec.set(x, y, z);
}

const ATMO_PALETTES = [
    { sky: new THREE.Color(0xffffff), fog: new THREE.Color(0x9ce2ff), bg: new THREE.Color(0x6cc6ff), sun: new THREE.Color(0xfff4d6), hemiTop: new THREE.Color(0xeef8ff) }, // Daylight
    { sky: new THREE.Color(0xffc99e), fog: new THREE.Color(0xf7a77c), bg: new THREE.Color(0xe37c68), sun: new THREE.Color(0xffb870), hemiTop: new THREE.Color(0xffdcb8) }, // Golden Sunset
    { sky: new THREE.Color(0x6b7cff), fog: new THREE.Color(0x3a2f7a), bg: new THREE.Color(0x211852), sun: new THREE.Color(0x9dc7ff), hemiTop: new THREE.Color(0x8899ff) }  // Neon Night
];

function updateAtmosphere(dt) {
    // Smooth cycle every ~160m: Daylight -> Golden Sunset -> Neon Night
    const phase = (distanceMeters / 160) % ATMO_PALETTES.length;
    const i0 = Math.floor(phase) % ATMO_PALETTES.length;
    const i1 = (i0 + 1) % ATMO_PALETTES.length;
    const frac = THREE.MathUtils.smoothstep(phase - Math.floor(phase), 0.72, 1.0);
    const p0 = ATMO_PALETTES[i0];
    const p1 = ATMO_PALETTES[i1];

    scene.background.lerpColors(p0.bg, p1.bg, frac);
    scene.fog.color.lerpColors(p0.fog, p1.fog, frac);
    if (skyDome) skyDome.material.color.lerpColors(p0.sky, p1.sky, frac);
    if (sunLight) sunLight.color.lerpColors(p0.sun, p1.sun, frac);
    if (hemiLight) hemiLight.color.lerpColors(p0.hemiTop, p1.hemiTop, frac);
}

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (gameState !== 'paused') {
        if (playerMixer) playerMixer.update(dt);
        if (guardMixer) guardMixer.update(dt);
        updateParticles(dt);
    }

    if (camShake > 0) camShake = Math.max(0, camShake - dt * 1.4);
    const shakeX = (Math.random() - 0.5) * camShake * 0.45;
    const shakeY = (Math.random() - 0.5) * camShake * 0.45;

    if (gameState === 'playing') {
        camBlend = Math.min(1, camBlend + dt * 2.2);
        updateCurve(dt);
        updateAtmosphere(dt);
        updateMovingTrains(dt);
        updateSubwaySlot(dt);
        updatePlayer(dt);
        recycleWorld();
        updateHUD();

        const baseFov = camera.aspect >= 1.1 ? 52 : 62;
        const targetFov = baseFov + (speed - 13.5) * 0.35;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
            camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
            camera.updateProjectionMatrix();
        }

        // Authentic Subway Surfers City chase camera with subtle lane-dodge roll
        const chaseX = playerX * 0.62 + shakeX;
        const chaseY = 4.15 + playerY * 0.92 + shakeY;
        const chaseZ = playerZ - 6.95;

        if (camBlend < 1) {
            const t = 1 - Math.pow(1 - camBlend, 2.2);
            evalIntroCamera(t, chaseX, chaseY, chaseZ);
            camera.position.copy(camPosVec);
            camLookAtPos.set(
                THREE.MathUtils.lerp(0.55, playerX * 0.45, t),
                THREE.MathUtils.lerp(1.0, playerY + 0.78, t),
                THREE.MathUtils.lerp(playerZ * 0.2, playerZ + 3.5, t)
            );
            camera.lookAt(camLookAtPos);
        } else {
            camera.position.x += (chaseX - camera.position.x) * Math.min(1, dt * 9);
            camera.position.y += (chaseY - camera.position.y) * Math.min(1, dt * 8);
            camera.position.z = chaseZ;
            camera.lookAt(playerX * 0.45, playerY + 0.78, playerZ + 3.5);
            camera.rotation.z += leanAngle * 0.08;
        }
    } else if (gameState === 'finishing') {
        finishTimer += dt;
        const enterFrac = THREE.MathUtils.clamp(finishTimer / 0.92, 0, 1);
        playerX += (0 - playerX) * Math.min(1, dt * 8);
        playerY += (0 - playerY) * Math.min(1, dt * 8);
        playerZ = THREE.MathUtils.lerp(FINISH_DISTANCE - 0.8, FINISH_DISTANCE + 2.4, enterFrac);
        playerRoot.position.set(playerX, playerY, playerZ);
        playerRoot.rotation.set(0, 0, 0);
        if (playerModel) {
            const sc = THREE.MathUtils.lerp(13.0, 9.0, Math.max(0, (enterFrac - 0.35) / 0.65));
            playerModel.scale.setScalar(sc);
            playerModel.visible = enterFrac < 0.92;
        }
        camera.position.set(0, 3.6, FINISH_DISTANCE - 8.0);
        camera.lookAt(0, 2.2, FINISH_DISTANCE + 0.8);
        if (finishTimer >= 1.0 && riskScreen.classList.contains('hidden')) {
            initiateSubwayCashOut(true);
        }
    } else if (gameState === 'paused') {
        camera.lookAt(playerX * 0.45, playerY + 0.78, playerZ + 3.5);
    } else if (gameState === 'menu') {
        curveUniforms.uBendX.value = 0.0004;
        curveUniforms.uBendY.value = -0.0002;
        const menuFov = camera.aspect >= 1.1 ? 52 : 62;
        if (Math.abs(camera.fov - menuFov) > 0.1) {
            camera.fov = menuFov;
            camera.updateProjectionMatrix();
        }
        const sway = Math.sin(clock.elapsedTime * 0.7) * 0.12;
        if (camera.aspect >= 1.1) {
            camera.position.set(-1.55 + sway, 1.55, 2.75);
            camera.lookAt(0.85, 1.05, -0.4);
        } else {
            camera.position.set(-1.75 + sway, 1.45, 2.4);
            camera.lookAt(0.55, 1.0, -0.5);
        }
    } else {
        camera.position.x += shakeX;
        camera.position.y += shakeY;
        camera.lookAt(playerX * 0.45, playerY + 0.85, playerZ + 3.2);
    }

    if (skyDome) {
        skyDome.position.set(0, 0, playerZ);
    }

    renderer.render(scene, camera);
}

// ============================================================================
// Boot
// ============================================================================
(async function boot() {
    initThree();
    try {
        await loadAssets();
        resetWorld();
        syncSubwayCasinoUI();
        loadingScreen.classList.add('hidden');
        hudEl.classList.remove('hidden');
        startScreen.classList.remove('hidden');
        gameState = 'menu';
        const tapHintEl = document.getElementById('tap-hint');
        if (tapHintEl) {
            const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
            tapHintEl.textContent = isTouch
                ? 'Веди пальцем по экрану: ◀ ▶ полоса · ▲ прыжок · ▼ подкат'
                : 'ПК: WASD / Стрелки / Пробел или свайп мышью · Esc — пауза';
        }
        playPlayerAnim(playerActions['idlePaint'] ? 'idlePaint' : 'run', 0);
        animate();
    } catch (err) {
        console.error(err);
        loaderText.textContent = 'Ошибка загрузки моделей: ' + err.message;
    }
})();
