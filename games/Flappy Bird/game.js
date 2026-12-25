(function () {
  'use strict';

  // Logical 3D world metrics (Y=0 is ground surface, Y=12 is ceiling)
  const PLAY_HEIGHT = 12.0;
  const BIRD_X = -2.15;
  const BIRD_RADIUS = 0.36;
  const BIRD_HIT_RADIUS = 0.27;

  // Frame-rate independent arcade physics (world units / second)
  const GRAVITY = 34.4;
  const LEAD_GRAVITY_MULT = 1.55;
  const FLAP_VELOCITY = 10.3;
  const MAX_FALL_SPEED = -14.6;
  const BASE_PIPE_SPEED = 4.05;
  const PIPE_RADIUS = 0.68;
  const PIPE_CAP_RADIUS = 0.77;
  const PIPE_CAP_HEIGHT = 0.56;
  const PIPE_SPACING = 5.4;
  const PIPE_SPAWN_X = 9.5;
  const PIPE_DESPAWN_X = -9.5;
  const MAX_DT = 0.05;

  // Casino constants
  const STARTING_BANK = 200;
  const TARGET_BANK = 1000;
  const MIN_CASHOUT_PIPES = 7;
  const HOUSE_RAKE_RATE = 0.10;
  const INITIAL_MULTIPLIER = 0.40;
  const BET_OPTIONS = [10, 25, 50, 100];

  const STORAGE_BEST_KEY = 'flappy_bird_ru_best_v1';
  const STORAGE_MUTE_KEY = 'flappy_bird_ru_muted_v1';
  const STORAGE_THEME_KEY = 'flappy_bird_ru_theme_v1';
  const STORAGE_SKIN_KEY = 'flappy_bird_ru_skin_v1';
  const STORAGE_BANK_KEY = 'flappy_casino_bank_v3';
  const STORAGE_BET_KEY = 'flappy_casino_bet_v1';
  const STORAGE_VIP_KEY = 'flappy_casino_vip_v1';

  const STATES = {
    READY: 'READY',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    CASHING_OUT: 'CASHING_OUT',
    RISK_GAME: 'RISK_GAME',
    VICTORY: 'VICTORY',
    DYING: 'DYING',
    GAME_OVER: 'GAME_OVER'
  };

  const THEME_MODES = ['auto', 'day', 'sunset', 'night'];
  const THEME_META = {
    auto: { label: 'Авто', icon: '☀' },
    day: { label: 'День', icon: '☀' },
    sunset: { label: 'Закат', icon: '🌇' },
    night: { label: 'Ночь', icon: '🌙' }
  };

  const SKIN_ORDER = ['yellow', 'blue', 'red'];
  const BIRD_SKINS = {
    yellow: {
      label: 'Жёлтая',
      body: 0xf7c927,
      belly: 0xfff3b2,
      wing: 0xfff5cc,
      accent: 0xe68212,
      swatch: 'radial-gradient(circle at 30% 30%, #fff08a, #f5b92a)'
    },
    blue: {
      label: 'Синяя',
      body: 0x2f9df7,
      belly: 0xe3f6ff,
      wing: 0xb0e0ff,
      accent: 0x165fb5,
      swatch: 'radial-gradient(circle at 30% 30%, #a5dcff, #278ae6)'
    },
    red: {
      label: 'Красная',
      body: 0xe83b35,
      belly: 0xffe4d1,
      wing: 0xffb3ab,
      accent: 0x9e1919,
      swatch: 'radial-gradient(circle at 30% 30%, #ff9b96, #dc2f2a)'
    }
  };

  const SKY_PRESETS = {
    day: {
      skyTop: 0x3da8e0,
      skyBottom: 0xaeeeff,
      fogColor: 0x9ee5f5,
      hemiSky: 0xcbeeff,
      hemiGround: 0x5da13c,
      hemiInt: 0.9,
      dirColor: 0xfff5db,
      dirInt: 1.38,
      dirPos: [7.5, 17, 10.5],
      cloudTint: 0xffffff,
      cityColor: 0x6ba7bd,
      windowEmissive: 0.04,
      celestialColor: 0xfff2a6,
      starAlpha: 0
    },
    sunset: {
      skyTop: 0x382863,
      skyBottom: 0xff9357,
      fogColor: 0xe88d68,
      hemiSky: 0xffb894,
      hemiGround: 0x4b4254,
      hemiInt: 0.8,
      dirColor: 0xffab61,
      dirInt: 1.25,
      dirPos: [10, 9.5, 8],
      cloudTint: 0xffd1b5,
      cityColor: 0x4f385c,
      windowEmissive: 0.65,
      celestialColor: 0xffb163,
      starAlpha: 0.35
    },
    night: {
      skyTop: 0x0b1329,
      skyBottom: 0x223869,
      fogColor: 0x1b2d56,
      hemiSky: 0x5a79b8,
      hemiGround: 0x1d2b3a,
      hemiInt: 0.62,
      dirColor: 0xb7cffc,
      dirInt: 0.88,
      dirPos: [-6, 15, 9],
      cloudTint: 0x5a709e,
      cityColor: 0x14203d,
      windowEmissive: 1.35,
      celestialColor: 0xf2f6ff,
      starAlpha: 0.95
    }
  };

  // DOM References
  const stageWrap = document.querySelector('.stage-wrap');
  const canvas = document.getElementById('gameCanvas');

  const bankValueEl = document.getElementById('bankValue');
  const casinoHud = document.getElementById('casinoHud');
  const hudPotEl = document.getElementById('hudPot');
  const hudMultEl = document.getElementById('hudMult');
  const liveScoreHud = document.getElementById('liveScoreHud');
  const badgeShield = document.getElementById('badgeShield');
  const badgeWide = document.getElementById('badgeWide');
  const badgeLead = document.getElementById('badgeLead');
  const badgeWind = document.getElementById('badgeWind');
  const cashOutBtn = document.getElementById('cashOutBtn');
  const cashOutLabel = document.getElementById('cashOutLabel');

  const slotPopup = document.getElementById('slotPopup');
  const reelEls = [
    document.getElementById('reel0'),
    document.getElementById('reel1'),
    document.getElementById('reel2')
  ];
  const slotResultText = document.getElementById('slotResultText');
  const hudToast = document.getElementById('hudToast');

  const startOverlay = document.getElementById('startOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const riskOverlay = document.getElementById('riskOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const victoryOverlay = document.getElementById('victoryOverlay');

  const startBtn = document.getElementById('startBtn');
  const resumeBtn = document.getElementById('resumeBtn');
  const pauseRestartBtn = document.getElementById('pauseRestartBtn');
  const restartBtn = document.getElementById('restartBtn');

  const startBankText = document.getElementById('startBankText');
  const overBankText = document.getElementById('overBankText');
  const bankruptStartBanner = document.getElementById('bankruptStartBanner');
  const bankruptOverBanner = document.getElementById('bankruptOverBanner');
  const victoryBankText = document.getElementById('victoryBankText');
  const victoryStatsText = document.getElementById('victoryStatsText');
  const victoryVipBtn = document.getElementById('victoryVipBtn');
  const victoryResetBtn = document.getElementById('victoryResetBtn');
  const betChipButtons = document.querySelectorAll('.bet-chip');

  const riskWinAmount = document.getElementById('riskWinAmount');
  const riskRakeNote = document.getElementById('riskRakeNote');
  const riskRouletteCard = document.getElementById('riskRouletteCard');
  const riskCardSymbol = document.getElementById('riskCardSymbol');
  const riskStatusText = document.getElementById('riskStatusText');
  const riskRedBtn = document.getElementById('riskRedBtn');
  const riskBlackBtn = document.getElementById('riskBlackBtn');
  const riskTakeBtn = document.getElementById('riskTakeBtn');

  const skinBtn = document.getElementById('skinBtn');
  const skinSwatch = document.getElementById('skinSwatch');
  const skinLabel = document.getElementById('skinLabel');
  const brandDot = document.getElementById('brandDot');
  const skinChips = document.querySelectorAll('.skin-chip');

  const themeBtn = document.getElementById('themeBtn');
  const themeIcon = document.getElementById('themeIcon');
  const themeLabel = document.getElementById('themeLabel');
  const pauseBtn = document.getElementById('pauseBtn');
  const soundBtn = document.getElementById('soundBtn');
  const soundIcon = document.getElementById('soundIcon');

  const startBestWrap = document.getElementById('startBestWrap');
  const startBestScoreEl = document.getElementById('startBestScore');
  const roundFinanceLine = document.getElementById('roundFinanceLine');
  const finalScoreEl = document.getElementById('finalScore');
  const bestScoreEl = document.getElementById('bestScore');
  const newRecordBadge = document.getElementById('newRecordBadge');
  const medalDisc = document.getElementById('medalDisc');
  const medalGlyph = document.getElementById('medalGlyph');
  const medalNameEl = document.getElementById('medalName');
  const medalReqEl = document.getElementById('medalReq');

  // Safe localStorage helpers
  function safeStorageGet(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Web Audio API Sound Synthesizer (100% offline, includes Casino SFX)
  function createSoundEngine() {
    let audioCtx = null;
    let noiseBuffer = null;
    let muted = safeStorageGet(STORAGE_MUTE_KEY, '0') === '1';

    function ensureContext() {
      if (muted) return null;
      if (!audioCtx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        try {
          audioCtx = new AudioCtor();
        } catch (_) {
          return null;
        }
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }
      if (!noiseBuffer && audioCtx) {
        const length = Math.floor(audioCtx.sampleRate * 0.35);
        noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return audioCtx;
    }

    function playFlap() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;

      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.085);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    function playPoint() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [
        { freq: 987.77, start: 0, dur: 0.075 },
        { freq: 1318.51, start: 0.065, dur: 0.18 }
      ];
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3400, now + n.start);

        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(0.075, now + n.start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.01);
      }
    }

    function playHit() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;

      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.19);

      if (noiseBuffer) {
        const noise = ac.createBufferSource();
        noise.buffer = noiseBuffer;
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(180, now + 0.16);

        const nGain = ac.createGain();
        nGain.gain.setValueAtTime(0.2, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ac.destination);
        noise.start(now);
        noise.stop(now + 0.18);
      }
    }

    function playSwoosh() {
      const ac = ensureContext();
      if (!ac || !noiseBuffer) return;
      const now = ac.currentTime;
      const noise = ac.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.22);
      filter.Q.value = 1.6;

      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      noise.start(now);
      noise.stop(now + 0.25);
    }

    function playChip() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const freqs = [1920, 2740];
      for (let i = 0; i < freqs.length; i++) {
        const start = i * 0.045;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[i], now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.linearRampToValueAtTime(0.11, now + start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + 0.11);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + start);
        osc.stop(now + start + 0.12);
      }
    }

    function playSlotTick() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.025);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    }

    function playShieldBreak() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.24);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    }

    function playJackpot() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
      for (let i = 0; i < notes.length; i++) {
        const start = i * 0.06;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.linearRampToValueAtTime(0.12, now + start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + 0.28);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + start);
        osc.stop(now + start + 0.3);
      }
    }

    function playPenalty() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const freqs = [142, 149];
      for (let i = 0; i < freqs.length; i++) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freqs[i], now);
        osc.frequency.linearRampToValueAtTime(freqs[i] * 0.78, now + 0.28);

        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      }
    }

    function playMedal() {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime;
      const arp = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < arp.length; i++) {
        const start = i * 0.055;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arp[i], now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.linearRampToValueAtTime(0.1, now + start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + 0.22);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + start);
        osc.stop(now + start + 0.23);
      }
    }

    return {
      playFlap: playFlap,
      playPoint: playPoint,
      playHit: playHit,
      playSwoosh: playSwoosh,
      playChip: playChip,
      playSlotTick: playSlotTick,
      playShieldBreak: playShieldBreak,
      playJackpot: playJackpot,
      playPenalty: playPenalty,
      playMedal: playMedal,
      isMuted: function () { return muted; },
      toggleMute: function () {
        muted = !muted;
        safeStorageSet(STORAGE_MUTE_KEY, muted ? '1' : '0');
        if (!muted) ensureContext();
        return muted;
      },
      unlock: ensureContext
    };
  }

  const sound = createSoundEngine();

  // Persistent user state
  let bestScore = Math.max(0, parseInt(safeStorageGet(STORAGE_BEST_KEY, '0'), 10) || 0);
  let bank = Math.max(0, parseInt(safeStorageGet(STORAGE_BANK_KEY, String(STARTING_BANK)), 10));
  if (isNaN(bank)) bank = STARTING_BANK;
  let vipMode = safeStorageGet(STORAGE_VIP_KEY, '0') === '1';

  let selectedBetMode = safeStorageGet(STORAGE_BET_KEY, '25');
  if (selectedBetMode !== 'allin' && BET_OPTIONS.indexOf(parseInt(selectedBetMode, 10)) === -1) {
    selectedBetMode = '25';
  }

  let themeMode = safeStorageGet(STORAGE_THEME_KEY, 'auto');
  if (THEME_MODES.indexOf(themeMode) === -1) themeMode = 'auto';

  let birdSkinKey = safeStorageGet(STORAGE_SKIN_KEY, 'yellow');
  if (!BIRD_SKINS[birdSkinKey]) birdSkinKey = 'yellow';

  // Round & Casino state
  let state = STATES.READY;
  let score = 0;
  let spawnedPipeCount = 0;
  let isNewRecord = false;
  let elapsedTime = 0;
  let gameOverLockTimer = 0;
  let scoreCountAnim = 0;
  let currentThemeValue = 0;

  let activeBet = 0;
  let multiplier = INITIAL_MULTIPLIER;
  let bonusPot = 0;
  let pendingWin = 0;
  let lastCashoutRawPot = 0;
  let lastRoundSummaryText = '';
  let lastRoundWasWin = false;
  let riskSpinning = false;
  let cashoutGlideTimer = 0;

  // Active buffs / hazards
  let hasShield = false;
  let shieldInvulnTimer = 0;
  let widePipesRemaining = 0;
  let leadWingsTimer = 0;
  let windTimer = 0;
  let windCooldown = 9.0;
  let windForce = 0;
  let lastTrapIndex = -1;
  let lastShieldSpawnPipe = -10;
  let lastSlotSpawnPipe = -10;

  // Slot popup & Toast timers
  let slotAnimTimer = 0;
  let slotTickTimer = 0;
  let slotHideTimer = 0;
  let slotOutcome = null;
  let toastTimer = 0;

  // Feedback effects
  let shakeTimer = 0;
  let shakeStrength = 0;
  let flashAlpha = 0;
  let flashColorHex = 0xffffff;
  let scorePopTimer = 0;

  const birdState = {
    x: BIRD_X,
    y: PLAY_HEIGHT * 0.48,
    vy: 0,
    rotation: 0,
    wingPhase: 0,
    wingBoost: 0,
    blinkTimer: 2.2,
    isBlinking: false
  };

  let pipes = [];
  let collectibles = [];
  let particles = [];
  let lastGapY = PLAY_HEIGHT * 0.48;

  // =========================================================
  // THREE.JS WEBGL 3D SCENE SETUP
  // =========================================================
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY_PRESETS.day.fogColor, 24, 68);

  const camera = new THREE.PerspectiveCamera(42, 420 / 680, 0.5, 140);
  const BASE_CAM_X = 0.45;
  const BASE_CAM_Y = 6.05;
  const BASE_CAM_Z = 18.2;
  camera.position.set(BASE_CAM_X, BASE_CAM_Y, BASE_CAM_Z);
  camera.lookAt(0.75, 5.75, 0);
  scene.add(camera);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false
  });
  const flashPlane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), flashMat);
  flashPlane.position.z = -1.2;
  flashPlane.renderOrder = 999;
  camera.add(flashPlane);

  function resizeRenderer() {
    const rect = stageWrap.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resizeRenderer();
  window.addEventListener('resize', resizeRenderer);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xcbeeff, 0x5da13c, 0.9);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff5db, 1.38);
  dirLight.position.set(7.5, 17, 10.5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 42;
  dirLight.shadow.camera.left = -12;
  dirLight.shadow.camera.right = 12;
  dirLight.shadow.camera.top = 15;
  dirLight.shadow.camera.bottom = -4;
  dirLight.shadow.bias = -0.0007;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x9ad8ff, 0.32);
  rimLight.position.set(-9, 7, -7);
  scene.add(rimLight);

  // 3D Sky Gradient Backdrop
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(SKY_PRESETS.day.skyTop) },
    uBottomColor: { value: new THREE.Color(SKY_PRESETS.day.skyBottom) }
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uTopColor;',
      'uniform vec3 uBottomColor;',
      'varying vec2 vUv;',
      'void main() {',
      '  float h = smoothstep(0.08, 0.92, vUv.y);',
      '  gl_FragColor = vec4(mix(uBottomColor, uTopColor, h), 1.0);',
      '}'
    ].join('\n'),
    depthWrite: false,
    fog: false
  });
  const skyBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), skyMat);
  skyBackdrop.position.set(0, 14, -48);
  skyBackdrop.renderOrder = -10;
  scene.add(skyBackdrop);

  // Twinkling 3D Starfield
  const starCount = 90;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = ((i * 73) % 100 - 50) * 0.72;
    starPositions[i * 3 + 1] = 4.5 + ((i * 41) % 24);
    starPositions[i * 3 + 2] = -38 - (i % 7);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfffff0,
    size: 0.28,
    transparent: true,
    opacity: 0,
    fog: false
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // 3D Sun / Moon Celestial Body
  const celestialGroup = new THREE.Group();
  const celestialMat = new THREE.MeshBasicMaterial({ color: 0xfff2a6, fog: false });
  const celestialDisc = new THREE.Mesh(new THREE.SphereGeometry(2.1, 24, 20), celestialMat);
  const celestialHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfff2a6,
    transparent: true,
    opacity: 0.22,
    fog: false,
    depthWrite: false
  });
  const celestialHalo = new THREE.Mesh(new THREE.SphereGeometry(3.5, 24, 20), celestialHaloMat);
  celestialGroup.add(celestialDisc);
  celestialGroup.add(celestialHalo);
  celestialGroup.position.set(9.5, 14.5, -34);
  scene.add(celestialGroup);

  // =========================================================
  // SCROLLING 3D CHECKERED / GRASS GROUND
  // =========================================================
  function createGrassCheckerTexture() {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 256;
    texCanvas.height = 256;
    const tctx = texCanvas.getContext('2d');
    const tile = 32;
    for (let y = 0; y < 256; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const even = ((x / tile) + (y / tile)) % 2 === 0;
        tctx.fillStyle = even ? '#78d433' : '#63bd24';
        tctx.fillRect(x, y, tile, tile);
        tctx.fillStyle = even ? '#8fe649' : '#73ce31';
        tctx.fillRect(x + 6, y + 8, 6, 4);
        tctx.fillRect(x + 18, y + 20, 7, 4);
      }
    }
    const tex = new THREE.CanvasTexture(texCanvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 4);
    tex.anisotropy = 4;
    return tex;
  }

  function createSoilSideTexture() {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 256;
    texCanvas.height = 128;
    const tctx = texCanvas.getContext('2d');
    const grad = tctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#dfd691');
    grad.addColorStop(0.35, '#cfb96e');
    grad.addColorStop(1, '#b0964c');
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, 256, 128);

    tctx.fillStyle = 'rgba(122, 92, 38, 0.25)';
    for (let x = 0; x < 256; x += 32) {
      tctx.fillRect(x + 4, 42, 10, 5);
      tctx.fillRect(x + 18, 68, 9, 5);
      tctx.fillRect(x + 8, 96, 12, 6);
    }

    tctx.fillStyle = '#6ec229';
    tctx.fillRect(0, 0, 256, 26);
    tctx.fillStyle = '#97eb50';
    for (let sx = -32; sx < 288; sx += 32) {
      tctx.beginPath();
      tctx.moveTo(sx, 26);
      tctx.lineTo(sx + 14, 0);
      tctx.lineTo(sx + 26, 0);
      tctx.lineTo(sx + 12, 26);
      tctx.closePath();
      tctx.fill();
    }
    tctx.fillStyle = '#2d4714';
    tctx.fillRect(0, 25, 256, 4);

    const tex = new THREE.CanvasTexture(texCanvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(14, 1);
    return tex;
  }

  const grassTopTex = createGrassCheckerTexture();
  const soilSideTex = createSoilSideTexture();

  const groundTopMat = new THREE.MeshStandardMaterial({
    map: grassTopTex,
    roughness: 0.85,
    metalness: 0.03
  });
  const groundSideMat = new THREE.MeshStandardMaterial({
    map: soilSideTex,
    roughness: 0.9,
    metalness: 0.02
  });
  const groundInnerMat = new THREE.MeshStandardMaterial({
    color: 0xb89f55,
    roughness: 0.95
  });

  const groundGeo = new THREE.BoxGeometry(44, 3.2, 12);
  const groundMesh = new THREE.Mesh(groundGeo, [
    groundInnerMat,
    groundInnerMat,
    groundTopMat,
    groundInnerMat,
    groundSideMat,
    groundInnerMat
  ]);
  groundMesh.position.set(0, -1.6, -4.2);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  const horizonPlain = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 40),
    new THREE.MeshStandardMaterial({ color: 0x5fb82b, roughness: 0.95 })
  );
  horizonPlain.rotation.x = -Math.PI * 0.5;
  horizonPlain.position.set(0, -0.05, -24);
  horizonPlain.receiveShadow = true;
  scene.add(horizonPlain);

  // =========================================================
  // 3D DISTANT CITY SKYLINE SILHOUETTES
  // =========================================================
  function createCityWindowTexture() {
    const wc = document.createElement('canvas');
    wc.width = 64;
    wc.height = 128;
    const wctx = wc.getContext('2d');
    wctx.fillStyle = '#000000';
    wctx.fillRect(0, 0, 64, 128);
    for (let y = 10; y < 118; y += 14) {
      for (let x = 8; x < 56; x += 12) {
        if (((x * 3 + y * 5) % 4) !== 0) {
          wctx.fillStyle = ((x + y) % 3 === 0) ? '#b8e3ff' : '#ffd978';
          wctx.fillRect(x, y, 6, 8);
        }
      }
    }
    const tex = new THREE.CanvasTexture(wc);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const cityWindowTex = createCityWindowTexture();
  const cityMat = new THREE.MeshStandardMaterial({
    color: SKY_PRESETS.day.cityColor,
    roughness: 0.85,
    metalness: 0.08,
    emissive: 0xffd77a,
    emissiveMap: cityWindowTex,
    emissiveIntensity: SKY_PRESETS.day.windowEmissive
  });

  const cityItems = [];
  const CITY_SPAN = 42;
  (function buildCitySkyline() {
    const heights = [3.6, 5.4, 4.2, 6.6, 3.1, 5.8, 4.6, 7.1, 3.9, 5.2, 4.4, 6.1, 3.5, 5.0];
    const step = CITY_SPAN / heights.length;
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i];
      const w = 1.9 + (i % 3) * 0.45;
      const d = 1.8 + (i % 2) * 0.5;
      const bGroup = new THREE.Group();

      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cityMat);
      tower.position.y = h * 0.5;
      bGroup.add(tower);

      if (i % 3 === 0) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.55, d * 0.62), cityMat);
        cap.position.y = h + 0.27;
        bGroup.add(cap);
      }
      if (i % 4 === 1) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.9, 6), cityMat);
        spire.position.y = h + 0.45;
        bGroup.add(spire);
      }

      const xPos = -CITY_SPAN * 0.5 + i * step;
      const zPos = -17.5 - (i % 3) * 2.4;
      bGroup.position.set(xPos, -0.05, zPos);
      scene.add(bGroup);
      cityItems.push({ group: bGroup, speedFactor: 0.2 });
    }
  })();

  // =========================================================
  // EXPRESSIVE HIGH-DETAIL 3D BIRD MODEL + SHIELD + SKINS
  // =========================================================
  const birdMaterials = {
    body: new THREE.MeshStandardMaterial({ color: BIRD_SKINS[birdSkinKey].body, roughness: 0.36, metalness: 0.06 }),
    belly: new THREE.MeshStandardMaterial({ color: BIRD_SKINS[birdSkinKey].belly, roughness: 0.48, metalness: 0.02 }),
    wing: new THREE.MeshStandardMaterial({ color: BIRD_SKINS[birdSkinKey].wing, roughness: 0.42, metalness: 0.04 }),
    accent: new THREE.MeshStandardMaterial({ color: BIRD_SKINS[birdSkinKey].accent, roughness: 0.4, metalness: 0.06 }),
    beakTop: new THREE.MeshStandardMaterial({ color: 0xff7e1c, roughness: 0.34, metalness: 0.05 }),
    beakBottom: new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.4, metalness: 0.05 }),
    sclera: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.05 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.08, metalness: 0.1 }),
    catchlight: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    dizzy: new THREE.MeshBasicMaterial({ color: 0x22160c })
  };

  const birdGroup = new THREE.Group();
  const birdEyeGroups = [];
  const birdDizzyGroups = [];
  let leftWingPivot;
  let rightWingPivot;
  let birdShieldMesh;

  (function build3DBird() {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 22), birdMaterials.body);
    body.scale.set(1.14, 0.94, 0.96);
    body.castShadow = true;
    body.receiveShadow = true;
    birdGroup.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.31, 22, 16), birdMaterials.belly);
    belly.position.set(0.05, -0.09, 0);
    belly.scale.set(0.95, 0.72, 0.85);
    belly.castShadow = true;
    birdGroup.add(belly);

    const crest1 = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.25, 12), birdMaterials.accent);
    crest1.position.set(-0.02, 0.37, 0);
    crest1.rotation.z = 0.55;
    crest1.scale.set(1, 1, 0.55);
    crest1.castShadow = true;
    birdGroup.add(crest1);

    const crest2 = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.2, 12), birdMaterials.body);
    crest2.position.set(-0.11, 0.33, 0);
    crest2.rotation.z = 0.85;
    crest2.scale.set(1, 1, 0.55);
    crest2.castShadow = true;
    birdGroup.add(crest2);

    const tailGroup = new THREE.Group();
    tailGroup.position.set(-0.37, 0.03, 0);
    const tailAngles = [-0.26, 0, 0.26];
    for (let i = 0; i < tailAngles.length; i++) {
      const feather = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), birdMaterials.accent);
      feather.scale.set(1.65, 0.35, 0.75);
      feather.position.set(-0.08, i === 1 ? 0.03 : -0.01, Math.sin(tailAngles[i]) * 0.14);
      feather.rotation.y = tailAngles[i];
      feather.rotation.z = -0.22;
      feather.castShadow = true;
      tailGroup.add(feather);
    }
    birdGroup.add(tailGroup);

    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.3, 14), birdMaterials.beakTop);
    upperBeak.rotation.z = -Math.PI * 0.5;
    upperBeak.scale.set(0.75, 1, 1.05);
    upperBeak.position.set(0.46, 0.01, 0);
    upperBeak.castShadow = true;
    birdGroup.add(upperBeak);

    const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.23, 14), birdMaterials.beakBottom);
    lowerBeak.rotation.z = -Math.PI * 0.52;
    lowerBeak.scale.set(0.65, 1, 0.9);
    lowerBeak.position.set(0.42, -0.065, 0);
    lowerBeak.castShadow = true;
    birdGroup.add(lowerBeak);

    const eyeSides = [1, -1];
    for (let s = 0; s < eyeSides.length; s++) {
      const side = eyeSides[s];
      const eyeWrap = new THREE.Group();
      eyeWrap.position.set(0.22, 0.11, side * 0.185);

      const eyeAnimGroup = new THREE.Group();
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), birdMaterials.sclera);
      sclera.scale.set(0.95, 1.05, 0.72);
      eyeAnimGroup.add(sclera);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), birdMaterials.pupil);
      pupil.position.set(0.065, 0.0, side * 0.048);
      eyeAnimGroup.add(pupil);

      const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 10), birdMaterials.catchlight);
      catchlight.position.set(0.102, 0.032, side * 0.072);
      eyeAnimGroup.add(catchlight);

      eyeWrap.add(eyeAnimGroup);
      birdEyeGroups.push(eyeAnimGroup);

      const dizzyGroup = new THREE.Group();
      dizzyGroup.position.set(0.08, 0, side * 0.065);
      dizzyGroup.rotation.y = side * 0.35;
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.025), birdMaterials.dizzy);
      bar1.rotation.z = Math.PI * 0.25;
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.025), birdMaterials.dizzy);
      bar2.rotation.z = -Math.PI * 0.25;
      dizzyGroup.add(bar1);
      dizzyGroup.add(bar2);
      dizzyGroup.visible = false;
      eyeWrap.add(dizzyGroup);
      birdDizzyGroups.push(dizzyGroup);

      birdGroup.add(eyeWrap);
    }

    function createWing(side) {
      const pivot = new THREE.Group();
      pivot.position.set(-0.02, 0.02, side * 0.31);

      const mainLobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), birdMaterials.wing);
      mainLobe.scale.set(1.25, 0.38, 1.05);
      mainLobe.position.set(-0.04, 0, side * 0.12);
      mainLobe.rotation.y = side * -0.25;
      mainLobe.castShadow = true;
      pivot.add(mainLobe);

      const tipFeather = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), birdMaterials.accent);
      tipFeather.scale.set(1.3, 0.3, 0.7);
      tipFeather.position.set(-0.14, 0.01, side * 0.22);
      tipFeather.rotation.y = side * -0.45;
      tipFeather.castShadow = true;
      pivot.add(tipFeather);

      return pivot;
    }

    leftWingPivot = createWing(1);
    rightWingPivot = createWing(-1);
    birdGroup.add(leftWingPivot);
    birdGroup.add(rightWingPivot);

    // Translucent 3D Green Shield Bubble around bird
    birdShieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 20, 16),
      new THREE.MeshStandardMaterial({
        color: 0x39eb75,
        emissive: 0x108035,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.32,
        roughness: 0.15,
        depthWrite: false
      })
    );
    birdShieldMesh.visible = false;
    birdGroup.add(birdShieldMesh);

    birdGroup.position.set(BIRD_X, birdState.y, 0);
    scene.add(birdGroup);
  })();

  function applyBirdSkin(skinKey) {
    const skin = BIRD_SKINS[skinKey] || BIRD_SKINS.yellow;
    birdSkinKey = skinKey;
    safeStorageSet(STORAGE_SKIN_KEY, skinKey);

    birdMaterials.body.color.setHex(skin.body);
    birdMaterials.belly.color.setHex(skin.belly);
    birdMaterials.wing.color.setHex(skin.wing);
    birdMaterials.accent.color.setHex(skin.accent);

    skinLabel.textContent = skin.label;
    skinSwatch.style.background = skin.swatch;
    brandDot.style.background = skin.swatch;

    for (let i = 0; i < skinChips.length; i++) {
      const chip = skinChips[i];
      chip.classList.toggle('is-active', chip.getAttribute('data-skin') === skinKey);
    }
  }

  // =========================================================
  // DECODED .GLB MODELS (Cloud_1, Cloud_2, Tree1, Bush1, Rock1)
  // =========================================================
  function base64ToArrayBuffer(b64) {
    const binary = window.atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function normalizeGlbModel(gltfScene, targetSize, alignBottomToZero, isCloud) {
    const wrapper = new THREE.Group();
    wrapper.add(gltfScene);
    gltfScene.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(gltfScene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const normScale = targetSize / maxDim;
    gltfScene.scale.multiplyScalar(normScale);

    gltfScene.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(gltfScene);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);

    gltfScene.position.x -= center.x;
    gltfScene.position.z -= center.z;
    if (alignBottomToZero) {
      gltfScene.position.y -= scaledBox.min.y;
    } else {
      gltfScene.position.y -= center.y;
    }

    const materials = [];
    gltfScene.traverse(function (child) {
      if (child.isMesh) {
        child.castShadow = !isCloud;
        child.receiveShadow = true;
        if (child.material) {
          const mat = child.material.clone();
          if (isCloud) {
            mat.color.setHex(0xffffff);
            mat.metalness = 0.02;
            mat.roughness = 0.92;
            materials.push(mat);
          } else {
            mat.metalness = 0.06;
            mat.roughness = 0.82;
          }
          child.material = mat;
        }
      }
    });

    return { wrapper: wrapper, cloudMaterials: materials };
  }

  const parallaxClouds = [];
  const parallaxGroundProps = [];
  const CLOUD_SCROLL_SPAN = 34;
  const PROP_SCROLL_SPAN = 32;

  function populateParallaxScenery(templates) {
    const cloudConfigs = [
      { key: 'Cloud_1', x: -13, y: 10.6, z: -9.5, scale: 1.0, speed: 0.2 },
      { key: 'Cloud_2', x: -4.5, y: 11.4, z: -15, scale: 1.25, speed: 0.14 },
      { key: 'Cloud_1', x: 4.0, y: 9.2, z: -8.5, scale: 0.92, speed: 0.23 },
      { key: 'Cloud_2', x: 12.5, y: 10.9, z: -13, scale: 1.15, speed: 0.16 },
      { key: 'Cloud_1', x: -9.0, y: 8.4, z: -18, scale: 1.35, speed: 0.12 },
      { key: 'Cloud_2', x: 0.5, y: 11.8, z: -20, scale: 1.4, speed: 0.11 },
      { key: 'Cloud_1', x: 9.5, y: 8.8, z: -16.5, scale: 1.2, speed: 0.13 },
      { key: 'Cloud_2', x: 17.5, y: 10.2, z: -11, scale: 1.05, speed: 0.18 }
    ];

    for (let i = 0; i < cloudConfigs.length; i++) {
      const cfg = cloudConfigs[i];
      const tpl = templates[cfg.key];
      if (!tpl) continue;
      const clone = tpl.wrapper.clone();
      clone.scale.setScalar(cfg.scale);
      clone.position.set(cfg.x, cfg.y, cfg.z);
      clone.rotation.y = (i % 2 === 0 ? 0.15 : -0.18);
      scene.add(clone);
      parallaxClouds.push({
        mesh: clone,
        baseY: cfg.y,
        phase: i * 0.9,
        speedFactor: cfg.speed
      });
    }

    const propConfigs = [
      { key: 'Tree1', x: -13.5, z: -4.6, scale: 1.08, rotY: 0.4, speed: 0.65 },
      { key: 'Tree1', x: -8.2, z: -5.8, scale: 1.22, rotY: 1.9, speed: 0.58 },
      { key: 'Tree1', x: -3.4, z: -3.9, scale: 0.95, rotY: 3.1, speed: 0.7 },
      { key: 'Tree1', x: 1.8, z: -5.3, scale: 1.16, rotY: 0.9, speed: 0.6 },
      { key: 'Tree1', x: 7.2, z: -4.2, scale: 1.02, rotY: 2.5, speed: 0.68 },
      { key: 'Tree1', x: 12.6, z: -5.6, scale: 1.18, rotY: 4.1, speed: 0.59 },

      { key: 'Bush1', x: -11.5, z: -2.2, scale: 1.05, rotY: 0.3, speed: 0.85 },
      { key: 'Rock1', x: -9.4, z: -1.9, scale: 0.88, rotY: 1.2, speed: 0.88 },
      { key: 'Bush1', x: -5.6, z: -2.4, scale: 1.15, rotY: 2.1, speed: 0.83 },
      { key: 'Rock1', x: -1.2, z: -2.0, scale: 0.95, rotY: 0.8, speed: 0.87 },
      { key: 'Bush1', x: 3.9, z: -2.1, scale: 1.08, rotY: 3.7, speed: 0.86 },
      { key: 'Rock1', x: 6.4, z: -1.8, scale: 0.82, rotY: 2.6, speed: 0.89 },
      { key: 'Bush1', x: 10.5, z: -2.5, scale: 1.12, rotY: 1.5, speed: 0.84 },
      { key: 'Rock1', x: 14.8, z: -2.0, scale: 0.92, rotY: 4.4, speed: 0.87 },

      { key: 'Bush1', x: -10.0, z: 1.25, scale: 0.62, rotY: 0.9, speed: 1.06 },
      { key: 'Rock1', x: -2.8, z: 1.35, scale: 0.52, rotY: 2.3, speed: 1.07 },
      { key: 'Bush1', x: 5.2, z: 1.25, scale: 0.64, rotY: 3.4, speed: 1.06 },
      { key: 'Rock1', x: 13.0, z: 1.35, scale: 0.54, rotY: 0.5, speed: 1.07 }
    ];

    for (let i = 0; i < propConfigs.length; i++) {
      const cfg = propConfigs[i];
      const tpl = templates[cfg.key];
      if (!tpl) continue;
      const clone = tpl.wrapper.clone();
      clone.scale.setScalar(cfg.scale);
      clone.position.set(cfg.x, -0.02, cfg.z);
      clone.rotation.y = cfg.rotY;
      scene.add(clone);
      parallaxGroundProps.push({
        mesh: clone,
        speedFactor: cfg.speed
      });
    }
  }

  const cloudTemplateMaterials = [];

  (function loadBundledModels() {
    if (!window.MODELS_B64 || typeof THREE.GLTFLoader !== 'function') return;

    const specs = [
      { key: 'Cloud_1', size: 2.6, alignBottom: false, isCloud: true },
      { key: 'Cloud_2', size: 2.9, alignBottom: false, isCloud: true },
      { key: 'Tree1', size: 3.1, alignBottom: true, isCloud: false },
      { key: 'Bush1', size: 1.45, alignBottom: true, isCloud: false },
      { key: 'Rock1', size: 1.1, alignBottom: true, isCloud: false }
    ];

    const loader = new THREE.GLTFLoader();
    const templates = {};
    let remaining = specs.length;

    function finishOne() {
      remaining -= 1;
      if (remaining === 0) {
        populateParallaxScenery(templates);
      }
    }

    for (let i = 0; i < specs.length; i++) {
      (function (spec) {
        const b64 = window.MODELS_B64[spec.key];
        if (!b64) {
          finishOne();
          return;
        }
        try {
          const buffer = base64ToArrayBuffer(b64);
          loader.parse(
            buffer,
            '',
            function (gltf) {
              const normalized = normalizeGlbModel(gltf.scene, spec.size, spec.alignBottom, spec.isCloud);
              templates[spec.key] = normalized;
              if (spec.isCloud) {
                for (let m = 0; m < normalized.cloudMaterials.length; m++) {
                  cloudTemplateMaterials.push(normalized.cloudMaterials[m]);
                }
              }
              finishOne();
            },
            function () {
              finishOne();
            }
          );
        } catch (_) {
          finishOne();
        }
      })(specs[i]);
    }
  })();

  // =========================================================
  // GLOSSY 3D GREEN PIPES (SUPPORTS VERTICAL OSCILLATION)
  // =========================================================
  const pipeBodyMat = new THREE.MeshStandardMaterial({
    color: 0x67c928,
    roughness: 0.24,
    metalness: 0.14
  });
  const pipeRimMat = new THREE.MeshStandardMaterial({
    color: 0x7be038,
    roughness: 0.18,
    metalness: 0.16
  });
  const pipeInnerMat = new THREE.MeshStandardMaterial({
    color: 0x162b08,
    roughness: 0.92
  });

  const PIPE_SHAFT_LEN = 11.5;
  const sharedShaftGeo = new THREE.CylinderGeometry(PIPE_RADIUS, PIPE_RADIUS, PIPE_SHAFT_LEN, 28);
  const sharedCapGeo = new THREE.CylinderGeometry(PIPE_CAP_RADIUS, PIPE_CAP_RADIUS, PIPE_CAP_HEIGHT, 28);
  const sharedLipGeo = new THREE.TorusGeometry(PIPE_CAP_RADIUS - 0.035, 0.045, 10, 28);
  const sharedBoreGeo = new THREE.CircleGeometry(PIPE_RADIUS * 0.88, 22);

  function createPipePairMesh(gapHeight) {
    const group = new THREE.Group();
    const halfGap = gapHeight * 0.5;

    // Bottom pipe relative to gap center (y = 0)
    const botEdge = -halfGap;
    const botShaft = new THREE.Mesh(sharedShaftGeo, pipeBodyMat);
    botShaft.position.y = botEdge - PIPE_CAP_HEIGHT - PIPE_SHAFT_LEN * 0.5;
    botShaft.castShadow = true;
    botShaft.receiveShadow = true;
    group.add(botShaft);

    const botCap = new THREE.Mesh(sharedCapGeo, pipeRimMat);
    botCap.position.y = botEdge - PIPE_CAP_HEIGHT * 0.5;
    botCap.castShadow = true;
    botCap.receiveShadow = true;
    group.add(botCap);

    const botLip = new THREE.Mesh(sharedLipGeo, pipeRimMat);
    botLip.rotation.x = Math.PI * 0.5;
    botLip.position.y = botEdge - 0.01;
    botLip.castShadow = true;
    group.add(botLip);

    const botBore = new THREE.Mesh(sharedBoreGeo, pipeInnerMat);
    botBore.rotation.x = -Math.PI * 0.5;
    botBore.position.y = botEdge + 0.005;
    group.add(botBore);

    // Top pipe relative to gap center (y = 0)
    const topEdge = halfGap;
    const topShaft = new THREE.Mesh(sharedShaftGeo, pipeBodyMat);
    topShaft.position.y = topEdge + PIPE_CAP_HEIGHT + PIPE_SHAFT_LEN * 0.5;
    topShaft.castShadow = true;
    topShaft.receiveShadow = true;
    group.add(topShaft);

    const topCap = new THREE.Mesh(sharedCapGeo, pipeRimMat);
    topCap.position.y = topEdge + PIPE_CAP_HEIGHT * 0.5;
    topCap.castShadow = true;
    topCap.receiveShadow = true;
    group.add(topCap);

    const topLip = new THREE.Mesh(sharedLipGeo, pipeRimMat);
    topLip.rotation.x = Math.PI * 0.5;
    topLip.position.y = topEdge + 0.01;
    topLip.castShadow = true;
    group.add(topLip);

    const topBore = new THREE.Mesh(sharedBoreGeo, pipeInnerMat);
    topBore.rotation.x = Math.PI * 0.5;
    topBore.position.y = topEdge - 0.005;
    group.add(topBore);

    return group;
  }

  function clearAllPipes() {
    for (let i = 0; i < pipes.length; i++) {
      scene.remove(pipes[i].mesh);
    }
    pipes = [];
  }

  // =========================================================
  // 3D CASINO COLLECTIBLES & DEALER TRAPS
  // =========================================================
  function createBadgeTexture(bgHex, borderHex, symbolText, textColor) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const cx = c.getContext('2d');
    cx.clearRect(0, 0, 128, 128);

    cx.fillStyle = bgHex;
    cx.beginPath();
    cx.arc(64, 64, 58, 0, Math.PI * 2);
    cx.fill();

    cx.lineWidth = 10;
    cx.strokeStyle = borderHex;
    cx.stroke();

    cx.fillStyle = textColor;
    cx.font = 'bold 62px "Segoe UI Emoji", "Segoe UI", sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(symbolText, 64, 68);

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  const coinFaceTex = createBadgeTexture('#ffd23f', '#fff3b0', '★', '#995800');
  const slotBadgeTex = createBadgeTexture('#3b1f06', '#ffd23f', '🎰', '#ffffff');
  const skullBadgeTex = createBadgeTexture('#780813', '#ff4d5a', '💀', '#ffffff');

  const goldCoinMat = new THREE.MeshStandardMaterial({
    color: 0xffcf33,
    emissive: 0x6b4500,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.7
  });
  const goldCoinFaceMat = new THREE.MeshBasicMaterial({ map: coinFaceTex });

  const shieldOrbMat = new THREE.MeshStandardMaterial({
    color: 0x2ce66b,
    emissive: 0x127834,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.85,
    roughness: 0.15
  });
  const shieldRingMat = new THREE.MeshStandardMaterial({
    color: 0xa6ffc3,
    emissive: 0x26b857,
    emissiveIntensity: 0.5,
    roughness: 0.25
  });

  const slotArchMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    emissive: 0x855500,
    emissiveIntensity: 0.5,
    roughness: 0.18,
    metalness: 0.72
  });
  const slotDiscMat = new THREE.MeshBasicMaterial({ map: slotBadgeTex, side: THREE.DoubleSide });

  const trapCoreMat = new THREE.MeshStandardMaterial({
    color: 0xc9182b,
    emissive: 0x660610,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.25
  });
  const trapSpikeMat = new THREE.MeshStandardMaterial({
    color: 0x2b0a0e,
    roughness: 0.4,
    metalness: 0.4
  });
  const trapFaceMat = new THREE.MeshBasicMaterial({ map: skullBadgeTex, side: THREE.DoubleSide });

  const sharedCoinGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.085, 22);
  const sharedCoinDiscGeo = new THREE.CircleGeometry(0.24, 18);
  const sharedShieldOrbGeo = new THREE.IcosahedronGeometry(0.26, 1);
  const sharedShieldRingGeo = new THREE.TorusGeometry(0.38, 0.042, 8, 24);
  const sharedSlotArchGeo = new THREE.TorusGeometry(0.45, 0.065, 10, 28);
  const sharedSlotDiscGeo = new THREE.CircleGeometry(0.35, 24);
  const sharedTrapCoreGeo = new THREE.SphereGeometry(0.23, 14, 12);
  const sharedTrapSpikeGeo = new THREE.ConeGeometry(0.06, 0.18, 6);
  const sharedTrapDiscGeo = new THREE.CircleGeometry(0.21, 18);

  function createCollectibleMesh(type) {
    const group = new THREE.Group();

    if (type === 'coin') {
      const body = new THREE.Mesh(sharedCoinGeo, goldCoinMat);
      body.rotation.x = Math.PI * 0.5;
      body.castShadow = true;
      group.add(body);

      const front = new THREE.Mesh(sharedCoinDiscGeo, goldCoinFaceMat);
      front.position.z = 0.045;
      group.add(front);

      const back = new THREE.Mesh(sharedCoinDiscGeo, goldCoinFaceMat);
      back.rotation.y = Math.PI;
      back.position.z = -0.045;
      group.add(back);
    } else if (type === 'shield') {
      const orb = new THREE.Mesh(sharedShieldOrbGeo, shieldOrbMat);
      orb.castShadow = true;
      group.add(orb);

      const ring = new THREE.Mesh(sharedShieldRingGeo, shieldRingMat);
      ring.rotation.x = 0.6;
      ring.rotation.y = 0.35;
      group.add(ring);
    } else if (type === 'slot') {
      const arch = new THREE.Mesh(sharedSlotArchGeo, slotArchMat);
      arch.castShadow = true;
      group.add(arch);

      const disc = new THREE.Mesh(sharedSlotDiscGeo, slotDiscMat);
      group.add(disc);
    } else if (type === 'trap') {
      const core = new THREE.Mesh(sharedTrapCoreGeo, trapCoreMat);
      core.castShadow = true;
      group.add(core);

      const spikeDirs = [
        [0, 1, 0], [0, -1, 0],
        [1, 0, 0], [-1, 0, 0],
        [0.7, 0.7, 0], [-0.7, 0.7, 0],
        [0.7, -0.7, 0], [-0.7, -0.7, 0]
      ];
      for (let i = 0; i < spikeDirs.length; i++) {
        const d = spikeDirs[i];
        const v = new THREE.Vector3(d[0], d[1], d[2]).normalize();
        const spike = new THREE.Mesh(sharedTrapSpikeGeo, trapSpikeMat);
        spike.position.copy(v).multiplyScalar(0.26);
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
        group.add(spike);
      }

      const skullDisc = new THREE.Mesh(sharedTrapDiscGeo, trapFaceMat);
      skullDisc.position.z = 0.235;
      group.add(skullDisc);
    }

    return group;
  }

  function clearAllCollectibles() {
    for (let i = 0; i < collectibles.length; i++) {
      scene.remove(collectibles[i].mesh);
    }
    collectibles = [];
  }

  function spawnCollectible(type, x, y, hitRadius, attachedPipe, localOffsetY) {
    const mesh = createCollectibleMesh(type);
    mesh.position.set(x, y, 0);
    scene.add(mesh);
    collectibles.push({
      type: type,
      x: x,
      y: y,
      baseY: y,
      hitRadius: hitRadius,
      attachedPipe: attachedPipe || null,
      localOffsetY: localOffsetY || 0,
      phase: Math.random() * Math.PI * 2,
      mesh: mesh
    });
  }

  function getCurrentPipeGap() {
    let baseGap = 3.05;
    if (score >= 12) {
      baseGap = 2.46;
    } else if (score >= 5) {
      baseGap = 2.74;
    }
    if (widePipesRemaining > 0) {
      widePipesRemaining -= 1;
      baseGap += 0.85;
      syncEffectsHud();
    }
    return baseGap;
  }

  function spawnPipe(xPos) {
    spawnedPipeCount += 1;
    const gapHeight = getCurrentPipeGap();
    const minGapY = 2.55;
    const maxGapY = PLAY_HEIGHT - 2.55;
    const maxDelta = 4.0;
    const low = Math.max(minGapY, lastGapY - maxDelta);
    const high = Math.min(maxGapY, lastGapY + maxDelta);
    const baseGapY = low + Math.random() * (high - low);
    lastGapY = baseGapY;

    // Moving vertical casino pipes starting from pipe #3+
    const isMoving = spawnedPipeCount >= 3;
    let oscAmp = 0;
    let oscSpeed = 0;
    if (isMoving) {
      const maxSafeAmp = Math.min(baseGapY - 2.1, (PLAY_HEIGHT - 2.1) - baseGapY);
      oscAmp = Math.min(maxSafeAmp, 0.72 + Math.random() * 0.75);
      oscSpeed = 1.65 + Math.random() * 1.05;
    }

    const mesh = createPipePairMesh(gapHeight);
    mesh.position.set(xPos, baseGapY, 0);
    scene.add(mesh);

    const pipeObj = {
      x: xPos,
      baseGapY: baseGapY,
      gapY: baseGapY,
      gapHeight: gapHeight,
      oscAmp: oscAmp,
      oscSpeed: oscSpeed,
      oscPhase: Math.random() * Math.PI * 2,
      passed: false,
      mesh: mesh
    };
    pipes.push(pipeObj);

    // Spawn Casino Bonuses / Hazards between pipes along challenging paths
    const midX = xPos - PIPE_SPACING * 0.48;
    const midY = clamp(baseGapY + (Math.random() - 0.5) * 2.4, 2.0, PLAY_HEIGHT - 2.0);

    if (!hasShield && (spawnedPipeCount - lastShieldSpawnPipe) >= 8 && Math.random() < 0.42) {
      lastShieldSpawnPipe = spawnedPipeCount;
      spawnCollectible('shield', midX, midY, 0.34, null, 0);
    } else if (spawnedPipeCount >= 2 && (spawnedPipeCount - lastSlotSpawnPipe) >= 5 && Math.random() < 0.62) {
      lastSlotSpawnPipe = spawnedPipeCount;
      spawnCollectible('slot', midX, midY, 0.44, null, 0);
    } else if (spawnedPipeCount >= 3 && Math.random() < 0.44) {
      // Mid-air skull mine placed right along a tempting flight arc
      spawnCollectible('trap', midX, midY, 0.29, null, 0);
    } else if (Math.random() < 0.6) {
      spawnCollectible('coin', midX, midY, 0.34, null, 0);
    }

    // Spawn Red Skull Mine traps frequently inside/near pipe gaps (pipes 2+)
    if (spawnedPipeCount >= 2 && Math.random() < 0.76) {
      const sign = Math.random() < 0.5 ? 1 : -1;
      const offsetY = sign * (gapHeight * (0.18 + Math.random() * 0.12));
      spawnCollectible('trap', xPos + 0.1, baseGapY + offsetY, 0.28, pipeObj, offsetY);

      // Tempting bonus gold chip on opposite side of gap
      if (Math.random() < 0.5) {
        const coinOffset = -sign * (gapHeight * 0.24);
        spawnCollectible('coin', xPos - 0.12, baseGapY + coinOffset, 0.32, pipeObj, coinOffset);
      }
    }
  }

  // =========================================================
  // 3D PARTICLES (FEATHERS, GOLD SPARKS, WIND, CRASH DUST)
  // =========================================================
  const sharedParticleGeo = new THREE.SphereGeometry(0.08, 8, 6);

  function spawnParticleBurst(cx, cy, count, colorA, colorB, speedBase, grav) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = speedBase * (0.65 + Math.random() * 0.75);
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? colorA : colorB,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(sharedParticleGeo, mat);
      mesh.scale.setScalar(0.85 + Math.random() * 0.4);
      mesh.position.set(cx, cy, (Math.random() - 0.5) * 0.35);
      scene.add(mesh);

      particles.push({
        mesh: mesh,
        mat: mat,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 0.8,
        vz: (Math.random() - 0.5) * 1.4,
        gravity: grav,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function spawnFlapParticles() {
    const skin = BIRD_SKINS[birdSkinKey] || BIRD_SKINS.yellow;
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? skin.wing : skin.body,
        transparent: true,
        opacity: 0.95
      });
      const mesh = new THREE.Mesh(sharedParticleGeo, mat);
      mesh.scale.set(1.3, 0.55, 0.8);
      mesh.position.set(
        birdState.x - 0.22 + (Math.random() - 0.5) * 0.14,
        birdState.y - 0.05 + (Math.random() - 0.5) * 0.14,
        (Math.random() - 0.5) * 0.25
      );
      scene.add(mesh);

      particles.push({
        mesh: mesh,
        mat: mat,
        vx: -1.1 - Math.random() * 1.2,
        vy: -0.6 + (Math.random() - 0.5) * 1.2,
        vz: (Math.random() - 0.5) * 0.8,
        gravity: 2.5,
        life: 0.42 + Math.random() * 0.18,
        maxLife: 0.6
      });
    }
  }

  function spawnWindStreak() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48
    });
    const mesh = new THREE.Mesh(sharedParticleGeo, mat);
    mesh.scale.set(4.5, 0.22, 0.22);
    mesh.position.set(6.5, 1.5 + Math.random() * 9.5, (Math.random() - 0.5) * 3.5);
    scene.add(mesh);
    particles.push({
      mesh: mesh,
      mat: mat,
      vx: -13.5,
      vy: windForce > 0 ? 1.8 : -1.8,
      vz: 0,
      gravity: 0,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function clearAllParticles() {
    for (let i = 0; i < particles.length; i++) {
      scene.remove(particles[i].mesh);
      particles[i].mat.dispose();
    }
    particles = [];
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        p.mat.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.gravity > 0) p.mesh.rotation.z += dt * 7;
      p.mat.opacity = clamp(p.life / p.maxLife, 0, 1);
    }
  }

  // =========================================================
  // DAY / SUNSET / NIGHT SMOOTH 3D ENVIRONMENT TRANSITIONS
  // =========================================================
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();

  function getTargetThemeValue() {
    if (themeMode === 'day') return 0;
    if (themeMode === 'sunset') return 1;
    if (themeMode === 'night') return 2;
    return Math.floor(score / 10) % 3;
  }

  function applyBlendedTheme() {
    const v = clamp(currentThemeValue, 0, 2);
    let from = SKY_PRESETS.day;
    let to = SKY_PRESETS.sunset;
    let t = v;
    if (v > 1) {
      from = SKY_PRESETS.sunset;
      to = SKY_PRESETS.night;
      t = v - 1;
    }

    tmpColorA.setHex(from.skyTop);
    tmpColorB.setHex(to.skyTop);
    skyUniforms.uTopColor.value.copy(tmpColorA).lerp(tmpColorB, t);

    tmpColorA.setHex(from.skyBottom);
    tmpColorB.setHex(to.skyBottom);
    skyUniforms.uBottomColor.value.copy(tmpColorA).lerp(tmpColorB, t);

    tmpColorA.setHex(from.fogColor);
    tmpColorB.setHex(to.fogColor);
    scene.fog.color.copy(tmpColorA).lerp(tmpColorB, t);

    tmpColorA.setHex(from.hemiSky);
    tmpColorB.setHex(to.hemiSky);
    hemiLight.color.copy(tmpColorA).lerp(tmpColorB, t);

    tmpColorA.setHex(from.hemiGround);
    tmpColorB.setHex(to.hemiGround);
    hemiLight.groundColor.copy(tmpColorA).lerp(tmpColorB, t);
    hemiLight.intensity = lerp(from.hemiInt, to.hemiInt, t);

    tmpColorA.setHex(from.dirColor);
    tmpColorB.setHex(to.dirColor);
    dirLight.color.copy(tmpColorA).lerp(tmpColorB, t);
    dirLight.intensity = lerp(from.dirInt, to.dirInt, t);
    dirLight.position.set(
      lerp(from.dirPos[0], to.dirPos[0], t),
      lerp(from.dirPos[1], to.dirPos[1], t),
      lerp(from.dirPos[2], to.dirPos[2], t)
    );

    tmpColorA.setHex(from.cityColor);
    tmpColorB.setHex(to.cityColor);
    cityMat.color.copy(tmpColorA).lerp(tmpColorB, t);
    cityMat.emissiveIntensity = lerp(from.windowEmissive, to.windowEmissive, t);

    tmpColorA.setHex(from.cloudTint);
    tmpColorB.setHex(to.cloudTint);
    for (let i = 0; i < cloudTemplateMaterials.length; i++) {
      cloudTemplateMaterials[i].color.copy(tmpColorA).lerp(tmpColorB, t);
    }

    tmpColorA.setHex(from.celestialColor);
    tmpColorB.setHex(to.celestialColor);
    celestialMat.color.copy(tmpColorA).lerp(tmpColorB, t);
    celestialHaloMat.color.copy(celestialMat.color);

    const sunArcY = v <= 1 ? lerp(15.2, 8.6, v) : lerp(8.6, 14.8, v - 1);
    const sunArcX = lerp(9.5, -7.5, v * 0.5);
    celestialGroup.position.set(sunArcX, sunArcY, -34);

    starMat.opacity = lerp(from.starAlpha, to.starAlpha, t);
  }

  // =========================================================
  // COLLISION DETECTION
  // =========================================================
  function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
    const nearestX = clamp(cx, rx, rx + rw);
    const nearestY = clamp(cy, ry, ry + rh);
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return (dx * dx + dy * dy) < (r * r);
  }

  function checkCollisions() {
    if (birdState.y - BIRD_HIT_RADIUS <= 0) {
      return { hit: true, ground: true, pipe: null };
    }
    if (birdState.y + BIRD_HIT_RADIUS >= PLAY_HEIGHT) {
      return { hit: true, ground: false, pipe: null };
    }
    if (shieldInvulnTimer > 0) {
      return { hit: false, ground: false, pipe: null };
    }

    for (let i = 0; i < pipes.length; i++) {
      const p = pipes[i];
      if (birdState.x + BIRD_HIT_RADIUS < p.x - PIPE_CAP_RADIUS ||
          birdState.x - BIRD_HIT_RADIUS > p.x + PIPE_CAP_RADIUS) {
        continue;
      }

      const bottomEdge = p.gapY - p.gapHeight * 0.5;
      const topEdge = p.gapY + p.gapHeight * 0.5;

      if (
        circleIntersectsRect(
          birdState.x, birdState.y, BIRD_HIT_RADIUS,
          p.x - PIPE_RADIUS, -4, PIPE_RADIUS * 2, (bottomEdge - PIPE_CAP_HEIGHT) + 4
        ) ||
        circleIntersectsRect(
          birdState.x, birdState.y, BIRD_HIT_RADIUS,
          p.x - PIPE_CAP_RADIUS, bottomEdge - PIPE_CAP_HEIGHT, PIPE_CAP_RADIUS * 2, PIPE_CAP_HEIGHT
        ) ||
        circleIntersectsRect(
          birdState.x, birdState.y, BIRD_HIT_RADIUS,
          p.x - PIPE_CAP_RADIUS, topEdge, PIPE_CAP_RADIUS * 2, PIPE_CAP_HEIGHT
        ) ||
        circleIntersectsRect(
          birdState.x, birdState.y, BIRD_HIT_RADIUS,
          p.x - PIPE_RADIUS, topEdge + PIPE_CAP_HEIGHT, PIPE_RADIUS * 2, 18
        )
      ) {
        return { hit: true, ground: false, pipe: p };
      }
    }

    return { hit: false, ground: false, pipe: null };
  }

  // =========================================================
  // CASINO ECONOMY, SLOT & RISK GAME LOGIC
  // =========================================================
  function computeCurrentPot() {
    return Math.max(0, Math.round(activeBet * multiplier) + bonusPot);
  }

  function resolveBetAmount() {
    if (bank <= 0) return 0;
    if (selectedBetMode === 'allin') {
      return bank;
    }
    const desired = parseInt(selectedBetMode, 10) || 25;
    if (desired <= bank) return desired;
    // Fallback to highest affordable preset or all-in
    for (let i = BET_OPTIONS.length - 1; i >= 0; i--) {
      if (BET_OPTIONS[i] <= bank) return BET_OPTIONS[i];
    }
    return bank;
  }

  function syncBankAndBetUI() {
    bankValueEl.textContent = String(bank);
    startBankText.textContent = bank + ' / ' + TARGET_BANK;
    overBankText.textContent = bank + ' / ' + TARGET_BANK;

    const isBankrupt = bank < 10;
    bankruptStartBanner.classList.toggle('hidden', !isBankrupt);
    bankruptOverBanner.classList.toggle('hidden', !isBankrupt);

    for (let i = 0; i < betChipButtons.length; i++) {
      const btn = betChipButtons[i];
      const mode = btn.getAttribute('data-bet');
      const isSelected = mode === selectedBetMode;
      btn.classList.toggle('is-active', isSelected);

      if (mode === 'allin') {
        btn.disabled = isBankrupt;
        btn.textContent = !isBankrupt ? ('Ва-банк (' + bank + ')') : 'Ва-банк';
      } else {
        const val = parseInt(mode, 10);
        btn.disabled = isBankrupt || bank < val;
      }
    }

    startBtn.disabled = false;
    restartBtn.disabled = false;
    startBtn.textContent = isBankrupt
      ? 'Новая сессия (сброс банка 200 🪙)'
      : ('Поставить ' + resolveBetAmount() + ' 🪙 и лететь');
    restartBtn.textContent = isBankrupt
      ? 'Новая сессия (сброс банка 200 🪙)'
      : ('Заново (ставка ' + resolveBetAmount() + ' 🪙)');
  }

  function resetCasinoSession() {
    sound.unlock();
    bank = STARTING_BANK;
    vipMode = false;
    selectedBetMode = '25';
    safeStorageSet(STORAGE_BANK_KEY, bank);
    safeStorageSet(STORAGE_VIP_KEY, '0');
    safeStorageSet(STORAGE_BET_KEY, '25');
    sound.playChip();
    enterReady();
  }

  function selectBet(mode) {
    selectedBetMode = mode;
    safeStorageSet(STORAGE_BET_KEY, selectedBetMode);
    syncBankAndBetUI();
  }

  function showToast(text, styleClass) {
    hudToast.textContent = text;
    hudToast.className = 'hud-toast ' + (styleClass || '');
    toastTimer = 1.9;
  }

  function syncPotHud() {
    const pot = computeCurrentPot();
    const netPayout = Math.floor(pot * (1 - HOUSE_RAKE_RATE));
    hudPotEl.textContent = pot + ' 🪙';
    hudMultEl.textContent = multiplier.toFixed(2) + '×';

    const canCashOut = state === STATES.PLAYING && score >= MIN_CASHOUT_PIPES;
    cashOutBtn.disabled = !canCashOut;
    if (canCashOut) {
      cashOutLabel.textContent = 'Забрать ' + netPayout + ' 🪙 (−10%) [C]';
    } else {
      const left = Math.max(0, MIN_CASHOUT_PIPES - score);
      cashOutLabel.textContent = 'Ещё ' + left + ' тр. до кэшаута';
    }
  }

  function syncEffectsHud() {
    badgeShield.classList.toggle('hidden', !hasShield);
    badgeWide.classList.toggle('hidden', widePipesRemaining <= 0);
    if (widePipesRemaining > 0) {
      badgeWide.textContent = '📏 Шире: ' + widePipesRemaining;
    }

    badgeLead.classList.toggle('hidden', leadWingsTimer <= 0);
    if (leadWingsTimer > 0) {
      badgeLead.textContent = '⚓ Свинец: ' + leadWingsTimer.toFixed(1) + 'с';
    }

    badgeWind.classList.toggle('hidden', windTimer <= 0);
    if (windTimer > 0) {
      badgeWind.textContent = windForce > 0 ? '💨 Ветер ↑' : '💨 Ветер ↓';
    }
  }

  const SLOT_PRIZES = [
    { icon: '✨', label: '×1.6 Множитель!', isBad: false, apply: function () {
      multiplier = +(multiplier * 1.6).toFixed(2);
      showToast('🎰 ×1.6 Множитель! (' + multiplier.toFixed(2) + '×)', 'toast-gold');
    }},
    { icon: '🪙', label: '+35 Фишек в пот!', isBad: false, apply: function () {
      bonusPot += 35;
      showToast('🎰 +35 фишек в пот!', 'toast-gold');
    }},
    { icon: '🛡', label: 'Щит Удачи!', isBad: false, apply: function () {
      hasShield = true;
      birdShieldMesh.visible = true;
      syncEffectsHud();
      showToast('🎰 Щит Удачи получен!', 'toast-good');
    }},
    { icon: '💀', label: 'Налог зала (−30% Пота)', isBad: true, apply: function () {
      bonusPot = Math.floor(bonusPot * 0.7);
      multiplier = Math.max(0.1, +(multiplier * 0.7).toFixed(2));
      showToast('💀 Налог зала: −30% Пота!', 'toast-bad');
    }},
    { icon: '🪨', label: 'Свинцовые крылья!', isBad: true, apply: function () {
      leadWingsTimer = 5.0;
      syncEffectsHud();
      showToast('🪨 Свинцовые крылья на 5с!', 'toast-bad');
    }}
  ];

  function startMiniSlot() {
    slotOutcome = SLOT_PRIZES[Math.floor(Math.random() * SLOT_PRIZES.length)];
    slotAnimTimer = 0.85;
    slotTickTimer = 0;
    slotHideTimer = 0;
    slotResultText.textContent = 'Крутим барабан...';
    slotPopup.classList.remove('hidden');
  }

  function updateMiniSlot(dt) {
    if (slotAnimTimer > 0) {
      slotAnimTimer = Math.max(0, slotAnimTimer - dt);
      slotTickTimer -= dt;
      if (slotTickTimer <= 0) {
        slotTickTimer = 0.08;
        const icons = ['🎰', '🪙', '🛡', '✨', '💀', '🪨'];
        for (let i = 0; i < 3; i++) {
          reelEls[i].textContent = icons[Math.floor(Math.random() * icons.length)];
        }
        sound.playSlotTick();
      }
      if (slotAnimTimer === 0 && slotOutcome) {
        for (let i = 0; i < 3; i++) {
          reelEls[i].textContent = slotOutcome.icon;
        }
        slotResultText.textContent = slotOutcome.label;
        slotOutcome.apply();
        syncPotHud();
        if (slotOutcome.isBad) {
          sound.playPenalty();
        } else {
          sound.playJackpot();
        }
        slotHideTimer = 1.65;
        slotOutcome = null;
      }
    } else if (slotHideTimer > 0) {
      slotHideTimer = Math.max(0, slotHideTimer - dt);
      if (slotHideTimer === 0) {
        slotPopup.classList.add('hidden');
      }
    }
  }

  function triggerDealerPenalty() {
    sound.playPenalty();
    flashColorHex = 0xff2b3d;
    flashMat.color.setHex(flashColorHex);
    flashAlpha = 0.56;
    shakeTimer = 0.26;
    shakeStrength = 0.24;

    let idx = Math.floor(Math.random() * 3);
    if (idx === lastTrapIndex) {
      idx = (idx + 1) % 3;
    }
    lastTrapIndex = idx;

    if (idx === 0) {
      bonusPot = Math.floor(bonusPot * 0.55);
      multiplier = Math.max(0.1, +(multiplier * 0.55).toFixed(2));
      showToast('💀 Ловушка дилера: −45% Пота!', 'toast-bad');
    } else if (idx === 1) {
      multiplier = Math.max(0.1, +(multiplier * 0.4).toFixed(2));
      showToast('💀 Множитель ×0.4!', 'toast-bad');
    } else {
      leadWingsTimer = 5.0;
      showToast('🪨 Свинцовые крылья ×1.55 на 5с!', 'toast-bad');
    }
    syncPotHud();
    syncEffectsHud();
  }

  function handleCollectibles() {
    for (let i = collectibles.length - 1; i >= 0; i--) {
      const c = collectibles[i];
      const dx = c.x - birdState.x;
      const dy = c.y - birdState.y;
      const rSum = BIRD_HIT_RADIUS + c.hitRadius;
      if ((dx * dx + dy * dy) <= (rSum * rSum)) {
        scene.remove(c.mesh);
        collectibles.splice(i, 1);

        if (c.type === 'coin') {
          bonusPot += 6;
          multiplier = +(multiplier + 0.12).toFixed(2);
          sound.playChip();
          spawnParticleBurst(c.x, c.y, 8, 0xffd43b, 0xffffff, 2.2, 4.0);
          showToast('🪙 +6 фишек и +0.12×', 'toast-gold');
          syncPotHud();
        } else if (c.type === 'shield') {
          hasShield = true;
          birdShieldMesh.visible = true;
          sound.playMedal();
          spawnParticleBurst(c.x, c.y, 10, 0x39eb75, 0xc7ffd9, 2.4, 3.5);
          showToast('🛡 Щит Удачи активен!', 'toast-good');
          syncEffectsHud();
        } else if (c.type === 'slot') {
          sound.playChip();
          spawnParticleBurst(c.x, c.y, 12, 0xffd43b, 0xfff5bd, 2.8, 3.2);
          startMiniSlot();
        } else if (c.type === 'trap') {
          spawnParticleBurst(c.x, c.y, 12, 0xff2b3d, 0x2b0a0e, 2.8, 5.5);
          if (leadWingsTimer > 0) {
            showToast('💀 Смертельная мина под Свинцовыми крыльями!', 'toast-bad');
            triggerCrash(false, null);
            return;
          }
          triggerDealerPenalty();
        }
      }
    }
  }

  // Cash Out & Double-or-Nothing Risk Game (~42.5% win chance + 15% Green Zero)
  function initiateCashOut() {
    if (state !== STATES.PLAYING || score < MIN_CASHOUT_PIPES) return;
    sound.unlock();
    lastCashoutRawPot = computeCurrentPot();
    pendingWin = Math.floor(lastCashoutRawPot * (1 - HOUSE_RAKE_RATE));
    state = STATES.CASHING_OUT;
    cashoutGlideTimer = 0.52;
    sound.playJackpot();
    spawnParticleBurst(birdState.x, birdState.y, 16, 0xffd43b, 0xffffff, 3.4, 4.8);
    showToast('💰 Кэшаут: ' + pendingWin + ' 🪙 (−10%)', 'toast-gold');
    syncToolbar();
  }

  function openRiskGame() {
    state = STATES.RISK_GAME;
    riskSpinning = false;
    casinoHud.classList.add('hidden');
    riskWinAmount.textContent = pendingWin + ' 🪙';
    riskRakeNote.textContent = 'Комиссия зала 10%: ' + lastCashoutRawPot + ' → ' + pendingWin + ' 🪙';
    riskCardSymbol.textContent = '?';
    riskRouletteCard.classList.remove('is-spinning');
    riskStatusText.textContent = 'Шанс ×2: 42.5% • 🟢 ЗЕРО (0) — 15% забирает зал';
    riskRedBtn.disabled = false;
    riskBlackBtn.disabled = false;
    riskTakeBtn.disabled = false;
    riskTakeBtn.textContent = 'Забрать в банк';
    setOverlay(riskOverlay, true);
    syncToolbar();
  }

  function playRiskSpin(chosenColor) {
    if (state !== STATES.RISK_GAME || riskSpinning || pendingWin <= 0) return;
    sound.unlock();
    riskSpinning = true;
    riskRedBtn.disabled = true;
    riskBlackBtn.disabled = true;
    riskTakeBtn.disabled = true;
    riskRouletteCard.classList.add('is-spinning');
    riskStatusText.textContent = 'Крутим колесо...';

    let ticks = 0;
    const wheelIcons = ['🔴', '⚫', '🟢'];
    const tickInterval = window.setInterval(function () {
      ticks += 1;
      sound.playSlotTick();
      riskCardSymbol.textContent = wheelIcons[ticks % wheelIcons.length];
      if (ticks >= 8) {
        window.clearInterval(tickInterval);
        riskRouletteCard.classList.remove('is-spinning');

        // 42.5% Red, 42.5% Black, 15% Green Zero (57.5% total bust risk!)
        const roll = Math.random();
        let resultPocket = 'zero';
        if (roll < 0.425) {
          resultPocket = 'red';
          riskCardSymbol.textContent = '🔴';
        } else if (roll < 0.85) {
          resultPocket = 'black';
          riskCardSymbol.textContent = '⚫';
        } else {
          resultPocket = 'zero';
          riskCardSymbol.textContent = '🟢';
        }

        if (resultPocket === chosenColor) {
          pendingWin *= 2;
          riskWinAmount.textContent = pendingWin + ' 🪙';
          riskRakeNote.textContent = 'Удвоено в риск-игре!';
          riskStatusText.textContent = 'Победа! Выигрыш удвоен до ' + pendingWin + ' 🪙!';
          sound.playJackpot();
          riskSpinning = false;
          riskRedBtn.disabled = false;
          riskBlackBtn.disabled = false;
          riskTakeBtn.disabled = false;
        } else {
          pendingWin = 0;
          riskWinAmount.textContent = '0 🪙';
          riskStatusText.textContent = resultPocket === 'zero'
            ? 'Выпало ЗЕРО (0)! Весь куш уходит залу.'
            : 'Увы! Выпал другой цвет — выигрыш сгорел.';
          sound.playPenalty();
          riskSpinning = false;
          riskTakeBtn.disabled = false;
          riskTakeBtn.textContent = 'Продолжить';
        }
      }
    }, 85);
  }

  function finishRiskGame() {
    if (riskSpinning) return;
    setOverlay(riskOverlay, false);
    if (pendingWin > 0) {
      bank += pendingWin;
      safeStorageSet(STORAGE_BANK_KEY, bank);
      sound.playChip();
      lastRoundSummaryText = 'Кэшаут зачислен: +' + pendingWin + ' 🪙 (ставка ' + activeBet + ')';
      lastRoundWasWin = true;
    } else {
      lastRoundSummaryText = 'Выигрыш сгорел в риск-игре (ставка ' + activeBet + ' 🪙)';
      lastRoundWasWin = false;
    }
    pendingWin = 0;
    syncBankAndBetUI();
    if (bank >= TARGET_BANK && !vipMode) {
      state = STATES.VICTORY;
      victoryBankText.textContent = bank + ' 🪙';
      victoryStatsText.textContent = 'Рекорд труб: ' + bestScore;
      setOverlay(victoryOverlay, true);
      sound.playJackpot();
      syncToolbar();
      return;
    }
    finishToGameOver();
  }

  // =========================================================
  // HUD, MEDALS & STATE MACHINE
  // =========================================================
  function getMedalInfo(points) {
    if (points >= 40) return { cls: 'medal-platinum', glyph: '★', name: 'Платина', req: 'Отличный полёт! (40+)' };
    if (points >= 30) return { cls: 'medal-gold', glyph: '★', name: 'Золото', req: 'Мастер неба! (30+)' };
    if (points >= 20) return { cls: 'medal-silver', glyph: '✦', name: 'Серебро', req: 'Следующая: 30+' };
    if (points >= 10) return { cls: 'medal-bronze', glyph: '✦', name: 'Бронза', req: 'Следующая: 20+' };
    return { cls: 'medal-none', glyph: '—', name: 'Без медали', req: 'От 10 очков' };
  }

  function setOverlay(el, visible) {
    if (visible) {
      el.classList.add('overlay-visible');
      el.setAttribute('aria-hidden', 'false');
    } else {
      el.classList.remove('overlay-visible');
      el.setAttribute('aria-hidden', 'true');
    }
  }

  function syncToolbar() {
    const muted = sound.isMuted();
    soundIcon.textContent = muted ? '🔇' : '🔊';
    soundBtn.classList.toggle('is-muted', muted);
    soundBtn.setAttribute('aria-pressed', String(!muted));

    const meta = THEME_META[themeMode];
    themeLabel.textContent = meta.label;
    themeIcon.textContent = meta.icon;

    const canPause = state === STATES.PLAYING || state === STATES.PAUSED;
    pauseBtn.disabled = !canPause;
  }

  function syncBestOnStart() {
    if (bestScore > 0) {
      startBestWrap.classList.remove('hidden');
      startBestScoreEl.textContent = String(bestScore);
    } else {
      startBestWrap.classList.add('hidden');
    }
  }

  function syncLiveScore(pop) {
    liveScoreHud.textContent = String(score);
    if (pop) {
      scorePopTimer = 0.14;
      liveScoreHud.classList.add('is-popping');
    }
  }

  function setBirdDizzy(dizzy) {
    for (let i = 0; i < birdEyeGroups.length; i++) {
      birdEyeGroups[i].visible = !dizzy;
    }
    for (let i = 0; i < birdDizzyGroups.length; i++) {
      birdDizzyGroups[i].visible = dizzy;
    }
  }

  function resetRun() {
    score = 0;
    spawnedPipeCount = 0;
    isNewRecord = false;
    multiplier = INITIAL_MULTIPLIER;
    bonusPot = 0;
    pendingWin = 0;
    lastCashoutRawPot = 0;
    hasShield = false;
    shieldInvulnTimer = 0;
    widePipesRemaining = 0;
    leadWingsTimer = 0;
    windTimer = 0;
    windCooldown = 6.5 + Math.random() * 4.0;
    windForce = 0;
    lastShieldSpawnPipe = -10;
    lastSlotSpawnPipe = -10;
    slotAnimTimer = 0;
    slotHideTimer = 0;
    toastTimer = 0;

    slotPopup.classList.add('hidden');
    hudToast.classList.add('hidden');
    birdShieldMesh.visible = false;

    clearAllPipes();
    clearAllCollectibles();
    clearAllParticles();
    lastGapY = PLAY_HEIGHT * 0.48;

    birdState.x = BIRD_X;
    birdState.y = PLAY_HEIGHT * 0.48;
    birdState.vy = 0;
    birdState.rotation = 0;
    birdState.wingPhase = 0;
    birdState.wingBoost = 0;

    setBirdDizzy(false);
    birdGroup.visible = true;
    shakeTimer = 0;
    flashAlpha = 0;
    gameOverLockTimer = 0;
    scorePopTimer = 0;
    liveScoreHud.classList.remove('is-popping');
  }

  function enterReady() {
    resetRun();
    state = STATES.READY;
    casinoHud.classList.add('hidden');
    setOverlay(startOverlay, true);
    setOverlay(pauseOverlay, false);
    setOverlay(riskOverlay, false);
    setOverlay(victoryOverlay, false);
    setOverlay(gameOverOverlay, false);
    syncBestOnStart();
    syncBankAndBetUI();
    syncToolbar();
  }

  function startPlaying(initialFlap) {
    if (bank < 10) {
      resetCasinoSession();
      return;
    }
    const bet = resolveBetAmount();
    if (bet <= 0) {
      sound.playPenalty();
      syncBankAndBetUI();
      return;
    }

    if (state === STATES.GAME_OVER || state === STATES.PAUSED || state === STATES.READY) {
      resetRun();
    }

    activeBet = bet;
    bank -= activeBet;
    safeStorageSet(STORAGE_BANK_KEY, bank);
    lastRoundSummaryText = 'Ставка сгорела (−' + activeBet + ' 🪙)';
    lastRoundWasWin = false;

    state = STATES.PLAYING;
    setOverlay(startOverlay, false);
    setOverlay(pauseOverlay, false);
    setOverlay(riskOverlay, false);
    setOverlay(victoryOverlay, false);
    setOverlay(gameOverOverlay, false);
    casinoHud.classList.remove('hidden');

    if (pipes.length === 0) {
      spawnPipe(PIPE_SPAWN_X);
    }
    if (initialFlap) {
      performFlap();
    }

    sound.playChip();
    syncBankAndBetUI();
    syncLiveScore(false);
    syncPotHud();
    syncEffectsHud();
    syncToolbar();
  }

  function performFlap() {
    sound.unlock();
    birdState.vy = FLAP_VELOCITY;
    birdState.rotation = 0.48;
    birdState.wingBoost = 1;
    spawnFlapParticles();
    sound.playFlap();
  }

  function togglePause() {
    if (state === STATES.PLAYING) {
      state = STATES.PAUSED;
      setOverlay(pauseOverlay, true);
      sound.playSwoosh();
      syncToolbar();
    } else if (state === STATES.PAUSED) {
      state = STATES.PLAYING;
      setOverlay(pauseOverlay, false);
      sound.playSwoosh();
      syncToolbar();
    }
  }

  function triggerCrash(hitGroundDirectly, hitPipe) {
    if (state === STATES.DYING || state === STATES.GAME_OVER || state === STATES.CASHING_OUT) return;

    // 3D Green Luck Shield protection!
    if (hasShield) {
      hasShield = false;
      birdShieldMesh.visible = false;
      shieldInvulnTimer = 1.05;
      sound.playShieldBreak();
      flashColorHex = 0x52ff9a;
      flashMat.color.setHex(flashColorHex);
      flashAlpha = 0.56;
      shakeTimer = 0.22;
      shakeStrength = 0.16;
      spawnParticleBurst(birdState.x, birdState.y, 14, 0x39eb75, 0xffffff, 3.0, 4.0);
      showToast('🛡 Щит Удачи спас от аварии!', 'toast-good');

      if (hitGroundDirectly) {
        birdState.y = BIRD_HIT_RADIUS + 0.12;
        birdState.vy = 8.4;
      } else {
        birdState.vy = Math.max(birdState.vy, 5.4);
        if (hitPipe) {
          birdState.y = lerp(birdState.y, hitPipe.gapY, 0.35);
        }
      }
      syncEffectsHud();
      return;
    }

    sound.playHit();
    flashColorHex = 0xffffff;
    flashMat.color.setHex(flashColorHex);
    shakeTimer = 0.28;
    shakeStrength = hitGroundDirectly ? 0.22 : 0.28;
    flashAlpha = 0.72;
    setBirdDizzy(true);
    spawnParticleBurst(birdState.x, birdState.y, 14, BIRD_SKINS[birdSkinKey].body, 0xf4e6c1, 3.0, 7.0);

    if (score > bestScore) {
      bestScore = score;
      isNewRecord = true;
      safeStorageSet(STORAGE_BEST_KEY, bestScore);
    }

    if (hitGroundDirectly) {
      birdState.y = BIRD_RADIUS;
      birdState.vy = 0;
      finishToGameOver();
    } else {
      birdState.vy = Math.min(birdState.vy, -1.2);
      state = STATES.DYING;
      sound.playSwoosh();
      syncToolbar();
    }
  }

  function finishToGameOver() {
    birdGroup.visible = true;
    if (score > bestScore) {
      bestScore = score;
      isNewRecord = true;
      safeStorageSet(STORAGE_BEST_KEY, bestScore);
    }

    state = STATES.GAME_OVER;
    gameOverLockTimer = 0.42;
    scoreCountAnim = 0;
    casinoHud.classList.add('hidden');

    const isBankrupt = bank < 10;
    const gameOverTitleEl = document.getElementById('gameOverTitle');
    if (gameOverTitleEl) {
      gameOverTitleEl.textContent = isBankrupt ? 'БАНКРОТСТВО' : 'Раунд окончен';
    }
    roundFinanceLine.textContent = isBankrupt
      ? 'Фишки закончились — вы проиграли казино.'
      : lastRoundSummaryText;
    roundFinanceLine.className = 'finance-line ' + (lastRoundWasWin && !isBankrupt ? 'finance-win' : 'finance-loss');

    const medal = getMedalInfo(score);
    medalDisc.className = 'medal-disc ' + medal.cls;
    medalGlyph.textContent = medal.glyph;
    medalNameEl.textContent = medal.name;
    medalReqEl.textContent = medal.req;

    finalScoreEl.textContent = '0';
    bestScoreEl.textContent = String(bestScore);
    newRecordBadge.classList.toggle('hidden', !isNewRecord);

    syncBankAndBetUI();
    setOverlay(gameOverOverlay, true);
    syncToolbar();

    if (score >= 10 || isNewRecord) {
      sound.playMedal();
    }
  }

  function cycleTheme() {
    const idx = THEME_MODES.indexOf(themeMode);
    themeMode = THEME_MODES[(idx + 1) % THEME_MODES.length];
    safeStorageSet(STORAGE_THEME_KEY, themeMode);
    syncToolbar();
  }

  function cycleSkin() {
    const idx = SKIN_ORDER.indexOf(birdSkinKey);
    const nextSkin = SKIN_ORDER[(idx + 1) % SKIN_ORDER.length];
    applyBirdSkin(nextSkin);
  }

  // Input listeners
  function handleFlapAction() {
    sound.unlock();
    if (state === STATES.READY) {
      startPlaying(true);
    } else if (state === STATES.PLAYING) {
      performFlap();
    } else if (state === STATES.PAUSED) {
      togglePause();
    } else if (state === STATES.GAME_OVER && gameOverLockTimer <= 0) {
      startPlaying(true);
    }
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    handleFlapAction();
  });

  startOverlay.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button, .bet-panel, .skin-picker')) return;
    e.preventDefault();
    handleFlapAction();
  });

  gameOverOverlay.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button, .bet-panel')) return;
    e.preventDefault();
    handleFlapAction();
  });

  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      handleFlapAction();
      return;
    }

    if (e.code === 'KeyC') {
      if (state === STATES.PLAYING && score >= MIN_CASHOUT_PIPES) {
        e.preventDefault();
        initiateCashOut();
      }
      return;
    }

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state === STATES.PLAYING || state === STATES.PAUSED) {
        e.preventDefault();
        togglePause();
      }
      return;
    }

    if (e.code === 'KeyM') {
      e.preventDefault();
      sound.toggleMute();
      syncToolbar();
      return;
    }

    if (e.code === 'KeyT') {
      e.preventDefault();
      cycleTheme();
      return;
    }

    if (e.code === 'KeyS') {
      e.preventDefault();
      cycleSkin();
    }
  });

  startBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    sound.unlock();
    startPlaying(true);
  });

  resumeBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    togglePause();
  });

  pauseRestartBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (resolveBetAmount() <= 0) {
      enterReady();
      return;
    }
    sound.playSwoosh();
    startPlaying(true);
  });

  restartBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    sound.playSwoosh();
    startPlaying(true);
  });

  cashOutBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    initiateCashOut();
  });

  victoryVipBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    vipMode = true;
    safeStorageSet(STORAGE_VIP_KEY, '1');
    enterReady();
  });

  victoryResetBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    resetCasinoSession();
  });

  for (let i = 0; i < betChipButtons.length; i++) {
    betChipButtons[i].addEventListener('click', function (e) {
      e.stopPropagation();
      sound.unlock();
      sound.playChip();
      selectBet(this.getAttribute('data-bet'));
    });
  }

  riskRedBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    playRiskSpin('red');
  });

  riskBlackBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    playRiskSpin('black');
  });

  riskTakeBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    finishRiskGame();
  });

  pauseBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    togglePause();
  });

  soundBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    sound.toggleMute();
    syncToolbar();
  });

  themeBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    cycleTheme();
  });

  skinBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    cycleSkin();
  });

  for (let i = 0; i < skinChips.length; i++) {
    skinChips[i].addEventListener('click', function (e) {
      e.stopPropagation();
      const chosen = this.getAttribute('data-skin');
      if (BIRD_SKINS[chosen]) applyBirdSkin(chosen);
    });
  }

  // =========================================================
  // UPDATE & RENDER LOOP (dt-clamped)
  // =========================================================
  function scrollParallaxWorld(worldSpeed, dt) {
    grassTopTex.offset.x = (grassTopTex.offset.x + (worldSpeed * dt) / 2.75) % 1;
    soilSideTex.offset.x = (soilSideTex.offset.x + (worldSpeed * dt) / 3.14) % 1;

    const halfCloud = CLOUD_SCROLL_SPAN * 0.5;
    for (let i = 0; i < parallaxClouds.length; i++) {
      const c = parallaxClouds[i];
      c.mesh.position.x -= worldSpeed * c.speedFactor * dt;
      c.mesh.position.y = c.baseY + Math.sin(elapsedTime * 0.9 + c.phase) * 0.14;
      if (c.mesh.position.x < -halfCloud) c.mesh.position.x += CLOUD_SCROLL_SPAN;
    }

    const halfProp = PROP_SCROLL_SPAN * 0.5;
    for (let i = 0; i < parallaxGroundProps.length; i++) {
      const pr = parallaxGroundProps[i];
      pr.mesh.position.x -= worldSpeed * pr.speedFactor * dt;
      if (pr.mesh.position.x < -halfProp) pr.mesh.position.x += PROP_SCROLL_SPAN;
    }

    const halfCity = CITY_SPAN * 0.5;
    for (let i = 0; i < cityItems.length; i++) {
      const ct = cityItems[i];
      ct.group.position.x -= worldSpeed * ct.speedFactor * dt;
      if (ct.group.position.x < -halfCity) ct.group.position.x += CITY_SPAN;
    }
  }

  function syncBirdTransform() {
    birdGroup.position.set(birdState.x, birdState.y, 0);
    birdGroup.rotation.z = birdState.rotation;

    const wingWave = Math.sin(birdState.wingPhase);
    const flapAngle = wingWave * 0.65;
    leftWingPivot.rotation.x = flapAngle;
    rightWingPivot.rotation.x = -flapAngle;

    const eyeScaleY = birdState.isBlinking ? 0.12 : 1;
    for (let i = 0; i < birdEyeGroups.length; i++) {
      birdEyeGroups[i].scale.y = eyeScaleY;
    }

    if (birdShieldMesh.visible) {
      const pulse = 1 + Math.sin(elapsedTime * 7) * 0.05;
      birdShieldMesh.scale.setScalar(pulse);
    }

    // Subtle flicker during shield post-hit invulnerability
    if (shieldInvulnTimer > 0) {
      birdGroup.visible = Math.floor(elapsedTime * 22) % 2 === 0;
    } else {
      birdGroup.visible = true;
    }
  }

  function update(dt) {
    elapsedTime += dt;

    const targetTheme = getTargetThemeValue();
    const diff = targetTheme - currentThemeValue;
    if (Math.abs(diff) > 0.001) {
      currentThemeValue += diff * Math.min(1, dt * 1.8);
    } else {
      currentThemeValue = targetTheme;
    }
    applyBlendedTheme();

    if (scorePopTimer > 0) {
      scorePopTimer = Math.max(0, scorePopTimer - dt);
      if (scorePopTimer === 0) liveScoreHud.classList.remove('is-popping');
    }
    if (toastTimer > 0) {
      toastTimer = Math.max(0, toastTimer - dt);
      if (toastTimer === 0) hudToast.classList.add('hidden');
    }

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 3.6);
    flashMat.opacity = flashAlpha;

    if (state === STATES.READY || state === STATES.PLAYING) {
      birdState.blinkTimer -= dt;
      if (birdState.blinkTimer <= 0) {
        if (!birdState.isBlinking) {
          birdState.isBlinking = true;
          birdState.blinkTimer = 0.11;
        } else {
          birdState.isBlinking = false;
          birdState.blinkTimer = 2.4 + Math.random() * 2.5;
        }
      }
    }

    if (state === STATES.PAUSED || state === STATES.RISK_GAME) {
      return;
    }

    if (state === STATES.CASHING_OUT) {
      cashoutGlideTimer -= dt;
      birdState.rotation += (0 - birdState.rotation) * Math.min(1, dt * 10);
      birdState.wingPhase += dt * 14;
      syncBirdTransform();
      updateParticles(dt);
      if (cashoutGlideTimer <= 0) {
        openRiskGame();
      }
      return;
    }

    if (state === STATES.GAME_OVER) {
      if (gameOverLockTimer > 0) gameOverLockTimer = Math.max(0, gameOverLockTimer - dt);
      if (scoreCountAnim < score) {
        scoreCountAnim = Math.min(score, scoreCountAnim + Math.max(12, score * 2.6) * dt);
        finalScoreEl.textContent = String(Math.floor(scoreCountAnim));
      } else {
        finalScoreEl.textContent = String(score);
      }
      updateParticles(dt);
      return;
    }

    if (state === STATES.READY) {
      scrollParallaxWorld(BASE_PIPE_SPEED * 0.42, dt);
      birdState.y = PLAY_HEIGHT * 0.48 + Math.sin(elapsedTime * 4.1) * 0.22;
      birdState.rotation = Math.sin(elapsedTime * 4.1) * 0.06;
      birdState.wingPhase += dt * 11;
      syncBirdTransform();
      updateParticles(dt);
      return;
    }

    if (state === STATES.PLAYING) {
      const pipeSpeed = BASE_PIPE_SPEED + Math.min(2.1, score * 0.075);
      scrollParallaxWorld(pipeSpeed, dt);
      updateMiniSlot(dt);

      if (shieldInvulnTimer > 0) {
        shieldInvulnTimer = Math.max(0, shieldInvulnTimer - dt);
      }
      if (leadWingsTimer > 0) {
        leadWingsTimer = Math.max(0, leadWingsTimer - dt);
        syncEffectsHud();
      }

      // Stronger Wind gusts starting at pipe 3
      if (score >= 3 || spawnedPipeCount >= 3) {
        if (windTimer > 0) {
          windTimer = Math.max(0, windTimer - dt);
          if (Math.random() < dt * 8.5) spawnWindStreak();
          if (windTimer === 0) {
            windForce = 0;
            windCooldown = 6.5 + Math.random() * 4.5;
          }
          syncEffectsHud();
        } else {
          windCooldown -= dt;
          if (windCooldown <= 0) {
            windTimer = 2.8;
            windForce = Math.random() < 0.5 ? 8.4 : -8.4;
            sound.playSwoosh();
            syncEffectsHud();
          }
        }
      }

      // Bird arc physics (with optional Lead Wings & Wind Gust)
      const activeGravity = GRAVITY * (leadWingsTimer > 0 ? LEAD_GRAVITY_MULT : 1);
      birdState.vy = Math.max(MAX_FALL_SPEED, birdState.vy + (-activeGravity + windForce) * dt);
      birdState.y += birdState.vy * dt;

      if (birdState.y > PLAY_HEIGHT - BIRD_RADIUS) {
        birdState.y = PLAY_HEIGHT - BIRD_RADIUS;
        if (birdState.vy > 0) birdState.vy = 0;
      }

      if (birdState.vy > -2.8) {
        birdState.rotation += (0.45 - birdState.rotation) * Math.min(1, dt * 14);
      } else {
        const fallRatio = clamp((-2.8 - birdState.vy) / (-2.8 - MAX_FALL_SPEED), 0, 1);
        const targetDown = lerp(0.18, -1.48, fallRatio);
        birdState.rotation += (targetDown - birdState.rotation) * Math.min(1, dt * 7.5);
      }

      if (birdState.wingBoost > 0) {
        birdState.wingBoost = Math.max(0, birdState.wingBoost - dt * 3.5);
      }
      const wingSpeed = birdState.vy < -5.5 ? 6 : (10 + birdState.wingBoost * 16);
      birdState.wingPhase += dt * wingSpeed;
      syncBirdTransform();

      // Move, oscillate, score, and spawn 3D pipes
      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= pipeSpeed * dt;
        if (p.oscAmp > 0) {
          p.gapY = p.baseGapY + Math.sin(elapsedTime * p.oscSpeed + p.oscPhase) * p.oscAmp;
        }
        p.mesh.position.set(p.x, p.gapY, 0);

        if (!p.passed && p.x < birdState.x) {
          p.passed = true;
          score += 1;
          multiplier = +(multiplier + 0.10).toFixed(2);
          syncLiveScore(true);
          syncPotHud();
          sound.playPoint();
          spawnParticleBurst(birdState.x + 0.15, birdState.y + 0.35, 8, 0xfff3a1, 0xffffff, 2.0, 4.5);
        }

        if (p.x < PIPE_DESPAWN_X) {
          scene.remove(p.mesh);
          pipes.splice(i, 1);
        }
      }

      if (pipes.length > 0) {
        const rightmost = pipes[pipes.length - 1];
        if (rightmost.x <= PIPE_SPAWN_X - PIPE_SPACING) {
          spawnPipe(rightmost.x + PIPE_SPACING);
        }
      }

      // Move & animate 3D collectibles / traps
      for (let i = collectibles.length - 1; i >= 0; i--) {
        const c = collectibles[i];
        c.x -= pipeSpeed * dt;
        if (c.attachedPipe) {
          c.y = c.attachedPipe.gapY + c.localOffsetY;
        } else {
          c.y = c.baseY + Math.sin(elapsedTime * 3.2 + c.phase) * 0.18;
        }
        c.mesh.position.set(c.x, c.y, 0);

        if (c.type === 'coin' || c.type === 'shield') {
          c.mesh.rotation.y += dt * 3.2;
        } else if (c.type === 'slot') {
          c.mesh.rotation.y = Math.sin(elapsedTime * 2.4 + c.phase) * 0.35;
        } else if (c.type === 'trap') {
          c.mesh.rotation.z += dt * 2.2;
          const s = 1 + Math.sin(elapsedTime * 7 + c.phase) * 0.08;
          c.mesh.scale.setScalar(s);
        }

        if (c.x < PIPE_DESPAWN_X) {
          scene.remove(c.mesh);
          collectibles.splice(i, 1);
        }
      }

      handleCollectibles();
      updateParticles(dt);

      const hit = checkCollisions();
      if (hit.hit) {
        triggerCrash(hit.ground, hit.pipe);
      }
      return;
    }

    if (state === STATES.DYING) {
      birdState.vy = Math.max(MAX_FALL_SPEED * 1.15, birdState.vy - GRAVITY * dt);
      birdState.y += birdState.vy * dt;
      birdState.rotation = Math.max(-1.54, birdState.rotation - dt * 5.2);
      syncBirdTransform();
      updateParticles(dt);

      if (birdState.y - BIRD_RADIUS <= 0) {
        birdState.y = BIRD_RADIUS;
        syncBirdTransform();
        finishToGameOver();
      }
    }
  }

  function updateCamera() {
    const followY = (birdState.y - PLAY_HEIGHT * 0.5) * 0.08;
    let camX = BASE_CAM_X;
    let camY = BASE_CAM_Y + followY;

    if (shakeTimer > 0) {
      const mag = shakeStrength * (shakeTimer / 0.28);
      camX += (Math.random() - 0.5) * 2 * mag;
      camY += (Math.random() - 0.5) * 2 * mag;
    }

    camera.position.set(camX, camY, BASE_CAM_Z);
    camera.lookAt(0.75, 5.75 + followY * 0.4, 0);
  }

  let lastTimestamp = 0;

  function loop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    const dt = clamp(rawDt, 0, MAX_DT);

    update(dt);
    updateCamera();
    renderer.render(scene, camera);

    window.requestAnimationFrame(loop);
  }

  // Bootstrap
  applyBirdSkin(birdSkinKey);
  currentThemeValue = getTargetThemeValue();
  applyBlendedTheme();
  enterReady();
  window.requestAnimationFrame(loop);
})();
