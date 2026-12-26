(function () {
  'use strict';

  // --- Константы 3D-мира ---
  var ROAD_HALF_W = 5.0;
  var WORLD_SPEED = 4.5;
  var TILE_LENGTH = 12.0;
  var TILE_COUNT = 9;
  var SPAWN_Z = -68.0;
  var DESPAWN_Z = 14.0;
  var SQUAD_Z = 0.0;
  var MAX_VISIBLE_SOLDIERS = 12;

  var STORAGE_BEST_KEY = 'trassa_z_best_score_v1';
  var STORAGE_MUTE_KEY = 'trassa_z_muted_v1';
  var STORAGE_BANK_KEY = 'trassa_z_bank_chips_v3';
  var STORAGE_VIP_KEY = 'trassa_z_vip_v1';

  var STARTING_BANK = 200;
  var TARGET_BANK = 1000;
  var MAX_BREACHES = 3;
  var BASE_MULTIPLIER = 0.40;
  var MIN_MULTIPLIER = 0.10;
  var HOUSE_RAKE = 0.10;

  // --- Каталог оружия ---
  var WEAPONS = {
    smg: {
      id: 'smg',
      name: 'ПП «Вихрь»',
      short: 'ПП',
      fireRate: 5.3,
      damage: 16,
      speed: 38,
      pellets: 1,
      spread: 0.045,
      color: 0xfbbf24,
      pierce: 0,
      splash: 0
    },
    rifle: {
      id: 'rifle',
      name: 'Штурмовка «АК-Z»',
      short: 'Штурмовка',
      fireRate: 4.4,
      damage: 31,
      speed: 44,
      pellets: 1,
      spread: 0.018,
      color: 0xfef08a,
      pierce: 1,
      splash: 0
    },
    shotgun: {
      id: 'shotgun',
      name: 'Дробовик «Молот»',
      short: 'Дробовик',
      fireRate: 2.25,
      damage: 18,
      speed: 35,
      pellets: 4,
      spread: 0.24,
      color: 0xfb923c,
      pierce: 0,
      splash: 0
    },
    plasma: {
      id: 'plasma',
      name: 'Плазма «Искра»',
      short: 'Плазма',
      fireRate: 3.25,
      damage: 36,
      speed: 33,
      pellets: 1,
      spread: 0.015,
      color: 0x22d3ee,
      pierce: 0,
      splash: 2.2
    },
    minigun: {
      id: 'minigun',
      name: 'Миниган «Гроза»',
      short: 'Миниган',
      fireRate: 9.0,
      damage: 14,
      speed: 41,
      pellets: 1,
      spread: 0.095,
      color: 0xfde047,
      pierce: 0,
      splash: 0
    }
  };

  var BOSS_NAMES = [
    'ВОЖАК УЛЬЯ',
    'ДЖАГГЕРНАУТ-Z',
    'ТОКСИЧНЫЙ ТИТАН',
    'КОЛОСС ТРАССЫ',
    'МУТАНТ ОМЕГА'
  ];

  var SLOT_REWARDS = [
    { icon: '👥', label: '+3 БОЙЦА', kind: 'squad3' },
    { icon: '⚡', label: 'ПЛАЗМА / МИНИГАН', kind: 'superWeapon' },
    { icon: '🛡️', label: 'НЕУЯЗВИМЫЙ ЩИТ', kind: 'invulnShield' },
    { icon: '🪙', label: '+12 ФИШЕК В КУШ', kind: 'chips12' },
    { icon: '🔥', label: '×1.35 МНОЖИТЕЛЬ КУША', kind: 'mult135' },
    { icon: '💀', label: 'ЗАСАДА ДИЛЕРА (-25% ПОТА)', kind: 'dealerAmbush' }
  ];

  // --- Безопасный localStorage ---
  function storageGet(key, fallback) {
    try {
      var val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (e) {}
  }

  // --- Утилиты ---
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(randRange(min, max + 1));
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function base64ToArrayBuffer(b64) {
    var binary = window.atob(b64);
    var len = binary.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  // --- Web Audio API синтезатор (боевые + казино эффекты) ---
  var SoundEngine = {
    ctx: null,
    master: null,
    muted: storageGet(STORAGE_MUTE_KEY, '0') === '1',
    lastShotAt: 0,
    lastHitAt: 0,

    init: function () {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(function () {});
        }
        return;
      }
      try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.26;
        this.master.connect(this.ctx.destination);
      } catch (e) {
        this.ctx = null;
      }
    },

    setMuted: function (muted) {
      this.muted = Boolean(muted);
      storageSet(STORAGE_MUTE_KEY, this.muted ? '1' : '0');
      if (this.master && this.ctx) {
        this.master.gain.setValueAtTime(this.muted ? 0 : 0.26, this.ctx.currentTime);
      }
    },

    toggleMute: function () {
      this.init();
      this.setMuted(!this.muted);
      return this.muted;
    },

    _tone: function (freqStart, freqEnd, duration, type, volume, delay) {
      if (this.muted || !this.ctx || !this.master) return;
      try {
        var t = this.ctx.currentTime + (delay || 0);
        var osc = this.ctx.createOscillator();
        var gain = this.ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freqStart, t);
        if (freqEnd && freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
        }
        gain.gain.setValueAtTime(volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + duration + 0.01);
      } catch (e) {}
    },

    _noise: function (duration, filterFreq, volume) {
      if (this.muted || !this.ctx || !this.master) return;
      try {
        var sampleRate = this.ctx.sampleRate;
        var len = Math.max(1, Math.floor(sampleRate * duration));
        var buffer = this.ctx.createBuffer(1, len, sampleRate);
        var data = buffer.getChannelData(0);
        for (var i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        }
        var src = this.ctx.createBufferSource();
        src.buffer = buffer;

        var filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = filterFreq || 1200;

        var gain = this.ctx.createGain();
        var t = this.ctx.currentTime;
        gain.gain.setValueAtTime(volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        src.start(t);
      } catch (e) {}
    },

    playShoot: function (weaponId) {
      var now = performance.now();
      if (now - this.lastShotAt < 45) return;
      this.lastShotAt = now;

      if (weaponId === 'plasma') {
        this._tone(760, 210, 0.09, 'sine', 0.22);
      } else if (weaponId === 'shotgun') {
        this._noise(0.11, 1400, 0.34);
        this._tone(160, 55, 0.1, 'sawtooth', 0.2);
      } else if (weaponId === 'rifle') {
        this._noise(0.06, 2200, 0.22);
        this._tone(240, 80, 0.06, 'square', 0.14);
      } else if (weaponId === 'minigun') {
        this._noise(0.038, 2500, 0.16);
        this._tone(310, 120, 0.035, 'triangle', 0.11);
      } else {
        this._noise(0.045, 1900, 0.16);
        this._tone(280, 110, 0.045, 'triangle', 0.12);
      }
    },

    playHit: function () {
      var now = performance.now();
      if (now - this.lastHitAt < 48) return;
      this.lastHitAt = now;
      this._tone(150, 75, 0.035, 'triangle', 0.09);
    },

    playKill: function () {
      this._tone(220, 90, 0.075, 'sawtooth', 0.13);
    },

    playGateFlip: function () {
      this._tone(520, 780, 0.06, 'sine', 0.14);
    },

    playGatePass: function (positive) {
      if (positive) {
        this._tone(440, 440, 0.09, 'triangle', 0.2, 0);
        this._tone(554, 554, 0.09, 'triangle', 0.2, 0.055);
        this._tone(659, 659, 0.14, 'triangle', 0.22, 0.11);
      } else {
        this.playPenalty();
      }
    },

    playChipPickup: function () {
      this._tone(1680, 1980, 0.05, 'sine', 0.18, 0);
      this._tone(2240, 2560, 0.08, 'sine', 0.2, 0.045);
    },

    playSlotTick: function () {
      this._tone(960, 620, 0.032, 'square', 0.12, 0);
    },

    playJackpot: function () {
      this._tone(523, 523, 0.09, 'triangle', 0.22, 0);
      this._tone(659, 659, 0.09, 'triangle', 0.22, 0.07);
      this._tone(784, 784, 0.09, 'triangle', 0.22, 0.14);
      this._tone(1046, 1046, 0.24, 'triangle', 0.26, 0.21);
    },

    playCashout: function () {
      this._tone(880, 1174, 0.08, 'sine', 0.22, 0);
      this._tone(1318, 1568, 0.18, 'sine', 0.24, 0.08);
    },

    playPenalty: function () {
      this._tone(155, 110, 0.18, 'sawtooth', 0.24, 0);
      this._tone(125, 82, 0.22, 'sawtooth', 0.22, 0.09);
    },

    playExplosion: function () {
      this._noise(0.32, 850, 0.45);
      this._tone(115, 28, 0.28, 'sine', 0.35);
    },

    playDamage: function () {
      this._tone(180, 62, 0.18, 'sawtooth', 0.28);
      this._noise(0.14, 900, 0.24);
    },

    playShieldBlock: function () {
      this._tone(480, 260, 0.14, 'sine', 0.24);
      this._tone(740, 400, 0.12, 'triangle', 0.16, 0.03);
    },

    playBossAlert: function () {
      this._tone(340, 460, 0.18, 'sawtooth', 0.2, 0);
      this._tone(340, 460, 0.22, 'sawtooth', 0.22, 0.22);
    },

    playWaveClear: function () {
      this._tone(523, 523, 0.1, 'triangle', 0.2, 0);
      this._tone(659, 659, 0.1, 'triangle', 0.2, 0.08);
      this._tone(784, 784, 0.2, 'triangle', 0.24, 0.16);
    }
  };

  // --- DOM-элементы ---
  var canvas = document.getElementById('gameCanvas');
  var hudOverlayCanvas = document.getElementById('hudOverlayCanvas');
  var hudCtx = hudOverlayCanvas.getContext('2d');

  var hudBank = document.getElementById('hudBank');
  var hudPot = document.getElementById('hudPot');
  var hudMult = document.getElementById('hudMult');
  var hudSquad = document.getElementById('hudSquad');
  var hudScore = document.getElementById('hudScore');
  var hudWave = document.getElementById('hudWave');
  var hudWeapon = document.getElementById('hudWeapon');
  var hudWaveBar = document.getElementById('hudWaveBar');

  var btnCashout = document.getElementById('btnCashout');
  var btnPause = document.getElementById('btnPause');
  var btnMute = document.getElementById('btnMute');
  var btnStart = document.getElementById('btnStart');
  var btnResume = document.getElementById('btnResume');
  var btnCashoutPause = document.getElementById('btnCashoutPause');
  var btnRestartPause = document.getElementById('btnRestartPause');
  var btnRestart = document.getElementById('btnRestart');
  var bankruptStartBanner = document.getElementById('bankruptStartBanner');
  var bankruptOverBanner = document.getElementById('bankruptOverBanner');

  var startBankVal = document.getElementById('startBankVal');
  var startBetVal = document.getElementById('startBetVal');
  var overBankVal = document.getElementById('overBankVal');
  var overBetVal = document.getElementById('overBetVal');
  var pausePotVal = document.getElementById('pausePotVal');

  var betButtonsStart = document.querySelectorAll('#betGroupStart .bet-btn');
  var betButtonsOver = document.querySelectorAll('#betGroupOver .bet-btn');

  var slotPopup = document.getElementById('slotPopup');
  var reelEls = [
    document.getElementById('reel0'),
    document.getElementById('reel1'),
    document.getElementById('reel2')
  ];
  var slotResultText = document.getElementById('slotResultText');

  var overlayLoading = document.getElementById('overlayLoading');
  var loadingStatus = document.getElementById('loadingStatus');
  var overlayStart = document.getElementById('overlayStart');
  var overlayPause = document.getElementById('overlayPause');
  var overlayRisk = document.getElementById('overlayRisk');
  var overlayGameOver = document.getElementById('overlayGameOver');
  var overlayVictory = document.getElementById('overlayVictory');
  var victoryBankVal = document.getElementById('victoryBankVal');
  var victoryStatsVal = document.getElementById('victoryStatsVal');
  var btnVictoryVip = document.getElementById('btnVictoryVip');
  var btnVictoryReset = document.getElementById('btnVictoryReset');

  var riskPotVal = document.getElementById('riskPotVal');
  var riskMultVal = document.getElementById('riskMultVal');
  var rouletteDisplay = document.getElementById('rouletteDisplay');
  var btnRiskRed = document.getElementById('btnRiskRed');
  var btnRiskBlack = document.getElementById('btnRiskBlack');
  var btnBankPot = document.getElementById('btnBankPot');

  var gameOverTitle = document.getElementById('gameOverTitle');
  var gameOverReason = document.getElementById('gameOverReason');
  var finalChipsDelta = document.getElementById('finalChipsDelta');
  var finalBestEl = document.getElementById('finalBest');
  var finalWaveEl = document.getElementById('finalWave');
  var finalKillsEl = document.getElementById('finalKills');
  var newRecordBadge = document.getElementById('newRecordBadge');

  // --- Three.js Сцена, камера, рендерер ---
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f1714);
  scene.fog = new THREE.Fog(0x281c17, 26, 84);

  var camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.2, 160);
  camera.position.set(0, 9.2, 11.2);
  camera.lookAt(0, 0.8, -11.5);

  var hemiLight = new THREE.HemisphereLight(0xffddb8, 0x262c3a, 0.9);
  scene.add(hemiLight);

  var sunLight = new THREE.DirectionalLight(0xffdfb8, 1.35);
  sunLight.position.set(14, 24, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 34;
  sunLight.shadow.camera.bottom = -44;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  var rimLight = new THREE.DirectionalLight(0x38bdf8, 0.42);
  rimLight.position.set(-12, 10, -18);
  scene.add(rimLight);

  var muzzlePointLight = new THREE.PointLight(0xfbbf24, 0, 9);
  muzzlePointLight.position.set(0, 1.5, -1.2);
  scene.add(muzzlePointLight);

  var wastelandMat = new THREE.MeshStandardMaterial({ color: 0x32251d, roughness: 0.96, metalness: 0.02 });
  var wastelandPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), wastelandMat);
  wastelandPlane.rotation.x = -Math.PI / 2;
  wastelandPlane.position.set(0, -0.06, -30);
  wastelandPlane.receiveShadow = true;
  scene.add(wastelandPlane);

  // Щит отряда
  var shieldGroup = new THREE.Group();
  var shieldRingGeo = new THREE.TorusGeometry(1, 0.06, 10, 36);
  var shieldRingMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.78 });
  var shieldRingMesh = new THREE.Mesh(shieldRingGeo, shieldRingMat);
  shieldRingMesh.rotation.x = Math.PI / 2;
  shieldRingMesh.position.y = 0.22;
  shieldGroup.add(shieldRingMesh);

  var shieldDomeGeo = new THREE.CylinderGeometry(1, 1, 1.7, 28, 1, true);
  var shieldDomeMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  var shieldDomeMesh = new THREE.Mesh(shieldDomeGeo, shieldDomeMat);
  shieldDomeMesh.position.y = 0.85;
  shieldGroup.add(shieldDomeMesh);
  shieldGroup.visible = false;
  scene.add(shieldGroup);

  // Общие геометрии и материалы
  var bulletGeo = new THREE.BoxGeometry(0.09, 0.09, 0.85);
  var plasmaBulletGeo = new THREE.SphereGeometry(0.18, 10, 10);
  var sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  var shockGeo = new THREE.SphereGeometry(1, 18, 14);
  var flashGeo = new THREE.SphereGeometry(0.2, 8, 8);
  var chipDiskGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.13, 18);
  var chipRimGeo = new THREE.TorusGeometry(0.42, 0.05, 6, 18);
  var puddleGeo = new THREE.CircleGeometry(1.75, 22);
  var puddleRingGeo = new THREE.RingGeometry(1.55, 1.78, 22);
  var mineBodyGeo = new THREE.CylinderGeometry(0.56, 0.68, 0.28, 12);
  var mineSpikeGeo = new THREE.ConeGeometry(0.11, 0.34, 6);

  // --- Ресайз ---
  var viewW = 800;
  var viewH = 600;
  function handleResize() {
    var frame = canvas.parentElement;
    if (!frame) return;
    var w = Math.max(200, frame.clientWidth);
    var h = Math.max(200, frame.clientHeight);
    viewW = w;
    viewH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    hudOverlayCanvas.width = Math.round(w * dpr);
    hudOverlayCanvas.height = Math.round(h * dpr);
    hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', handleResize);
  handleResize();

  // --- Хранилище 3D-шаблонов ---
  var assets = {
    ready: false,
    templates: {},
    clips: {
      soldierRun: null,
      walkerWalk: null,
      sprinterRun: null,
      toxicRun: null
    },
    highwayTiles: [],
    roadsideProps: []
  };

  function computePosedBox(root) {
    root.updateMatrixWorld(true);
    var box = new THREE.Box3();
    var v = new THREE.Vector3();
    var foundSkinned = false;

    root.traverse(function (obj) {
      if (obj.isSkinnedMesh && obj.geometry && obj.geometry.attributes && obj.geometry.attributes.position) {
        foundSkinned = true;
        obj.skeleton.update();
        var pos = obj.geometry.attributes.position;
        var step = Math.max(1, Math.floor(pos.count / 260));
        for (var i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i);
          if (typeof obj.boneTransform === 'function') {
            obj.boneTransform(i, v);
          }
          v.applyMatrix4(obj.matrixWorld);
          box.expandByPoint(v);
        }
      }
    });

    if (!foundSkinned || box.isEmpty()) {
      box.setFromObject(root);
    }
    return box;
  }

  function normalizeModel(root, targetHeight, opts) {
    opts = opts || {};
    var box = computePosedBox(root);
    var size = new THREE.Vector3();
    var center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    var scale = targetHeight / Math.max(0.0001, size.y);
    var wrapper = new THREE.Group();
    root.scale.multiplyScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    root.traverse(function (obj) {
      if (obj.isMesh) {
        obj.castShadow = opts.castShadow !== false;
        obj.receiveShadow = opts.receiveShadow !== false;
        if (obj.isSkinnedMesh) {
          obj.frustumCulled = false;
        }
      }
    });

    wrapper.add(root);
    wrapper.updateMatrixWorld(true);
    return wrapper;
  }

  function normalizeWeapon(root, targetLength, tintHex) {
    root.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(root);
    var size = new THREE.Vector3();
    var center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    var maxHoriz = Math.max(size.z, size.x, 0.0001);
    var scale = targetLength / maxHoriz;
    var wrapper = new THREE.Group();
    root.scale.multiplyScalar(scale);
    root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    root.traverse(function (obj) {
      if (obj.isMesh) {
        obj.castShadow = true;
        if (tintHex && obj.material) {
          obj.material = obj.material.clone();
          obj.material.color.lerp(new THREE.Color(tintHex), 0.35);
          obj.material.emissive = new THREE.Color(tintHex);
          obj.material.emissiveIntensity = 0.32;
        }
      }
    });

    wrapper.add(root);
    wrapper.updateMatrixWorld(true);
    return wrapper;
  }

  function buildRoadEnvironment() {
    var streetRaw = assets.templates.Street_Straight_raw;
    for (var i = 0; i < TILE_COUNT; i++) {
      var tileWrap = new THREE.Group();
      tileWrap.add(streetRaw.clone());

      var stripeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      var leftLine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, TILE_LENGTH), stripeMat);
      leftLine.position.set(-0.14, 0.015, 0);
      var rightLine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, TILE_LENGTH), stripeMat);
      rightLine.position.set(0.14, 0.015, 0);
      tileWrap.add(leftLine);
      tileWrap.add(rightLine);

      // Бетонные отбойники (реалистичные блоки JerseyBarrier на обочине)
      for (var side = -1; side <= 1; side += 2) {
        for (var bz = -3.8; bz <= 3.8; bz += 3.8) {
          var jb = assets.templates.JerseyBarrier.clone();
          jb.rotation.y = Math.PI / 2;
          jb.position.set(side * (ROAD_HALF_W + 0.55), 0, bz);
          tileWrap.add(jb);
        }
      }

      tileWrap.position.set(0, 0, 12 - i * TILE_LENGTH);
      scene.add(tileWrap);
      assets.highwayTiles.push(tileWrap);
    }

    var carKeys = ['CarPolice', 'CarAmbulance', 'CarSuv', 'CarTruck'];
    for (var p = 0; p < 12; p++) {
      var zPos = 10 - p * 9.0;
      for (var s = -1; s <= 1; s += 2) {
        if (p % 2 === 0) {
          var lamp = assets.templates.Streetlight_Double.clone();
          lamp.position.set(s * 6.5, 0, zPos);
          lamp.rotation.y = s < 0 ? 0 : Math.PI;
          scene.add(lamp);
          assets.roadsideProps.push({ mesh: lamp, span: 108 });
        }

        // Брошенные/разбитые машины на обочине трассы
        if (p % 3 === 1) {
          var carKey = carKeys[(p + (s > 0 ? 1 : 0)) % carKeys.length];
          var car = assets.templates[carKey].clone();
          car.position.set(s * randRange(7.4, 9.6), 0, zPos + randRange(-1.5, 1.5));
          car.rotation.y = (s > 0 ? -0.35 : 0.35) + randRange(-0.25, 0.25) + (Math.random() < 0.5 ? Math.PI : 0);
          scene.add(car);
          assets.roadsideProps.push({ mesh: car, span: 108 });
        } else if (p === 2 && s === 1) {
          // Упавший вертолёт у обочины для атмосферы
          var heli = assets.templates.CrashedHeli.clone();
          heli.position.set(11.8, 0, zPos);
          heli.rotation.set(0.08, -0.55, -0.14);
          scene.add(heli);
          assets.roadsideProps.push({ mesh: heli, span: 108 });
        }

        if (Math.random() < 0.65) {
          var tree = assets.templates.CommonTree_Dead_1.clone();
          tree.position.set(s * randRange(10.5, 17.5), 0, zPos + randRange(-2.5, 2.5));
          tree.rotation.y = randRange(0, Math.PI * 2);
          tree.scale.setScalar(randRange(0.75, 1.25));
          scene.add(tree);
          assets.roadsideProps.push({ mesh: tree, span: 108 });
        }

        if (Math.random() < 0.8) {
          var rock = assets.templates.Rock1.clone();
          rock.position.set(s * randRange(7.8, 15.5), 0, zPos + randRange(-3, 3));
          rock.rotation.y = randRange(0, Math.PI * 2);
          rock.scale.setScalar(randRange(0.6, 1.35));
          scene.add(rock);
          assets.roadsideProps.push({ mesh: rock, span: 108 });
        }
      }
    }
  }

  function loadAllModels(onComplete) {
    var bundle = window.MODELS_B64;
    if (!bundle) {
      loadingStatus.textContent = 'Ошибка: не найден assets/models_bundle.js';
      return;
    }

    var loader = new THREE.GLTFLoader();
    var keys = Object.keys(bundle);
    var parsed = {};

    function next(idx) {
      if (idx >= keys.length) {
        finalizeAssets(parsed);
        onComplete();
        return;
      }
      var key = keys[idx];
      loadingStatus.textContent = 'Загрузка 3D-модели: ' + key + ' (' + (idx + 1) + '/' + keys.length + ')';
      var buf = base64ToArrayBuffer(bundle[key]);
      loader.parse(
        buf,
        '',
        function (gltf) {
          parsed[key] = gltf;
          next(idx + 1);
        },
        function () {
          next(idx + 1);
        }
      );
    }

    next(0);
  }

  function finalizeAssets(parsed) {
    function findClip(list, name) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].name === name) return list[i];
      }
      return list.length > 0 ? list[0] : null;
    }

    var soldierAnims = (parsed.Soldier && parsed.Soldier.animations) || [];
    assets.clips.soldierRun = findClip(soldierAnims, 'Run');

    var walkerAnims = (parsed.ZombieWalker && parsed.ZombieWalker.animations) || [];
    assets.clips.walkerWalk = findClip(walkerAnims, 'Walk') || findClip(walkerAnims, 'Shamble');

    var sprinterAnims = (parsed.ZombieSprinter && parsed.ZombieSprinter.animations) || [];
    assets.clips.sprinterRun = findClip(sprinterAnims, 'A01_Run_Feral') || findClip(sprinterAnims, 'A00_Walk_Hunched');

    var toxicAnims = (parsed.ZombieToxic && parsed.ZombieToxic.animations) || [];
    assets.clips.toxicRun = findClip(toxicAnims, 'A00_Walk_Hunched') || findClip(toxicAnims, 'A01_Run_Feral');

    // Пре-поза для корректного измерения габаритов скелетных моделей
    function poseForMeasure(gltf, clip) {
      if (clip) {
        var m = new THREE.AnimationMixer(gltf.scene);
        m.clipAction(clip).play();
        m.update(0.15);
      }
      return gltf.scene;
    }

    assets.templates.Soldier = normalizeModel(poseForMeasure(parsed.Soldier, assets.clips.soldierRun), 1.80);
    assets.templates.ZombieWalker = normalizeModel(poseForMeasure(parsed.ZombieWalker, assets.clips.walkerWalk), 1.76);
    assets.templates.ZombieSprinter = normalizeModel(poseForMeasure(parsed.ZombieSprinter, assets.clips.sprinterRun), 1.80);
    assets.templates.ZombieToxic = normalizeModel(poseForMeasure(parsed.ZombieToxic, assets.clips.toxicRun), 1.84);
    assets.templates.Hellhound = normalizeModel(parsed.Hellhound.scene, 0.96);
    assets.templates.Brute = normalizeModel(parsed.Brute.scene, 3.35);
    assets.templates.Panzer = normalizeModel(parsed.Panzer.scene, 3.65);

    assets.templates.SMG_1 = normalizeWeapon(parsed.WpnSMG.scene, 0.65, null);
    assets.templates.AR_1 = normalizeWeapon(parsed.WpnAR.scene, 0.78, null);
    assets.templates.Shotgun_1 = normalizeWeapon(parsed.WpnShotgun.scene, 0.88, null);
    assets.templates.PlasmaGun = normalizeWeapon(parsed.WpnRaygun.scene, 0.62, 0x22d3ee);
    assets.templates.Minigun = normalizeWeapon(parsed.WpnMG42.scene, 1.05, null);

    assets.templates.PropaneTank = normalizeModel(parsed.PropaneTank.scene, 1.15);
    assets.templates.FirstAidKit = normalizeModel(parsed.FirstAidKit.scene, 0.9);
    assets.templates.Crate = normalizeModel(parsed.AmmoCrate.scene, 0.95);
    assets.templates.JerseyBarrier = normalizeModel(parsed.JerseyBarrier.scene, 1.05);
    assets.templates.CrashedHeli = normalizeModel(parsed.CrashedHeli.scene, 2.55);

    assets.templates.CarPolice = normalizeModel(parsed.CarPolice.scene, 1.45);
    assets.templates.CarAmbulance = normalizeModel(parsed.CarAmbulance.scene, 1.75);
    assets.templates.CarSuv = normalizeModel(parsed.CarSuv.scene, 1.45);
    assets.templates.CarTruck = normalizeModel(parsed.CarTruck.scene, 1.55);

    assets.templates.Streetlight_Double = normalizeModel(parsed.Streetlight_Double.scene, 5.5);
    assets.templates.CommonTree_Dead_1 = normalizeModel(parsed.CommonTree_Dead_1.scene, 4.8);
    assets.templates.Rock1 = normalizeModel(parsed.Rock1.scene, 1.6);

    var stRoot = parsed.Street_Straight.scene;
    stRoot.rotation.y = Math.PI / 2;
    stRoot.updateMatrixWorld(true);
    var stBox = new THREE.Box3().setFromObject(stRoot);
    var stSize = new THREE.Vector3();
    stBox.getSize(stSize);
    var sx = 33.5 / Math.max(0.001, stSize.x);
    var sz = TILE_LENGTH / Math.max(0.001, stSize.z);
    stRoot.scale.set(stRoot.scale.x * sx, stRoot.scale.y * 1.6, stRoot.scale.z * sz);
    stRoot.updateMatrixWorld(true);
    var stScaledBox = new THREE.Box3().setFromObject(stRoot);
    stRoot.position.y = -stScaledBox.max.y + 0.05;
    stRoot.traverse(function (o) {
      if (o.isMesh) o.receiveShadow = true;
    });
    assets.templates.Street_Straight_raw = stRoot;

    buildRoadEnvironment();
    assets.ready = true;
  }

  // --- Состояние игры и казино-экономика ---
  var savedBank = parseInt(storageGet(STORAGE_BANK_KEY, String(STARTING_BANK)), 10);
  if (isNaN(savedBank) || savedBank < 0) savedBank = STARTING_BANK;

  var state = {
    mode: 'loading', // 'loading' | 'start' | 'playing' | 'paused' | 'risk' | 'gameover'
    score: 0,
    bestScore: parseInt(storageGet(STORAGE_BEST_KEY, '0'), 10) || 0,
    kills: 0,
    wave: 1,
    waveTimer: 0,
    waveDuration: 26,
    bossActive: false,
    bossSpawnedThisWave: false,
    time: 0,
    shakeTime: 0,
    shakeMag: 0,
    bannerText: '',
    bannerSub: '',
    bannerColor: '#fbbf24',
    bannerTimer: 0,
    gateCooldown: 2.3,
    enemyCooldown: 0.72,
    barrelCooldown: 3.6,
    mineCooldown: 4.8,
    jammedTimer: 0,
    cursedWaveTimer: 0,
    breaches: 0,

    casino: {
      bank: savedBank,
      vipMode: storageGet(STORAGE_VIP_KEY, '0') === '1',
      betPreset: 50,
      bet: 50,
      multiplier: BASE_MULTIPLIER,
      bonusChips: 0,
      pot: 0,
      riskSpinning: false,
      slotTimer: 0,
      slotTickAccum: 0,
      slotTargetReward: null,
      slotAwarded: false
    },

    squad: {
      x: 0,
      count: 2,
      shield: 1,
      weaponId: 'smg',
      fireRateMult: 1.0,
      damageMult: 1.0,
      doubleFireTimer: 0,
      invulnTimer: 0,
      fireAccumulator: 0,
      recoil: 0,
      soldiers: []
    },

    bullets: [],
    zombies: [],
    boss: null,
    gates: [],
    pickups: [],
    mines: [],
    puddles: [],
    chips: [],
    particles: [],
    shockwaves: [],
    flashes: [],
    texts: []
  };

  function saveBank() {
    storageSet(STORAGE_BANK_KEY, Math.max(0, Math.floor(state.casino.bank)));
  }

  function resolveBetAmount() {
    var bank = state.casino.bank;
    if (bank <= 0) return 0;
    if (state.casino.betPreset === 'allin') return bank;
    var val = Number(state.casino.betPreset) || 50;
    return Math.min(bank, val);
  }

  function updatePot() {
    var cs = state.casino;
    cs.pot = Math.max(0, Math.round(cs.bet * cs.multiplier) + cs.bonusChips);
  }

  function getNetCashOut(rawPot) {
    return Math.floor(rawPot * (1 - HOUSE_RAKE));
  }

  function canCashOut() {
    if (state.mode !== 'playing' && state.mode !== 'paused') return false;
    var cs = state.casino;
    if (cs.bet <= 0 && cs.pot <= 0) return false;
    return state.wave >= 2 && cs.pot >= Math.ceil(cs.bet * 1.15);
  }

  function syncBetUI() {
    var bank = state.casino.bank;
    if (state.casino.betPreset !== 'allin' && bank > 0 && bank < Number(state.casino.betPreset)) {
      var presets = [100, 50, 25, 10];
      var found = 'allin';
      for (var p = 0; p < presets.length; p++) {
        if (bank >= presets[p]) {
          found = presets[p];
          break;
        }
      }
      state.casino.betPreset = found;
    }

    var bet = resolveBetAmount();
    state.casino.bet = bet;

    startBankVal.textContent = bank.toLocaleString('ru-RU') + ' / ' + TARGET_BANK + ' фишек';
    overBankVal.textContent = bank.toLocaleString('ru-RU') + ' / ' + TARGET_BANK + ' фишек';
    startBetVal.textContent = String(bet);
    overBetVal.textContent = String(bet);

    var isBankrupt = bank < 10;
    bankruptStartBanner.classList.toggle('hidden', !isBankrupt);
    bankruptOverBanner.classList.toggle('hidden', !isBankrupt);

    btnStart.disabled = false;
    btnRestart.disabled = false;
    btnStart.textContent = isBankrupt ? 'НОВАЯ СЕССИЯ (СБРОС БАНКА 200)' : 'ПОСТАВИТЬ И НАЧАТЬ РЕЙД';
    btnRestart.textContent = isBankrupt ? 'НОВАЯ СЕССИЯ (СБРОС БАНКА 200)' : 'НОВАЯ СТАВКА И РЕЙД';

    function syncGroup(buttons) {
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        var key = b.getAttribute('data-bet');
        var isAllIn = key === 'allin';
        var num = isAllIn ? 10 : Number(key);
        b.disabled = isBankrupt || bank < num;
        b.classList.toggle('active', String(state.casino.betPreset) === key);
      }
    }
    syncGroup(betButtonsStart);
    syncGroup(betButtonsOver);
  }

  function attachBetHandlers(buttons) {
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        SoundEngine.init();
        var key = this.getAttribute('data-bet');
        state.casino.betPreset = key === 'allin' ? 'allin' : Number(key);
        SoundEngine.playSlotTick();
        syncBetUI();
      });
    }
  }
  attachBetHandlers(betButtonsStart);
  attachBetHandlers(betButtonsOver);

  function resetCasinoSession() {
    SoundEngine.init();
    state.casino.bank = STARTING_BANK;
    state.casino.vipMode = false;
    state.casino.betPreset = 50;
    saveBank();
    storageSet(STORAGE_VIP_KEY, '0');
    SoundEngine.playChipPickup();
    state.mode = 'start';
    setOverlays('start');
    syncBetUI();
    syncHUD();
  }

  // --- Ввод ---
  var input = {
    left: false,
    right: false,
    pointerActive: false,
    pointerWorldX: 0
  };

  function pointerToWorldX(clientX) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return 0;
    var norm = ((clientX - rect.left) / rect.width) * 2 - 1;
    return norm * (ROAD_HALF_W + 0.6);
  }

  canvas.addEventListener('pointerdown', function (e) {
    SoundEngine.init();
    if (state.mode !== 'playing') return;
    input.pointerActive = true;
    input.pointerWorldX = pointerToWorldX(e.clientX);
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {}
    }
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!input.pointerActive || state.mode !== 'playing') return;
    input.pointerWorldX = pointerToWorldX(e.clientX);
  });

  function stopPointer() {
    input.pointerActive = false;
  }
  canvas.addEventListener('pointerup', stopPointer);
  canvas.addEventListener('pointercancel', stopPointer);

  window.addEventListener('keydown', function (e) {
    var code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') {
      input.left = true;
      input.pointerActive = false;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      input.right = true;
      input.pointerActive = false;
    } else if (code === 'KeyP' || code === 'Escape') {
      if (state.mode === 'playing') pauseGame();
      else if (state.mode === 'paused') resumeGame();
    } else if (code === 'KeyM') {
      updateMuteButton(SoundEngine.toggleMute());
    } else if (code === 'KeyC') {
      if (canCashOut()) {
        openCashoutRisk();
      }
    } else if (code === 'Space' || code === 'Enter') {
      if (state.mode === 'start' || state.mode === 'gameover') {
        e.preventDefault();
        startNewGame();
      } else if (state.mode === 'paused') {
        e.preventDefault();
        resumeGame();
      }
    }
  });

  window.addEventListener('keyup', function (e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  });

  // --- UI и HUD ---
  function updateMuteButton(isMuted) {
    btnMute.textContent = isMuted ? 'Звук: ВЫКЛ' : 'Звук: ВКЛ';
    btnMute.classList.toggle('is-muted', isMuted);
  }
  updateMuteButton(SoundEngine.muted);

  function setOverlays(mode) {
    overlayLoading.classList.toggle('visible', mode === 'loading');
    overlayStart.classList.toggle('visible', mode === 'start');
    overlayPause.classList.toggle('visible', mode === 'paused');
    overlayRisk.classList.toggle('visible', mode === 'risk');
    overlayGameOver.classList.toggle('visible', mode === 'gameover');
    overlayVictory.classList.toggle('visible', mode === 'victory');
    btnPause.textContent = mode === 'paused' ? 'Продолжить (P)' : 'Пауза (P)';
  }

  function showBanner(title, sub, color, duration) {
    state.bannerText = title;
    state.bannerSub = sub || '';
    state.bannerColor = color || '#fbbf24';
    state.bannerTimer = duration || 2.5;
  }

  function addShake(mag, duration) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function syncHUD() {
    updatePot();
    hudBank.textContent = state.casino.bank.toLocaleString('ru-RU');
    hudPot.textContent = state.mode === 'playing' || state.mode === 'paused'
      ? state.casino.bet + ' → ' + state.casino.pot
      : '0';
    hudMult.textContent = '×' + state.casino.multiplier.toFixed(2);
    hudSquad.textContent = state.squad.count + ' • 🛡️' + state.squad.shield;
    hudScore.textContent = Math.floor(state.score).toLocaleString('ru-RU');
    hudWave.textContent = state.bossActive
      ? 'Волна ' + state.wave + ' • БОСС'
      : (state.cursedWaveTimer > 0 ? 'Волна ' + state.wave + ' (×2 ☠️)' : 'Волна ' + state.wave) +
        (state.breaches > 0 ? ' • Прорыв ' + state.breaches + '/' + MAX_BREACHES : '');

    var weapon = WEAPONS[state.squad.weaponId];
    var weaponText = weapon.short;
    if (state.squad.doubleFireTimer > 0) weaponText += ' ×2';
    if (state.jammedTimer > 0) weaponText += ' [КЛИН!]';
    hudWeapon.textContent = weaponText;

    var pct = state.bossActive
      ? 100
      : clamp((state.waveTimer / state.waveDuration) * 100, 0, 100);
    hudWaveBar.style.width = pct.toFixed(1) + '%';

    var cashReady = canCashOut();
    btnCashout.disabled = !cashReady;
    btnCashout.classList.toggle('ready', cashReady);
    btnCashout.textContent = cashReady
      ? 'Куш (C): +' + getNetCashOut(state.casino.pot) + ' (-10%)'
      : 'Куш (C)';
  }

  // --- Мини-слот рулетка (Золотые врата) ---
  function startSlotSpin() {
    var cs = state.casino;
    cs.slotTargetReward = pickRandom(SLOT_REWARDS);
    cs.slotTimer = 1.65;
    cs.slotTickAccum = 0;
    cs.slotAwarded = false;

    slotPopup.classList.remove('hidden');
    for (var i = 0; i < 3; i++) {
      reelEls[i].classList.remove('locked');
    }
    slotResultText.textContent = 'КРУТИМ БАРАБАНЫ...';
    SoundEngine.playSlotTick();
  }

  function applySlotReward(reward) {
    var sq = state.squad;
    var cs = state.casino;

    if (reward.kind === 'dealerAmbush') {
      SoundEngine.playPenalty();
      addShake(0.35, 0.3);
      cs.multiplier = Math.max(MIN_MULTIPLIER, +(cs.multiplier * 0.75).toFixed(3));
      cs.bonusChips = Math.floor(cs.bonusChips * 0.75);
      spawnFloatingText3D(sq.x, 2.7, 0, 'ЗАСАДА ДИЛЕРА! -25% ПОТА!', '#ef4444', 1.3);
      for (var i = 0; i < 4; i++) {
        var rx = randRange(-ROAD_HALF_W + 0.8, ROAD_HALF_W - 0.8);
        state.zombies.push(createZombie3D('sprinter', rx, -24 - i * 1.6));
      }
      return;
    }

    SoundEngine.playJackpot();

    if (reward.kind === 'squad3') {
      sq.count = Math.min(24, sq.count + 3);
      rebuildSquadVisuals();
      spawnFloatingText3D(sq.x, 2.7, 0, '+3 БОЙЦА!', '#34d399', 1.35);
    } else if (reward.kind === 'superWeapon') {
      sq.weaponId = sq.weaponId === 'plasma' ? 'minigun' : 'plasma';
      rebuildSquadVisuals();
      spawnFloatingText3D(sq.x, 2.7, 0, WEAPONS[sq.weaponId].name, '#22d3ee', 1.3);
    } else if (reward.kind === 'invulnShield') {
      sq.shield = Math.min(8, sq.shield + 2);
      sq.invulnTimer = Math.max(sq.invulnTimer, 5.5);
      spawnFloatingText3D(sq.x, 2.7, 0, 'НЕУЯЗВИМЫЙ ЩИТ!', '#60a5fa', 1.3);
    } else if (reward.kind === 'chips12') {
      cs.bonusChips += 12;
      spawnFloatingText3D(sq.x, 2.7, 0, '+12 ФИШЕК В КУШ!', '#fde047', 1.35);
    } else if (reward.kind === 'mult135') {
      cs.multiplier = +(cs.multiplier * 1.35).toFixed(3);
      spawnFloatingText3D(sq.x, 2.7, 0, '×1.35 МНОЖИТЕЛЬ КУША!', '#fde047', 1.35);
    }
  }

  function updateSlotPopup(dt) {
    var cs = state.casino;
    if (cs.slotTimer <= 0) return;

    cs.slotTimer -= dt;
    var elapsed = 1.65 - cs.slotTimer;
    var icons = ['👥', '⚡', '🛡️', '🪙', '🔥', '💀'];

    if (elapsed < 0.95) {
      cs.slotTickAccum += dt;
      if (cs.slotTickAccum >= 0.085) {
        cs.slotTickAccum = 0;
        SoundEngine.playSlotTick();
        if (elapsed < 0.4) reelEls[0].textContent = pickRandom(icons);
        if (elapsed < 0.68) reelEls[1].textContent = pickRandom(icons);
        reelEls[2].textContent = pickRandom(icons);
      }
      if (elapsed >= 0.4 && !reelEls[0].classList.contains('locked')) {
        reelEls[0].textContent = cs.slotTargetReward.icon;
        reelEls[0].classList.add('locked');
      }
      if (elapsed >= 0.68 && !reelEls[1].classList.contains('locked')) {
        reelEls[1].textContent = cs.slotTargetReward.icon;
        reelEls[1].classList.add('locked');
      }
    } else if (!cs.slotAwarded) {
      cs.slotAwarded = true;
      reelEls[0].textContent = cs.slotTargetReward.icon;
      reelEls[1].textContent = cs.slotTargetReward.icon;
      reelEls[2].textContent = cs.slotTargetReward.icon;
      reelEls[0].classList.add('locked');
      reelEls[1].classList.add('locked');
      reelEls[2].classList.add('locked');
      slotResultText.textContent = cs.slotTargetReward.kind === 'dealerAmbush'
        ? 'ЛОДОЧКА НАКРЫЛАСЬ: ' + cs.slotTargetReward.label + '!'
        : 'ДЖЕКПОТ: ' + cs.slotTargetReward.label + '!';
      applySlotReward(cs.slotTargetReward);
    }

    if (cs.slotTimer <= 0) {
      slotPopup.classList.add('hidden');
    }
  }

  // --- Построение и синхронизация 3D-солдат ---
  function getFormationOffsets(count) {
    var visible = Math.min(count, MAX_VISIBLE_SOLDIERS);
    var offsets = [];
    var r1 = Math.min(visible, 4);
    var r2 = Math.max(0, Math.min(visible - 4, 4));
    var r3 = Math.max(0, Math.min(visible - 8, 4));
    var rows = [r1, r2, r3];

    for (var r = 0; r < rows.length; r++) {
      var n = rows[r];
      if (n <= 0) continue;
      var spacingX = 1.05;
      var startX = -((n - 1) * spacingX) / 2;
      var rowZ = r * 1.05 - (r2 > 0 ? 0.45 : 0);
      for (var c = 0; c < n; c++) {
        offsets.push({
          dx: startX + c * spacingX,
          dz: rowZ + (r % 2 === 1 ? 0.12 : 0),
          phase: r * 1.3 + c * 0.85
        });
      }
    }
    return offsets;
  }

  function getSquadHalfWidth(count) {
    var visible = Math.min(count, MAX_VISIBLE_SOLDIERS);
    var cols = Math.min(visible, 4);
    return Math.max(0.75, ((cols - 1) * 1.05) / 2 + 0.42);
  }

  function createWeaponMesh(weaponId) {
    var key = 'SMG_1';
    if (weaponId === 'rifle') key = 'AR_1';
    else if (weaponId === 'shotgun') key = 'Shotgun_1';
    else if (weaponId === 'plasma') key = 'PlasmaGun';
    else if (weaponId === 'minigun') key = 'Minigun';
    return assets.templates[key].clone();
  }

  function rebuildSquadVisuals() {
    var sq = state.squad;
    var targetVisible = Math.min(sq.count, MAX_VISIBLE_SOLDIERS);
    var offsets = getFormationOffsets(sq.count);

    while (sq.soldiers.length > targetVisible) {
      var removed = sq.soldiers.pop();
      scene.remove(removed.group);
    }

    while (sq.soldiers.length < targetVisible) {
      var idx = sq.soldiers.length;
      var group = new THREE.Group();
      var model = THREE.SkeletonUtils.clone(assets.templates.Soldier);
      group.add(model);

      var weaponMesh = createWeaponMesh(sq.weaponId);
      weaponMesh.position.set(0.24, 1.06, -0.32);
      group.add(weaponMesh);

      var mixer = new THREE.AnimationMixer(model);
      if (assets.clips.soldierRun) {
        var action = mixer.clipAction(assets.clips.soldierRun);
        action.timeScale = 1.15;
        action.time = (idx * 0.17) % assets.clips.soldierRun.duration;
        action.play();
      }

      scene.add(group);
      sq.soldiers.push({
        group: group,
        model: model,
        weaponMesh: weaponMesh,
        weaponId: sq.weaponId,
        mixer: mixer,
        offset: offsets[idx] || { dx: 0, dz: 0, phase: 0 }
      });
    }

    for (var i = 0; i < sq.soldiers.length; i++) {
      var s = sq.soldiers[i];
      s.offset = offsets[i];
      s.group.position.set(sq.x + s.offset.dx, 0, SQUAD_Z + s.offset.dz);
      if (s.weaponId !== sq.weaponId) {
        s.group.remove(s.weaponMesh);
        s.weaponMesh = createWeaponMesh(sq.weaponId);
        s.weaponMesh.position.set(0.24, 1.06, -0.32);
        s.group.add(s.weaponMesh);
        s.weaponId = sq.weaponId;
      }
    }
  }

  // --- Очистка динамических сущностей ---
  function clearDynamicEntities() {
    var i;
    for (i = 0; i < state.squad.soldiers.length; i++) scene.remove(state.squad.soldiers[i].group);
    state.squad.soldiers = [];

    for (i = 0; i < state.bullets.length; i++) scene.remove(state.bullets[i].mesh);
    state.bullets = [];

    for (i = 0; i < state.zombies.length; i++) scene.remove(state.zombies[i].group);
    state.zombies = [];

    if (state.boss) {
      scene.remove(state.boss.group);
      state.boss = null;
    }

    for (i = 0; i < state.gates.length; i++) disposeGate(state.gates[i]);
    state.gates = [];

    for (i = 0; i < state.pickups.length; i++) scene.remove(state.pickups[i].group);
    state.pickups = [];

    for (i = 0; i < state.mines.length; i++) scene.remove(state.mines[i].group);
    state.mines = [];

    for (i = 0; i < state.puddles.length; i++) scene.remove(state.puddles[i].group);
    state.puddles = [];

    for (i = 0; i < state.chips.length; i++) scene.remove(state.chips[i].group);
    state.chips = [];

    for (i = 0; i < state.particles.length; i++) scene.remove(state.particles[i].mesh);
    state.particles = [];

    for (i = 0; i < state.shockwaves.length; i++) scene.remove(state.shockwaves[i].mesh);
    state.shockwaves = [];

    for (i = 0; i < state.flashes.length; i++) scene.remove(state.flashes[i].mesh);
    state.flashes = [];

    state.texts = [];
    slotPopup.classList.add('hidden');
    state.casino.slotTimer = 0;
  }

  // --- Старт / Пауза / Эвакуация / Риск-игра / Финал ---
  function startNewGame() {
    if (!assets.ready) return;
    if (state.casino.bank < 10) {
      resetCasinoSession();
      return;
    }
    SoundEngine.init();
    var bet = resolveBetAmount();
    if (bet <= 0) return;

    state.casino.bank -= bet;
    saveBank();
    state.casino.bet = bet;
    state.casino.multiplier = BASE_MULTIPLIER;
    state.casino.bonusChips = 0;
    updatePot();

    clearDynamicEntities();

    state.mode = 'playing';
    state.score = 0;
    state.kills = 0;
    state.wave = 1;
    state.waveTimer = 0;
    state.waveDuration = 25;
    state.bossActive = false;
    state.bossSpawnedThisWave = false;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.gateCooldown = 2.2;
    state.enemyCooldown = 0.65;
    state.barrelCooldown = 3.5;
    state.mineCooldown = 4.2;
    state.jammedTimer = 0;
    state.cursedWaveTimer = 0;
    state.breaches = 0;

    state.squad = {
      x: 0,
      count: 2,
      shield: 1,
      weaponId: 'smg',
      fireRateMult: 1.0,
      damageMult: 1.0,
      doubleFireTimer: 0,
      invulnTimer: 0,
      fireAccumulator: 0,
      recoil: 0,
      soldiers: []
    };

    rebuildSquadVisuals();
    input.pointerActive = false;
    setOverlays('playing');
    SoundEngine.playChipPickup();
    showBanner('ВОЛНА 1 • СТАРТ ×0.40', 'Ставка ' + bet + '. Эвакуация (C): Волна 2+ И куш ≥ ×1.15 (комиссия 10%)', '#fde047', 3.2);
    syncHUD();
  }

  function pauseGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    input.left = false;
    input.right = false;
    input.pointerActive = false;
    pausePotVal.textContent = String(state.casino.pot);
    btnCashoutPause.classList.toggle('hidden', !canCashOut());
    setOverlays('paused');
  }

  function resumeGame() {
    if (state.mode !== 'paused') return;
    SoundEngine.init();
    state.mode = 'playing';
    lastTimestamp = performance.now();
    setOverlays('playing');
  }

  function openCashoutRisk() {
    if (!canCashOut()) return;
    SoundEngine.init();
    SoundEngine.playCashout();
    updatePot();
    var rawPot = state.casino.pot;
    var netPayout = getNetCashOut(rawPot);
    var rake = rawPot - netPayout;
    state.casino.pot = netPayout;

    state.mode = 'risk';
    input.left = false;
    input.right = false;
    input.pointerActive = false;
    state.casino.riskSpinning = false;

    riskPotVal.textContent = netPayout.toLocaleString('ru-RU') + ' фишек';
    riskMultVal.textContent = 'Собрано ' + rawPot + ' • Комиссия зала 10% (-' + rake + ') • ×' + state.casino.multiplier.toFixed(2);
    rouletteDisplay.textContent = 'КРАСНОЕ / ЧЁРНОЕ (42.5% ШАНС • ЗЕРО 15%)';
    rouletteDisplay.className = 'roulette-wheel';
    btnRiskRed.disabled = false;
    btnRiskBlack.disabled = false;
    btnBankPot.disabled = false;

    setOverlays('risk');
  }

  function runDoubleOrNothing(choice) {
    if (state.mode !== 'risk' || state.casino.riskSpinning || state.casino.pot <= 0) return;
    SoundEngine.init();
    state.casino.riskSpinning = true;
    btnRiskRed.disabled = true;
    btnRiskBlack.disabled = true;
    btnBankPot.disabled = true;

    var ticks = 0;
    var maxTicks = 13;
    var spinTimer = window.setInterval(function () {
      ticks += 1;
      SoundEngine.playSlotTick();
      var slotPhase = ticks % 3;
      if (slotPhase === 0) {
        rouletteDisplay.textContent = 'КРАСНОЕ...';
        rouletteDisplay.className = 'roulette-wheel is-red';
      } else if (slotPhase === 1) {
        rouletteDisplay.textContent = 'ЧЁРНОЕ...';
        rouletteDisplay.className = 'roulette-wheel is-black';
      } else {
        rouletteDisplay.textContent = 'ЗЕРО (0)...';
        rouletteDisplay.className = 'roulette-wheel is-zero';
      }

      if (ticks >= maxTicks) {
        window.clearInterval(spinTimer);
        var r = Math.random();
        // Жёсткий перевес казино: 42.5% Красное, 42.5% Чёрное, 15% Зеро (0 — зелёное)
        var result = r < 0.425 ? 'red' : (r < 0.85 ? 'black' : 'zero');
        var won = result === choice;

        if (result === 'red') {
          rouletteDisplay.className = 'roulette-wheel is-red';
        } else if (result === 'black') {
          rouletteDisplay.className = 'roulette-wheel is-black';
        } else {
          rouletteDisplay.className = 'roulette-wheel is-zero';
        }

        if (won) {
          state.casino.pot *= 2;
          SoundEngine.playJackpot();
          rouletteDisplay.textContent = (result === 'red' ? 'КРАСНОЕ! ' : 'ЧЁРНОЕ! ') + 'ПОБЕДА ×2!';
          riskPotVal.textContent = state.casino.pot.toLocaleString('ru-RU') + ' фишек';
          state.casino.riskSpinning = false;
          btnRiskRed.disabled = false;
          btnRiskBlack.disabled = false;
          btnBankPot.disabled = false;
        } else {
          state.casino.pot = 0;
          SoundEngine.playPenalty();
          rouletteDisplay.textContent = result === 'zero'
            ? 'ЗЕРО (0)! КАЗИНО ЗАБРАЛО КУШ!'
            : (result === 'red' ? 'КРАСНОЕ! ' : 'ЧЁРНОЕ! ') + 'КАЗИНО ЗАБРАЛО КУШ!';
          riskPotVal.textContent = '0 фишек';
          window.setTimeout(function () {
            finishCashout(0, true);
          }, 950);
        }
      }
    }, 85);
  }

  function finishCashout(collectedPot, lostInRisk) {
    state.mode = 'gameover';
    var net = collectedPot - state.casino.bet;
    if (collectedPot > 0) {
      state.casino.bank += collectedPot;
      saveBank();
      SoundEngine.playJackpot();
    }

    var finalScore = Math.floor(state.score);
    var isNewRecord = finalScore > state.bestScore;
    if (isNewRecord) {
      state.bestScore = finalScore;
      storageSet(STORAGE_BEST_KEY, finalScore);
    }

    if (state.casino.bank >= TARGET_BANK && !state.casino.vipMode) {
      state.mode = 'victory';
      victoryBankVal.textContent = state.casino.bank.toLocaleString('ru-RU') + ' фишек';
      victoryStatsVal.textContent = 'Рекорд очков: ' + state.bestScore.toLocaleString('ru-RU');
      syncBetUI();
      syncHUD();
      setOverlays('victory');
      return;
    }

    var isBankrupt = state.casino.bank < 10;
    gameOverTitle.textContent = isBankrupt
      ? 'БАНКРОТСТВО'
      : (lostInRisk ? 'КУШ СГОРЕЛ В РУЛЕТКЕ!' : 'ЭВАКУАЦИЯ ЗАВЕРШЕНА!');
    gameOverReason.textContent = isBankrupt
      ? 'Фишки закончились — вы проиграли казино.'
      : (lostInRisk
        ? 'Вы рискнули кушем на красное/чёрное и проиграли.'
        : 'В банк зачислено +' + collectedPot + ' фишек (ставка ' + state.casino.bet + ').');
    finalChipsDelta.textContent = (net >= 0 ? '+' : '') + net + ' фишек';
    finalBestEl.textContent = state.bestScore.toLocaleString('ru-RU');
    finalWaveEl.textContent = String(state.wave);
    finalKillsEl.textContent = String(state.kills);
    newRecordBadge.classList.toggle('hidden', !isNewRecord);

    syncBetUI();
    syncHUD();
    setOverlays('gameover');
  }

  function triggerGameOver(reason) {
    state.mode = 'gameover';
    input.left = false;
    input.right = false;
    input.pointerActive = false;

    var finalScore = Math.floor(state.score);
    var isNewRecord = finalScore > state.bestScore;
    if (isNewRecord) {
      state.bestScore = finalScore;
      storageSet(STORAGE_BEST_KEY, finalScore);
    }

    gameOverTitle.textContent = state.casino.bank < 10 ? 'БАНКРОТСТВО' : 'ОТРЯД ПОГИБ';
    gameOverReason.textContent = state.casino.bank < 10
      ? 'Фишки закончились — вы проиграли казино.'
      : (reason || 'Ставка и несобранный куш сгорели на трассе.');
    finalChipsDelta.textContent = '-' + state.casino.bet + ' фишек';
    finalBestEl.textContent = state.bestScore.toLocaleString('ru-RU');
    finalWaveEl.textContent = String(state.wave);
    finalKillsEl.textContent = String(state.kills);
    newRecordBadge.classList.toggle('hidden', !isNewRecord);

    syncBetUI();
    syncHUD();
    setOverlays('gameover');
    SoundEngine.playExplosion();
  }

  btnStart.addEventListener('click', startNewGame);
  btnRestart.addEventListener('click', startNewGame);
  btnRestartPause.addEventListener('click', function () {
    triggerGameOver('Отряд сдался. Ставка осталась у дилера.');
  });
  btnResume.addEventListener('click', resumeGame);
  btnCashout.addEventListener('click', openCashoutRisk);
  btnCashoutPause.addEventListener('click', openCashoutRisk);
  btnRiskRed.addEventListener('click', function () { runDoubleOrNothing('red'); });
  btnRiskBlack.addEventListener('click', function () { runDoubleOrNothing('black'); });
  btnBankPot.addEventListener('click', function () { finishCashout(state.casino.pot, false); });
  btnPause.addEventListener('click', function () {
    if (state.mode === 'playing') pauseGame();
    else if (state.mode === 'paused') resumeGame();
  });
  btnMute.addEventListener('click', function () {
    updateMuteButton(SoundEngine.toggleMute());
  });
  btnVictoryVip.addEventListener('click', function () {
    state.casino.vipMode = true;
    storageSet(STORAGE_VIP_KEY, '1');
    state.mode = 'start';
    setOverlays('start');
    syncBetUI();
    syncHUD();
  });
  btnVictoryReset.addEventListener('click', resetCasinoSession);

  // --- 3D-эффекты и всплывающий текст ---
  function spawnParticles3D(x, y, z, colorHex, count, speedMin, speedMax, lifeMax) {
    var mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (var i = 0; i < count; i++) {
      if (state.particles.length >= 130) {
        var old = state.particles.shift();
        scene.remove(old.mesh);
      }
      var mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(randRange(0.55, 1.35));
      scene.add(mesh);

      var angle = Math.random() * Math.PI * 2;
      var spd = randRange(speedMin, speedMax);
      state.particles.push({
        mesh: mesh,
        vx: Math.cos(angle) * spd,
        vy: randRange(1.8, 6.2),
        vz: Math.sin(angle) * spd,
        life: randRange(lifeMax * 0.45, lifeMax),
        maxLife: lifeMax
      });
    }
  }

  function spawnShockwave3D(x, y, z, colorHex, maxRadius) {
    var mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    var mesh = new THREE.Mesh(shockGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.4);
    scene.add(mesh);
    state.shockwaves.push({
      mesh: mesh,
      maxRadius: maxRadius,
      life: 0.34,
      maxLife: 0.34
    });
  }

  function spawnFloatingText3D(x, y, z, text, color, scale) {
    if (state.texts.length >= 34) state.texts.shift();
    state.texts.push({
      x: x,
      y: y,
      z: z,
      text: text,
      color: color || '#ffffff',
      scale: scale || 1,
      life: 0.88,
      maxLife: 0.88
    });
  }

  // --- Золотые фишки казино на трассе ---
  function spawnCasinoChips(x, z, count, valuePerChip) {
    for (var i = 0; i < count; i++) {
      var group = new THREE.Group();
      var bodyMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.65,
        roughness: 0.25
      });
      var disk = new THREE.Mesh(chipDiskGeo, bodyMat);
      disk.rotation.x = Math.PI / 2;
      group.add(disk);

      var rim = new THREE.Mesh(chipRimGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      group.add(rim);

      var cx = clamp(x + (count > 1 ? randRange(-1.1, 1.1) : 0), -ROAD_HALF_W + 0.6, ROAD_HALF_W - 0.6);
      var cz = z + (count > 1 ? randRange(-0.9, 0.9) : 0);
      group.position.set(cx, 0.65, cz);
      if ((valuePerChip || 5) >= 15) {
        group.scale.setScalar(1.32);
      }
      scene.add(group);

      state.chips.push({
        group: group,
        x: cx,
        z: cz,
        value: valuePerChip || 5,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  // --- Светящиеся кислотные лужи на полосах ---
  function spawnAcidPuddle(x, z) {
    var group = new THREE.Group();
    var fill = new THREE.Mesh(
      puddleGeo,
      new THREE.MeshBasicMaterial({ color: 0x84cc16, transparent: true, opacity: 0.44, depthWrite: false })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.025;
    group.add(fill);

    var ring = new THREE.Mesh(
      puddleRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xd9f99d, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.032;
    group.add(ring);

    group.position.set(x, 0, z);
    scene.add(group);

    state.puddles.push({
      group: group,
      fill: fill,
      ring: ring,
      x: x,
      z: z,
      radius: 1.65,
      life: 7.5,
      maxLife: 7.5
    });
  }

  // --- Шипованные мины / дорожные заграждения ---
  function spawnHazardMine(zOffset) {
    var x = randRange(-ROAD_HALF_W + 0.85, ROAD_HALF_W - 0.85);
    var spawnZ = SPAWN_Z - (zOffset || 0);
    var group = new THREE.Group();

    var bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    var body = new THREE.Mesh(mineBodyGeo, bodyMat);
    body.position.y = 0.14;
    body.castShadow = true;
    group.add(body);

    var spikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
    for (var i = 0; i < 6; i++) {
      var ang = (i / 6) * Math.PI * 2;
      var spike = new THREE.Mesh(mineSpikeGeo, spikeMat);
      spike.position.set(Math.cos(ang) * 0.44, 0.32, Math.sin(ang) * 0.44);
      spike.rotation.z = -Math.cos(ang) * 0.45;
      spike.rotation.x = Math.sin(ang) * 0.45;
      group.add(spike);
    }

    var beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    beacon.position.y = 0.36;
    group.add(beacon);

    var warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.88, 18),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.025;
    group.add(warnRing);

    group.position.set(x, 0, spawnZ);
    scene.add(group);

    var hp = 26 + state.wave * 6;
    state.mines.push({
      group: group,
      beacon: beacon,
      x: x,
      z: spawnZ,
      radius: 0.76,
      hp: hp,
      maxHp: hp
    });
  }

  // --- 3D Голографические врата (плюсы, слот-рулетка, проклятые ловушки дилера) ---
  function getGateLabel(gate) {
    if (gate.kind === 'slot') return '🎰 СЛОТ-РУЛЕТКА';
    if (gate.kind === 'squad') return (gate.value > 0 ? '+' + gate.value : String(gate.value)) + ' БОЙЦА';
    if (gate.kind === 'weapon') {
      var wp = WEAPONS[gate.weaponId];
      return gate.lockedHits > 0 ? wp.short.toUpperCase() + ' [' + gate.lockedHits + ']' : wp.short.toUpperCase();
    }
    if (gate.kind === 'doubleFire') return '×2 ОГОНЬ';
    if (gate.kind === 'fireRate') return (gate.value > 0 ? '+' + gate.value : String(gate.value)) + '% ТЕМП';
    if (gate.kind === 'damage') return '+' + gate.value + '% УРОН';
    if (gate.kind === 'shield') return '+' + gate.value + ' ЩИТ';
    if (gate.kind === 'tax') return gate.flipped ? '+25% КУША' : 'НАЛОГ -50% ПОТА';
    if (gate.kind === 'jam') return gate.flipped ? '+25% ТЕМП' : 'ЗАКЛИНИЛО -45% (7с)';
    if (gate.kind === 'curseWave') return gate.flipped ? '×2 ОГОНЬ!' : 'ДВОЙНАЯ ОРДА ☠️';
    return 'БОНУС';
  }

  function isGatePositive(gate) {
    if (gate.kind === 'slot') return true;
    if (gate.kind === 'weapon') return gate.lockedHits <= 0;
    if (gate.kind === 'squad' || gate.kind === 'fireRate') return gate.value > 0;
    if (gate.kind === 'tax' || gate.kind === 'jam' || gate.kind === 'curseWave') return Boolean(gate.flipped);
    return true;
  }

  function getGateTheme(gate) {
    if (gate.kind === 'slot') return { hex: '#fde047', num: 0xfacc15 };
    var positive = isGatePositive(gate);
    if (!positive) return { hex: '#ef4444', num: 0xef4444 };
    if (gate.kind === 'weapon') return { hex: '#22d3ee', num: 0x22d3ee };
    if (gate.kind === 'doubleFire') return { hex: '#fbbf24', num: 0xfbbf24 };
    if (gate.kind === 'shield') return { hex: '#3b82f6', num: 0x3b82f6 };
    return { hex: '#10b981', num: 0x10b981 };
  }

  function redrawGateTexture(gate) {
    var c = gate.signCanvas;
    var gctx = gate.signCtx;
    var w = c.width;
    var h = c.height;
    var theme = getGateTheme(gate);
    var positive = isGatePositive(gate);

    gctx.clearRect(0, 0, w, h);
    gctx.fillStyle = gate.kind === 'slot' ? 'rgba(34, 22, 6, 0.94)' : 'rgba(10, 15, 24, 0.92)';
    gctx.fillRect(6, 6, w - 12, h - 12);

    gctx.strokeStyle = gate.flashTimer > 0 ? '#ffffff' : theme.hex;
    gctx.lineWidth = 8;
    gctx.strokeRect(6, 6, w - 12, h - 12);

    gctx.fillStyle = gate.kind === 'slot' ? '#fde047' : '#f8fafc';
    gctx.font = '900 44px "Segoe UI", Arial, sans-serif';
    gctx.textAlign = 'center';
    gctx.textBaseline = 'middle';
    gctx.fillText(getGateLabel(gate), w / 2, gate.shootable ? h * 0.40 : h * 0.48);

    if (gate.kind === 'slot') {
      gctx.fillStyle = '#fef08a';
      gctx.font = '800 22px "Segoe UI", Arial, sans-serif';
      gctx.fillText('КРУТИ БАРАБАНЫ БОНУСОВ!', w / 2, h * 0.76);
    } else if (gate.shootable) {
      var progress = 0;
      if (gate.kind === 'weapon' && gate.maxLockedHits > 0) {
        progress = 1 - gate.lockedHits / gate.maxLockedHits;
      } else if ((gate.kind === 'tax' || gate.kind === 'jam' || gate.kind === 'curseWave') && !gate.flipped) {
        progress = gate.hitsTaken / gate.flipHitsNeeded;
      } else {
        progress = gate.hitsTaken / gate.hitsPerStep;
      }

      if (!positive) {
        gctx.fillStyle = '#fde047';
        gctx.font = '800 22px "Segoe UI", Arial, sans-serif';
        gctx.fillText('СТРЕЛЯЙ! ПЕРЕВЕРНИ МИНУС', w / 2, h * 0.71);
      }

      gctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      gctx.fillRect(42, h - 30, w - 84, 15);
      gctx.fillStyle = positive ? '#34d399' : '#fbbf24';
      gctx.fillRect(42, h - 30, (w - 84) * clamp(progress, 0, 1), 15);
    }

    gate.signTexture.needsUpdate = true;
    gate.fieldMat.color.setHex(theme.num);
    gate.beaconMat.color.setHex(theme.num);
  }

  function buildGate3D(side, cfg) {
    var centerX = side === 'left' ? -2.55 : 2.55;
    var width = 4.6;
    var group = new THREE.Group();
    group.position.set(centerX, 0, SPAWN_Z);

    var pylonMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.55 });
    var beaconMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    var pylonGeo = new THREE.BoxGeometry(0.28, 3.0, 0.28);
    var beaconGeo = new THREE.BoxGeometry(0.36, 0.28, 0.36);

    for (var s = -1; s <= 1; s += 2) {
      var pylon = new THREE.Mesh(pylonGeo, pylonMat);
      pylon.position.set(s * (width / 2 - 0.14), 1.5, 0);
      pylon.castShadow = true;
      group.add(pylon);

      var beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(s * (width / 2 - 0.14), 3.08, 0);
      group.add(beacon);
    }

    var fieldMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var field = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.35, 2.5), fieldMat);
    field.position.set(0, 1.25, 0);
    group.add(field);

    var signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 192;
    var signCtx = signCanvas.getContext('2d');
    var signTexture = new THREE.CanvasTexture(signCanvas);
    signTexture.encoding = THREE.sRGBEncoding;

    var signMat = new THREE.MeshBasicMaterial({
      map: signTexture,
      transparent: true,
      side: THREE.DoubleSide
    });
    var signMesh = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.2, 1.48), signMat);
    signMesh.position.set(0, 2.48, 0.08);
    group.add(signMesh);

    scene.add(group);

    var gate = {
      group: group,
      x: centerX,
      z: SPAWN_Z,
      halfW: width / 2,
      kind: cfg.kind,
      value: cfg.value || 0,
      weaponId: cfg.weaponId || null,
      lockedHits: cfg.lockedHits || 0,
      maxLockedHits: cfg.lockedHits || 0,
      hitsTaken: 0,
      hitsPerStep: cfg.hitsPerStep || 3,
      flipHitsNeeded: cfg.flipHitsNeeded || 5,
      flipped: Boolean(cfg.flipped),
      shootable: Boolean(cfg.shootable),
      triggered: false,
      flashTimer: 0,
      signCanvas: signCanvas,
      signCtx: signCtx,
      signTexture: signTexture,
      signMat: signMat,
      fieldMat: fieldMat,
      beaconMat: beaconMat
    };

    redrawGateTexture(gate);
    return gate;
  }

  function disposeGate(gate) {
    scene.remove(gate.group);
    gate.signTexture.dispose();
    gate.signMat.dispose();
    gate.fieldMat.dispose();
    gate.beaconMat.dispose();
  }

  function spawnGatePair() {
    var w = state.wave;
    var pairRoll = Math.random();
    var leftCfg;
    var rightCfg;

    if (pairRoll < 0.26) {
      // Золотые врата СЛОТ-РУЛЕТКА против проклятых врат дилера!
      leftCfg = { kind: 'slot', shootable: false };
      var trapKind = pickRandom(['tax', 'jam', 'curseWave', 'squad']);
      rightCfg = trapKind === 'squad'
        ? { kind: 'squad', value: -3, shootable: true, hitsPerStep: 4 + Math.floor(w * 0.4) }
        : { kind: trapKind, shootable: true, flipHitsNeeded: 5 + Math.floor(w * 0.6), flipped: false };
    } else if (pairRoll < 0.62) {
      // Проклятые красные врата vs базовый плюс
      var negKind = pickRandom(['tax', 'jam', 'curseWave', 'squad']);
      leftCfg = negKind === 'squad'
        ? { kind: 'squad', value: -3, shootable: true, hitsPerStep: 4 + Math.floor(w * 0.4) }
        : { kind: negKind, shootable: true, flipHitsNeeded: 5 + Math.floor(w * 0.6), flipped: false };
      rightCfg = {
        kind: 'squad',
        value: randInt(1, 2),
        shootable: true,
        hitsPerStep: 4 + Math.floor(w * 0.35)
      };
    } else {
      // Оружейные / статовые врата
      var weaponPool = ['rifle', 'shotgun', 'plasma', 'minigun'].filter(function (id) {
        return id !== state.squad.weaponId;
      });
      var chosen = pickRandom(weaponPool);
      var locked = Math.random() < 0.58;
      leftCfg = {
        kind: 'weapon',
        weaponId: chosen,
        lockedHits: locked ? 4 + Math.floor(w * 0.55) : 0,
        shootable: locked
      };
      rightCfg = pickRandom([
        { kind: 'doubleFire', value: 12, shootable: false },
        { kind: 'shield', value: 2, shootable: false },
        { kind: 'damage', value: 20, shootable: false }
      ]);
    }

    if (Math.random() < 0.5) {
      var tmp = leftCfg;
      leftCfg = rightCfg;
      rightCfg = tmp;
    }

    state.gates.push(buildGate3D('left', leftCfg));
    state.gates.push(buildGate3D('right', rightCfg));
  }

  function applyGateEffect(gate) {
    var sq = state.squad;
    var cs = state.casino;
    var gx = gate.x;
    var positive = isGatePositive(gate);

    if (gate.kind === 'slot') {
      startSlotSpin();
      state.score += 100;
      return;
    }

    SoundEngine.playGatePass(positive);

    if (gate.kind === 'squad') {
      if (gate.value > 0) {
        sq.count = Math.min(24, sq.count + gate.value);
        rebuildSquadVisuals();
        spawnFloatingText3D(gx, 2.5, 0, '+' + gate.value + ' БОЙЦА!', '#34d399', 1.3);
        spawnParticles3D(gx, 1.1, 0, 0x34d399, 14, 2, 7, 0.55);
      } else if (gate.value < 0) {
        sq.count -= Math.abs(gate.value);
        addShake(0.3, 0.25);
        spawnFloatingText3D(gx, 2.5, 0, gate.value + ' БОЙЦА!', '#f87171', 1.3);
        spawnParticles3D(gx, 1.1, 0, 0xef4444, 14, 2, 7, 0.55);
        if (sq.count <= 0) {
          sq.count = 0;
          rebuildSquadVisuals();
          triggerGameOver('Отряд расформирован на проклятых вратах дилера.');
          return;
        }
        rebuildSquadVisuals();
      }
    } else if (gate.kind === 'weapon') {
      if (gate.lockedHits > 0) {
        spawnFloatingText3D(gx, 2.5, 0, 'ЗАБЛОКИРОВАНО!', '#fbbf24', 1.15);
      } else {
        sq.weaponId = gate.weaponId;
        rebuildSquadVisuals();
        spawnFloatingText3D(gx, 2.6, 0, WEAPONS[gate.weaponId].name, '#22d3ee', 1.25);
        spawnParticles3D(gx, 1.2, 0, 0x22d3ee, 16, 2, 8, 0.6);
      }
    } else if (gate.kind === 'doubleFire') {
      sq.doubleFireTimer = Math.max(sq.doubleFireTimer, 12);
      spawnFloatingText3D(gx, 2.6, 0, '×2 ОГОНЬ (12с)!', '#fde047', 1.3);
    } else if (gate.kind === 'fireRate') {
      sq.fireRateMult = clamp(sq.fireRateMult + gate.value / 100, 0.55, 2.6);
      var sign = gate.value >= 0 ? '+' : '';
      spawnFloatingText3D(gx, 2.5, 0, sign + gate.value + '% ТЕМП', positive ? '#38bdf8' : '#f87171', 1.2);
    } else if (gate.kind === 'damage') {
      sq.damageMult = clamp(sq.damageMult + gate.value / 100, 1.0, 3.6);
      spawnFloatingText3D(gx, 2.5, 0, '+' + gate.value + '% УРОН', '#fbbf24', 1.2);
    } else if (gate.kind === 'shield') {
      sq.shield = Math.min(8, sq.shield + gate.value);
      spawnFloatingText3D(gx, 2.5, 0, '+' + gate.value + ' ЩИТ', '#60a5fa', 1.25);
    } else if (gate.kind === 'tax') {
      if (gate.flipped) {
        cs.multiplier = +(cs.multiplier * 1.25).toFixed(3);
        spawnFloatingText3D(gx, 2.6, 0, '+25% КУША!', '#34d399', 1.3);
      } else {
        cs.multiplier = Math.max(MIN_MULTIPLIER, +(cs.multiplier * 0.50 - 0.20).toFixed(3));
        cs.bonusChips = Math.floor(cs.bonusChips * 0.50);
        addShake(0.32, 0.28);
        spawnFloatingText3D(gx, 2.6, 0, 'НАЛОГ -50% ПОТА!', '#ef4444', 1.3);
      }
    } else if (gate.kind === 'jam') {
      if (gate.flipped) {
        sq.fireRateMult = clamp(sq.fireRateMult + 0.25, 0.55, 2.8);
        spawnFloatingText3D(gx, 2.6, 0, '+25% ТЕМП ОГНЯ!', '#34d399', 1.25);
      } else {
        state.jammedTimer = 7.0;
        addShake(0.25, 0.22);
        spawnFloatingText3D(gx, 2.6, 0, 'ЗАКЛИНИЛО -45% (7с)!', '#ef4444', 1.3);
      }
    } else if (gate.kind === 'curseWave') {
      if (gate.flipped) {
        sq.doubleFireTimer = Math.max(sq.doubleFireTimer, 12);
        spawnFloatingText3D(gx, 2.6, 0, '×2 ОГОНЬ (12с)!', '#fde047', 1.3);
      } else {
        state.cursedWaveTimer = 9.0;
        addShake(0.3, 0.25);
        spawnFloatingText3D(gx, 2.6, 0, 'ДВОЙНАЯ ОРДА!', '#ef4444', 1.3);
      }
    }

    state.score += positive ? 70 : 0;
  }

  // --- Интерактивные объекты: баллоны, ящики, аптечки ---
  function spawnPickupOrBarrel() {
    var roll = Math.random();
    var kind = roll < 0.52 ? 'fuel' : roll < 0.80 ? 'crate' : 'medkit';
    var templateKey = kind === 'fuel' ? 'PropaneTank' : kind === 'crate' ? 'Crate' : 'FirstAidKit';

    var group = new THREE.Group();
    var model = assets.templates[templateKey].clone();
    group.add(model);

    var ringColor = kind === 'fuel' ? 0xef4444 : kind === 'crate' ? 0xf59e0b : 0x3b82f6;
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 20),
      new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);

    var x = randRange(-ROAD_HALF_W + 0.85, ROAD_HALF_W - 0.85);
    group.position.set(x, 0, SPAWN_Z);
    scene.add(group);

    var hp = kind === 'fuel' ? 28 + state.wave * 5 : 34 + state.wave * 6;
    state.pickups.push({
      group: group,
      model: model,
      kind: kind,
      x: x,
      z: SPAWN_Z,
      radius: 0.68,
      hp: hp,
      maxHp: hp
    });
  }

  function triggerPickupEffect(item) {
    if (item.kind === 'fuel') {
      SoundEngine.playExplosion();
      addShake(0.42, 0.32);
      var blastR = 3.8;
      var dmg = 125 + state.wave * 24;

      spawnShockwave3D(item.x, 0.8, item.z, 0xf97316, blastR);
      spawnParticles3D(item.x, 0.9, item.z, 0xf97316, 22, 3, 11, 0.65);
      spawnParticles3D(item.x, 1.1, item.z, 0xfde047, 12, 2, 7, 0.45);
      spawnFloatingText3D(item.x, 2.0, item.z, 'БУМ!', '#fb923c', 1.35);

      var zTargets = [];
      for (var i = 0; i < state.zombies.length; i++) {
        var zm = state.zombies[i];
        if (Math.hypot(zm.x - item.x, zm.z - item.z) <= blastR + zm.radius) {
          zTargets.push(zm);
        }
      }
      for (var t = 0; t < zTargets.length; t++) {
        damageZombieObj(zTargets[t], dmg, true);
      }

      if (state.boss && Math.hypot(state.boss.x - item.x, state.boss.z - item.z) <= blastR + state.boss.radius) {
        damageBoss(dmg * 0.85, item.x, 1.4, item.z);
      }

      for (var j = 0; j < state.pickups.length; j++) {
        var other = state.pickups[j];
        if (other !== item && other.hp > 0 && other.kind === 'fuel') {
          if (Math.hypot(other.x - item.x, other.z - item.z) <= blastR) {
            other.hp = 0;
          }
        }
      }
    } else if (item.kind === 'crate') {
      SoundEngine.playGatePass(true);
      spawnParticles3D(item.x, 0.9, item.z, 0xfbbf24, 16, 2, 7, 0.55);
      state.squad.count = Math.min(24, state.squad.count + 1);
      rebuildSquadVisuals();
      state.score += 130;
      spawnCasinoChips(item.x, item.z, 1, 6);
      spawnFloatingText3D(item.x, 2.0, item.z, '+1 БОЕЦ +6 ФИШЕК!', '#34d399', 1.25);
    } else {
      SoundEngine.playGatePass(true);
      spawnParticles3D(item.x, 0.9, item.z, 0x60a5fa, 16, 2, 7, 0.55);
      state.squad.shield = Math.min(8, state.squad.shield + 1);
      state.score += 100;
      spawnFloatingText3D(item.x, 2.0, item.z, '+1 ЩИТ!', '#60a5fa', 1.25);
    }
  }

  // --- Зомби и Боссы (реалистичные модели + анимации) ---
  function createZombie3D(type, x, z) {
    var w = state.wave;
    var scaleHp = 1 + (w - 1) * 0.42;
    var template;
    var clip = null;
    var cfg;

    if (type === 'sprinter') {
      template = assets.templates.ZombieSprinter;
      clip = assets.clips.sprinterRun;
      cfg = {
        radius: 0.58, height: 1.80, hp: Math.round(28 * scaleHp),
        speed: WORLD_SPEED + 4.3 + Math.min(3.0, w * 0.35), score: 34, multGain: 0.004, timeScale: 1.45
      };
    } else if (type === 'hound') {
      template = assets.templates.Hellhound;
      clip = null;
      cfg = {
        radius: 0.56, height: 0.96, hp: Math.round(32 * scaleHp),
        speed: WORLD_SPEED + 5.2 + Math.min(3.2, w * 0.38), score: 44, multGain: 0.005, timeScale: 1.0
      };
    } else if (type === 'bruiser') {
      template = assets.templates.Brute;
      clip = null;
      cfg = {
        radius: 0.92, height: 2.35, hp: Math.round(135 * scaleHp),
        speed: WORLD_SPEED + 1.1 + Math.min(1.8, w * 0.20), score: 90, multGain: 0.015, timeScale: 1.0
      };
    } else if (type === 'toxic') {
      template = assets.templates.ZombieToxic;
      clip = assets.clips.toxicRun;
      cfg = {
        radius: 0.65, height: 1.84, hp: Math.round(56 * scaleHp),
        speed: WORLD_SPEED + 2.1 + Math.min(2.0, w * 0.24), score: 58, multGain: 0.006, timeScale: 1.3
      };
    } else {
      template = assets.templates.ZombieWalker;
      clip = assets.clips.walkerWalk;
      cfg = {
        radius: 0.6, height: 1.76, hp: Math.round(42 * scaleHp),
        speed: WORLD_SPEED + 1.9 + Math.min(2.0, w * 0.24), score: 26, multGain: 0.004, timeScale: 1.4
      };
    }

    var group = new THREE.Group();
    var model = THREE.SkeletonUtils.clone(template);
    if (type === 'bruiser') {
      model.scale.setScalar(0.70);
    }
    group.add(model);

    if (type === 'toxic') {
      var aura = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.72, 16),
        new THREE.MeshBasicMaterial({ color: 0xa3e635, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.03;
      group.add(aura);
    }

    group.position.set(x, 0, z);
    scene.add(group);

    var mixer = null;
    if (clip) {
      mixer = new THREE.AnimationMixer(model);
      var act = mixer.clipAction(clip);
      act.timeScale = cfg.timeScale;
      act.time = Math.random() * clip.duration;
      act.play();
    }

    return {
      group: group,
      model: model,
      mixer: mixer,
      animPhase: Math.random() * Math.PI * 2,
      legL: model.getObjectByName('LegL'),
      legR: model.getObjectByName('LegR'),
      armL: model.getObjectByName('ArmL'),
      armR: model.getObjectByName('ArmR'),
      type: type,
      x: x,
      z: z,
      radius: cfg.radius,
      height: cfg.height,
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed,
      score: cfg.score,
      multGain: cfg.multGain,
      flash: 0
    };
  }

  function spawnZombieGroup() {
    var w = state.wave;
    var count = randInt(2, Math.min(6, 2 + Math.floor(w * 0.85)));
    if (state.cursedWaveTimer > 0) count *= 2;
    if (state.bossActive) count = state.cursedWaveTimer > 0 ? 3 : 2;

    for (var i = 0; i < count; i++) {
      var roll = Math.random();
      var type = 'walker';
      if (roll < 0.24) type = 'sprinter';
      else if (w >= 2 && roll < 0.36) type = 'hound';
      else if (roll < 0.52) type = 'toxic';
      else if ((w >= 2 || state.waveTimer > 12) && roll < 0.68) type = 'bruiser';

      var x = randRange(-ROAD_HALF_W + 0.75, ROAD_HALF_W - 0.75);
      var z = SPAWN_Z - i * randRange(0.95, 2.0);
      state.zombies.push(createZombie3D(type, x, z));
    }
  }

  function spawnWaveBoss() {
    var w = state.wave;
    var hp = Math.round(740 + (w - 1) * 520);
    var name = BOSS_NAMES[(w - 1) % BOSS_NAMES.length];

    var group = new THREE.Group();
    var bossTemplate = w >= 2 ? assets.templates.Panzer : assets.templates.Brute;
    var model = THREE.SkeletonUtils.clone(bossTemplate);
    group.add(model);

    var bossRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.85, 28),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    bossRing.rotation.x = -Math.PI / 2;
    bossRing.position.y = 0.04;
    group.add(bossRing);

    group.position.set(0, 0, SPAWN_Z - 6);
    scene.add(group);

    state.bossActive = true;
    state.bossSpawnedThisWave = true;
    state.boss = {
      name: name,
      group: group,
      model: model,
      animPhase: 0,
      legL: model.getObjectByName('LegL'),
      legR: model.getObjectByName('LegR'),
      armL: model.getObjectByName('ArmL'),
      armR: model.getObjectByName('ArmR'),
      x: 0,
      z: SPAWN_Z - 6,
      radius: 1.55,
      height: w >= 2 ? 3.65 : 3.35,
      hp: hp,
      maxHp: hp,
      speed: WORLD_SPEED + 0.7 + Math.min(1.2, w * 0.14),
      summonTimer: 3.0,
      flash: 0
    };

    SoundEngine.playBossAlert();
    addShake(0.32, 0.42);
    showBanner('ВНИМАНИЕ: БОСС!', name, '#ef4444', 2.9);
  }

  function damageZombieObj(zom, dmg, isExplosion) {
    if (!zom || zom.hp <= 0) return;
    zom.hp -= dmg;
    zom.flash = 0.07;

    if (!isExplosion) SoundEngine.playHit();

    if (zom.hp <= 0) {
      var idx = state.zombies.indexOf(zom);
      if (idx !== -1) state.zombies.splice(idx, 1);
      scene.remove(zom.group);

      state.kills += 1;
      state.score += zom.score;
      state.casino.multiplier = +(state.casino.multiplier + zom.multGain).toFixed(3);
      SoundEngine.playKill();
      spawnParticles3D(zom.x, 1.0, zom.z, zom.type === 'toxic' ? 0xa3e635 : 0x84cc16, 10, 2, 6, 0.45);

      if (zom.type === 'toxic') {
        var blastR = 2.9;
        var blastDmg = 48 + state.wave * 10;
        spawnShockwave3D(zom.x, 0.8, zom.z, 0x84cc16, blastR);
        spawnParticles3D(zom.x, 0.9, zom.z, 0xa3e635, 16, 2.5, 8, 0.55);
        spawnAcidPuddle(zom.x, zom.z);
        spawnFloatingText3D(zom.x, 2.1, zom.z, 'ЛУЖА КИСЛОТЫ!', '#bef264', 1.1);

        var toxicTargets = [];
        for (var i = 0; i < state.zombies.length; i++) {
          var other = state.zombies[i];
          if (Math.hypot(other.x - zom.x, other.z - zom.z) <= blastR + other.radius) {
            toxicTargets.push(other);
          }
        }
        for (var t = 0; t < toxicTargets.length; t++) {
          damageZombieObj(toxicTargets[t], blastDmg, true);
        }
      }
    }
  }

  function damageBoss(dmg, hitX, hitY, hitZ) {
    var boss = state.boss;
    if (!boss) return;
    boss.hp -= dmg;
    boss.flash = 0.06;
    SoundEngine.playHit();
    spawnParticles3D(hitX, hitY, hitZ, 0xf87171, 4, 1.5, 5, 0.3);

    if (boss.hp <= 0) {
      SoundEngine.playExplosion();
      SoundEngine.playWaveClear();
      addShake(0.5, 0.45);
      spawnShockwave3D(boss.x, 1.4, boss.z, 0xef4444, 5.2);
      spawnParticles3D(boss.x, 1.5, boss.z, 0xef4444, 28, 3, 12, 0.75);
      spawnParticles3D(boss.x, 1.8, boss.z, 0xfbbf24, 18, 2.5, 9, 0.6);

      // Золотая фишка +12 с Босса + рост множителя (+0.12 за босса и +0.10 за волну)
      spawnCasinoChips(boss.x, clamp(boss.z, -24, -4), 1, 12);

      var bonus = 500 + state.wave * 180;
      state.score += bonus;
      state.kills += 1;
      state.casino.multiplier = +(state.casino.multiplier + 0.12 + 0.10).toFixed(3);
      scene.remove(boss.group);
      state.boss = null;
      state.bossActive = false;

      state.wave += 1;
      state.waveTimer = 0;
      state.waveDuration = Math.min(36, 25 + state.wave * 2);
      state.bossSpawnedThisWave = false;
      state.squad.shield = Math.min(8, state.squad.shield + 1);

      var evacMsg = canCashOut() ? 'Эвакуация (C) открыта!' : 'Для эвакуации нужен куш ≥ ×1.15!';
      showBanner('ВОЛНА ' + state.wave + ' • БОСС ПОВЕРЖЕН!', '+0.22× куша, фишка +12! ' + evacMsg, '#34d399', 3.1);
    }
  }

  function applySquadHit(lossCount, sourceX, sourceZ, labelOverride, potPenaltyRate, multFlatPenalty) {
    var sq = state.squad;
    if (sq.invulnTimer > 0) return;

    if ((potPenaltyRate && potPenaltyRate > 0) || (multFlatPenalty && multFlatPenalty > 0)) {
      var rate = potPenaltyRate || 0;
      var flat = multFlatPenalty || 0;
      state.casino.multiplier = Math.max(MIN_MULTIPLIER, +(state.casino.multiplier * (1 - rate) - flat).toFixed(3));
      state.casino.bonusChips = Math.floor(state.casino.bonusChips * (1 - rate));
      var penTxt = '-' + Math.round(rate * 100) + '% КУША' + (flat > 0 ? ' И -' + flat.toFixed(2) + '×!' : '!');
      spawnFloatingText3D(sq.x, 3.1, 0, penTxt, '#fbbf24', 1.2);
    }

    if (sq.shield > 0) {
      sq.shield -= 1;
      sq.invulnTimer = 0.65;
      SoundEngine.playShieldBlock();
      addShake(0.24, 0.22);
      spawnShockwave3D(sq.x, 0.9, 0, 0x60a5fa, 3.0);
      spawnFloatingText3D(sq.x, 2.4, 0, labelOverride || 'ЩИТ!', '#60a5fa', 1.25);
      spawnParticles3D(sq.x, 1.1, 0, 0x60a5fa, 16, 2, 7, 0.5);
    } else {
      sq.count -= lossCount;
      sq.invulnTimer = 0.65;
      SoundEngine.playDamage();
      addShake(0.38, 0.28);
      spawnFloatingText3D(sq.x, 2.4, 0, labelOverride || ('-' + lossCount + ' БОЕЦ!'), '#ef4444', 1.3);
      spawnParticles3D(sourceX, 1.0, sourceZ, 0xef4444, 16, 2, 7, 0.5);

      if (sq.count <= 0) {
        sq.count = 0;
        rebuildSquadVisuals();
        triggerGameOver('Отряд уничтожен на волне ' + state.wave + '. Ставка и куш сгорели!');
        return;
      }
      rebuildSquadVisuals();
    }

    for (var i = 0; i < state.zombies.length; i++) {
      var z = state.zombies[i];
      if (Math.hypot(z.x - sq.x, z.z - SQUAD_Z) < 3.2) {
        z.z -= 1.4;
      }
    }
  }

  // --- Стрельба отряда ---
  function fireSquadWeapons() {
    var sq = state.squad;
    var weapon = WEAPONS[sq.weaponId];
    var veteranBonus = 1 + Math.max(0, sq.count - MAX_VISIBLE_SOLDIERS) * 0.1;
    var dmg = weapon.damage * sq.damageMult * veteranBonus;
    var isDouble = sq.doubleFireTimer > 0;

    SoundEngine.playShoot(weapon.id);
    sq.recoil = 1;
    muzzlePointLight.color.setHex(isDouble ? 0xfde047 : weapon.color);
    muzzlePointLight.intensity = 2.6;
    muzzlePointLight.position.set(sq.x, 1.5, -1.0);

    var bulMat = new THREE.MeshBasicMaterial({ color: isDouble ? 0xfde047 : weapon.color });

    for (var i = 0; i < sq.soldiers.length; i++) {
      var sol = sq.soldiers[i];
      var bx = sq.x + sol.offset.dx + 0.22;
      var by = 1.06;
      var bz = SQUAD_Z + sol.offset.dz - 0.72;

      if (state.flashes.length < 24) {
        var fMat = new THREE.MeshBasicMaterial({ color: weapon.color });
        var fMesh = new THREE.Mesh(flashGeo, fMat);
        fMesh.position.set(bx, by, bz);
        fMesh.scale.setScalar(weapon.id === 'shotgun' ? 1.45 : 0.9);
        scene.add(fMesh);
        state.flashes.push({ mesh: fMesh, life: 0.05 });
      }

      var totalPellets = weapon.pellets * (isDouble && weapon.pellets === 1 ? 2 : 1);
      for (var p = 0; p < totalPellets; p++) {
        if (state.bullets.length >= 220) break;
        var spreadAngle = (Math.random() - 0.5) * weapon.spread;
        if (isDouble && weapon.pellets === 1) {
          spreadAngle += p === 0 ? -0.025 : 0.025;
        }
        var vx = Math.sin(spreadAngle) * weapon.speed;
        var vz = -Math.cos(spreadAngle) * weapon.speed;

        var geo = weapon.id === 'plasma' ? plasmaBulletGeo : bulletGeo;
        var bMesh = new THREE.Mesh(geo, bulMat);
        bMesh.position.set(bx + (p === 0 ? -0.05 : 0.05), by, bz);
        bMesh.rotation.y = -spreadAngle;
        scene.add(bMesh);

        state.bullets.push({
          mesh: bMesh,
          x: bMesh.position.x,
          y: by,
          z: bz,
          vx: vx,
          vz: vz,
          dmg: dmg * (isDouble && weapon.pellets > 1 ? 1.55 : 1),
          pierce: weapon.pierce,
          splash: weapon.splash,
          hitSet: []
        });
      }
    }
  }

  // --- Обновление игровой логики ---
  function update(dt) {
    state.time += dt;

    var scrollDist = WORLD_SPEED * dt;
    for (var ht = 0; ht < assets.highwayTiles.length; ht++) {
      var tile = assets.highwayTiles[ht];
      tile.position.z += scrollDist;
      if (tile.position.z > 18) tile.position.z -= TILE_COUNT * TILE_LENGTH;
    }
    for (var rp = 0; rp < assets.roadsideProps.length; rp++) {
      var pr = assets.roadsideProps[rp];
      pr.mesh.position.z += scrollDist;
      if (pr.mesh.position.z > 18) pr.mesh.position.z -= pr.span;
    }

    for (var si = 0; si < state.squad.soldiers.length; si++) {
      if (state.mode === 'playing' || state.mode === 'start') {
        state.squad.soldiers[si].mixer.update(dt * 0.85);
      }
    }

    if (state.mode !== 'playing') return;

    var sq = state.squad;

    updateSlotPopup(dt);

    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (sq.invulnTimer > 0) sq.invulnTimer = Math.max(0, sq.invulnTimer - dt);
    if (sq.doubleFireTimer > 0) sq.doubleFireTimer = Math.max(0, sq.doubleFireTimer - dt);
    if (state.jammedTimer > 0) state.jammedTimer = Math.max(0, state.jammedTimer - dt);
    if (state.cursedWaveTimer > 0) state.cursedWaveTimer = Math.max(0, state.cursedWaveTimer - dt);
    if (sq.recoil > 0) sq.recoil = Math.max(0, sq.recoil - dt * 8);
    if (muzzlePointLight.intensity > 0) {
      muzzlePointLight.intensity = Math.max(0, muzzlePointLight.intensity - dt * 32);
    }

    var halfW = getSquadHalfWidth(sq.count);
    var minX = -ROAD_HALF_W + halfW + 0.1;
    var maxX = ROAD_HALF_W - halfW - 0.1;
    var moveSpeed = 10.8;

    if (input.pointerActive) {
      var diff = clamp(input.pointerWorldX, minX, maxX) - sq.x;
      var step = clamp(diff * 15 * dt, -moveSpeed * 1.45 * dt, moveSpeed * 1.45 * dt);
      sq.x += step;
    } else {
      var dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      sq.x += dir * moveSpeed * dt;
    }
    sq.x = clamp(sq.x, minX, maxX);

    var blinkHide = sq.invulnTimer > 0 && Math.floor(sq.invulnTimer * 18) % 2 === 0;
    for (var i = 0; i < sq.soldiers.length; i++) {
      var sol = sq.soldiers[i];
      sol.group.visible = !blinkHide;
      sol.group.position.set(
        sq.x + sol.offset.dx,
        Math.abs(Math.sin(state.time * 10 + sol.offset.phase)) * 0.04,
        SQUAD_Z + sol.offset.dz + sq.recoil * 0.06
      );
    }

    if (sq.shield > 0) {
      shieldGroup.visible = true;
      shieldGroup.position.set(sq.x, 0, SQUAD_Z + 0.35);
      shieldRingMesh.scale.set(halfW + 0.55, halfW + 0.55, 1);
      shieldDomeMesh.scale.set(halfW + 0.52, 1, halfW + 0.52);
      shieldGroup.rotation.y += dt * 1.1;
    } else {
      shieldGroup.visible = false;
    }

    var weapon = WEAPONS[sq.weaponId];
    var jamMult = state.jammedTimer > 0 ? 0.55 : 1.0;
    var effectiveRate = weapon.fireRate * sq.fireRateMult * jamMult * (sq.doubleFireTimer > 0 ? 1.25 : 1);
    sq.fireAccumulator += effectiveRate * dt;
    if (sq.fireAccumulator >= 1) {
      sq.fireAccumulator -= 1;
      if (sq.fireAccumulator > 1) sq.fireAccumulator = 0;
      fireSquadWeapons();
    }

    if (!state.bossActive) {
      state.waveTimer += dt;
      if (state.waveTimer >= state.waveDuration && !state.bossSpawnedThisWave) {
        spawnWaveBoss();
      }
    }

    state.gateCooldown -= dt;
    if (state.gateCooldown <= 0) {
      spawnGatePair();
      state.gateCooldown = randRange(9.0, 11.2);
    }

    state.enemyCooldown -= dt;
    if (state.enemyCooldown <= 0) {
      spawnZombieGroup();
      var baseSpawn = Math.max(0.45, 1.18 - state.wave * 0.1);
      if (state.cursedWaveTimer > 0) baseSpawn *= 0.62;
      state.enemyCooldown = state.bossActive ? 2.1 : randRange(baseSpawn * 0.8, baseSpawn * 1.2);
    }

    state.barrelCooldown -= dt;
    if (state.barrelCooldown <= 0) {
      spawnPickupOrBarrel();
      state.barrelCooldown = randRange(5.0, 8.0);
    }

    state.mineCooldown -= dt;
    if (state.mineCooldown <= 0) {
      spawnHazardMine(0);
      if (Math.random() < 0.42 + state.wave * 0.08) {
        spawnHazardMine(2.6);
      }
      state.mineCooldown = randRange(Math.max(2.0, 3.8 - state.wave * 0.35), 4.8);
    }

    // Пули
    for (var b = state.bullets.length - 1; b >= 0; b--) {
      var bul = state.bullets[b];
      bul.x += bul.vx * dt;
      bul.z += bul.vz * dt;
      bul.mesh.position.set(bul.x, bul.y, bul.z);

      if (bul.z < SPAWN_Z - 6 || Math.abs(bul.x) > ROAD_HALF_W + 1.5) {
        scene.remove(bul.mesh);
        state.bullets.splice(b, 1);
        continue;
      }

      var consumed = false;

      // 1. Врата
      for (var g = 0; g < state.gates.length; g++) {
        var gate = state.gates[g];
        if (!gate.shootable || gate.triggered) continue;
        if (Math.abs(bul.x - gate.x) <= gate.halfW && Math.abs(bul.z - gate.z) <= 0.6) {
          gate.flashTimer = 0.06;
          if (gate.kind === 'weapon' && gate.lockedHits > 0) {
            gate.lockedHits -= 1;
            SoundEngine.playGateFlip();
            if (gate.lockedHits === 0) {
              spawnFloatingText3D(gate.x, 3.3, gate.z, 'РАЗБЛОКИРОВАНО!', '#22d3ee', 1.2);
            }
          } else if ((gate.kind === 'tax' || gate.kind === 'jam' || gate.kind === 'curseWave') && !gate.flipped) {
            gate.hitsTaken += 1;
            if (gate.hitsTaken >= gate.flipHitsNeeded) {
              gate.flipped = true;
              SoundEngine.playGateFlip();
              spawnFloatingText3D(gate.x, 3.3, gate.z, 'ПРОКЛЯТИЕ СНЯТО!', '#34d399', 1.2);
            }
          } else if (gate.kind === 'squad') {
            gate.hitsTaken += 1;
            if (gate.hitsTaken >= gate.hitsPerStep && gate.value < 5) {
              gate.hitsTaken = 0;
              var prevVal = gate.value;
              gate.value = gate.value === -1 ? 1 : gate.value + 1;
              SoundEngine.playGateFlip();
              if (prevVal < 0 && gate.value > 0) {
                spawnFloatingText3D(gate.x, 3.3, gate.z, 'ПЕРЕКЛЮЧЕНО +!', '#34d399', 1.2);
              }
            }
          } else if (gate.kind === 'fireRate') {
            gate.hitsTaken += 1;
            if (gate.hitsTaken >= gate.hitsPerStep && gate.value < 35) {
              gate.hitsTaken = 0;
              gate.value = gate.value === -5 ? 5 : gate.value + 10;
              SoundEngine.playGateFlip();
            }
          }
          redrawGateTexture(gate);
          spawnParticles3D(bul.x, 1.3, gate.z, 0xe2e8f0, 3, 1, 3.5, 0.22);
          consumed = true;
          break;
        }
      }
      if (consumed) {
        scene.remove(bul.mesh);
        state.bullets.splice(b, 1);
        continue;
      }

      // 2. Шипованные мины
      for (var mi = state.mines.length - 1; mi >= 0; mi--) {
        var mn = state.mines[mi];
        if (Math.hypot(bul.x - mn.x, bul.z - mn.z) <= mn.radius + 0.16) {
          mn.hp -= bul.dmg;
          spawnParticles3D(bul.x, 0.5, bul.z, 0xf87171, 3, 1, 4, 0.2);
          consumed = true;
          break;
        }
      }
      if (consumed) {
        scene.remove(bul.mesh);
        state.bullets.splice(b, 1);
        continue;
      }

      // 3. Баллоны и ящики
      for (var pi = state.pickups.length - 1; pi >= 0; pi--) {
        var pk = state.pickups[pi];
        if (Math.hypot(bul.x - pk.x, bul.z - pk.z) <= pk.radius + 0.16) {
          pk.hp -= bul.dmg;
          spawnParticles3D(bul.x, 0.9, bul.z, 0xfbbf24, 3, 1, 4, 0.22);
          consumed = true;
          break;
        }
      }
      if (consumed) {
        scene.remove(bul.mesh);
        state.bullets.splice(b, 1);
        continue;
      }

      // 4. Босс
      if (state.boss) {
        var bs = state.boss;
        if (Math.hypot(bul.x - bs.x, bul.z - bs.z) <= bs.radius + 0.2) {
          damageBoss(bul.dmg, bul.x, 1.5, bul.z);
          if (bul.splash > 0) spawnParticles3D(bul.x, 1.4, bul.z, 0x22d3ee, 8, 2, 6, 0.35);
          scene.remove(bul.mesh);
          state.bullets.splice(b, 1);
          continue;
        }
      }

      // 5. Зомби
      for (var zi = state.zombies.length - 1; zi >= 0; zi--) {
        var zom = state.zombies[zi];
        if (bul.hitSet.indexOf(zom) !== -1) continue;
        if (Math.hypot(bul.x - zom.x, bul.z - zom.z) <= zom.radius + 0.2) {
          var isCrit = Math.random() < 0.14;
          var finalDmg = Math.round(bul.dmg * (isCrit ? 1.55 : 1));
          spawnParticles3D(bul.x, 1.1, bul.z, isCrit ? 0xfde047 : 0x84cc16, 4, 1.5, 4.5, 0.25);
          if (isCrit) {
            spawnFloatingText3D(zom.x, zom.height + 0.3, zom.z, '-' + finalDmg + '!', '#fde047', 1.05);
          }

          if (bul.splash > 0) {
            spawnShockwave3D(bul.x, 0.9, bul.z, 0x22d3ee, bul.splash);
            var splashTargets = [];
            for (var sz = 0; sz < state.zombies.length; sz++) {
              var nearZ = state.zombies[sz];
              if (Math.hypot(nearZ.x - bul.x, nearZ.z - bul.z) <= bul.splash + nearZ.radius) {
                splashTargets.push(nearZ);
              }
            }
            for (var st = 0; st < splashTargets.length; st++) {
              var tz = splashTargets[st];
              damageZombieObj(tz, tz === zom ? finalDmg : finalDmg * 0.6, true);
            }
            consumed = true;
            break;
          } else {
            damageZombieObj(zom, finalDmg, false);
            if (bul.pierce > 0) {
              bul.pierce -= 1;
              bul.hitSet.push(zom);
            } else {
              consumed = true;
              break;
            }
          }
        }
      }

      if (consumed) {
        scene.remove(bul.mesh);
        state.bullets.splice(b, 1);
      }
    }

    // Обновление мин
    for (var m = state.mines.length - 1; m >= 0; m--) {
      var mine = state.mines[m];
      mine.z += WORLD_SPEED * dt;
      mine.group.position.z = mine.z;
      mine.beacon.visible = Math.floor(state.time * 8) % 2 === 0;

      if (mine.hp <= 0) {
        scene.remove(mine.group);
        state.mines.splice(m, 1);
        SoundEngine.playKill();
        spawnParticles3D(mine.x, 0.5, mine.z, 0xfb923c, 12, 2, 7, 0.4);
        state.score += 45;
        state.casino.multiplier = +(state.casino.multiplier + 0.004).toFixed(3);
        spawnFloatingText3D(mine.x, 1.4, mine.z, 'МИНА УНИЧТОЖЕНА!', '#fbbf24', 1.0);
        continue;
      }

      if (Math.abs(mine.z - SQUAD_Z) <= mine.radius + 0.55 && Math.abs(mine.x - sq.x) <= halfW + mine.radius * 0.55) {
        scene.remove(mine.group);
        state.mines.splice(m, 1);
        SoundEngine.playExplosion();
        spawnShockwave3D(mine.x, 0.5, mine.z, 0xef4444, 2.2);
        applySquadHit(1, mine.x, mine.z, 'МИНА!', 0.30, 0.20);
        if (state.mode !== 'playing') return;
        continue;
      }

      if (mine.z > DESPAWN_Z) {
        scene.remove(mine.group);
        state.mines.splice(m, 1);
      }
    }

    // Обновление кислотных луж
    for (var pd = state.puddles.length - 1; pd >= 0; pd--) {
      var pud = state.puddles[pd];
      pud.z += WORLD_SPEED * dt;
      pud.group.position.z = pud.z;
      pud.life -= dt;
      var fade = clamp(pud.life / 1.2, 0, 1);
      pud.fill.material.opacity = 0.44 * fade;
      pud.ring.material.opacity = 0.78 * fade;

      if (Math.abs(pud.z - SQUAD_Z) <= pud.radius + 0.4 && Math.abs(pud.x - sq.x) <= halfW + pud.radius * 0.45) {
        applySquadHit(1, pud.x, pud.z, 'КИСЛОТА!', 0.30, 0);
        if (state.mode !== 'playing') return;
      }

      if (pud.life <= 0 || pud.z > DESPAWN_Z) {
        scene.remove(pud.group);
        pud.fill.material.dispose();
        pud.ring.material.dispose();
        state.puddles.splice(pd, 1);
      }
    }

    // Обновление золотых фишек казино
    for (var ch = state.chips.length - 1; ch >= 0; ch--) {
      var chip = state.chips[ch];
      chip.z += WORLD_SPEED * dt;
      chip.phase += dt * 4.5;
      chip.group.position.set(chip.x, 0.62 + Math.sin(chip.phase) * 0.14, chip.z);
      chip.group.rotation.y += dt * 4.2;

      if (Math.abs(chip.z - SQUAD_Z) <= 0.9 && Math.abs(chip.x - sq.x) <= halfW + 0.7) {
        state.casino.bonusChips += chip.value;
        SoundEngine.playChipPickup();
        spawnParticles3D(chip.x, 0.8, chip.z, 0xfde047, 10, 2, 6, 0.45);
        spawnFloatingText3D(chip.x, 1.8, chip.z, '+' + chip.value + ' ФИШЕК!', '#fde047', 1.2);
        scene.remove(chip.group);
        state.chips.splice(ch, 1);
        continue;
      }

      if (chip.z > DESPAWN_Z) {
        scene.remove(chip.group);
        state.chips.splice(ch, 1);
      }
    }

    // Обновление баллонов и ящиков
    for (var k = state.pickups.length - 1; k >= 0; k--) {
      var item = state.pickups[k];
      item.z += WORLD_SPEED * dt;
      item.group.position.z = item.z;
      if (item.kind !== 'fuel') item.model.rotation.y += dt * 1.6;

      if (item.hp <= 0) {
        scene.remove(item.group);
        state.pickups.splice(k, 1);
        triggerPickupEffect(item);
        continue;
      }

      if (Math.abs(item.z - SQUAD_Z) <= item.radius + 0.65 && Math.abs(item.x - sq.x) <= halfW + item.radius * 0.6) {
        scene.remove(item.group);
        state.pickups.splice(k, 1);
        if (item.kind === 'fuel') {
          triggerPickupEffect(item);
          applySquadHit(1, item.x, item.z, 'ВЗРЫВ!', 0);
          if (state.mode !== 'playing') return;
        } else {
          triggerPickupEffect(item);
        }
        continue;
      }

      if (item.z > DESPAWN_Z) {
        scene.remove(item.group);
        state.pickups.splice(k, 1);
      }
    }

    // Обновление врат
    for (var gi = state.gates.length - 1; gi >= 0; gi--) {
      var gt = state.gates[gi];
      gt.z += WORLD_SPEED * dt;
      gt.group.position.z = gt.z;
      if (gt.flashTimer > 0) {
        gt.flashTimer = Math.max(0, gt.flashTimer - dt);
        if (gt.flashTimer === 0) redrawGateTexture(gt);
      }

      if (!gt.triggered && gt.z >= SQUAD_Z - 0.55 && gt.z <= SQUAD_Z + 0.75) {
        if (Math.abs(sq.x - gt.x) <= gt.halfW) {
          gt.triggered = true;
          applyGateEffect(gt);
          if (state.mode !== 'playing') return;
        }
      }

      if (gt.z > DESPAWN_Z || gt.triggered) {
        disposeGate(gt);
        state.gates.splice(gi, 1);
      }
    }

    // Обновление зомби
    for (var zIdx = state.zombies.length - 1; zIdx >= 0; zIdx--) {
      var zm = state.zombies[zIdx];
      if (zm.mixer) {
        zm.mixer.update(dt);
      } else {
        zm.animPhase += dt * (zm.type === 'hound' ? 14 : 7.5);
        var swing = Math.sin(zm.animPhase);
        if (zm.legL) zm.legL.rotation.x = swing * 0.45;
        if (zm.legR) zm.legR.rotation.x = -swing * 0.45;
        if (zm.armL) zm.armL.rotation.x = -0.35 - swing * 0.3;
        if (zm.armR) zm.armR.rotation.x = -0.35 + swing * 0.3;
        if (zm.type === 'hound') {
          zm.model.position.y = Math.abs(swing) * 0.18;
          zm.model.rotation.x = swing * 0.12;
        }
      }
      if (zm.flash > 0) {
        zm.flash = Math.max(0, zm.flash - dt);
        var baseSc = zm.type === 'bruiser' ? 0.70 : 1.0;
        zm.model.scale.setScalar(zm.flash > 0 ? baseSc * 1.07 : baseSc);
      }

      var steerFactor = zm.type === 'sprinter' ? 0.65 : 0.35;
      if (zm.z > -24 && zm.z < SQUAD_Z) {
        zm.x += clamp(sq.x - zm.x, -3.6, 3.6) * steerFactor * dt;
      }
      zm.x = clamp(zm.x, -ROAD_HALF_W + zm.radius, ROAD_HALF_W - zm.radius);
      zm.z += zm.speed * dt;
      zm.group.position.set(zm.x, 0, zm.z);

      if (Math.abs(zm.z - SQUAD_Z) <= zm.radius + 0.65 && Math.abs(zm.x - sq.x) <= halfW + zm.radius * 0.7) {
        var impX = zm.x;
        var impZ = zm.z;
        scene.remove(zm.group);
        state.zombies.splice(zIdx, 1);
        applySquadHit(1, impX, impZ, null, 0);
        if (state.mode !== 'playing') return;
        continue;
      }

      if (zm.z > SQUAD_Z + 4.5) {
        scene.remove(zm.group);
        state.zombies.splice(zIdx, 1);
        state.breaches += 1;
        state.casino.multiplier = Math.max(MIN_MULTIPLIER, +(state.casino.multiplier * 0.85).toFixed(3));
        SoundEngine.playPenalty();
        addShake(0.22, 0.2);
        showBanner('⚠️ ПРОРЫВ ЗОМБИ (' + state.breaches + '/' + MAX_BREACHES + ')', 'Враги прорвались в тыл!', '#ef4444', 1.8);
        if (state.breaches >= MAX_BREACHES) {
          triggerGameOver('ПРОРЫВ ПЕРИМЕТРА! Оборона пала на волне ' + state.wave + '.');
          return;
        }
      }
    }

    // Обновление Босса
    if (state.boss) {
      var boss = state.boss;
      boss.animPhase += dt * 5.8;
      var bSwing = Math.sin(boss.animPhase);
      if (boss.legL) boss.legL.rotation.x = bSwing * 0.42;
      if (boss.legR) boss.legR.rotation.x = -bSwing * 0.42;
      if (boss.armL) boss.armL.rotation.x = -0.45 - bSwing * 0.35;
      if (boss.armR) boss.armR.rotation.x = -0.45 + bSwing * 0.35;
      boss.model.position.y = Math.abs(bSwing) * 0.09;
      if (boss.flash > 0) {
        boss.flash = Math.max(0, boss.flash - dt);
        boss.model.scale.setScalar(boss.flash > 0 ? 1.04 : 1.0);
      }

      boss.z += boss.speed * dt;
      boss.x += clamp(sq.x - boss.x, -2.5, 2.5) * 0.62 * dt;
      boss.x = clamp(boss.x, -ROAD_HALF_W + boss.radius, ROAD_HALF_W - boss.radius);
      boss.group.position.set(boss.x, 0, boss.z);

      boss.summonTimer -= dt;
      if (boss.summonTimer <= 0 && boss.z > -54) {
        boss.summonTimer = Math.max(2.3, 4.0 - state.wave * 0.22);
        var mType = Math.random() < 0.55 ? 'sprinter' : 'toxic';
        state.zombies.push(createZombie3D(mType, clamp(boss.x - 1.8, -ROAD_HALF_W + 0.7, ROAD_HALF_W - 0.7), boss.z + 1.4));
        state.zombies.push(createZombie3D(mType, clamp(boss.x + 1.8, -ROAD_HALF_W + 0.7, ROAD_HALF_W - 0.7), boss.z + 1.4));
      }

      if (Math.abs(boss.z - SQUAD_Z) <= boss.radius + 0.8 && Math.abs(boss.x - sq.x) <= halfW + boss.radius * 0.75) {
        applySquadHit(2, boss.x, boss.z, 'УДАР БОССА!', 0.40, 0.25);
        if (state.mode !== 'playing') return;
        boss.z -= 2.2;
      }

      if (boss.z > SQUAD_Z + 4.5) {
        triggerGameOver('БОСС ПРОРВАЛ ПЕРИМЕТР НА ВОЛНЕ ' + state.wave + '!');
        return;
      }
    }

    // Частицы, ударные волны, вспышки, 2D-текст
    for (var pt = state.particles.length - 1; pt >= 0; pt--) {
      var p = state.particles[pt];
      p.vx *= 0.94;
      p.vz *= 0.94;
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.life -= dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      if (p.life <= 0) {
        scene.remove(p.mesh);
        state.particles.splice(pt, 1);
      }
    }

    for (var sw = state.shockwaves.length - 1; sw >= 0; sw--) {
      var wave = state.shockwaves[sw];
      wave.life -= dt;
      var prog = 1 - clamp(wave.life / wave.maxLife, 0, 1);
      wave.mesh.scale.setScalar(0.3 + prog * wave.maxRadius);
      wave.mesh.material.opacity = (1 - prog) * 0.65;
      if (wave.life <= 0) {
        scene.remove(wave.mesh);
        wave.mesh.material.dispose();
        state.shockwaves.splice(sw, 1);
      }
    }

    for (var fl = state.flashes.length - 1; fl >= 0; fl--) {
      var f = state.flashes[fl];
      f.life -= dt;
      if (f.life <= 0) {
        scene.remove(f.mesh);
        state.flashes.splice(fl, 1);
      }
    }

    for (var tx = state.texts.length - 1; tx >= 0; tx--) {
      var tObj = state.texts[tx];
      tObj.y += 1.6 * dt;
      tObj.life -= dt;
      if (tObj.life <= 0) state.texts.splice(tx, 1);
    }

    state.score += dt * 15;
    if (state.score > state.bestScore) state.bestScore = Math.floor(state.score);
    syncHUD();
  }

  // --- Проекция 3D -> 2D ---
  var projVec = new THREE.Vector3();
  function projectToScreen(x, y, z) {
    projVec.set(x, y, z);
    projVec.project(camera);
    if (projVec.z > 1) return null;
    return {
      x: (projVec.x * 0.5 + 0.5) * viewW,
      y: (-projVec.y * 0.5 + 0.5) * viewH
    };
  }

  function renderHudOverlay() {
    hudCtx.clearRect(0, 0, viewW, viewH);

    for (var i = 0; i < state.zombies.length; i++) {
      var z = state.zombies[i];
      if (z.hp >= z.maxHp) continue;
      var pos = projectToScreen(z.x, z.height + 0.35, z.z);
      if (!pos) continue;
      var bw = z.type === 'bruiser' ? 46 : 34;
      hudCtx.fillStyle = 'rgba(0,0,0,0.75)';
      hudCtx.fillRect(pos.x - bw / 2, pos.y - 3, bw, 5);
      hudCtx.fillStyle = z.type === 'toxic' ? '#a3e635' : '#ef4444';
      hudCtx.fillRect(pos.x - bw / 2, pos.y - 3, bw * clamp(z.hp / z.maxHp, 0, 1), 5);
    }

    for (var m = 0; m < state.mines.length; m++) {
      var mn = state.mines[m];
      if (mn.hp >= mn.maxHp) continue;
      var mPos = projectToScreen(mn.x, 0.9, mn.z);
      if (!mPos) continue;
      hudCtx.fillStyle = 'rgba(0,0,0,0.75)';
      hudCtx.fillRect(mPos.x - 16, mPos.y - 3, 32, 5);
      hudCtx.fillStyle = '#fb7185';
      hudCtx.fillRect(mPos.x - 16, mPos.y - 3, 32 * clamp(mn.hp / mn.maxHp, 0, 1), 5);
    }

    for (var p = 0; p < state.pickups.length; p++) {
      var pk = state.pickups[p];
      if (pk.hp >= pk.maxHp) continue;
      var pPos = projectToScreen(pk.x, 1.4, pk.z);
      if (!pPos) continue;
      hudCtx.fillStyle = 'rgba(0,0,0,0.75)';
      hudCtx.fillRect(pPos.x - 16, pPos.y - 3, 32, 5);
      hudCtx.fillStyle = pk.kind === 'fuel' ? '#fb923c' : '#38bdf8';
      hudCtx.fillRect(pPos.x - 16, pPos.y - 3, 32 * clamp(pk.hp / pk.maxHp, 0, 1), 5);
    }

    if (state.squad.count > MAX_VISIBLE_SOLDIERS && state.mode === 'playing') {
      var sqPos = projectToScreen(state.squad.x, 0.2, 1.8);
      if (sqPos) {
        hudCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        hudCtx.fillRect(sqPos.x - 40, sqPos.y - 10, 80, 20);
        hudCtx.strokeStyle = '#22d3ee';
        hudCtx.lineWidth = 1.2;
        hudCtx.strokeRect(sqPos.x - 40, sqPos.y - 10, 80, 20);
        hudCtx.fillStyle = '#22d3ee';
        hudCtx.font = '800 11px "Segoe UI", Arial, sans-serif';
        hudCtx.textAlign = 'center';
        hudCtx.textBaseline = 'middle';
        hudCtx.fillText('+' + (state.squad.count - MAX_VISIBLE_SOLDIERS) + ' в резерве', sqPos.x, sqPos.y);
      }
    }

    for (var t = 0; t < state.texts.length; t++) {
      var tx = state.texts[t];
      var tPos = projectToScreen(tx.x, tx.y, tx.z);
      if (!tPos) continue;
      hudCtx.globalAlpha = clamp(tx.life / tx.maxLife, 0, 1);
      hudCtx.font = '900 ' + Math.round(14 * tx.scale) + 'px "Segoe UI", Arial, sans-serif';
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'middle';
      hudCtx.strokeStyle = 'rgba(0,0,0,0.85)';
      hudCtx.lineWidth = 3.5;
      hudCtx.strokeText(tx.text, tPos.x, tPos.y);
      hudCtx.fillStyle = tx.color;
      hudCtx.fillText(tx.text, tPos.x, tPos.y);
    }
    hudCtx.globalAlpha = 1;

    if (state.boss) {
      var bs = state.boss;
      var barW = Math.min(360, viewW - 40);
      var barX = (viewW - barW) / 2;
      var barY = 14;

      hudCtx.fillStyle = 'rgba(10, 14, 20, 0.88)';
      hudCtx.fillRect(barX - 8, barY - 4, barW + 16, 38);
      hudCtx.strokeStyle = '#ef4444';
      hudCtx.lineWidth = 1.5;
      hudCtx.strokeRect(barX - 8, barY - 4, barW + 16, 38);

      hudCtx.fillStyle = '#fca5a5';
      hudCtx.font = '800 12px "Segoe UI", Arial, sans-serif';
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'top';
      hudCtx.fillText(bs.name + '  (' + Math.max(0, Math.ceil(bs.hp)) + ' / ' + bs.maxHp + ')', viewW / 2, barY);

      hudCtx.fillStyle = '#1e293b';
      hudCtx.fillRect(barX, barY + 18, barW, 10);
      hudCtx.fillStyle = '#ef4444';
      hudCtx.fillRect(barX, barY + 18, barW * clamp(bs.hp / bs.maxHp, 0, 1), 10);
    }

    if (state.bannerTimer > 0 && state.casino.slotTimer <= 0) {
      var alpha = clamp(state.bannerTimer * 1.4, 0, 1);
      var boxW = Math.min(460, viewW - 40);
      var boxX = (viewW - boxW) / 2;
      var boxY = 74;
      hudCtx.save();
      hudCtx.globalAlpha = alpha;
      hudCtx.fillStyle = 'rgba(9, 13, 20, 0.84)';
      hudCtx.fillRect(boxX, boxY, boxW, state.bannerSub ? 64 : 44);
      hudCtx.strokeStyle = state.bannerColor;
      hudCtx.lineWidth = 2;
      hudCtx.strokeRect(boxX, boxY, boxW, state.bannerSub ? 64 : 44);

      hudCtx.fillStyle = state.bannerColor;
      hudCtx.font = '900 18px "Segoe UI", Arial, sans-serif';
      hudCtx.textAlign = 'center';
      hudCtx.textBaseline = 'middle';
      hudCtx.fillText(state.bannerText, viewW / 2, boxY + 21);

      if (state.bannerSub) {
        hudCtx.fillStyle = '#e2e8f0';
        hudCtx.font = '700 11.5px "Segoe UI", Arial, sans-serif';
        hudCtx.fillText(state.bannerSub, viewW / 2, boxY + 46);
      }
      hudCtx.restore();
    }
  }

  function render() {
    var camTargetX = state.squad.x * 0.28;
    var shakeX = state.shakeTime > 0 ? (Math.random() * 2 - 1) * state.shakeMag : 0;
    var shakeY = state.shakeTime > 0 ? (Math.random() * 2 - 1) * state.shakeMag : 0;

    camera.position.set(camTargetX + shakeX, 9.2 + shakeY, 11.2);
    camera.lookAt(state.squad.x * 0.16, 0.8, -11.5);

    renderer.render(scene, camera);
    renderHudOverlay();
  }

  // --- Главный цикл ---
  var lastTimestamp = performance.now();
  function gameLoop(now) {
    var dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;

    update(dt);
    render();
    window.requestAnimationFrame(gameLoop);
  }

  setOverlays('loading');
  syncBetUI();
  syncHUD();
  loadAllModels(function () {
    state.mode = 'start';
    rebuildSquadVisuals();
    setOverlays('start');
    syncBetUI();
    syncHUD();
    lastTimestamp = performance.now();
    window.requestAnimationFrame(gameLoop);
  });
})();
