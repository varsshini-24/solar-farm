/**
 * Solar Farm (G0295) — Core Game Loop, Canvas Sprites & Power Simulation
 *
 * Uses window.GAME_CONFIG and window.LEVELS defined in js/levels.js.
 * Runs cleanly offline with zero external dependencies.
 */
(function () {
  "use strict";

  const CFG = window.GAME_CONFIG;
  const LEVELS = window.LEVELS;
  const SAVE_KEY = "solar_farm_g0295_save_v1";
  const reducedMotionQuery = typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  function prefersReducedMotion() {
    return !!(reducedMotionQuery && reducedMotionQuery.matches);
  }

  // DOM References
  const canvas = document.getElementById("farm-canvas");
  const ctx = canvas.getContext("2d");

  const appShellEl = document.getElementById("app");
  const hudEl = document.getElementById("hud");
  const toolbarEl = document.getElementById("toolbar");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayLevels = document.getElementById("overlay-levels");
  const overlayHelp = document.getElementById("overlay-help");
  const overlayResult = document.getElementById("overlay-result");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayTransition = document.getElementById("overlay-transition");

  const loadingScreen = document.getElementById("loading-screen");
  const loadingBarFill = document.getElementById("loading-bar-fill");
  const loadingStep = document.getElementById("loading-step");

  const transitionLevelNum = document.getElementById("transition-level-num");
  const transitionTitle = document.getElementById("transition-title");
  const transitionTip = document.getElementById("transition-tip");
  const transitionBarFill = document.getElementById("transition-bar-fill");

  const btnContinue = document.getElementById("btn-continue");
  const btnPlay = document.getElementById("btn-play");
  const btnHowToPlay = document.getElementById("btn-how-to-play");
  const btnHelpBack = document.getElementById("btn-help-back");
  const btnSoundMenu = document.getElementById("btn-sound-menu");
  const btnSoundHud = document.getElementById("btn-sound-hud");
  const btnUndo = document.getElementById("btn-undo");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");
  const btnBatteryDrill = document.getElementById("btn-battery-drill");
  const btnCloudDrill = document.getElementById("btn-cloud-drill");
  const btnMenu = document.getElementById("btn-menu");
  const pauseMeta = document.getElementById("pause-meta");
  const btnPauseResume = document.getElementById("btn-pause-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMenu = document.getElementById("btn-pause-menu");

  const hudLevel = document.getElementById("hud-level");
  const hudSun = document.getElementById("hud-sun");
  const hudTime = document.getElementById("hud-time");
  const hudScore = document.getElementById("hud-score");
  const hudGen = document.getElementById("hud-gen");
  const hudDemand = document.getElementById("hud-demand");
  const hudSupplyLabel = document.getElementById("hud-supply-label");
  const hudSupplyStatus = document.getElementById("hud-supply-status");
  const hudNextDemand = document.getElementById("hud-next-demand");
  const btnToggleSchedule = document.getElementById("btn-toggle-schedule");
  const btnCloudSweep = document.getElementById("btn-cloud-sweep");
  const hudSchedulePanel = document.getElementById("hud-schedule-panel");
  const scheduleSegmentsEl = document.getElementById("schedule-segments");
  const scheduleNowMarker = document.getElementById("schedule-now-marker");
  const scheduleStepsEl = document.getElementById("schedule-steps");
  const hudBattery = document.getElementById("hud-battery");
  const hudBlackout = document.getElementById("hud-blackout");
  const hudStatus = document.getElementById("hud-status");

  const barSupply = document.getElementById("bar-supply");
  const barSolar = document.getElementById("bar-solar");
  const markerDemand = document.getElementById("marker-demand");
  const markerNextDemand = document.getElementById("marker-next-demand");
  const barBattery = document.getElementById("bar-battery");
  const barBlackout = document.getElementById("bar-blackout");

  const countPanel = document.getElementById("count-panel");
  const countBattery = document.getElementById("count-battery");
  const labelMove = document.getElementById("label-move");
  const toolButtons = Array.from(document.querySelectorAll(".tool-btn"));
  const btnStartShift = document.getElementById("btn-start-shift");
  const btnFreeReset = document.getElementById("btn-free-reset");
  const hintText = document.getElementById("hint-text");
  const hoverText = document.getElementById("hover-text");
  const btnPinUnit = document.getElementById("btn-pin-unit");
  const inspectCompareEl = document.getElementById("inspect-compare");
  const comparePinnedTitle = document.getElementById("compare-pinned-title");
  const comparePinnedBody = document.getElementById("compare-pinned-body");
  const compareCurrentTitle = document.getElementById("compare-current-title");
  const compareCurrentBody = document.getElementById("compare-current-body");
  const btnClearPin = document.getElementById("btn-clear-pin");

  const levelListEl = document.getElementById("level-list");
  const resultBox = document.querySelector(".result-box");
  const resultKicker = document.getElementById("result-kicker");
  const resultTitle = document.getElementById("result-title");
  const resultReason = document.getElementById("result-reason");
  const resultLossBox = document.getElementById("result-loss-box");
  const resultShortfall = document.getElementById("result-shortfall");
  const resultTip = document.getElementById("result-tip");
  const resultScore = document.getElementById("result-score");
  const resultNewBest = document.getElementById("result-new-best");
  const resultBest = document.getElementById("result-best");
  const resultPerfSummary = document.getElementById("result-perf-summary");
  const perfDemandMet = document.getElementById("perf-demand-met");
  const perfPeakDemand = document.getElementById("perf-peak-demand");
  const perfLowestBattery = document.getElementById("perf-lowest-battery");
  const resultChartBox = document.getElementById("result-chart-box");
  const resultChartSvg = document.getElementById("result-chart-svg");
  const resultChartSummary = document.getElementById("result-chart-summary");
  const resultCampaignList = document.getElementById("result-campaign-list");
  const resultTotalRow = document.getElementById("result-total-row");
  const resultTotal = document.getElementById("result-total");
  const resultReplayList = document.getElementById("result-replay-list");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnRetrySame = document.getElementById("btn-retry-same");
  const btnRetry = document.getElementById("btn-retry");
  const btnResultMenu = document.getElementById("btn-result-menu");

  // Persistent save data (restored during initialization sequence)
  let saveData = { unlockedLevel: 1, bestScores: {}, soundEnabled: true };

  // Web Audio sound effects (lazy-initialized after first user input)
  let audioCtx = null;
  const audioState = {
    initialized: false,
    unavailable: false,
    lastCue: "",
    playedCount: 0,
    suppressedCount: 0
  };

  // Game runtime state
  const state = {
    screen: "menu", // 'menu' | 'playing'
    mode: "campaign", // 'campaign' | 'freebuild' | 'drill' | 'cloud-drill'
    phase: "setup", // 'setup' | 'running' | 'won' | 'lost'
    paused: false,
    isBooting: true,
    isTransitioning: false,
    transitionTimer: null,
    levelIndex: 0,
    level: null,
    grid: [],       // 2D array [row][col] of tile objects
    equipment: [],  // Array of placed { id, type, col, row, charge, connected, outputKw }
    nextEquipId: 1,
    remaining: { panels: 0, batteries: 0 },
    tool: "panel",  // 'panel' | 'battery' | 'move' | 'remove' | 'inspect'
    movingItem: null,
    inspectedTile: null,
    pinnedUnitId: null,
    undoStack: [],
    startingLayout: null,
    scheduleExpanded: false,
    hoverTile: null, // { col, row }
    boardFocused: false,
    keyboardTile: { col: 0, row: 0 },
    actionFeedback: null, // { text, tone, until }
    tapFeedback: null,    // { col, row, previewType, ok, connected, outOfBudget, reason, until }
    elapsed: 0,
    scoreFloat: 0,
    blackout: 0,     // 0..100
    animTime: 0,
    totalGenKw: 0,
    batteryDischargeKw: 0,
    unmetKw: 0,
    currentDemandKw: 0,
    demandLabel: "",
    nextDemand: null,
    sunFactor: 1,
    demandMet: true,
    shortageReason: "",
    activeClouds: [],
    warningLanes: [],
    drill: {
      stage: "connect",
      chargeTarget: 20,
      spikeDemand: 28,
      spikeHold: 0,
      spikeTarget: 2.5
    },
    cloudDrill: {
      sweepActive: false,
      sweepElapsed: 0,
      warnBefore: 1.0,
      sweepDuration: 5.0,
      runsCompleted: 0,
      baselineKw: 0,
      minKwDuringSweep: null,
      maxDropKw: 0,
      lastResultText: ""
    },
    metrics: {
      activeSeconds: 0,
      demandMetSeconds: 0,
      peakDemandKw: 0,
      minBatteryKwh: null,
      minBatteryPct: null
    },
    shiftHistory: [],
    historySampleAcc: 0,
    audio: audioState,
    lastTickTime: performance.now()
  };

  // =========================================================================
  // Audio Cues (Web Audio API, gracefully degrades if unavailable)
  // =========================================================================

  function ensureAudioContext() {
    if (audioState.unavailable) return null;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) {
        audioState.unavailable = true;
        return null;
      }
      if (!audioCtx) {
        audioCtx = new AudioCtor();
        audioState.initialized = true;
      }
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (err) {
      audioState.unavailable = true;
      return null;
    }
  }

  function scheduleTone(ctxAudio, freq, startOffset, duration, waveType, peakGain, endFreq) {
    const now = ctxAudio.currentTime + startOffset;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.type = waveType || "square";
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === "number" && endFreq > 0) {
      osc.frequency.linearRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function playCue(cueName) {
    if (!saveData.soundEnabled) {
      audioState.suppressedCount += 1;
      return;
    }
    const ctxAudio = ensureAudioContext();
    if (!ctxAudio) return;
    try {
      if (cueName === "place") {
        scheduleTone(ctxAudio, 523.25, 0, 0.07, "square", 0.07);
        scheduleTone(ctxAudio, 659.25, 0.065, 0.09, "square", 0.08);
      } else if (cueName === "blocked") {
        scheduleTone(ctxAudio, 210, 0, 0.13, "triangle", 0.11, 145);
      } else if (cueName === "clear") {
        scheduleTone(ctxAudio, 523.25, 0, 0.09, "square", 0.07);
        scheduleTone(ctxAudio, 659.25, 0.09, 0.09, "square", 0.07);
        scheduleTone(ctxAudio, 783.99, 0.18, 0.18, "square", 0.09);
      } else if (cueName === "blackout") {
        scheduleTone(ctxAudio, 329.63, 0, 0.12, "sawtooth", 0.06, 260);
        scheduleTone(ctxAudio, 220.0, 0.12, 0.14, "sawtooth", 0.06, 175);
        scheduleTone(ctxAudio, 146.83, 0.26, 0.22, "triangle", 0.09, 110);
      }
      audioState.lastCue = cueName;
      audioState.playedCount += 1;
    } catch (err) {
      audioState.unavailable = true;
    }
  }

  function updateSoundButtons() {
    const enabled = saveData.soundEnabled !== false;
    [btnSoundMenu, btnSoundHud].forEach(function (btn) {
      if (!btn) return;
      btn.textContent = enabled ? "Sound: On" : "Sound: Off";
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.classList.toggle("is-muted", !enabled);
    });
  }

  function toggleSound() {
    saveData.soundEnabled = !saveData.soundEnabled;
    writeSave();
    updateSoundButtons();
    if (saveData.soundEnabled) {
      ensureAudioContext();
      playCue("place");
    }
  }

  // =========================================================================
  // Persistence (localStorage)
  // =========================================================================

  function createDefaultSave() {
    const scores = {};
    const list = Array.isArray(LEVELS) ? LEVELS : [];
    for (let i = 0; i < list.length; i++) {
      scores[list[i].id] = 0;
    }
    return { unlockedLevel: 1, bestScores: scores, soundEnabled: true };
  }

  function sanitizeSave(rawObj) {
    const clean = createDefaultSave();
    if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
      return clean;
    }

    const list = Array.isArray(LEVELS) ? LEVELS : [];
    const maxUnlocked = Math.max(1, list.length);
    const unlockedRaw = rawObj.unlockedLevel;
    const unlockedNum = typeof unlockedRaw === "number" ? unlockedRaw : Number(unlockedRaw);
    if (typeof unlockedRaw !== "boolean" && Number.isFinite(unlockedNum)) {
      clean.unlockedLevel = Math.max(1, Math.min(maxUnlocked, Math.floor(unlockedNum)));
    }

    const rawScores = rawObj.bestScores;
    if (rawScores && typeof rawScores === "object" && !Array.isArray(rawScores)) {
      for (let i = 0; i < list.length; i++) {
        const lvlId = list[i].id;
        const val = rawScores[lvlId];
        if (typeof val === "boolean" || val === null || val === "") continue;
        const num = typeof val === "number" ? val : Number(val);
        if (Number.isFinite(num) && num >= 0) {
          clean.bestScores[lvlId] = Math.round(num);
        }
      }
    }

    if (typeof rawObj.soundEnabled === "boolean") {
      clean.soundEnabled = rawObj.soundEnabled;
    }

    // Migrate post-L5 completed saves cleanly when new campaign levels are added
    for (let i = 4; i < list.length - 1; i++) {
      const pos = i + 1;
      if (clean.unlockedLevel >= pos && clean.bestScores[list[i].id] > 0) {
        clean.unlockedLevel = Math.max(clean.unlockedLevel, Math.min(maxUnlocked, pos + 1));
      } else {
        break;
      }
    }

    return clean;
  }

  function loadSave() {
    const fallback = createDefaultSave();
    try {
      const storage = window.localStorage;
      if (!storage || typeof storage.getItem !== "function") return fallback;
      const raw = storage.getItem(SAVE_KEY);
      if (!raw || typeof raw !== "string") return fallback;
      const parsed = JSON.parse(raw);
      return sanitizeSave(parsed);
    } catch (err) {
      return fallback;
    }
  }

  function writeSave() {
    try {
      const storage = window.localStorage;
      if (!storage || typeof storage.setItem !== "function") return;
      saveData = sanitizeSave(saveData);
      storage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch (err) {
      // Ignore storage quota / privacy mode / security errors
    }
  }

  // =========================================================================
  // Grid Setup & Tile Helpers
  // =========================================================================

  function parseTileChar(ch) {
    switch (ch) {
      case "s": return "shade";
      case "p": return "powerline";
      case "H": return "hub";
      case "T": return "tree";
      case "R": return "rock";
      case "X": return "restricted";
      default:  return "sunny";
    }
  }

  function isBuildableTile(tileType) {
    return tileType === "sunny" || tileType === "shade";
  }

  function initGridForLevel(level) {
    const grid = [];
    for (let r = 0; r < level.rows; r++) {
      const rowStr = level.map[r] || "";
      const rowArr = [];
      for (let c = 0; c < level.cols; c++) {
        const ch = rowStr[c] || ".";
        rowArr.push({
          col: c,
          row: r,
          type: parseTileChar(ch)
        });
      }
      grid.push(rowArr);
    }
    return grid;
  }

  function isFreeBuild() {
    return state.mode === "freebuild";
  }

  function isDrillMode() {
    return state.mode === "drill";
  }

  function isCloudDrillMode() {
    return state.mode === "cloud-drill";
  }

  function isPracticeMode() {
    return state.mode === "freebuild" || state.mode === "drill" || state.mode === "cloud-drill";
  }

  function loadLevel(index, isMenuPreview, mode) {
    const level = LEVELS[index] || LEVELS[0];
    state.mode = isMenuPreview ? "campaign" : (mode || "campaign");
    const practice = isPracticeMode();
    state.levelIndex = index;
    state.level = level;
    state.grid = initGridForLevel(level);
    state.equipment = [];
    state.nextEquipId = 1;
    state.remaining = practice
      ? { panels: 999, batteries: 999 }
      : { panels: level.budget.panels, batteries: level.budget.batteries };
    state.tool = "panel";
    state.paused = false;
    state.movingItem = null;
    state.inspectedTile = null;
    state.pinnedUnitId = null;
    state.undoStack = [];
    state.startingLayout = null;
    state.scheduleExpanded = false;
    state.hoverTile = null;
    state.boardFocused = false;
    state.keyboardTile = { col: 0, row: 0 };
    state.actionFeedback = null;
    state.tapFeedback = null;
    state.elapsed = 0;
    state.scoreFloat = 0;
    state.blackout = 0;
    state.batteryDischargeKw = 0;
    state.unmetKw = 0;
    state.shortageReason = "";
    state.demandMet = true;
    state.drill = {
      stage: "connect",
      chargeTarget: 20,
      spikeDemand: 28,
      spikeHold: 0,
      spikeTarget: 2.5
    };
    state.cloudDrill = {
      sweepActive: false,
      sweepElapsed: 0,
      warnBefore: 1.0,
      sweepDuration: 5.0,
      runsCompleted: 0,
      baselineKw: 0,
      minKwDuringSweep: null,
      maxDropKw: 0,
      lastResultText: ""
    };
    state.metrics = {
      activeSeconds: 0,
      demandMetSeconds: 0,
      peakDemandKw: 0,
      minBatteryKwh: null,
      minBatteryPct: null
    };
    state.shiftHistory = [];
    state.historySampleAcc = 0;

    canvas.width = level.cols * CFG.TILE_SIZE;
    canvas.height = level.rows * CFG.TILE_SIZE;

    if (isMenuPreview) {
      // Populate a small demo farm behind the main menu
      canvas.setAttribute("tabindex", "-1");
      placeEquipmentDirect("panel", 2, 1);
      placeEquipmentDirect("panel", 4, 1);
      placeEquipmentDirect("battery", 2, 3);
      state.equipment[2].charge = 85;
      state.phase = "setup";
    } else {
      state.screen = "playing";
      state.phase = practice ? "running" : "setup";
      canvas.setAttribute("tabindex", "0");
      showOnlyOverlay(null);
      hudEl.classList.remove("hidden");
      toolbarEl.classList.remove("hidden");
      buildDemandScheduleUI(level);
      syncScheduleVisibility();
    }

    evaluateGridMetrics();
    if (practice) {
      const unmet = Math.max(0, Math.round((state.currentDemandKw - state.totalGenKw) * 10) / 10);
      state.demandMet = unmet <= 0.2;
      state.unmetKw = state.demandMet ? 0 : unmet;
      state.shortageReason = state.demandMet ? "" : buildShortageReason(unmet);
    }
    updateUI();
  }

  function placeEquipmentDirect(type, col, row, charge) {
    const item = {
      id: state.nextEquipId++,
      type: type,
      col: col,
      row: row,
      charge: typeof charge === "number" ? charge : 0,
      connected: false,
      outputKw: 0
    };
    state.equipment.push(item);
    return item;
  }

  function getEquipmentAt(col, row) {
    for (let i = 0; i < state.equipment.length; i++) {
      const eq = state.equipment[i];
      if (eq.col === col && eq.row === row) return eq;
    }
    return null;
  }

  // Sprite bounding-box collision check (4px inset within tile)
  function getTileSpriteBox(col, row) {
    const s = CFG.TILE_SIZE;
    return { x: col * s + 4, y: row * s + 4, w: s - 8, h: s - 8 };
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  /**
   * Check whether a battery at (col, row) connects to at least one
   * orthogonally adjacent solar panel, power-line tile, or power hub.
   */
  function isBatteryConnectedAt(col, row, ignoreItem) {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    for (let i = 0; i < dirs.length; i++) {
      const nc = col + dirs[i][0];
      const nr = row + dirs[i][1];
      if (nr < 0 || nr >= state.level.rows || nc < 0 || nc >= state.level.cols) continue;
      const tile = state.grid[nr][nc];
      if (tile.type === "powerline" || tile.type === "hub") return true;
      const neighborEq = getEquipmentAt(nc, nr);
      if (neighborEq && neighborEq !== ignoreItem && neighborEq.type === "panel") {
        return true;
      }
    }
    return false;
  }

  /**
   * Validate grid snap + sprite collision rules before placing or moving.
   */
  function validatePlacement(col, row, equipType, ignoreItem) {
    if (!state.level || row < 0 || row >= state.level.rows || col < 0 || col >= state.level.cols) {
      return { ok: false, reason: "Out of bounds" };
    }

    const tile = state.grid[row][col];
    const candidateBox = getTileSpriteBox(col, row);

    // Check sprite collision against non-buildable tiles (obstacles, power lines, restricted)
    if (!isBuildableTile(tile.type)) {
      const obstacleBox = getTileSpriteBox(col, row);
      if (boxesOverlap(candidateBox, obstacleBox)) {
        const labels = {
          tree: "Blocked by tree",
          rock: "Blocked by obstacle",
          restricted: "Restricted farm road",
          powerline: "Power line tile",
          hub: "Power station tile"
        };
        return { ok: false, reason: labels[tile.type] || "Blocked tile" };
      }
    }

    // Check sprite collision against existing equipment
    for (let i = 0; i < state.equipment.length; i++) {
      const eq = state.equipment[i];
      if (eq === ignoreItem) continue;
      if (boxesOverlap(candidateBox, getTileSpriteBox(eq.col, eq.row))) {
        return { ok: false, reason: "Tile occupied" };
      }
    }

    if (equipType === "panel") {
      const expectedKw = computePanelOutputAt(col, row, state.level, state.elapsed);
      const shadedNote = tile.type === "shade" ? " (Shaded)" : " (Sunny)";
      return {
        ok: true,
        connected: true,
        expectedKw: expectedKw,
        reason: "+" + formatKw(expectedKw) + " kW" + shadedNote
      };
    }

    // Battery placement is allowed on empty buildable tiles, with explicit connection feedback
    const connected = isBatteryConnectedAt(col, row, ignoreItem);
    return {
      ok: true,
      connected: connected,
      reason: connected ? "Connected to grid" : "Not connected (needs panel or line)"
    };
  }

  // =========================================================================
  // Power, Sunlight, Clouds & Demand Calculations
  // =========================================================================

  function getSunlightFactor(level, elapsed) {
    const curve = level.sunlightCurve;
    if (!curve || curve.length === 0) return 1.0;
    if (elapsed <= curve[0].time) return curve[0].factor;
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i];
      const b = curve[i + 1];
      if (elapsed >= a.time && elapsed <= b.time) {
        const span = Math.max(0.001, b.time - a.time);
        const t = (elapsed - a.time) / span;
        return a.factor + (b.factor - a.factor) * t;
      }
    }
    return curve[curve.length - 1].factor;
  }

  /**
   * Compute active moving cloud rectangles and upcoming lane warnings at `elapsed`.
   */
  function computeCloudState(level, elapsed) {
    const activeClouds = [];
    const warningLanes = [];

    if (isCloudDrillMode()) {
      const cd = state.cloudDrill;
      if (cd && cd.sweepActive) {
        if (cd.sweepElapsed < cd.warnBefore) {
          warningLanes.push({
            rowStart: 0,
            rowCount: 2,
            timeLeft: cd.warnBefore - cd.sweepElapsed
          });
        } else if (cd.sweepElapsed <= cd.warnBefore + cd.sweepDuration) {
          const widthCols = 3;
          const progress = (cd.sweepElapsed - cd.warnBefore) / cd.sweepDuration;
          const leftCol = -widthCols + progress * (level.cols + widthCols);
          activeClouds.push({
            leftCol: leftCol,
            rightCol: leftCol + widthCols,
            rowStart: 0,
            rowCount: 2
          });
        }
      }
      return { activeClouds: activeClouds, warningLanes: warningLanes };
    }

    const clouds = level.clouds || [];

    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const repeat = c.repeatEvery || (level.duration + 100);
      for (let passStart = c.startTime; passStart <= level.duration + 1; passStart += repeat) {
        const warnStart = passStart - c.warnBefore;
        const passEnd = passStart + c.duration;

        if (elapsed >= warnStart && elapsed < passStart) {
          warningLanes.push({
            rowStart: c.rowStart,
            rowCount: c.rowCount,
            timeLeft: passStart - elapsed
          });
        } else if (elapsed >= passStart && elapsed <= passEnd) {
          const progress = (elapsed - passStart) / c.duration;
          const leftCol = -c.widthCols + progress * (level.cols + c.widthCols);
          activeClouds.push({
            leftCol: leftCol,
            rightCol: leftCol + c.widthCols,
            rowStart: c.rowStart,
            rowCount: c.rowCount
          });
        }
      }
    }

    return { activeClouds: activeClouds, warningLanes: warningLanes };
  }

  function isTileUnderCloud(col, row, activeClouds) {
    const centerCol = col + 0.5;
    for (let i = 0; i < activeClouds.length; i++) {
      const cl = activeClouds[i];
      if (
        row >= cl.rowStart &&
        row < cl.rowStart + cl.rowCount &&
        centerCol >= cl.leftCol &&
        centerCol <= cl.rightCol
      ) {
        return true;
      }
    }
    return false;
  }

  function computePanelOutputAt(col, row, level, elapsed, precomputedClouds) {
    const tile = state.grid[row][col];
    const sun = getSunlightFactor(level, elapsed);
    const tileFactor = tile.type === "shade" ? CFG.FIXED_SHADE_FACTOR : 1.0;
    const clouds = precomputedClouds || computeCloudState(level, elapsed).activeClouds;
    const cloudFactor = isTileUnderCloud(col, row, clouds) ? CFG.CLOUD_SHADE_FACTOR : 1.0;
    const raw = CFG.PANEL_BASE_KW * sun * tileFactor * cloudFactor;
    return Math.round(raw * 10) / 10;
  }

  function getDemandState(level, elapsed) {
    const sched = level.demandSchedule;
    let current = sched[0];
    let next = null;

    for (let i = 0; i < sched.length; i++) {
      if (elapsed >= sched[i].time) {
        current = sched[i];
      } else {
        next = sched[i];
        break;
      }
    }

    return {
      demand: current.demand,
      label: current.label,
      next: next
    };
  }

  function evaluateGridMetrics() {
    const level = state.level;
    const cloudState = computeCloudState(level, state.elapsed);
    state.activeClouds = cloudState.activeClouds;
    state.warningLanes = cloudState.warningLanes;
    state.sunFactor = getSunlightFactor(level, state.elapsed);

    let totalGen = 0;
    for (let i = 0; i < state.equipment.length; i++) {
      const eq = state.equipment[i];
      if (eq.type === "panel") {
        eq.outputKw = computePanelOutputAt(eq.col, eq.row, level, state.elapsed, state.activeClouds);
        eq.connected = true;
        totalGen += eq.outputKw;
      } else {
        eq.connected = isBatteryConnectedAt(eq.col, eq.row, null);
        eq.outputKw = 0;
      }
    }

    state.totalGenKw = Math.round(totalGen * 10) / 10;
    if (isDrillMode()) {
      const baseline = level.demandSchedule[0].demand;
      const stage = state.drill.stage;
      state.currentDemandKw = stage === "spike" ? state.drill.spikeDemand : baseline;
      state.demandLabel =
        stage === "spike" ? "Drill spike" : (stage === "complete" ? "Drill complete" : "Drill baseline");
      state.nextDemand = null;
    } else if (isCloudDrillMode()) {
      state.currentDemandKw = level.demandSchedule[0].demand;
      state.demandLabel = state.cloudDrill.sweepActive ? "Cloud sweep active" : "Cloud practice lane";
      state.nextDemand = null;
    } else {
      const dState = getDemandState(level, state.elapsed);
      state.currentDemandKw = dState.demand;
      state.demandLabel = dState.label;
      state.nextDemand = dState.next;
    }
  }

  function buildShortageReason(unmetKw) {
    const disconnectedBatt = state.equipment.some(function (eq) {
      return eq.type === "battery" && !eq.connected;
    });
    if (disconnectedBatt) {
      return "Shortage (-" + formatKw(unmetKw) + " kW): Battery disconnected — place beside a panel or power line.";
    }

    const cloudedPanel = state.equipment.some(function (eq) {
      return eq.type === "panel" && isTileUnderCloud(eq.col, eq.row, state.activeClouds);
    });
    if (cloudedPanel) {
      return "Shortage (-" + formatKw(unmetKw) + " kW): Cloud shadow lowered panel output and batteries ran low.";
    }

    if (state.sunFactor < 0.85) {
      return "Shortage (-" + formatKw(unmetKw) + " kW): Evening sunlight dropped below demand.";
    }

    const shadedPanel = state.equipment.some(function (eq) {
      return eq.type === "panel" && state.grid[eq.row][eq.col].type === "shade";
    });
    if (shadedPanel) {
      return "Shortage (-" + formatKw(unmetKw) + " kW): Panel in fixed shade — move it to sunny grass.";
    }

    const anyPanels = state.equipment.some(function (eq) { return eq.type === "panel"; });
    if (!anyPanels) {
      return "Shortage (-" + formatKw(unmetKw) + " kW): No solar panels placed on the farm.";
    }

    return "Shortage (-" + formatKw(unmetKw) + " kW): Demand peak exceeded supply and stored energy.";
  }

  // =========================================================================
  // Simulation Step
  // =========================================================================

  function updateSimulation(dt) {
    if (state.paused) {
      return;
    }
    state.animTime += dt;

    if (state.screen !== "playing" || state.phase !== "running") {
      return;
    }
    if (dt <= 0) return;

    const level = state.level;
    const practice = isPracticeMode();
    if (!practice) {
      state.elapsed = Math.min(level.duration, state.elapsed + dt);
    }
    evaluateGridMetrics();

    const connectedBatteries = state.equipment.filter(function (eq) {
      return eq.type === "battery" && eq.connected;
    });

    const netKw = state.totalGenKw - state.currentDemandKw;

    if (netKw >= 0) {
      // Surplus power charges connected batteries
      let surplusEnergy = netKw * dt;
      for (let i = 0; i < connectedBatteries.length && surplusEnergy > 0; i++) {
        const b = connectedBatteries[i];
        const room = CFG.BATTERY_CAPACITY - b.charge;
        const maxAccept = CFG.BATTERY_CHARGE_RATE * dt;
        const added = Math.min(surplusEnergy, room, maxAccept);
        b.charge += added;
        surplusEnergy -= added;
      }

      state.batteryDischargeKw = 0;
      state.unmetKw = 0;
      state.demandMet = true;
      state.shortageReason = "";
      state.blackout = practice ? 0 : Math.max(0, state.blackout - CFG.BLACKOUT_RECOVER_RATE * dt);
      if (!practice) state.scoreFloat += CFG.POINTS_PER_SECOND * dt;
    } else {
      // Deficit: draw from connected batteries
      const deficitKw = -netKw;
      let neededEnergy = deficitKw * dt;
      let suppliedEnergy = 0;

      for (let i = 0; i < connectedBatteries.length && neededEnergy > 0; i++) {
        const b = connectedBatteries[i];
        const maxGive = CFG.BATTERY_DISCHARGE_RATE * dt;
        const drawn = Math.min(neededEnergy, b.charge, maxGive);
        b.charge -= drawn;
        neededEnergy -= drawn;
        suppliedEnergy += drawn;
      }

      const dischargedKw = suppliedEnergy / dt;
      const unmetKw = Math.max(0, deficitKw - dischargedKw);
      state.batteryDischargeKw = Math.round(dischargedKw * 10) / 10;

      if (unmetKw <= 0.2) {
        state.demandMet = true;
        state.unmetKw = 0;
        state.shortageReason = "";
        state.blackout = practice ? 0 : Math.max(0, state.blackout - CFG.BLACKOUT_RECOVER_RATE * 0.6 * dt);
        if (!practice) state.scoreFloat += CFG.POINTS_PER_SECOND * dt;
      } else {
        state.demandMet = false;
        state.unmetKw = Math.round(unmetKw * 10) / 10;
        if (practice) {
          state.blackout = 0;
        } else {
          const severity = Math.min(1, unmetKw / Math.max(1, state.currentDemandKw));
          const fillRate = CFG.BLACKOUT_FILL_BASE + CFG.BLACKOUT_FILL_SCALE * severity;
          state.blackout = Math.min(100, state.blackout + fillRate * dt);
        }
        state.shortageReason = buildShortageReason(unmetKw);
      }
    }

    if (isDrillMode()) {
      updateBatteryDrillProgress(dt, connectedBatteries);
      return;
    }

    if (isCloudDrillMode()) {
      updateCloudDrillProgress(dt);
      return;
    }

    if (practice) return;

    // Accumulate campaign shift performance metrics (excludes paused & setup time)
    const m = state.metrics;
    m.activeSeconds += dt;
    if (state.demandMet) {
      m.demandMetSeconds += dt;
    }
    if (state.currentDemandKw > m.peakDemandKw) {
      m.peakDemandKw = state.currentDemandKw;
    }
    const allBatteries = state.equipment.filter(function (eq) { return eq.type === "battery"; });
    if (allBatteries.length > 0) {
      let totalReserve = 0;
      for (let i = 0; i < allBatteries.length; i++) {
        totalReserve += allBatteries[i].charge;
      }
      const totalCap = allBatteries.length * CFG.BATTERY_CAPACITY;
      const reservePct = (totalReserve / totalCap) * 100;
      if (m.minBatteryKwh === null || totalReserve < m.minBatteryKwh) {
        m.minBatteryKwh = totalReserve;
      }
      if (m.minBatteryPct === null || reservePct < m.minBatteryPct) {
        m.minBatteryPct = reservePct;
      }
    }

    const sampleInterval = Math.max(0.5, (level.duration || 45) / 40);
    state.historySampleAcc += dt;
    if (state.historySampleAcc >= sampleInterval && state.shiftHistory.length < 47) {
      state.historySampleAcc = 0;
      recordShiftHistorySample();
    }

    if (state.blackout >= 100) {
      finishLevel(false);
      return;
    }

    if (state.elapsed >= level.duration) {
      finishLevel(true);
      return;
    }
  }

  function recordShiftHistorySample() {
    if (isPracticeMode() || state.shiftHistory.length >= 48) return;
    const supplyKw = Math.round((state.totalGenKw + state.batteryDischargeKw) * 10) / 10;
    const tVal = Math.round(state.metrics.activeSeconds * 10) / 10;
    const last = state.shiftHistory[state.shiftHistory.length - 1];
    if (
      last &&
      Math.abs(tVal - last.t) < 0.05 &&
      last.supplyKw === supplyKw &&
      last.demandKw === state.currentDemandKw
    ) {
      return;
    }
    state.shiftHistory.push({
      t: tVal,
      supplyKw: supplyKw,
      demandKw: state.currentDemandKw,
      shortage: !state.demandMet
    });
  }

  function updateBatteryDrillProgress(dt, connectedBatteries) {
    let totalCharge = 0;
    for (let i = 0; i < connectedBatteries.length; i++) {
      totalCharge += connectedBatteries[i].charge;
    }
    const hasConnected = connectedBatteries.length > 0;
    const drill = state.drill;

    if (drill.stage === "connect") {
      if (hasConnected && state.totalGenKw > state.currentDemandKw) {
        drill.stage = "charge";
        state.actionFeedback = null;
        updateUI();
      }
    } else if (drill.stage === "charge") {
      if (hasConnected && totalCharge >= drill.chargeTarget) {
        drill.spikeDemand = Math.max(28, Math.round(state.totalGenKw + 8));
        drill.spikeHold = 0;
        drill.stage = "spike";
        state.actionFeedback = null;
        evaluateGridMetrics();
        const unmet = Math.max(0, Math.round((state.currentDemandKw - state.totalGenKw) * 10) / 10);
        if (unmet > 0.2) {
          playCue("place");
        }
        updateUI();
      }
    } else if (drill.stage === "spike") {
      if (hasConnected && state.demandMet) {
        drill.spikeHold += dt;
        if (drill.spikeHold >= drill.spikeTarget) {
          drill.stage = "complete";
          state.actionFeedback = null;
          evaluateGridMetrics();
          playCue("win");
          updateUI();
        }
      }
    }
  }

  function startCloudDrillSweep() {
    if (!isCloudDrillMode() || state.paused) return;
    const cd = state.cloudDrill;
    cd.sweepActive = true;
    cd.sweepElapsed = 0;
    cd.baselineKw = state.totalGenKw;
    cd.minKwDuringSweep = state.totalGenKw;
    cd.maxDropKw = 0;
    state.actionFeedback = null;
    evaluateGridMetrics();
    updateUI();
  }

  function updateCloudDrillProgress(dt) {
    const cd = state.cloudDrill;
    if (!cd.sweepActive) return;

    cd.sweepElapsed += dt;
    if (cd.sweepElapsed >= cd.warnBefore) {
      if (cd.minKwDuringSweep === null || state.totalGenKw < cd.minKwDuringSweep) {
        cd.minKwDuringSweep = state.totalGenKw;
      }
      const drop = Math.max(0, Math.round((cd.baselineKw - state.totalGenKw) * 10) / 10);
      if (drop > cd.maxDropKw) {
        cd.maxDropKw = drop;
      }
    }

    if (cd.sweepElapsed >= cd.warnBefore + cd.sweepDuration) {
      cd.sweepActive = false;
      cd.sweepElapsed = 0;
      cd.runsCompleted += 1;
      const minKw = cd.minKwDuringSweep === null ? cd.baselineKw : cd.minKwDuringSweep;
      cd.lastResultText =
        "Sweep #" + cd.runsCompleted + ": " + formatKw(cd.baselineKw) + " kW baseline → " +
        formatKw(minKw) + " kW min (-" + formatKw(cd.maxDropKw) + " kW drop)";
      evaluateGridMetrics();
      updateUI();
    }
  }

  function finishLevel(won) {
    if (isPracticeMode()) return;
    recordShiftHistorySample();
    state.paused = false;
    state.phase = won ? "won" : "lost";
    const levelId = state.level.id;
    const finalScore = Math.round(state.scoreFloat);
    const prevBest = saveData.bestScores[levelId] || 0;
    const isNewBest = won && prevBest > 0 && finalScore > prevBest;

    if (won) {
      if (finalScore > prevBest) {
        saveData.bestScores[levelId] = finalScore;
      }
      const nextUnlock = state.levelIndex + 2;
      if (nextUnlock <= LEVELS.length && nextUnlock > saveData.unlockedLevel) {
        saveData.unlockedLevel = nextUnlock;
      }
      writeSave();
    }

    showResultOverlay(won, finalScore, isNewBest);
    playCue(won ? "clear" : "blackout");
    updateUI();
  }

  // =========================================================================
  // Player Actions (Place, Move, Remove, Start, Restart)
  // =========================================================================

  function canRecordUndo() {
    return (state.mode === "campaign" && state.phase === "setup") || state.mode === "freebuild";
  }

  function cloneEquipmentList(list) {
    return (list || []).map(function (eq) {
      return {
        id: eq.id,
        type: eq.type,
        col: eq.col,
        row: eq.row,
        charge: eq.charge,
        connected: eq.connected,
        outputKw: eq.outputKw
      };
    });
  }

  function captureBoardSnapshot(actionLabel) {
    if (!canRecordUndo()) return null;
    return {
      label: actionLabel || "action",
      equipment: cloneEquipmentList(state.equipment),
      remaining: {
        panels: state.remaining.panels,
        batteries: state.remaining.batteries
      },
      nextEquipId: state.nextEquipId
    };
  }

  function pushUndoSnapshot(snapshot) {
    if (!snapshot || !canRecordUndo()) return;
    state.undoStack.push(snapshot);
    if (state.undoStack.length > 50) {
      state.undoStack.shift();
    }
  }

  function undoLastAction() {
    if (state.screen !== "playing" || state.paused || !canRecordUndo() || state.undoStack.length === 0) {
      return false;
    }
    const snap = state.undoStack.pop();
    state.equipment = cloneEquipmentList(snap.equipment);
    state.remaining = {
      panels: snap.remaining.panels,
      batteries: snap.remaining.batteries
    };
    state.nextEquipId = snap.nextEquipId;
    state.movingItem = null;
    state.inspectedTile = null;
    if (state.pinnedUnitId && !getEquipmentById(state.pinnedUnitId)) {
      state.pinnedUnitId = null;
    }
    state.tapFeedback = null;
    setActionFeedback("Undid " + snap.label + ".", "info");
    evaluateGridMetrics();
    updateUI();
    return true;
  }

  function cancelMove() {
    if (!state.movingItem) return false;
    state.movingItem = null;
    state.tapFeedback = null;
    setActionFeedback("Move canceled.", "info");
    updateUI();
    return true;
  }

  function setTool(toolName) {
    if (state.paused) return;
    if (toolName === "move" && state.tool === "move" && state.movingItem) {
      cancelMove();
      return;
    }
    if (state.movingItem && toolName !== "move") {
      // Cancel pending move cleanly
      state.movingItem = null;
    }
    if (toolName !== "inspect") {
      state.inspectedTile = null;
    }
    state.tapFeedback = null;
    state.tool = toolName;
    updateUI();
  }

  function setActionFeedback(text, tone) {
    state.actionFeedback = {
      text: text,
      tone: tone || "info",
      until: state.animTime + 2.4
    };
  }

  function setTapFeedback(col, row, previewType, check, outOfBudget, placed) {
    state.tapFeedback = {
      col: col,
      row: row,
      previewType: previewType,
      ok: check ? check.ok : false,
      connected: check ? !!check.connected : false,
      expectedKw: check && typeof check.expectedKw === "number" ? check.expectedKw : 0,
      outOfBudget: !!outOfBudget,
      placed: !!placed,
      reason: check ? check.reason : "",
      until: state.animTime + 0.85
    };
  }

  function handleCanvasAction(col, row, isRightClick, isTouch) {
    if (state.screen !== "playing" || state.paused) return;
    if (state.phase === "won" || state.phase === "lost") return;

    if (isRightClick) {
      if (state.movingItem) {
        state.movingItem = null;
        setActionFeedback("Move canceled.", "info");
      } else {
        const beforeRemove = captureBoardSnapshot("remove unit");
        if (removeEquipmentAt(col, row)) {
          pushUndoSnapshot(beforeRemove);
          setActionFeedback("Removed unit and returned it to budget.", "info");
        } else {
          setActionFeedback("No unit on that tile to remove.", "info");
        }
      }
      evaluateGridMetrics();
      updateUI();
      return;
    }

    if (state.tool === "panel") {
      if (!isPracticeMode() && state.remaining.panels <= 0) {
        setActionFeedback("Cannot place panel: No panels left.", "warning");
        if (isTouch) setTapFeedback(col, row, "panel", { ok: false, reason: "No panels left" }, true, false);
        playCue("blocked");
        updateUI();
        return;
      }
      const check = validatePlacement(col, row, "panel", null);
      if (!check.ok) {
        setActionFeedback("Cannot place panel: " + check.reason + ".", "shortage");
        if (isTouch) setTapFeedback(col, row, "panel", check, false, false);
        playCue("blocked");
        updateUI();
        return;
      }
      pushUndoSnapshot(captureBoardSnapshot("place panel"));
      placeEquipmentDirect("panel", col, row, 0);
      if (!isPracticeMode()) state.remaining.panels -= 1;
      setActionFeedback("Placed solar panel (" + check.reason + ").", "info");
      if (isTouch) setTapFeedback(col, row, "panel", check, false, true);
      playCue("place");
    } else if (state.tool === "battery") {
      if (!isPracticeMode() && state.remaining.batteries <= 0) {
        setActionFeedback("Cannot place battery: No batteries left.", "warning");
        if (isTouch) setTapFeedback(col, row, "battery", { ok: false, reason: "No batteries left" }, true, false);
        playCue("blocked");
        updateUI();
        return;
      }
      const check = validatePlacement(col, row, "battery", null);
      if (!check.ok) {
        setActionFeedback("Cannot place battery: " + check.reason + ".", "shortage");
        if (isTouch) setTapFeedback(col, row, "battery", check, false, false);
        playCue("blocked");
        updateUI();
        return;
      }
      pushUndoSnapshot(captureBoardSnapshot("place battery"));
      placeEquipmentDirect("battery", col, row, 0);
      if (!isPracticeMode()) state.remaining.batteries -= 1;
      if (check.connected) {
        setActionFeedback("Placed battery (connected to grid).", "info");
      } else {
        setActionFeedback("Battery placed without link — place beside a panel or power line.", "warning");
      }
      if (isTouch) setTapFeedback(col, row, "battery", check, false, true);
      playCue("place");
    } else if (state.tool === "move") {
      if (!state.movingItem) {
        const eq = getEquipmentAt(col, row);
        if (eq) {
          state.movingItem = eq;
          state.tapFeedback = null;
          setActionFeedback("Moving " + eq.type + " — choose an empty tile.", "info");
        } else {
          setActionFeedback("Select an existing panel or battery to move.", "info");
        }
      } else {
        if (state.movingItem.col === col && state.movingItem.row === row) {
          state.movingItem = null;
          setActionFeedback("Move canceled.", "info");
        } else {
          const movingType = state.movingItem.type;
          const check = validatePlacement(col, row, movingType, state.movingItem);
          if (check.ok) {
            pushUndoSnapshot(captureBoardSnapshot("move " + movingType));
            state.movingItem.col = col;
            state.movingItem.row = row;
            state.movingItem = null;
            setActionFeedback("Moved " + movingType + ".", movingType === "battery" && !check.connected ? "warning" : "info");
            if (isTouch) setTapFeedback(col, row, movingType, check, false, true);
            playCue("place");
          } else {
            setActionFeedback("Cannot move here: " + check.reason + ".", "shortage");
            if (isTouch) setTapFeedback(col, row, movingType, check, false, false);
            playCue("blocked");
          }
        }
      }
    } else if (state.tool === "remove") {
      const beforeRemoveTool = captureBoardSnapshot("remove unit");
      const removed = removeEquipmentAt(col, row);
      if (removed) {
        pushUndoSnapshot(beforeRemoveTool);
      }
      setActionFeedback(
        removed ? "Removed unit and returned it to budget." : "No equipment on that tile to remove.",
        "info"
      );
    } else if (state.tool === "inspect") {
      state.inspectedTile = { col: col, row: row };
      state.tapFeedback = null;
      setActionFeedback(describeTileInspection(col, row, true), "info");
    }

    evaluateGridMetrics();
    updateUI();
  }

  function getEquipmentById(id) {
    if (typeof id !== "number") return null;
    for (let i = 0; i < state.equipment.length; i++) {
      if (state.equipment[i].id === id) return state.equipment[i];
    }
    return null;
  }

  function removeEquipmentAt(col, row) {
    const eq = getEquipmentAt(col, row);
    if (!eq) return false;
    if (eq.id === state.pinnedUnitId) {
      state.pinnedUnitId = null;
    }
    state.equipment = state.equipment.filter(function (item) {
      return item !== eq;
    });
    if (!isPracticeMode()) {
      if (eq.type === "panel") {
        state.remaining.panels += 1;
      } else {
        state.remaining.batteries += 1;
      }
    }
    return true;
  }

  function startShift() {
    if (state.screen !== "playing" || state.phase !== "setup" || state.paused) return;
    state.startingLayout = {
      equipment: cloneEquipmentList(state.equipment).map(function (eq) {
        eq.charge = 0;
        return eq;
      }),
      remaining: {
        panels: state.remaining.panels,
        batteries: state.remaining.batteries
      },
      nextEquipId: state.nextEquipId
    };
    state.phase = "running";
    state.undoStack = [];
    evaluateGridMetrics();
    state.demandMet = state.totalGenKw >= state.currentDemandKw;
    state.shiftHistory = [];
    state.historySampleAcc = 0;
    recordShiftHistorySample();
    updateUI();
  }

  function retryWithSameLayout() {
    if (!state.level || !state.startingLayout) {
      loadLevel(state.levelIndex, false);
      return;
    }
    const savedLayout = state.startingLayout;
    clearPendingTransition();
    loadLevel(state.levelIndex, false);
    state.equipment = cloneEquipmentList(savedLayout.equipment).map(function (eq) {
      eq.charge = 0;
      return eq;
    });
    state.remaining = {
      panels: savedLayout.remaining.panels,
      batteries: savedLayout.remaining.batteries
    };
    state.nextEquipId = savedLayout.nextEquipId;
    state.startingLayout = savedLayout;
    setActionFeedback("Starting layout restored — adjust equipment or press Start.", "info");
    evaluateGridMetrics();
    updateUI();
  }

  // =========================================================================
  // UI & HUD Synchronization
  // =========================================================================

  function buildDemandScheduleUI(level) {
    if (!scheduleSegmentsEl || !scheduleStepsEl || !level || !Array.isArray(level.demandSchedule)) return;
    scheduleSegmentsEl.innerHTML = "";
    scheduleStepsEl.innerHTML = "";

    const sched = level.demandSchedule;
    const duration = Math.max(1, level.duration || 1);
    let minD = sched[0].demand;
    let maxD = sched[0].demand;
    for (let i = 1; i < sched.length; i++) {
      if (sched[i].demand < minD) minD = sched[i].demand;
      if (sched[i].demand > maxD) maxD = sched[i].demand;
    }

    for (let i = 0; i < sched.length; i++) {
      const start = sched[i].time;
      const end = i + 1 < sched.length ? sched[i + 1].time : duration;
      const widthPct = Math.max(0, ((end - start) / duration) * 100);

      const seg = document.createElement("div");
      let tier = "tier-mid";
      if (maxD > minD) {
        const ratio = (sched[i].demand - minD) / (maxD - minD);
        tier = ratio >= 0.67 ? "tier-peak" : (ratio <= 0.33 ? "tier-low" : "tier-mid");
      } else {
        tier = "tier-low";
      }
      seg.className = "schedule-segment " + tier;
      seg.style.width = widthPct.toFixed(2) + "%";
      seg.title = start + "s: " + sched[i].demand + " kW (" + sched[i].label + ")";
      scheduleSegmentsEl.appendChild(seg);

      const pill = document.createElement("span");
      pill.className = "schedule-step-pill";
      pill.setAttribute("data-step-index", String(i));
      pill.textContent = start + "s: " + sched[i].demand + " kW";
      scheduleStepsEl.appendChild(pill);
    }
  }

  function syncScheduleVisibility() {
    if (hudSchedulePanel) {
      hudSchedulePanel.classList.toggle("hidden", !state.scheduleExpanded);
    }
    if (btnToggleSchedule) {
      btnToggleSchedule.setAttribute("aria-expanded", state.scheduleExpanded ? "true" : "false");
      btnToggleSchedule.textContent = state.scheduleExpanded ? "Hide Schedule" : "Schedule";
    }
  }

  function formatKw(val) {
    return Number.isInteger(val) ? String(val) : val.toFixed(1);
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return mins + ":" + (secs < 10 ? "0" : "") + secs;
  }

  function getMaxScaleKw() {
    if (!state.level) return 50;
    let peak = state.level.budget.panels * CFG.PANEL_BASE_KW;
    for (let i = 0; i < state.level.demandSchedule.length; i++) {
      if (state.level.demandSchedule[i].demand > peak) {
        peak = state.level.demandSchedule[i].demand;
      }
    }
    return Math.max(30, peak + 8);
  }

  function getTileLabel(tileType) {
    switch (tileType) {
      case "sunny": return "Sunny grass";
      case "shade": return "Permanent shade";
      case "powerline": return "Power line";
      case "hub": return "Power station";
      case "tree": return "Tree (blocked)";
      case "rock": return "Boulder (blocked)";
      case "restricted": return "Farm road (blocked)";
      default: return "Farm tile";
    }
  }

  function describeTileInspection(col, row, includeCoords) {
    if (!state.level || !state.grid[row] || !state.grid[row][col]) return "";
    const tile = state.grid[row][col];
    const eq = getEquipmentAt(col, row);
    const underCloud = isTileUnderCloud(col, row, state.activeClouds);
    const tileLabel = getTileLabel(tile.type);
    const prefix = includeCoords ? "Tile (" + (col + 1) + "," + (row + 1) + "): " : "";

    if (eq && eq.type === "panel") {
      const conditions = [];
      if (tile.type === "shade") conditions.push("permanent shade");
      if (underCloud) conditions.push("cloud cover");
      if (conditions.length === 0) {
        conditions.push(state.sunFactor < 0.98 ? "sunlight " + Math.round(state.sunFactor * 100) + "%" : "full sun");
      }
      return prefix + tileLabel + " · Panel: " + formatKw(eq.outputKw) + " kW (" + conditions.join(" + ") + ")";
    }

    if (eq && eq.type === "battery") {
      const linkText = eq.connected ? "Connected" : "No link";
      const chargeText = Math.round(eq.charge) + "/" + CFG.BATTERY_CAPACITY + " kWh";
      const cloudNote = underCloud ? " (cloud cover)" : "";
      return prefix + tileLabel + cloudNote + " · Battery: " + linkText + ", " + chargeText;
    }

    if (underCloud) {
      return prefix + tileLabel + " · Cloud cover (" + Math.round(CFG.CLOUD_SHADE_FACTOR * 100) + "% solar)";
    }
    if (tile.type === "shade") {
      return prefix + tileLabel + " · " + Math.round(CFG.FIXED_SHADE_FACTOR * 100) + "% solar output";
    }
    if (tile.type === "sunny") {
      return prefix + tileLabel + " · Empty (100% sunlight)";
    }
    return prefix + tileLabel + " · No unit";
  }

  function getToolInstruction() {
    if (!state.level) return { text: "", isWarning: false };

    if (state.tool === "inspect") {
      if (state.inspectedTile) {
        return {
          text: describeTileInspection(state.inspectedTile.col, state.inspectedTile.row, true),
          isWarning: false
        };
      }
      return {
        text: "Select a tile to inspect terrain, output, and battery link.",
        isWarning: false
      };
    }

    if (state.tool === "move") {
      return {
        text: state.movingItem ? "Choose an empty tile" : "Select a unit to move",
        isWarning: false
      };
    }

    if (state.tool === "remove") {
      return {
        text: "Select a placed unit to remove and refund it.",
        isWarning: false
      };
    }

    if (state.tool === "battery") {
      if (!isPracticeMode() && state.remaining.batteries <= 0) {
        return {
          text: "No batteries left in budget — use Move or Remove to adjust.",
          isWarning: true
        };
      }
      return {
        text: isPracticeMode()
          ? "Place a battery next to a panel or power line (unlimited practice)."
          : "Place a battery next to a panel or power line.",
        isWarning: false
      };
    }

    if (!isPracticeMode() && state.remaining.panels <= 0) {
      return {
        text: "No panels left in budget — use Move or Remove to adjust.",
        isWarning: true
      };
    }
    return {
      text: isPracticeMode()
        ? "Place a solar panel on any sunny or shaded tile (unlimited practice)."
        : "Place a solar panel on a sunny tile.",
      isWarning: false
    };
  }

  function updateHoverReadout() {
    hoverText.className = "hover-text";
    if (state.screen !== "playing") {
      hoverText.textContent = "";
      return;
    }

    if (!state.hoverTile) {
      if (state.actionFeedback && state.animTime < state.actionFeedback.until && state.actionFeedback.tone !== "info") {
        hoverText.classList.add(state.actionFeedback.tone === "shortage" ? "is-error" : "is-warning");
        hoverText.textContent = state.actionFeedback.text;
      } else {
        hoverText.textContent = "";
      }
      return;
    }

    const c = state.hoverTile.col;
    const r = state.hoverTile.row;
    const eq = getEquipmentAt(c, r);

    if (state.tool === "panel" || (state.tool === "move" && state.movingItem && state.movingItem.type === "panel")) {
      if (state.tool === "panel" && !isPracticeMode() && state.remaining.panels <= 0) {
        hoverText.classList.add("is-warning");
        hoverText.textContent = "No panels left";
        return;
      }
      const check = validatePlacement(c, r, "panel", state.movingItem);
      if (!check.ok) hoverText.classList.add("is-error");
      hoverText.textContent = check.ok ? "Preview: " + check.reason : check.reason;
      return;
    }

    if (state.tool === "battery" || (state.tool === "move" && state.movingItem && state.movingItem.type === "battery")) {
      if (state.tool === "battery" && !isPracticeMode() && state.remaining.batteries <= 0) {
        hoverText.classList.add("is-warning");
        hoverText.textContent = "No batteries left";
        return;
      }
      const check = validatePlacement(c, r, "battery", state.movingItem);
      if (!check.ok) hoverText.classList.add("is-error");
      else if (!check.connected) hoverText.classList.add("is-warning");
      hoverText.textContent = check.ok ? "Battery: " + check.reason : check.reason;
      return;
    }

    if (state.tool === "inspect") {
      const isSameAsInspected =
        state.inspectedTile &&
        state.inspectedTile.col === c &&
        state.inspectedTile.row === r;
      hoverText.textContent = isSameAsInspected ? "" : describeTileInspection(c, r, false);
      return;
    }

    if (eq) {
      if (eq.type === "panel") {
        hoverText.textContent = "Panel: " + formatKw(eq.outputKw) + " kW";
      } else {
        hoverText.textContent = "Battery: " + Math.round(eq.charge) + "/" + CFG.BATTERY_CAPACITY + (eq.connected ? " (Grid OK)" : " (No link)");
      }
    } else {
      hoverText.textContent = "";
    }
  }

  function getLevel1SetupTutorial(batteries, connectedCount) {
    const panels = state.equipment.filter(function (e) { return e.type === "panel"; });
    let sunnyPanels = 0;
    for (let i = 0; i < panels.length; i++) {
      if (state.grid[panels[i].row][panels[i].col].type === "sunny") sunnyPanels++;
    }
    const shadedPanels = panels.length - sunnyPanels;
    const hasDisconnected = batteries.length > 0 && connectedCount < batteries.length;

    if (hasDisconnected) {
      return {
        tone: "warning",
        text: "Tutorial: Battery disconnected — move it beside a panel or power line."
      };
    }
    if (shadedPanels > 0 && sunnyPanels < 2) {
      return {
        tone: "warning",
        text: "Tutorial: Panel is in shade — move it to bright sunny grass (2 sunny panels needed)."
      };
    }
    if (sunnyPanels === 0) {
      if (connectedCount > 0) {
        return {
          tone: "info",
          text: "Tutorial: Battery connected! Now place 2 solar panels on sunny tiles."
        };
      }
      return {
        tone: "info",
        text: "Tutorial Step 1: Place 2 solar panels on bright sunny grass tiles."
      };
    }
    if (sunnyPanels === 1) {
      return {
        tone: "info",
        text: connectedCount > 0
          ? "Tutorial: 1 sunny panel left — place 1 more panel on sunny grass."
          : "Tutorial Step 1: Place 1 more solar panel on a sunny tile."
      };
    }
    if (batteries.length === 0) {
      return {
        tone: "info",
        text: "Tutorial Step 2: Place a battery beside a panel or power line to connect it."
      };
    }
    return {
      tone: "info",
      text: "Tutorial Step 3: 2 sunny panels & battery ready! Press Start to begin."
    };
  }

  function updateUI() {
    if (state.screen !== "playing" || !state.level) return;

    const level = state.level;
    const practice = isPracticeMode();
    const drillMode = isDrillMode();
    const cloudDrillMode = isCloudDrillMode();
    hudLevel.textContent = drillMode
      ? "Battery Drill: " + level.name
      : (cloudDrillMode ? "Cloud Drill: " + level.name : (practice ? "Free Build: " + level.name : "Level " + level.id + ": " + level.name));
    hudSun.textContent = Math.round(state.sunFactor * 100) + "%";
    if (drillMode) {
      const stage = state.drill.stage;
      hudTime.textContent = stage === "complete"
        ? "Done"
        : (stage === "spike" ? formatTime(Math.max(0, state.drill.spikeTarget - state.drill.spikeHold)) : "Drill");
    } else if (cloudDrillMode) {
      const cd = state.cloudDrill;
      hudTime.textContent = cd.sweepActive
        ? formatTime(Math.max(0, (cd.warnBefore + cd.sweepDuration) - cd.sweepElapsed))
        : (cd.runsCompleted > 0 ? "Runs: " + cd.runsCompleted : "Drill");
    } else {
      hudTime.textContent = practice ? "No timer" : formatTime(level.duration - state.elapsed);
    }
    hudScore.textContent = practice ? "--" : String(Math.round(state.scoreFloat));

    const isDischarging = state.phase !== "setup" && state.batteryDischargeKw > 0.05;
    const totalSupplyKw = isDischarging
      ? Math.round((state.totalGenKw + state.batteryDischargeKw) * 10) / 10
      : state.totalGenKw;

    hudSupplyLabel.textContent = isDischarging ? "Total supply" : "Solar supply";
    hudGen.textContent = formatKw(totalSupplyKw) + " kW";
    hudDemand.textContent = formatKw(state.currentDemandKw) + " kW";

    hudSupplyStatus.className = "supply-status";
    if (state.phase === "setup") {
      const setupShort = Math.max(0, Math.round((state.currentDemandKw - state.totalGenKw) * 10) / 10);
      if (setupShort > 0.2) {
        hudSupplyStatus.classList.add("is-short");
        hudSupplyStatus.textContent = "Short by " + formatKw(setupShort) + " kW";
      } else {
        hudSupplyStatus.classList.add("is-met");
        hudSupplyStatus.textContent = "Demand met";
      }
    } else if (!state.demandMet) {
      const shortKw = Math.max(0.1, state.unmetKw);
      hudSupplyStatus.classList.add("is-short");
      hudSupplyStatus.textContent = "Short by " + formatKw(shortKw) + " kW";
    } else if (isDischarging) {
      hudSupplyStatus.classList.add("is-battery");
      hudSupplyStatus.textContent = "Using battery reserve";
    } else {
      hudSupplyStatus.classList.add("is-met");
      hudSupplyStatus.textContent = "Demand met";
    }

    const maxScale = getMaxScaleKw();
    const demandPct = Math.min(99, (state.currentDemandKw / maxScale) * 100);
    const solarPct = Math.min(100, (state.totalGenKw / maxScale) * 100);
    const supplyPct = Math.min(100, (totalSupplyKw / maxScale) * 100);
    barSupply.style.width = supplyPct + "%";
    barSolar.style.width = solarPct + "%";
    markerDemand.style.left = "calc(" + demandPct + "% - 2px)";

    // Battery totals
    const batteries = state.equipment.filter(function (e) { return e.type === "battery"; });
    let totalCharge = 0;
    let connectedCount = 0;
    for (let i = 0; i < batteries.length; i++) {
      totalCharge += batteries[i].charge;
      if (batteries[i].connected) connectedCount++;
    }

    if (drillMode) {
      const drill = state.drill;
      if (drill.stage === "connect") {
        hudNextDemand.textContent = batteries.length > 0 && connectedCount === 0
          ? "Battery disconnected — place beside a panel or power line."
          : "Drill Step 1/3: Connect a battery and build > " + state.currentDemandKw + " kW solar surplus.";
      } else if (drill.stage === "charge") {
        hudNextDemand.textContent = connectedCount === 0
          ? "Battery disconnected — reconnect a battery to charge to " + drill.chargeTarget + " kWh."
          : "Drill Step 2/3: Charging battery (" + Math.round(totalCharge) + "/" + drill.chargeTarget + " kWh) for demand spike.";
      } else if (drill.stage === "spike") {
        hudNextDemand.textContent = connectedCount === 0
          ? "Battery disconnected during spike — reconnect it to cover " + drill.spikeDemand + " kW!"
          : "Drill Step 3/3: Demand spike (" + drill.spikeDemand + " kW) — riding on battery reserve!";
      } else {
        hudNextDemand.textContent = "Drill complete! Battery carried the demand spike cleanly.";
      }
      markerNextDemand.classList.add("hidden");
      if (btnToggleSchedule) btnToggleSchedule.classList.add("hidden");
      if (btnCloudSweep) btnCloudSweep.classList.add("hidden");
      if (hudSchedulePanel) hudSchedulePanel.classList.add("hidden");
    } else if (cloudDrillMode) {
      const cd = state.cloudDrill;
      const panels = state.equipment.filter(function (e) { return e.type === "panel"; });
      const upperCount = panels.filter(function (p) { return p.row <= 1; }).length;
      const lowerCount = panels.filter(function (p) { return p.row >= 2; }).length;
      if (cd.sweepActive) {
        hudNextDemand.textContent =
          "Cloud sweeping upper lane — live output " + formatKw(state.totalGenKw) +
          " kW (peak drop -" + formatKw(cd.maxDropKw) + " kW).";
      } else if (cd.runsCompleted > 0) {
        hudNextDemand.textContent = cd.lastResultText;
      } else if (upperCount > 0 && lowerCount > 0) {
        hudNextDemand.textContent = "Panels spread across 2 lanes (" + upperCount + " upper, " + lowerCount + " lower) — press Run Cloud.";
      } else {
        hudNextDemand.textContent = "Place panels across upper (rows 1–2) & lower (rows 3–5) lanes, then press Run Cloud.";
      }
      markerNextDemand.classList.add("hidden");
      if (btnToggleSchedule) btnToggleSchedule.classList.add("hidden");
      if (hudSchedulePanel) hudSchedulePanel.classList.add("hidden");
      if (btnCloudSweep) {
        btnCloudSweep.classList.remove("hidden");
        btnCloudSweep.disabled = cd.sweepActive || state.paused;
        btnCloudSweep.textContent = cd.sweepActive
          ? "Sweeping…"
          : (cd.runsCompleted > 0 ? "Run Cloud Again" : "Run Cloud");
      }
    } else if (practice) {
      hudNextDemand.textContent = "Free Build — fixed " + state.currentDemandKw + " kW baseline load, no timer or blackout.";
      markerNextDemand.classList.add("hidden");
      if (btnToggleSchedule) btnToggleSchedule.classList.add("hidden");
      if (btnCloudSweep) btnCloudSweep.classList.add("hidden");
      if (hudSchedulePanel) hudSchedulePanel.classList.add("hidden");
    } else {
      if (btnCloudSweep) btnCloudSweep.classList.add("hidden");
      if (btnToggleSchedule) btnToggleSchedule.classList.remove("hidden");
      syncScheduleVisibility();
      if (state.nextDemand) {
        const secsUntil = Math.max(0, Math.ceil(state.nextDemand.time - state.elapsed));
        const verb = state.nextDemand.demand > state.currentDemandKw
          ? "rises to"
          : (state.nextDemand.demand < state.currentDemandKw ? "drops to" : "holds at");
        hudNextDemand.textContent = "Demand " + verb + " " + state.nextDemand.demand + " kW in " + secsUntil + "s.";
        const nextPct = Math.min(99, (state.nextDemand.demand / maxScale) * 100);
        markerNextDemand.style.left = nextPct + "%";
        markerNextDemand.classList.remove("hidden");
      } else {
        hudNextDemand.textContent = "Final demand phase — hold until timer ends.";
        markerNextDemand.classList.add("hidden");
      }
    }

    if (scheduleNowMarker) {
      const timePct = Math.min(100, Math.max(0, (state.elapsed / Math.max(1, level.duration)) * 100));
      scheduleNowMarker.style.left = timePct.toFixed(2) + "%";
    }
    if (scheduleStepsEl) {
      const sched = level.demandSchedule;
      let activeIdx = 0;
      for (let i = 0; i < sched.length; i++) {
        if (state.elapsed >= sched[i].time) activeIdx = i;
      }
      const pills = scheduleStepsEl.children;
      for (let i = 0; i < pills.length; i++) {
        pills[i].classList.toggle("is-current", i === activeIdx);
      }
    }

    const maxCap = Math.max(1, batteries.length * CFG.BATTERY_CAPACITY);
    const battPct = batteries.length > 0 ? Math.min(100, (totalCharge / maxCap) * 100) : 0;
    hudBattery.textContent = Math.round(totalCharge) + " / " + (batteries.length * CFG.BATTERY_CAPACITY) + " kWh";
    barBattery.style.width = battPct + "%";

    // Blackout meter
    if (practice) {
      hudBlackout.textContent = "Off";
      barBlackout.style.width = "0%";
    } else {
      hudBlackout.textContent = Math.round(state.blackout) + "%";
      barBlackout.style.width = Math.min(100, state.blackout) + "%";
    }

    // Status message line
    hudStatus.className = "hud-status";
    const showLevel1Tutorial =
      !practice &&
      state.level.tutorial &&
      state.phase === "setup" &&
      (!state.actionFeedback || state.animTime >= state.actionFeedback.until || state.actionFeedback.tone === "info");

    if (state.paused) {
      hudStatus.textContent = "Paused — press Resume or Esc to continue.";
    } else if (state.actionFeedback && state.animTime < state.actionFeedback.until && !showLevel1Tutorial) {
      if (state.actionFeedback.tone === "warning") hudStatus.classList.add("is-warning");
      else if (state.actionFeedback.tone === "shortage") hudStatus.classList.add("is-shortage");
      hudStatus.textContent = state.actionFeedback.text;
    } else if (state.phase === "setup") {
      if (state.level.tutorial) {
        const tut = getLevel1SetupTutorial(batteries, connectedCount);
        if (tut.tone === "warning") hudStatus.classList.add("is-warning");
        hudStatus.textContent = tut.text;
      } else if (batteries.length > 0 && connectedCount < batteries.length) {
        hudStatus.classList.add("is-warning");
        hudStatus.textContent = "Warning: A placed battery is not next to a panel or power line.";
      } else {
        hudStatus.textContent = "Setup phase (" + state.demandLabel + "): place equipment, then press Start.";
      }
    } else if (drillMode) {
      const drill = state.drill;
      if (drill.stage === "complete") {
        hudStatus.textContent = "Drill complete! Battery charged on surplus and survived the demand spike.";
      } else if (batteries.length > 0 && connectedCount === 0) {
        hudStatus.classList.add("is-warning");
        hudStatus.textContent = "Battery disconnected — move or place it beside a panel or power line to continue drill.";
      } else if (drill.stage === "spike" && !state.demandMet && state.shortageReason) {
        hudStatus.classList.add("is-shortage");
        hudStatus.textContent = state.shortageReason;
      } else if (drill.stage === "connect") {
        hudStatus.textContent = "Drill Step 1/3: Place 2 sunny panels and connect a battery to start charging.";
      } else if (drill.stage === "charge") {
        hudStatus.textContent = "Drill Step 2/3: Charging battery from surplus power (" + Math.round(totalCharge) + " / " + drill.chargeTarget + " kWh).";
      } else {
        hudStatus.textContent = "Drill Step 3/3: Battery supporting " + drill.spikeDemand + " kW demand spike!";
      }
    } else if (cloudDrillMode) {
      const cd = state.cloudDrill;
      const panels = state.equipment.filter(function (e) { return e.type === "panel"; });
      const upperCount = panels.filter(function (p) { return p.row <= 1; }).length;
      const lowerCount = panels.filter(function (p) { return p.row >= 2; }).length;
      if (cd.sweepActive) {
        hudStatus.classList.add("is-warning");
        hudStatus.textContent = "Cloud Drill: Shadow crossing upper lane — compare output drop vs. baseline (" + formatKw(cd.baselineKw) + " kW).";
      } else if (cd.runsCompleted > 0) {
        hudStatus.textContent = cd.lastResultText + " — adjust layout & Run Cloud Again or Restart Drill.";
      } else if (upperCount > 0 && lowerCount > 0) {
        hudStatus.textContent = "Cloud Drill: 2-lane layout ready! Press Run Cloud to observe shadow impact.";
      } else if (panels.length >= 2) {
        hudStatus.classList.add("is-warning");
        hudStatus.textContent = "Cloud Drill: Panels are in 1 lane — spread across upper & lower rows or test Run Cloud to see the drop.";
      } else {
        hudStatus.textContent = "Cloud Drill: Spread panels across upper & lower lanes, then press Run Cloud.";
      }
    } else if (!state.demandMet && state.shortageReason) {
      hudStatus.classList.add("is-shortage");
      hudStatus.textContent = state.shortageReason;
    } else if (state.warningLanes.length > 0) {
      hudStatus.classList.add("is-warning");
      hudStatus.textContent = "Cloud shadow approaching highlighted lane (" + state.demandLabel + ").";
    } else if (batteries.length > 0 && connectedCount < batteries.length) {
      hudStatus.classList.add("is-warning");
      hudStatus.textContent = "Battery disconnected — place it beside a panel or power line.";
    } else {
      hudStatus.textContent = practice
        ? "Free Build — grid steady with no blackout risk."
        : "Grid stable (" + state.demandLabel + ") — earning " + CFG.POINTS_PER_SECOND + " pts/sec.";
    }

    // Toolbar counts and buttons
    countPanel.textContent = practice ? "Free" : state.remaining.panels + " left";
    countBattery.textContent = practice ? "Free" : state.remaining.batteries + " left";
    const isMoving = state.tool === "move" && !!state.movingItem;
    if (labelMove) {
      labelMove.textContent = isMoving ? "Cancel Move" : "Move";
    }

    toolButtons.forEach(function (btn) {
      const t = btn.getAttribute("data-tool");
      const isActive = t === state.tool;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      if (t === "panel") {
        btn.classList.toggle("is-empty", !practice && state.remaining.panels <= 0);
      } else if (t === "battery") {
        btn.classList.toggle("is-empty", !practice && state.remaining.batteries <= 0);
      } else if (t === "move") {
        btn.classList.toggle("is-canceling", isMoving);
      }
    });

    if (btnUndo) {
      const undoAllowed = canRecordUndo();
      btnUndo.classList.toggle("hidden", !undoAllowed);
      btnUndo.disabled = !undoAllowed || state.paused || state.undoStack.length === 0;
    }
    if (btnPause) {
      btnPause.classList.toggle("hidden", practice);
      btnPause.disabled = practice || state.phase !== "running";
      btnPause.setAttribute("aria-expanded", state.paused ? "true" : "false");
    }
    if (btnRestart) {
      btnRestart.classList.toggle("hidden", practice);
    }
    if (btnBatteryDrill) {
      btnBatteryDrill.classList.toggle("hidden", !practice);
      btnBatteryDrill.textContent = drillMode ? "Free Build" : "Battery Drill";
    }
    if (btnCloudDrill) {
      btnCloudDrill.classList.toggle("hidden", !practice);
      btnCloudDrill.textContent = cloudDrillMode ? "Free Build" : "Cloud Drill";
    }
    if (btnMenu) {
      btnMenu.textContent = practice ? "Back to Menu" : "Menu";
    }

    btnStartShift.classList.toggle("hidden", practice);
    btnStartShift.disabled = state.phase !== "setup" || state.paused;
    btnStartShift.textContent = state.phase === "setup" ? "Start" : (state.phase === "running" ? "Running" : "Ended");
    if (btnFreeReset) {
      btnFreeReset.classList.toggle("hidden", !practice);
      btnFreeReset.textContent = (drillMode || cloudDrillMode) ? "Restart Drill" : "Reset Board";
    }

    const toolInfo = getToolInstruction();
    hintText.className = toolInfo.isWarning ? "hint-text is-warning" : "hint-text";
    hintText.textContent = toolInfo.text;
    updateHoverReadout();
    syncInspectCompareUI();
  }

  function formatCompareCardDetails(eq) {
    if (!eq || !state.level || !state.grid[eq.row] || !state.grid[eq.row][eq.col]) {
      return { title: "None", body: "" };
    }
    const tile = state.grid[eq.row][eq.col];
    const underCloud = isTileUnderCloud(eq.col, eq.row, state.activeClouds);
    const coords = "(" + (eq.col + 1) + "," + (eq.row + 1) + ")";
    if (eq.type === "panel") {
      const conds = [];
      if (tile.type === "shade") conds.push("permanent shade");
      if (underCloud) conds.push("cloud cover");
      if (conds.length === 0) {
        conds.push(state.sunFactor < 0.98 ? "sun " + Math.round(state.sunFactor * 100) + "%" : "full sun");
      }
      return {
        title: "Solar Panel " + coords,
        body: formatKw(eq.outputKw) + " kW · " + getTileLabel(tile.type) + " (" + conds.join(" + ") + ")"
      };
    }
    const linkLabel = eq.connected ? "Connected" : "No link";
    return {
      title: "Battery " + coords,
      body: linkLabel + " · " + Math.round(eq.charge) + "/" + CFG.BATTERY_CAPACITY + " kWh"
    };
  }

  function syncInspectCompareUI() {
    if (!btnPinUnit || !inspectCompareEl) return;

    const isInspecting = state.screen === "playing" && state.tool === "inspect";
    let pinnedEq = getEquipmentById(state.pinnedUnitId);
    if (!pinnedEq && state.pinnedUnitId !== null) {
      state.pinnedUnitId = null;
    }

    const inspectedEq = isInspecting && state.inspectedTile
      ? getEquipmentAt(state.inspectedTile.col, state.inspectedTile.row)
      : null;

    if (isInspecting && inspectedEq) {
      btnPinUnit.classList.remove("hidden");
      btnPinUnit.disabled = state.paused;
      btnPinUnit.textContent = pinnedEq && pinnedEq.id === inspectedEq.id ? "Unpin" : "Pin Unit";
    } else {
      btnPinUnit.classList.add("hidden");
    }

    if (!isInspecting || !pinnedEq) {
      inspectCompareEl.classList.add("hidden");
      return;
    }

    const pinnedDetails = formatCompareCardDetails(pinnedEq);
    comparePinnedTitle.textContent = pinnedDetails.title;
    comparePinnedBody.textContent = pinnedDetails.body;

    let compareEq = null;
    if (inspectedEq && inspectedEq.id !== pinnedEq.id) {
      compareEq = inspectedEq;
    } else if (state.hoverTile) {
      const hoveredEq = getEquipmentAt(state.hoverTile.col, state.hoverTile.row);
      if (hoveredEq && hoveredEq.id !== pinnedEq.id) {
        compareEq = hoveredEq;
      }
    }

    if (compareEq) {
      const cmpDetails = formatCompareCardDetails(compareEq);
      let extra = "";
      if (pinnedEq.type === "panel" && compareEq.type === "panel") {
        const diff = Math.round((compareEq.outputKw - pinnedEq.outputKw) * 10) / 10;
        if (diff !== 0) {
          extra = " (" + (diff > 0 ? "+" : "") + formatKw(diff) + " kW vs pinned)";
        }
      }
      compareCurrentTitle.textContent = cmpDetails.title;
      compareCurrentBody.textContent = cmpDetails.body + extra;
    } else {
      compareCurrentTitle.textContent = "Select another unit";
      compareCurrentBody.textContent = "Select or hover another panel or battery to compare live.";
    }

    inspectCompareEl.classList.remove("hidden");
  }

  // =========================================================================
  // Overlays & Menus
  // =========================================================================

  function showOnlyOverlay(el) {
    if (appShellEl) {
      appShellEl.classList.toggle("is-main-menu", el === overlayMenu);
      appShellEl.classList.toggle("is-level-select", el === overlayLevels);
      appShellEl.classList.toggle("is-help-screen", el === overlayHelp);
    }
    [overlayMenu, overlayLevels, overlayHelp, overlayResult, overlayPause, overlayTransition].forEach(function (panel) {
      panel.classList.toggle("hidden", panel !== el);
    });
    if (canvas) {
      canvas.setAttribute("tabindex", state.screen === "playing" && !el ? "0" : "-1");
    }
  }

  function getContinueLevelIndex() {
    if (!Array.isArray(LEVELS) || LEVELS.length === 0) return 0;
    return Math.max(0, Math.min(LEVELS.length - 1, saveData.unlockedLevel - 1));
  }

  function updateMenuButtons() {
    const continueIdx = getContinueLevelIndex();
    const hasProgress = saveData.unlockedLevel > 1 && LEVELS.length > 1;
    btnContinue.classList.toggle("hidden", !hasProgress);
    if (hasProgress) {
      const targetLvl = LEVELS[continueIdx] || LEVELS[0];
      btnContinue.textContent = "Continue (Level " + targetLvl.id + ")";
      btnContinue.classList.add("btn-primary");
      btnPlay.classList.remove("btn-primary");
    } else {
      btnContinue.classList.remove("btn-primary");
      btnPlay.classList.add("btn-primary");
    }
  }

  function clearPendingTransition() {
    if (state.transitionTimer) {
      window.clearTimeout(state.transitionTimer);
      state.transitionTimer = null;
    }
    state.isTransitioning = false;
  }

  function startLevelWithTransition(index) {
    // Guard against rapid taps or clicks during boot / active transition
    if (state.isBooting || state.isTransitioning) return;

    const targetIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const lvl = LEVELS[targetIndex] || LEVELS[0];
    state.isTransitioning = true;

    // Hide gameplay bars while transition card displays on the canvas stage
    hudEl.classList.add("hidden");
    toolbarEl.classList.add("hidden");

    transitionLevelNum.textContent = "Level " + lvl.id;
    transitionTitle.textContent = lvl.name;
    transitionTip.textContent = lvl.tip || (lvl.name + " — " + lvl.subtitle);

    transitionBarFill.style.transition = "none";
    transitionBarFill.style.width = "0%";
    showOnlyOverlay(overlayTransition);

    // Kick off smooth bar animation on next frame unless reduced motion is preferred
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        transitionBarFill.style.transition = prefersReducedMotion() ? "none" : "width 0.95s linear";
        transitionBarFill.style.width = "100%";
      });
    });

    state.transitionTimer = window.setTimeout(function () {
      state.transitionTimer = null;
      state.isTransitioning = false;
      loadLevel(targetIndex, false);
    }, 1050);
  }

  function pauseGame() {
    if (isPracticeMode() || state.screen !== "playing" || state.phase !== "running" || state.paused) return;
    state.paused = true;
    state.hoverTile = null;
    if (pauseMeta && state.level) {
      pauseMeta.textContent =
        "Level " + state.level.id + ": " + state.level.name + " · Time left " + formatTime(state.level.duration - state.elapsed);
    }
    showOnlyOverlay(overlayPause);
    updateUI();
    if (btnPauseResume) btnPauseResume.focus();
  }

  function resumeGame() {
    if (!state.paused) return;
    state.paused = false;
    state.lastTickTime = performance.now();
    showOnlyOverlay(null);
    updateUI();
    if (btnPause && !btnPause.disabled) btnPause.focus();
  }

  function openMainMenu() {
    state.paused = false;
    clearPendingTransition();
    // Ensure loading overlay is never left stuck when returning to menu
    if (!state.isBooting && loadingScreen) {
      loadingScreen.classList.add("hidden");
      loadingScreen.classList.remove("is-fading");
    }
    state.screen = "menu";
    hudEl.classList.add("hidden");
    toolbarEl.classList.add("hidden");
    loadLevel(0, true);
    updateMenuButtons();
    updateSoundButtons();
    showOnlyOverlay(overlayMenu);
  }

  const LEVEL_CARD_META = {
    1: {
      description: "Build your first farm and prepare for a demand spike.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='20' fill='#9ad4f5'/>" +
          "<rect x='0' y='16' width='160' height='4' fill='#bfe3f8'/>" +
          "<rect x='134' y='4' width='12' height='12' fill='#f2c94c'/>" +
          "<rect x='136' y='6' width='8' height='8' fill='#fae078'/>" +
          "<rect x='139' y='1' width='2' height='2' fill='#f2c94c'/>" +
          "<rect x='130' y='9' width='2' height='2' fill='#f2c94c'/>" +
          "<rect x='148' y='9' width='2' height='2' fill='#f2c94c'/>" +
          "<rect x='0' y='20' width='160' height='56' fill='#97bf73'/>" +
          "<rect x='0' y='20' width='48' height='36' fill='#537264'/>" +
          "<rect x='6' y='26' width='8' height='3' fill='#3e594d'/>" +
          "<rect x='24' y='34' width='8' height='3' fill='#3e594d'/>" +
          "<rect x='10' y='44' width='8' height='3' fill='#3e594d'/>" +
          "<rect x='30' y='48' width='8' height='3' fill='#3e594d'/>" +
          "<rect x='58' y='30' width='22' height='18' fill='#e4eae8'/>" +
          "<rect x='60' y='32' width='18' height='14' fill='#1b3654'/>" +
          "<rect x='62' y='34' width='6' height='10' fill='#2f6ea8'/>" +
          "<rect x='70' y='34' width='6' height='10' fill='#2f6ea8'/>" +
          "<rect x='92' y='30' width='22' height='18' fill='#e4eae8'/>" +
          "<rect x='94' y='32' width='18' height='14' fill='#1b3654'/>" +
          "<rect x='96' y='34' width='6' height='10' fill='#2f6ea8'/>" +
          "<rect x='104' y='34' width='6' height='10' fill='#2f6ea8'/>" +
          "<rect x='130' y='26' width='16' height='14' fill='#34633c'/>" +
          "<rect x='136' y='40' width='4' height='6' fill='#5c3f26'/>" +
          "<rect x='58' y='60' width='56' height='4' fill='#385d7c'/>" +
          "<rect x='58' y='61' width='56' height='2' fill='#7ec4ec'/>" +
          "<rect x='62' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='64' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='65' y='57' width='8' height='3' fill='#4ec961'/>" +
        "</svg>"
    },
    2: {
      description: "Spread out your panels to keep power flowing under clouds.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='20' fill='#8fd0f3'/>" +
          "<rect x='0' y='20' width='160' height='56' fill='#97bf73'/>" +
          "<rect x='12' y='36' width='26' height='20' fill='#e4eae8'/>" +
          "<rect x='14' y='38' width='22' height='16' fill='#1b3654'/>" +
          "<rect x='16' y='40' width='8' height='12' fill='#2f6ea8'/>" +
          "<rect x='26' y='40' width='8' height='12' fill='#2f6ea8'/>" +
          "<rect x='52' y='36' width='26' height='20' fill='#e4eae8'/>" +
          "<rect x='54' y='38' width='22' height='16' fill='#1b3654'/>" +
          "<rect x='56' y='40' width='8' height='12' fill='#2f6ea8'/>" +
          "<rect x='66' y='40' width='8' height='12' fill='#2f6ea8'/>" +
          "<rect x='108' y='36' width='26' height='20' fill='#e4eae8'/>" +
          "<rect x='110' y='38' width='22' height='16' fill='#1b3654'/>" +
          "<rect x='112' y='40' width='8' height='12' fill='#2f6ea8'/>" +
          "<rect x='122' y='40' width='8' height='12' fill='#2f6ea8'/>" +
          "<rect x='8' y='28' width='76' height='34' fill='#1c3452' fill-opacity='0.36'/>" +
          "<rect x='16' y='14' width='58' height='14' fill='#9ad4f5'/>" +
          "<rect x='20' y='8' width='48' height='14' fill='#f8fcff'/>" +
          "<rect x='30' y='4' width='28' height='10' fill='#ffffff'/>" +
          "<rect x='108' y='64' width='40' height='3' fill='#7ec4ec'/>" +
          "<rect x='136' y='56' width='12' height='14' fill='#cfd6d9'/>" +
          "<rect x='138' y='59' width='8' height='4' fill='#4ec961'/>" +
        "</svg>"
    },
    3: {
      description: "Store enough power to handle two evening demand peaks.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='10' fill='#385d7c'/>" +
          "<rect x='0' y='10' width='160' height='8' fill='#c47b3d'/>" +
          "<rect x='0' y='18' width='160' height='6' fill='#e8ab4c'/>" +
          "<rect x='120' y='12' width='18' height='12' fill='#f2c94c'/>" +
          "<rect x='124' y='15' width='10' height='9' fill='#fae078'/>" +
          "<rect x='0' y='24' width='160' height='52' fill='#6d8e58'/>" +
          "<rect x='14' y='52' width='132' height='4' fill='#2b4254'/>" +
          "<rect x='14' y='53' width='132' height='2' fill='#7ec4ec'/>" +
          "<rect x='18' y='34' width='28' height='28' fill='#d5cfc0'/>" +
          "<rect x='21' y='37' width='22' height='10' fill='#385d7c'/>" +
          "<rect x='23' y='38' width='18' height='3' fill='#7ec4ec'/>" +
          "<rect x='37' y='41' width='4' height='4' fill='#f5b82e'/>" +
          "<rect x='24' y='50' width='6' height='8' fill='#485256'/>" +
          "<rect x='34' y='50' width='8' height='7' fill='#7c868a'/>" +
          "<rect x='64' y='38' width='18' height='22' fill='#cfd6d9'/>" +
          "<rect x='66' y='35' width='4' height='3' fill='#f2c94c'/>" +
          "<rect x='76' y='35' width='4' height='3' fill='#f2c94c'/>" +
          "<rect x='67' y='43' width='12' height='8' fill='#222b24'/>" +
          "<rect x='68' y='44' width='10' height='6' fill='#4ec961'/>" +
          "<rect x='92' y='38' width='18' height='22' fill='#cfd6d9'/>" +
          "<rect x='94' y='35' width='4' height='3' fill='#f2c94c'/>" +
          "<rect x='104' y='35' width='4' height='3' fill='#f2c94c'/>" +
          "<rect x='95' y='43' width='12' height='8' fill='#222b24'/>" +
          "<rect x='96' y='44' width='10' height='6' fill='#4ec961'/>" +
          "<rect x='120' y='38' width='18' height='22' fill='#cfd6d9'/>" +
          "<rect x='122' y='35' width='4' height='3' fill='#f2c94c'/>" +
          "<rect x='132' y='35' width='4' height='3' fill='#f2c94c'/>" +
          "<rect x='123' y='43' width='12' height='8' fill='#222b24'/>" +
          "<rect x='124' y='44' width='10' height='6' fill='#4ec961'/>" +
        "</svg>"
    },
    4: {
      description: "Use sunny basins on both sides of the shaded ridge to handle twin peaks.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='20' fill='#9ad4f5'/>" +
          "<rect x='0' y='20' width='160' height='56' fill='#97bf73'/>" +
          "<rect x='60' y='20' width='40' height='42' fill='#537264'/>" +
          "<rect x='70' y='14' width='20' height='26' fill='#768083'/>" +
          "<rect x='74' y='16' width='12' height='10' fill='#a3adb0'/>" +
          "<rect x='4' y='22' width='14' height='14' fill='#768083'/>" +
          "<rect x='142' y='22' width='14' height='14' fill='#768083'/>" +
          "<rect x='22' y='28' width='26' height='18' fill='#e4eae8'/>" +
          "<rect x='24' y='30' width='22' height='14' fill='#1b3654'/>" +
          "<rect x='26' y='32' width='8' height='10' fill='#2f6ea8'/>" +
          "<rect x='36' y='32' width='8' height='10' fill='#2f6ea8'/>" +
          "<rect x='112' y='28' width='26' height='18' fill='#e4eae8'/>" +
          "<rect x='114' y='30' width='22' height='14' fill='#1b3654'/>" +
          "<rect x='116' y='32' width='8' height='10' fill='#2f6ea8'/>" +
          "<rect x='126' y='32' width='8' height='10' fill='#2f6ea8'/>" +
          "<rect x='18' y='62' width='124' height='4' fill='#2b4254'/>" +
          "<rect x='18' y='63' width='124' height='2' fill='#7ec4ec'/>" +
          "<rect x='50' y='50' width='16' height='18' fill='#cfd6d9'/>" +
          "<rect x='52' y='54' width='12' height='5' fill='#222b24'/>" +
          "<rect x='53' y='55' width='10' height='3' fill='#4ec961'/>" +
          "<rect x='94' y='50' width='16' height='18' fill='#cfd6d9'/>" +
          "<rect x='96' y='54' width='12' height='5' fill='#222b24'/>" +
          "<rect x='97' y='55' width='10' height='3' fill='#4ec961'/>" +
        "</svg>"
    },
    5: {
      description: "Ride out two staggered cloud squalls and hold enough reserve for a late storm surge.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='22' fill='#385d7c'/>" +
          "<rect x='0' y='22' width='160' height='54' fill='#7ea862'/>" +
          "<rect x='14' y='8' width='50' height='14' fill='#e8f4fc'/>" +
          "<rect x='22' y='4' width='32' height='10' fill='#ffffff'/>" +
          "<rect x='8' y='24' width='68' height='20' fill='#1c3452' fill-opacity='0.34'/>" +
          "<rect x='94' y='10' width='48' height='14' fill='#d8effc'/>" +
          "<rect x='84' y='34' width='68' height='20' fill='#1c3452' fill-opacity='0.34'/>" +
          "<rect x='18' y='28' width='22' height='16' fill='#e4eae8'/>" +
          "<rect x='20' y='30' width='18' height='12' fill='#1b3654'/>" +
          "<rect x='22' y='32' width='6' height='8' fill='#2f6ea8'/>" +
          "<rect x='30' y='32' width='6' height='8' fill='#2f6ea8'/>" +
          "<rect x='98' y='38' width='22' height='16' fill='#e4eae8'/>" +
          "<rect x='100' y='40' width='18' height='12' fill='#1b3654'/>" +
          "<rect x='102' y='42' width='6' height='8' fill='#2f6ea8'/>" +
          "<rect x='110' y='42' width='6' height='8' fill='#2f6ea8'/>" +
          "<rect x='20' y='64' width='116' height='4' fill='#2b4254'/>" +
          "<rect x='20' y='65' width='116' height='2' fill='#7ec4ec'/>" +
          "<rect x='46' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='48' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='49' y='57' width='8' height='3' fill='#4ec961'/>" +
          "<rect x='68' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='70' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='71' y='57' width='8' height='3' fill='#4ec961'/>" +
        "</svg>"
    },
    6: {
      description: "Pack sunny canyon pockets cleanly while leaving space for two linked batteries.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='20' fill='#9ad4f5'/>" +
          "<rect x='0' y='20' width='160' height='56' fill='#97bf73'/>" +
          "<rect x='0' y='12' width='36' height='64' fill='#768083'/>" +
          "<rect x='6' y='16' width='22' height='14' fill='#a3adb0'/>" +
          "<rect x='124' y='12' width='36' height='64' fill='#768083'/>" +
          "<rect x='132' y='16' width='22' height='14' fill='#a3adb0'/>" +
          "<rect x='42' y='26' width='24' height='18' fill='#e4eae8'/>" +
          "<rect x='44' y='28' width='20' height='14' fill='#1b3654'/>" +
          "<rect x='46' y='30' width='7' height='10' fill='#2f6ea8'/>" +
          "<rect x='55' y='30' width='7' height='10' fill='#2f6ea8'/>" +
          "<rect x='94' y='26' width='24' height='18' fill='#e4eae8'/>" +
          "<rect x='96' y='28' width='20' height='14' fill='#1b3654'/>" +
          "<rect x='98' y='30' width='7' height='10' fill='#2f6ea8'/>" +
          "<rect x='107' y='30' width='7' height='10' fill='#2f6ea8'/>" +
          "<rect x='74' y='52' width='12' height='24' fill='#2b4254'/>" +
          "<rect x='77' y='52' width='6' height='24' fill='#7ec4ec'/>" +
          "<rect x='52' y='52' width='16' height='18' fill='#cfd6d9'/>" +
          "<rect x='54' y='56' width='12' height='5' fill='#222b24'/>" +
          "<rect x='55' y='57' width='10' height='3' fill='#4ec961'/>" +
          "<rect x='92' y='52' width='16' height='18' fill='#cfd6d9'/>" +
          "<rect x='94' y='56' width='12' height='5' fill='#222b24'/>" +
          "<rect x='95' y='57' width='10' height='3' fill='#4ec961'/>" +
        "</svg>"
    },
    7: {
      description: "Use the mid-shift dip to recharge reserves between sweeping clouds and dual peaks.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='22' fill='#5b88ab'/>" +
          "<rect x='0' y='22' width='160' height='54' fill='#8ab56a'/>" +
          "<rect x='10' y='6' width='44' height='12' fill='#e8f4fc'/>" +
          "<rect x='104' y='8' width='44' height='12' fill='#dceefa'/>" +
          "<rect x='6' y='26' width='52' height='18' fill='#1c3452' fill-opacity='0.34'/>" +
          "<rect x='98' y='34' width='56' height='18' fill='#1c3452' fill-opacity='0.34'/>" +
          "<rect x='16' y='30' width='22' height='15' fill='#e4eae8'/>" +
          "<rect x='18' y='32' width='18' height='11' fill='#1b3654'/>" +
          "<rect x='20' y='34' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='28' y='34' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='68' y='28' width='22' height='15' fill='#e4eae8'/>" +
          "<rect x='70' y='30' width='18' height='11' fill='#1b3654'/>" +
          "<rect x='72' y='32' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='80' y='32' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='20' y='64' width='120' height='4' fill='#2b4254'/>" +
          "<rect x='20' y='65' width='120' height='2' fill='#7ec4ec'/>" +
          "<rect x='48' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='50' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='51' y='57' width='8' height='3' fill='#4ec961'/>" +
          "<rect x='74' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='76' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='77' y='57' width='8' height='3' fill='#4ec961'/>" +
          "<rect x='100' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='102' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='103' y='57' width='8' height='3' fill='#4ec961'/>" +
        "</svg>"
    },
    8: {
      description: "Store early surplus and manage reserves across fading dusk and staggered clouds.",
      previewSvg:
        "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
          "<rect x='0' y='0' width='160' height='9' fill='#264158'/>" +
          "<rect x='0' y='9' width='160' height='8' fill='#7c4f58'/>" +
          "<rect x='0' y='17' width='160' height='7' fill='#d4833f'/>" +
          "<rect x='122' y='13' width='16' height='11' fill='#f2c94c'/>" +
          "<rect x='126' y='16' width='8' height='8' fill='#fae078'/>" +
          "<rect x='0' y='24' width='160' height='52' fill='#5e7e4c'/>" +
          "<rect x='12' y='12' width='44' height='11' fill='#d8effc'/>" +
          "<rect x='10' y='25' width='52' height='16' fill='#1c3452' fill-opacity='0.36'/>" +
          "<rect x='84' y='34' width='58' height='16' fill='#1c3452' fill-opacity='0.36'/>" +
          "<rect x='18' y='28' width='22' height='15' fill='#e4eae8'/>" +
          "<rect x='20' y='30' width='18' height='11' fill='#1b3654'/>" +
          "<rect x='22' y='32' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='30' y='32' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='98' y='28' width='22' height='15' fill='#e4eae8'/>" +
          "<rect x='100' y='30' width='18' height='11' fill='#1b3654'/>" +
          "<rect x='102' y='32' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='110' y='32' width='6' height='7' fill='#2f6ea8'/>" +
          "<rect x='16' y='64' width='128' height='4' fill='#2b4254'/>" +
          "<rect x='16' y='65' width='128' height='2' fill='#7ec4ec'/>" +
          "<rect x='42' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='44' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='45' y='57' width='8' height='3' fill='#4ec961'/>" +
          "<rect x='72' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='74' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='75' y='57' width='8' height='3' fill='#4ec961'/>" +
          "<rect x='102' y='52' width='14' height='16' fill='#cfd6d9'/>" +
          "<rect x='104' y='56' width='10' height='5' fill='#222b24'/>" +
          "<rect x='105' y='57' width='8' height='3' fill='#4ec961'/>" +
        "</svg>"
    }
  };

  function buildFallbackCardPreviewSvg() {
    return (
      "<svg viewBox='0 0 160 76' shape-rendering='crispEdges' aria-hidden='true'>" +
        "<rect x='0' y='0' width='160' height='22' fill='#9ad4f5'/>" +
        "<rect x='132' y='4' width='14' height='14' fill='#f2c94c'/>" +
        "<rect x='0' y='22' width='160' height='54' fill='#97bf73'/>" +
        "<rect x='22' y='34' width='26' height='18' fill='#e4eae8'/>" +
        "<rect x='24' y='36' width='22' height='14' fill='#1b3654'/>" +
        "<rect x='26' y='38' width='8' height='10' fill='#2f6ea8'/>" +
        "<rect x='36' y='38' width='8' height='10' fill='#2f6ea8'/>" +
        "<rect x='66' y='34' width='26' height='18' fill='#e4eae8'/>" +
        "<rect x='68' y='36' width='22' height='14' fill='#1b3654'/>" +
        "<rect x='70' y='38' width='8' height='10' fill='#2f6ea8'/>" +
        "<rect x='80' y='38' width='8' height='10' fill='#2f6ea8'/>" +
        "<rect x='112' y='40' width='18' height='20' fill='#cfd6d9'/>" +
        "<rect x='115' y='45' width='12' height='6' fill='#222b24'/>" +
        "<rect x='116' y='46' width='10' height='4' fill='#4ec961'/>" +
      "</svg>"
    );
  }

  function renderLevelSelect() {
    levelListEl.innerHTML = "";
    LEVELS.forEach(function (lvl, idx) {
      const levelPos = idx + 1;
      const unlocked = levelPos <= saveData.unlockedLevel;
      const best = saveData.bestScores[lvl.id] || 0;
      const cleared = unlocked && (best > 0 || levelPos < saveData.unlockedLevel);
      const statusText = !unlocked ? "Locked" : (cleared ? "Cleared" : "Available");
      const statusClass = !unlocked ? "status-locked" : (cleared ? "status-cleared" : "status-available");
      const meta = LEVEL_CARD_META[lvl.id] || {
        description: lvl.subtitle,
        previewSvg: buildFallbackCardPreviewSvg()
      };

      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card" + (cleared ? " is-cleared" : "") + (!unlocked ? " is-locked" : "");
      card.disabled = !unlocked;
      card.setAttribute("data-level-id", String(lvl.id));

      const top = document.createElement("div");
      top.className = "level-card-top";
      top.innerHTML =
        "<span class='level-card-num'>Level " + lvl.id + "</span>" +
        "<span class='level-card-status " + statusClass + "'>" + statusText + "</span>";

      const preview = document.createElement("div");
      preview.className = "level-card-preview";
      preview.innerHTML = meta.previewSvg;

      const title = document.createElement("h3");
      title.className = "level-card-title";
      title.textContent = lvl.name;

      const desc = document.createElement("p");
      desc.className = "level-card-desc";
      desc.textContent = meta.description;

      const footer = document.createElement("div");
      footer.className = "level-card-footer";
      if (!unlocked) {
        const prevLevelId = LEVELS[idx - 1] ? LEVELS[idx - 1].id : (lvl.id - 1);
        footer.innerHTML = "<span class='level-card-lock-note'>Clear Level " + prevLevelId + " first</span>";
      } else {
        const leftHtml = best > 0
          ? "<span class='level-card-score'>Best: " + best + "</span>"
          : "<span class='level-card-score'>Shift: " + lvl.duration + "s</span>";
        const ctaText = cleared ? "Replay →" : "Start Shift →";
        footer.innerHTML = leftHtml + "<span class='level-card-cta'>" + ctaText + "</span>";
      }

      card.appendChild(top);
      card.appendChild(preview);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(footer);

      if (unlocked) {
        card.addEventListener("click", function () {
          startLevelWithTransition(idx);
        });
      }

      levelListEl.appendChild(card);
    });
  }

  function buildBlackoutTip() {
    const anyPanels = state.equipment.some(function (eq) { return eq.type === "panel"; });
    if (!anyPanels) {
      return "Tip: Place solar panels on bright sunny grass tiles before starting the shift.";
    }

    const disconnectedBatt = state.equipment.some(function (eq) {
      return eq.type === "battery" && !eq.connected;
    });
    if (disconnectedBatt) {
      return "Tip: Connect every battery — place it beside a solar panel, power line, or power station.";
    }

    const shadedPanel = state.equipment.some(function (eq) {
      return eq.type === "panel" && state.grid[eq.row][eq.col].type === "shade";
    });
    if (shadedPanel) {
      return "Tip: Move shaded panels onto bright sunny grass for full 10 kW output.";
    }

    if (state.remaining.panels > 0) {
      return "Tip: Place your remaining solar panel" + (state.remaining.panels > 1 ? "s" : "") + " on sunny tiles to increase supply.";
    }

    if (state.remaining.batteries > 0) {
      return "Tip: Place and link your remaining battery storage before starting to handle demand spikes.";
    }

    const cloudedPanel = state.equipment.some(function (eq) {
      return eq.type === "panel" && isTileUnderCloud(eq.col, eq.row, state.activeClouds);
    });
    if (cloudedPanel) {
      return "Tip: Spread panels across lanes and charge batteries early so cloud sweeps don't drain the grid.";
    }

    if (state.sunFactor < 0.85) {
      return "Tip: Store surplus energy early in connected batteries to cover evening demand peaks.";
    }

    return "Tip: Charge connected batteries during low demand so stored reserve covers peak loads.";
  }

  function getCampaignTotalScore() {
    let total = 0;
    for (let i = 0; i < LEVELS.length; i++) {
      total += saveData.bestScores[LEVELS[i].id] || 0;
    }
    return total;
  }

  function renderShiftHistoryChart() {
    if (!resultChartBox || !resultChartSvg || !resultChartSummary) return;
    const samples = state.shiftHistory;
    if (!Array.isArray(samples) || samples.length === 0) {
      resultChartBox.classList.add("hidden");
      return;
    }

    const w = 280;
    const h = 84;
    const padL = 26;
    const padR = 8;
    const padT = 8;
    const padB = 16;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    let maxKw = 20;
    let minSup = samples[0].supplyKw;
    let maxSup = samples[0].supplyKw;
    let minDem = samples[0].demandKw;
    let maxDem = samples[0].demandKw;
    let shortageCount = 0;

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (s.supplyKw > maxKw) maxKw = s.supplyKw;
      if (s.demandKw > maxKw) maxKw = s.demandKw;
      if (s.supplyKw < minSup) minSup = s.supplyKw;
      if (s.supplyKw > maxSup) maxSup = s.supplyKw;
      if (s.demandKw < minDem) minDem = s.demandKw;
      if (s.demandKw > maxDem) maxDem = s.demandKw;
      if (s.shortage) shortageCount++;
    }
    maxKw = Math.ceil(maxKw / 10) * 10;
    const maxT = Math.max(1, samples[samples.length - 1].t);

    function xPos(idx) {
      if (samples.length === 1) return padL + plotW / 2;
      if (maxT > 0 && samples[samples.length - 1].t > 0) {
        return padL + (samples[idx].t / maxT) * plotW;
      }
      return padL + (idx / Math.max(1, samples.length - 1)) * plotW;
    }
    function yPos(kw) {
      return padT + plotH - (Math.max(0, kw) / maxKw) * plotH;
    }

    let shortageRects = "";
    for (let i = 0; i < samples.length; i++) {
      if (!samples[i].shortage) continue;
      const xStart = i === 0 ? padL : (xPos(i - 1) + xPos(i)) / 2;
      const xEnd = i === samples.length - 1 ? (padL + plotW) : (xPos(i) + xPos(i + 1)) / 2;
      const rectW = Math.max(4, xEnd - xStart);
      shortageRects +=
        "<rect x='" + xStart.toFixed(1) + "' y='" + padT + "' width='" + rectW.toFixed(1) + "' height='" + plotH + "' fill='rgba(169, 68, 56, 0.24)'/>" +
        "<rect x='" + xStart.toFixed(1) + "' y='" + (padT + plotH - 3) + "' width='" + rectW.toFixed(1) + "' height='3' fill='#a94438'/>";
    }

    const supplyPts = [];
    const demandPts = [];
    for (let i = 0; i < samples.length; i++) {
      const x = xPos(i).toFixed(1);
      supplyPts.push(x + "," + yPos(samples[i].supplyKw).toFixed(1));
      demandPts.push(x + "," + yPos(samples[i].demandKw).toFixed(1));
    }

    const summaryText =
      samples.length + " samples (" + Math.round(maxT) + "s active): Supply " +
      formatKw(minSup) + "–" + formatKw(maxSup) + " kW, Demand " +
      formatKw(minDem) + "–" + formatKw(maxDem) + " kW; " +
      (shortageCount === 0 ? "no shortage periods." : shortageCount + " shortage sample" + (shortageCount === 1 ? "" : "s") + ".");

    const supplyShape = samples.length === 1
      ? "<circle cx='" + xPos(0).toFixed(1) + "' cy='" + yPos(samples[0].supplyKw).toFixed(1) + "' r='3.5' fill='#3a7346'/>"
      : "<polyline fill='none' stroke='#3a7346' stroke-width='2.5' points='" + supplyPts.join(" ") + "'/>";
    const demandShape = samples.length === 1
      ? "<circle cx='" + xPos(0).toFixed(1) + "' cy='" + yPos(samples[0].demandKw).toFixed(1) + "' r='3' fill='#264158'/>"
      : "<polyline fill='none' stroke='#264158' stroke-width='2' stroke-dasharray='4 3' points='" + demandPts.join(" ") + "'/>";

    resultChartSvg.innerHTML =
      "<svg viewBox='0 0 " + w + " " + h + "' role='img' aria-label='" + summaryText.replace(/'/g, "") + "'>" +
        "<line x1='" + padL + "' y1='" + padT + "' x2='" + padL + "' y2='" + (padT + plotH) + "' stroke='#2c382e' stroke-width='1'/>" +
        "<line x1='" + padL + "' y1='" + (padT + plotH) + "' x2='" + (padL + plotW) + "' y2='" + (padT + plotH) + "' stroke='#2c382e' stroke-width='1'/>" +
        "<line x1='" + padL + "' y1='" + (padT + plotH / 2).toFixed(1) + "' x2='" + (padL + plotW) + "' y2='" + (padT + plotH / 2).toFixed(1) + "' stroke='#d9d0b8' stroke-width='1'/>" +
        shortageRects +
        demandShape +
        supplyShape +
        "<text x='" + (padL - 3) + "' y='" + (padT + 7) + "' font-size='8' font-family='monospace' text-anchor='end' fill='#46604b'>" + maxKw + "</text>" +
        "<text x='" + (padL - 3) + "' y='" + (padT + plotH) + "' font-size='8' font-family='monospace' text-anchor='end' fill='#46604b'>0</text>" +
        "<text x='" + padL + "' y='" + (h - 4) + "' font-size='8' font-family='monospace' text-anchor='start' fill='#46604b'>0s</text>" +
        "<text x='" + (padL + plotW) + "' y='" + (h - 4) + "' font-size='8' font-family='monospace' text-anchor='end' fill='#46604b'>" + Math.round(maxT) + "s</text>" +
      "</svg>";

    resultChartSummary.textContent = summaryText;
    resultChartBox.classList.remove("hidden");
  }

  function showResultOverlay(won, finalScore, isNewBest) {
    const lvl = state.level;
    const isCampaignComplete = won && state.levelIndex === LEVELS.length - 1;

    if (resultBox) {
      resultBox.classList.toggle("is-loss", !won);
    }

    if (isCampaignComplete) {
      if (resultKicker) resultKicker.textContent = "All " + LEVELS.length + " Shifts Cleared";
      resultTitle.textContent = "Campaign Complete!";
      resultReason.textContent = "You balanced the Solar Farm grid across all " + LEVELS.length + " shifts.";
    } else if (won) {
      if (resultKicker) resultKicker.textContent = "Level " + lvl.id + " Cleared";
      resultTitle.textContent = lvl.name;
      resultReason.textContent = "Grid stayed online until the end of the shift.";
    } else {
      if (resultKicker) resultKicker.textContent = "Level " + lvl.id + " · " + lvl.name;
      resultTitle.textContent = "Grid Blackout";
      resultReason.textContent = state.shortageReason || "Blackout meter reached 100% when demand exceeded supply.";
    }

    if (resultLossBox && resultShortfall && resultTip) {
      if (won) {
        resultLossBox.classList.add("hidden");
      } else {
        const shortfallKw = Math.max(0.1, state.unmetKw || Math.max(0, state.currentDemandKw - state.totalGenKw));
        const suppliedKw = Math.round((state.totalGenKw + state.batteryDischargeKw) * 10) / 10;
        resultShortfall.textContent =
          "Final Shortfall: -" + formatKw(shortfallKw) + " kW (" +
          formatKw(suppliedKw) + " kW supplied vs " + formatKw(state.currentDemandKw) + " kW demand)";
        resultTip.textContent = buildBlackoutTip();
        resultLossBox.classList.remove("hidden");
      }
    }

    resultScore.textContent = String(finalScore);
    if (resultNewBest) {
      resultNewBest.classList.toggle("hidden", !isNewBest);
    }
    resultBest.textContent = String(saveData.bestScores[lvl.id] || 0);

    if (resultPerfSummary && perfDemandMet && perfPeakDemand && perfLowestBattery) {
      const m = state.metrics;
      const totalActive = Math.max(0, m.activeSeconds);
      const metSec = Math.max(0, Math.min(totalActive, m.demandMetSeconds));
      const metPct = totalActive > 0 ? Math.round((metSec / totalActive) * 100) : 0;
      perfDemandMet.textContent =
        Math.round(metSec) + "s / " + Math.round(totalActive) + "s (" + metPct + "%)";
      perfPeakDemand.textContent =
        formatKw(Math.max(m.peakDemandKw, state.currentDemandKw)) + " kW";
      if (m.minBatteryKwh === null) {
        perfLowestBattery.textContent = "No battery placed";
      } else {
        perfLowestBattery.textContent =
          Math.round(m.minBatteryKwh) + " kWh (" + Math.round(m.minBatteryPct) + "%)";
      }
      resultPerfSummary.classList.remove("hidden");
    }

    renderShiftHistoryChart();

    if (isCampaignComplete) {
      let total = 0;
      if (resultCampaignList) {
        resultCampaignList.innerHTML = "";
        LEVELS.forEach(function (item) {
          const itemBest = saveData.bestScores[item.id] || 0;
          total += itemBest;
          const row = document.createElement("div");
          row.className = "campaign-row";
          row.innerHTML =
            "<span>" + item.id + ". " + item.name + "</span>" +
            "<strong>" + itemBest + "</strong>";
          resultCampaignList.appendChild(row);
        });
        resultCampaignList.classList.remove("hidden");
      } else {
        total = getCampaignTotalScore();
      }
      resultTotal.textContent = String(total);
      resultTotalRow.classList.remove("hidden");

      // Let player replay any level directly from Campaign Complete
      resultReplayList.innerHTML = "";
      LEVELS.forEach(function (item, idx) {
        const rBtn = document.createElement("button");
        rBtn.type = "button";
        rBtn.className = "btn btn-small";
        rBtn.textContent = "Replay L" + item.id;
        rBtn.setAttribute("aria-label", "Replay Level " + item.id + ": " + item.name);
        rBtn.addEventListener("click", function () {
          startLevelWithTransition(idx);
        });
        resultReplayList.appendChild(rBtn);
      });
      resultReplayList.classList.remove("hidden");
    } else {
      if (resultCampaignList) resultCampaignList.classList.add("hidden");
      resultTotalRow.classList.add("hidden");
      resultReplayList.classList.add("hidden");
    }

    const hasNext = won && state.levelIndex + 1 < LEVELS.length;
    btnNextLevel.classList.toggle("hidden", !hasNext);
    if (btnRetrySame) {
      btnRetrySame.classList.toggle("hidden", !state.startingLayout);
    }
    if (btnRetry) {
      btnRetry.classList.toggle("hidden", isCampaignComplete);
      btnRetry.textContent = won ? "Replay" : "Retry";
      btnRetry.classList.toggle("btn-primary", !won);
    }
    if (btnResultMenu) {
      btnResultMenu.classList.toggle("btn-primary", isCampaignComplete);
    }
    showOnlyOverlay(overlayResult);
  }

  // =========================================================================
  // Canvas Pixel-Art Sprites & Rendering
  // =========================================================================

  function isEquipmentToolActive() {
    return (
      state.screen === "playing" &&
      (state.phase === "setup" || state.phase === "running") &&
      (state.tool === "panel" || state.tool === "battery" || (state.tool === "move" && !!state.movingItem))
    );
  }

  function render() {
    if (!state.level) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const level = state.level;
    const s = CFG.TILE_SIZE;
    const strongGrid = isEquipmentToolActive();

    // 1. Draw base terrain tiles
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        drawTerrainTile(c, r, state.grid[r][c].type, strongGrid);
      }
    }

    // 2. Draw power lines & hub connections on top of grass
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        const type = state.grid[r][c].type;
        if (type === "powerline") {
          drawPowerLineTile(c, r);
        } else if (type === "hub") {
          drawPowerStationTile(c, r);
        }
      }
    }

    // 3. Draw obstacles (trees, rocks)
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        const type = state.grid[r][c].type;
        if (type === "tree") drawTreeTile(c, r);
        else if (type === "rock") drawRockTile(c, r);
      }
    }

    // 4. Draw equipment (panels & batteries)
    for (let i = 0; i < state.equipment.length; i++) {
      const eq = state.equipment[i];
      const isSelectedMove = state.tool === "move" && state.movingItem === eq;
      const alpha = isSelectedMove ? 0.78 : 1;
      if (eq.type === "panel") {
        drawSolarPanel(eq.col, eq.row, eq.outputKw, alpha);
      } else {
        drawBatteryUnit(eq.col, eq.row, eq.charge, eq.connected, alpha);
      }
      if (isSelectedMove) {
        drawMoveSelectedHighlight(eq.col, eq.row);
      }
    }

    // 4b. Show valid destination tiles when moving equipment
    if (state.screen === "playing" && (state.phase === "setup" || state.phase === "running") && state.tool === "move" && state.movingItem) {
      drawMoveDestinations(state.movingItem);
    }

    // 5. Draw animated power flow dots along links
    drawPowerFlowPulses();

    // 6. Draw lane cloud warnings and active moving cloud shadows
    drawCloudWarnings(s);
    drawActiveClouds(s);

    // 7. Evening sunset tint in Level 3 when sunlight drops
    if (state.sunFactor < 0.98) {
      const dimAlpha = Math.min(0.28, (1 - state.sunFactor) * 0.55);
      ctx.fillStyle = "rgba(28, 42, 66, " + dimAlpha.toFixed(3) + ")";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 8. Placement preview on hover, keyboard tile cursor, or brief touch tap feedback (only during gameplay)
    if (state.screen === "playing" && (state.phase === "setup" || state.phase === "running")) {
      if (state.tool === "inspect") {
        const pinnedEq = getEquipmentById(state.pinnedUnitId);
        if (pinnedEq) {
          drawInspectHighlight(pinnedEq.col, pinnedEq.row, "pinned");
        }
        if (state.inspectedTile) {
          drawInspectHighlight(state.inspectedTile.col, state.inspectedTile.row, true);
        }
      }
      const previewTile = state.hoverTile || (state.boardFocused ? state.keyboardTile : null);
      if (previewTile) {
        drawHoverPreview(previewTile.col, previewTile.row);
      } else if (state.tapFeedback && state.animTime < state.tapFeedback.until) {
        drawTapFeedbackPreview(state.tapFeedback);
      }
      if (state.boardFocused && !state.paused) {
        drawKeyboardCursor(state.keyboardTile.col, state.keyboardTile.row);
      }
    }

    // 9. Animated Sun badge in top-right corner of farm
    drawSunBadge();
  }

  function isRestrictedTile(col, row) {
    if (row < 0 || row >= state.level.rows || col < 0 || col >= state.level.cols) return false;
    return state.grid[row][col].type === "restricted";
  }

  function drawTerrainTile(col, row, type, strongGrid) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    if (type === "shade") {
      // Cooler slate-moss green with a distinct diagonal hatch pattern
      ctx.fillStyle = (col + row) % 2 === 0 ? "#537264" : "#4d6b5d";
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = "#3e594d";
      for (let d = 6; d < s - 6; d += 12) {
        ctx.fillRect(x + d, y + 8, 6, 3);
        ctx.fillRect(x + s - d - 6, y + 24, 6, 3);
        ctx.fillRect(x + d, y + 40, 6, 3);
        ctx.fillRect(x + s - d - 6, y + 52, 6, 3);
      }
      ctx.fillStyle = "#628273";
      ctx.fillRect(x + 14, y + 16, 4, 4);
      ctx.fillRect(x + 42, y + 32, 4, 4);
    } else if (type === "restricted") {
      // Compacted dirt farm road with wheel ruts and curb stones
      ctx.fillStyle = "#cbb388";
      ctx.fillRect(x, y, s, s);

      const joinV = isRestrictedTile(col, row - 1) || isRestrictedTile(col, row + 1);
      const joinH = isRestrictedTile(col - 1, row) || isRestrictedTile(col + 1, row);

      ctx.fillStyle = "#8a724d";
      if (joinV || !joinH) {
        // Curb edges + vertical wheel ruts
        ctx.fillRect(x + 4, y, 3, s);
        ctx.fillRect(x + s - 7, y, 3, s);
        ctx.fillStyle = "#a3885d";
        ctx.fillRect(x + 17, y, 8, s);
        ctx.fillRect(x + 39, y, 8, s);
      } else {
        // Horizontal curb edges + wheel ruts
        ctx.fillRect(x, y + 4, s, 3);
        ctx.fillRect(x, y + s - 7, s, 3);
        ctx.fillStyle = "#a3885d";
        ctx.fillRect(x, y + 17, s, 8);
        ctx.fillRect(x, y + 39, s, 8);
      }
      ctx.fillStyle = "#7a6442";
      ctx.fillRect(x + 28, y + 14, 4, 4);
      ctx.fillRect(x + 32, y + 44, 4, 4);
    } else {
      // Brighter sunny meadow grass with crisp grass tufts and occasional blossom accent
      ctx.fillStyle = (col + row) % 2 === 0 ? "#97bf73" : "#90b86b";
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = "#acd188";
      ctx.fillRect(x + 10, y + 14, 4, 2);
      ctx.fillRect(x + 12, y + 12, 2, 4);
      ctx.fillRect(x + 44, y + 44, 4, 2);
      ctx.fillRect(x + 46, y + 42, 2, 4);
      ctx.fillStyle = "#7ba359";
      ctx.fillRect(x + 30, y + 26, 4, 2);
      if ((col * 3 + row * 5) % 4 === 0 && type === "sunny") {
        ctx.fillStyle = "#f2c94c";
        ctx.fillRect(x + 48, y + 16, 3, 3);
        ctx.fillStyle = "#fbf7ea";
        ctx.fillRect(x + 16, y + 48, 3, 3);
      }
    }

    // Subtle grid lines during play, clearer when an equipment placement tool is active
    if (strongGrid) {
      ctx.strokeStyle = "rgba(31, 66, 39, 0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
      if (isBuildableTile(type) && !getEquipmentAt(col, row)) {
        ctx.fillStyle = "rgba(251, 247, 234, 0.45)";
        ctx.fillRect(x + 2, y + 2, 3, 2);
        ctx.fillRect(x + 2, y + 2, 2, 3);
      }
    } else {
      ctx.strokeStyle = "rgba(31, 66, 39, 0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }
  }

  function isLineOrHub(col, row) {
    if (row < 0 || row >= state.level.rows || col < 0 || col >= state.level.cols) return false;
    const t = state.grid[row][col].type;
    return t === "powerline" || t === "hub";
  }

  function drawPowerLineTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;
    const cx = x + s / 2;
    const cy = y + s / 2;

    // Outer insulated sleeve
    ctx.fillStyle = "#2b4254";
    if (isLineOrHub(col - 1, row)) ctx.fillRect(x, cy - 3, s / 2, 6);
    if (isLineOrHub(col + 1, row)) ctx.fillRect(cx, cy - 3, s / 2, 6);
    if (isLineOrHub(col, row - 1)) ctx.fillRect(cx - 3, y, 6, s / 2);
    if (isLineOrHub(col, row + 1)) ctx.fillRect(cx - 3, cy, 6, s / 2);

    // Sky-blue live cable core
    ctx.fillStyle = "#7ec4ec";
    if (isLineOrHub(col - 1, row)) ctx.fillRect(x, cy - 1, s / 2, 2);
    if (isLineOrHub(col + 1, row)) ctx.fillRect(cx, cy - 1, s / 2, 2);
    if (isLineOrHub(col, row - 1)) ctx.fillRect(cx - 1, y, 2, s / 2);
    if (isLineOrHub(col, row + 1)) ctx.fillRect(cx - 1, cy, 2, s / 2);

    // Pylon post with cream insulator cap
    ctx.fillStyle = "#5c432c";
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    ctx.fillStyle = "#fbf7ea";
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }

  function drawPowerStationTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Concrete foundation pad (strictly inside tile)
    ctx.fillStyle = "#d5cfc0";
    ctx.fillRect(x + 5, y + 6, s - 10, s - 10);
    ctx.strokeStyle = "#2c382e";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, y + 7, s - 12, s - 12);

    // Stepped substation roof silhouette
    ctx.fillStyle = "#385d7c";
    ctx.fillRect(x + 9, y + 10, s - 18, 22);
    ctx.fillStyle = "#7ec4ec";
    ctx.fillRect(x + 12, y + 12, s - 24, 5);
    ctx.fillStyle = "#264158";
    ctx.fillRect(x + 9, y + 29, s - 18, 3);

    // Control door & transformer fins
    ctx.fillStyle = "#485256";
    ctx.fillRect(x + 14, y + 36, 12, 16);
    ctx.fillStyle = "#fbf7ea";
    ctx.fillRect(x + 22, y + 43, 2, 3);

    ctx.fillStyle = "#7c868a";
    ctx.fillRect(x + 32, y + 36, 16, 14);
    ctx.fillStyle = "#505a5e";
    ctx.fillRect(x + 35, y + 38, 3, 10);
    ctx.fillRect(x + 41, y + 38, 3, 10);

    // Small amber station light
    const pulseOn = prefersReducedMotion() ? true : (Math.floor(state.animTime * 3) % 2 === 0);
    ctx.fillStyle = "#2c382e";
    ctx.fillRect(x + 40, y + 16, 8, 8);
    ctx.fillStyle = pulseOn ? "#f5b82e" : "#d9921e";
    ctx.fillRect(x + 41, y + 17, 6, 6);
    ctx.fillStyle = "#ffe58f";
    ctx.fillRect(x + 42, y + 18, 3, 3);
  }

  function drawTreeTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Ground shadow
    ctx.fillStyle = "rgba(31, 52, 34, 0.3)";
    ctx.fillRect(x + 14, y + 46, 36, 10);

    // Trunk
    ctx.fillStyle = "#5c3f26";
    ctx.fillRect(x + 26, y + 40, 12, 16);
    ctx.fillStyle = "#785536";
    ctx.fillRect(x + 28, y + 41, 4, 14);

    // Distinct layered pixel foliage canopy
    ctx.fillStyle = "#224228";
    ctx.fillRect(x + 10, y + 16, 44, 26);
    ctx.fillRect(x + 16, y + 10, 32, 34);
    ctx.fillStyle = "#34633c";
    ctx.fillRect(x + 13, y + 14, 38, 24);
    ctx.fillRect(x + 18, y + 11, 28, 28);
    ctx.fillStyle = "#4d8756";
    ctx.fillRect(x + 17, y + 14, 18, 12);
    ctx.fillRect(x + 22, y + 22, 10, 8);
  }

  function drawRockTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Shadow
    ctx.fillStyle = "rgba(31, 52, 34, 0.28)";
    ctx.fillRect(x + 10, y + 44, 44, 10);

    // Main faceted boulder silhouette inside tile
    ctx.fillStyle = "#2c382e";
    ctx.fillRect(x + 10, y + 22, 38, 28);
    ctx.fillRect(x + 16, y + 16, 26, 32);

    ctx.fillStyle = "#768083";
    ctx.fillRect(x + 12, y + 24, 34, 24);
    ctx.fillRect(x + 18, y + 18, 22, 26);

    // Sunlit top-left rock facets
    ctx.fillStyle = "#a3adb0";
    ctx.fillRect(x + 16, y + 20, 18, 12);
    ctx.fillRect(x + 13, y + 26, 12, 10);
    ctx.fillStyle = "#c9d2d4";
    ctx.fillRect(x + 18, y + 21, 10, 4);

    // Small companion stone on bottom-right
    ctx.fillStyle = "#2c382e";
    ctx.fillRect(x + 38, y + 36, 16, 14);
    ctx.fillStyle = "#8a9497";
    ctx.fillRect(x + 40, y + 38, 12, 10);
  }

  function drawSolarPanel(col, row, outputKw, alpha) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    ctx.globalAlpha = typeof alpha === "number" ? alpha : 1;

    // Ground shadow & support legs
    ctx.fillStyle = "rgba(25, 34, 28, 0.32)";
    ctx.fillRect(x + 10, y + 16, 46, 40);
    ctx.fillStyle = "#485256";
    ctx.fillRect(x + 16, y + 50, 6, 6);
    ctx.fillRect(x + 42, y + 50, 6, 6);

    // Crisp cream-silver panel frame
    ctx.fillStyle = "#2c382e";
    ctx.fillRect(x + 7, y + 9, 50, 43);
    ctx.fillStyle = "#e4eae8";
    ctx.fillRect(x + 9, y + 11, 46, 39);

    // Deep navy backing & 6 distinct blue solar cells
    ctx.fillStyle = "#1b3654";
    ctx.fillRect(x + 11, y + 13, 42, 35);

    const cellCols = 3;
    const cellRows = 2;
    for (let r = 0; r < cellRows; r++) {
      for (let c = 0; c < cellCols; c++) {
        const cx = x + 13 + c * 13;
        const cy = y + 15 + r * 16;
        ctx.fillStyle = "#2f6ea8";
        ctx.fillRect(cx, cy, 11, 14);
        ctx.fillStyle = "#5aa2e0";
        ctx.fillRect(cx, cy, 11, 3);
      }
    }

    // Animated sun glint when producing high output (suppressed under reduced motion)
    if (!prefersReducedMotion() && outputKw >= 8) {
      const glintStep = Math.floor(state.animTime * 2 + col) % 4;
      if (glintStep === 0) {
        ctx.fillStyle = "#bae2fc";
        ctx.fillRect(x + 15, y + 17, 6, 4);
      }
    }

    // Compact kW badge inside bottom of tile
    ctx.fillStyle = "#1f2e24";
    ctx.fillRect(x + 12, y + 46, 40, 12);
    ctx.fillStyle = outputKw >= 8 ? "#b6eb9d" : "#f3d488";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(formatKw(outputKw) + "kW", x + 32, y + 55);

    ctx.globalAlpha = 1;
  }

  function drawBatteryUnit(col, row, charge, connected, alpha) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    ctx.globalAlpha = typeof alpha === "number" ? alpha : 1;

    // Shadow
    ctx.fillStyle = "rgba(25, 34, 28, 0.32)";
    ctx.fillRect(x + 14, y + 15, 38, 41);

    // Twin top terminals with sunflower-yellow caps
    ctx.fillStyle = "#3b4447";
    ctx.fillRect(x + 18, y + 7, 8, 6);
    ctx.fillRect(x + 38, y + 7, 8, 6);
    ctx.fillStyle = "#f2c94c";
    ctx.fillRect(x + 19, y + 8, 6, 3);
    ctx.fillRect(x + 39, y + 8, 6, 3);

    // Upright steel-cream casing
    ctx.fillStyle = "#cfd6d9";
    ctx.fillRect(x + 12, y + 13, 40, 41);
    ctx.fillStyle = "#95a0a3";
    ctx.fillRect(x + 14, y + 15, 36, 37);
    ctx.strokeStyle = connected ? "#2c382e" : "#b37428";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 12, y + 13, 40, 41);

    // Green charge strip window
    ctx.fillStyle = "#222b24";
    ctx.fillRect(x + 17, y + 20, 30, 15);

    const pct = Math.max(0, Math.min(1, charge / CFG.BATTERY_CAPACITY));
    const fillW = Math.round(26 * pct);
    if (fillW > 0) {
      ctx.fillStyle = "#4ec961";
      ctx.fillRect(x + 19, y + 22, fillW, 11);
      ctx.fillStyle = "#8ce89a";
      ctx.fillRect(x + 19, y + 22, fillW, 3);
    }

    // Connection status indicator inside tile
    ctx.fillStyle = "#1f2e24";
    ctx.fillRect(x + 14, y + 40, 36, 11);
    ctx.fillStyle = connected ? "#88e091" : "#f2c94c";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(connected ? "LINK" : "NO LINK", x + 32, y + 48);

    ctx.globalAlpha = 1;
  }

  function drawPowerFlowPulses() {
    if (state.totalGenKw <= 0 && state.phase === "setup") return;
    const s = CFG.TILE_SIZE;
    const pulse = prefersReducedMotion() ? 0.5 : ((state.animTime * 1.4) % 1);

    ctx.fillStyle = "#f5e37d";
    for (let i = 0; i < state.equipment.length; i++) {
      const eq = state.equipment[i];
      if (eq.type !== "battery" || !eq.connected) continue;

      // Animate tiny dot between connected battery and adjacent panel/line
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let d = 0; d < dirs.length; d++) {
        const nc = eq.col + dirs[d][0];
        const nr = eq.row + dirs[d][1];
        if (nr < 0 || nr >= state.level.rows || nc < 0 || nc >= state.level.cols) continue;
        const tileType = state.grid[nr][nc].type;
        const neighborEq = getEquipmentAt(nc, nr);
        if (tileType === "powerline" || tileType === "hub" || (neighborEq && neighborEq.type === "panel")) {
          const x1 = (eq.col + 0.5) * s;
          const y1 = (eq.row + 0.5) * s;
          const x2 = (nc + 0.5) * s;
          const y2 = (nr + 0.5) * s;
          const px = x2 + (x1 - x2) * pulse;
          const py = y2 + (y1 - y2) * pulse;
          ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4);
          break;
        }
      }
    }
  }

  function drawCloudWarnings(s) {
    if (state.warningLanes.length === 0) return;
    const pulse = prefersReducedMotion() ? true : (Math.floor(state.animTime * 4) % 2 === 0);

    for (let i = 0; i < state.warningLanes.length; i++) {
      const w = state.warningLanes[i];
      const y = w.rowStart * s;
      const h = w.rowCount * s;

      // Smooth pulsing sky-blue wash (always visible over bright terrain)
      ctx.fillStyle = pulse ? "rgba(126, 196, 236, 0.36)" : "rgba(126, 196, 236, 0.2)";
      ctx.fillRect(0, y, canvas.width, h);

      ctx.strokeStyle = "#264158";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(2, y + 2, canvas.width - 4, h - 4);
      ctx.setLineDash([]);

      // High-contrast warning badge with sunflower-yellow border
      ctx.fillStyle = "#264158";
      ctx.fillRect(6, y + 6, 102, 18);
      ctx.strokeStyle = "#f2c94c";
      ctx.lineWidth = 2;
      ctx.strokeRect(6, y + 6, 102, 18);

      ctx.fillStyle = "#fbf7ea";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";
      ctx.fillText("CLOUD IN " + Math.ceil(w.timeLeft) + "s", 12, y + 18);
    }
  }

  function drawActiveClouds(s) {
    for (let i = 0; i < state.activeClouds.length; i++) {
      const cl = state.activeClouds[i];
      const x = cl.leftCol * s;
      const y = cl.rowStart * s;
      const w = (cl.rightCol - cl.leftCol) * s;
      const h = cl.rowCount * s;

      // Cool blue-gray moving ground shadow distinct from permanent shade
      ctx.fillStyle = "rgba(26, 50, 80, 0.36)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "rgba(56, 93, 124, 0.75)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, Math.max(2, w - 2), Math.max(2, h - 2));

      // Translucent pixel-art drifting cloud puff so underlying panel kW stays readable
      const puffY = y + 6;
      const bodyW = Math.max(20, w - 24);
      const topW = Math.max(16, w - 56);
      ctx.fillStyle = "rgba(154, 212, 245, 0.36)";
      ctx.fillRect(x + 12, puffY + 14, bodyW, Math.max(12, Math.min(34, h - 44)));
      ctx.fillStyle = "rgba(248, 252, 255, 0.46)";
      ctx.fillRect(x + 28, puffY, topW, Math.max(14, Math.min(36, h - 38)));
    }
  }

  function drawPreviewBadge(x, y, isValid, isAmber) {
    // Pixel check mark or cross badge in top-right corner of tile
    const bx = x + CFG.TILE_SIZE - 18;
    const by = y + 5;
    ctx.fillStyle = isValid ? (isAmber ? "#b37428" : "#2b8a3e") : "#a94438";
    ctx.fillRect(bx, by, 13, 13);
    ctx.strokeStyle = "#fbf7ea";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, 12, 12);

    ctx.fillStyle = "#fbf7ea";
    if (isValid) {
      // Pixel check mark
      ctx.fillRect(bx + 3, by + 6, 2, 2);
      ctx.fillRect(bx + 5, by + 8, 2, 2);
      ctx.fillRect(bx + 7, by + 6, 2, 2);
      ctx.fillRect(bx + 9, by + 4, 2, 2);
    } else {
      // Pixel cross
      ctx.fillRect(bx + 3, by + 3, 2, 2);
      ctx.fillRect(bx + 8, by + 3, 2, 2);
      ctx.fillRect(bx + 5, by + 5, 3, 3);
      ctx.fillRect(bx + 3, by + 8, 2, 2);
      ctx.fillRect(bx + 8, by + 8, 2, 2);
    }
  }

  function drawPreviewReasonPill(col, row, text, isValid) {
    if (!text) return;
    const s = CFG.TILE_SIZE;
    ctx.font = "bold 10px monospace";
    const textW = Math.ceil(ctx.measureText(text).width) + 12;
    const pillW = Math.min(canvas.width - 8, Math.max(64, textW));
    const pillH = 16;

    const rawX = col * s + s / 2 - pillW / 2;
    const px = Math.max(4, Math.min(canvas.width - pillW - 4, rawX));
    const py = row > 0 ? row * s - pillH - 2 : (row + 1) * s + 2;

    ctx.fillStyle = isValid ? "#1f4227" : "#6b1d15";
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeStyle = "#fbf7ea";
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, pillW - 1, pillH - 1);

    ctx.fillStyle = "#fbf7ea";
    ctx.textAlign = "center";
    ctx.fillText(text, px + pillW / 2, py + 11);
  }

  function drawMoveSelectedHighlight(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Sunflower-yellow & sky-blue selection outline around picked-up equipment
    ctx.strokeStyle = "#264158";
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
    ctx.strokeStyle = "#f2c94c";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);

    ctx.fillStyle = "#264158";
    ctx.fillRect(x + 12, y + 2, s - 24, 12);
    ctx.fillStyle = "#f2c94c";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText("MOVING", x + s / 2, y + 11);
  }

  function drawMoveDestinations(movingItem) {
    const level = state.level;
    const s = CFG.TILE_SIZE;
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (c === movingItem.col && r === movingItem.row) continue;
        const check = validatePlacement(c, r, movingItem.type, movingItem);
        if (!check.ok) continue;

        const x = c * s;
        const y = r * s;
        const isUnlinkedBatt = movingItem.type === "battery" && !check.connected;
        ctx.fillStyle = isUnlinkedBatt ? "rgba(242, 201, 76, 0.16)" : "rgba(76, 165, 88, 0.18)";
        ctx.fillRect(x + 4, y + 4, s - 8, s - 8);

        ctx.strokeStyle = isUnlinkedBatt ? "#b37428" : "#2b8a3e";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(x + 5, y + 5, s - 10, s - 10);
        ctx.setLineDash([]);

        // Non-color dot indicator in center-top of valid destination tile
        ctx.fillStyle = isUnlinkedBatt ? "#b37428" : "#2b8a3e";
        ctx.fillRect(x + s / 2 - 2, y + 8, 4, 4);
      }
    }
  }

  function drawPlacementPreviewAt(col, row, previewType, check, outOfBudget, skipGhost) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    const isValid = !outOfBudget && check.ok;
    const isAmber = isValid && previewType === "battery" && !check.connected;

    // Ghost sprite on tile (skipped when flashing confirmation over a freshly placed solid unit)
    if (!skipGhost) {
      if (previewType === "panel") {
        const previewKw = isValid ? check.expectedKw : computePanelOutputAt(col, row, state.level, state.elapsed);
        drawSolarPanel(col, row, previewKw, 0.56);
      } else {
        drawBatteryUnit(col, row, 0, isValid ? check.connected : false, 0.56);
      }
    }

    let fill = "rgba(169, 68, 56, 0.32)";
    let stroke = "#a94438";
    if (isValid) {
      if (isAmber) {
        fill = "rgba(217, 155, 38, 0.24)";
        stroke = "#b37428";
      } else {
        fill = "rgba(76, 165, 88, 0.24)";
        stroke = "#2b8a3e";
      }
    }

    ctx.fillStyle = fill;
    ctx.fillRect(x + 3, y + 3, s - 6, s - 6);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);

    drawPreviewBadge(x, y, isValid, isAmber);

    if (!isValid) {
      const reasonText = outOfBudget
        ? (previewType === "panel" ? "No panels left" : "No batteries left")
        : check.reason;
      drawPreviewReasonPill(col, row, reasonText, false);
    }
  }

  function drawTapFeedbackPreview(fb) {
    drawPlacementPreviewAt(
      fb.col,
      fb.row,
      fb.previewType,
      { ok: fb.ok, connected: fb.connected, expectedKw: fb.expectedKw, reason: fb.reason },
      fb.outOfBudget,
      fb.placed
    );
  }

  function drawInspectHighlight(col, row, mode) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;
    if (mode === "pinned") {
      ctx.strokeStyle = "#f2c94c";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
      ctx.fillStyle = "#264158";
      ctx.fillRect(x + 4, y + 4, 24, 12);
      ctx.fillStyle = "#f2c94c";
      ctx.font = "bold 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("PIN", x + 16, y + 13);
    } else if (mode === true) {
      ctx.fillStyle = "rgba(126, 196, 236, 0.22)";
      ctx.fillRect(x + 3, y + 3, s - 6, s - 6);
      ctx.strokeStyle = "#264158";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
      ctx.strokeStyle = "#7ec4ec";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
    } else {
      ctx.strokeStyle = "#5ca4d6";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
    }
  }

  function drawHoverPreview(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    let previewType = null;
    let ignoreItem = null;
    if (state.tool === "panel") previewType = "panel";
    else if (state.tool === "battery") previewType = "battery";
    else if (state.tool === "move" && state.movingItem) {
      previewType = state.movingItem.type;
      ignoreItem = state.movingItem;
    }

    if (!previewType) {
      const eq = getEquipmentAt(col, row);
      if (state.tool === "remove") {
        ctx.strokeStyle = eq ? "#a94438" : "rgba(169, 68, 56, 0.55)";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
        if (eq) drawPreviewBadge(x, y, false, false);
      } else if (state.tool === "inspect") {
        const isSameSelected = state.inspectedTile && state.inspectedTile.col === col && state.inspectedTile.row === row;
        if (!isSameSelected) {
          drawInspectHighlight(col, row, false);
        }
      } else {
        // Move-select cursor outline
        ctx.strokeStyle = eq ? "#f2c94c" : "#fbf7ea";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
      }
      return;
    }

    const outOfBudget =
      !isPracticeMode() &&
      ((state.tool === "panel" && state.remaining.panels <= 0) ||
      (state.tool === "battery" && state.remaining.batteries <= 0));

    const check = validatePlacement(col, row, previewType, ignoreItem);
    drawPlacementPreviewAt(col, row, previewType, check, outOfBudget, false);
  }

  function drawKeyboardCursor(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;
    const arm = 10;

    // Crisp outer sunflower-yellow corner brackets so the keyboard tile cursor stays clear
    ctx.fillStyle = "#264158";
    ctx.fillRect(x + 1, y + 1, arm + 2, 4);
    ctx.fillRect(x + 1, y + 1, 4, arm + 2);
    ctx.fillRect(x + s - arm - 3, y + 1, arm + 2, 4);
    ctx.fillRect(x + s - 5, y + 1, 4, arm + 2);
    ctx.fillRect(x + 1, y + s - 5, arm + 2, 4);
    ctx.fillRect(x + 1, y + s - arm - 3, 4, arm + 2);
    ctx.fillRect(x + s - arm - 3, y + s - 5, arm + 2, 4);
    ctx.fillRect(x + s - 5, y + s - arm - 3, 4, arm + 2);

    ctx.fillStyle = "#f2c94c";
    ctx.fillRect(x + 2, y + 2, arm, 2);
    ctx.fillRect(x + 2, y + 2, 2, arm);
    ctx.fillRect(x + s - arm - 2, y + 2, arm, 2);
    ctx.fillRect(x + s - 4, y + 2, 2, arm);
    ctx.fillRect(x + 2, y + s - 4, arm, 2);
    ctx.fillRect(x + 2, y + s - arm - 2, 2, arm);
    ctx.fillRect(x + s - arm - 2, y + s - 4, arm, 2);
    ctx.fillRect(x + s - 4, y + s - arm - 2, 2, arm);
  }

  function drawSunBadge() {
    const cx = canvas.width - 14;
    const cy = 14;
    const ray = prefersReducedMotion() ? 1 : (Math.floor(state.animTime * 2) % 2);

    ctx.fillStyle = state.sunFactor >= 0.85 ? "#f2c94c" : "#e39542";
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    ctx.fillStyle = "#f7df79";
    ctx.fillRect(cx - 3, cy - 3, 6, 6);

    // Pixel rays
    ctx.fillStyle = "#f2c94c";
    const off = ray ? 7 : 8;
    ctx.fillRect(cx - 1, cy - off - 2, 2, 2);
    ctx.fillRect(cx - 1, cy + off, 2, 2);
    ctx.fillRect(cx - off - 2, cy - 1, 2, 2);
    ctx.fillRect(cx + off, cy - 1, 2, 2);
  }

  // =========================================================================
  // Input Handling (Mouse, Touch & Keyboard)
  // =========================================================================

  function pointerToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (clientX - rect.left) * scaleX;
    const py = (clientY - rect.top) * scaleY;
    const col = Math.floor(px / CFG.TILE_SIZE);
    const row = Math.floor(py / CFG.TILE_SIZE);
    if (!state.level || col < 0 || col >= state.level.cols || row < 0 || row >= state.level.rows) {
      return null;
    }
    return { col: col, row: row };
  }

  let lastPointerWasTouch = false;

  canvas.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch" || state.paused) return;
    lastPointerWasTouch = false;
    state.hoverTile = pointerToTile(e.clientX, e.clientY);
    updateHoverReadout();
  });

  canvas.addEventListener("pointerleave", function () {
    state.hoverTile = state.boardFocused ? state.keyboardTile : null;
    updateHoverReadout();
  });

  canvas.addEventListener("pointerdown", function (e) {
    if (state.paused) return;
    const tile = pointerToTile(e.clientX, e.clientY);
    if (!tile) return;
    const isTouch = e.pointerType === "touch";
    lastPointerWasTouch = isTouch;
    if (isTouch) {
      state.boardFocused = false;
      state.hoverTile = null;
    } else {
      state.keyboardTile = { col: tile.col, row: tile.row };
      state.hoverTile = tile;
    }
    handleCanvasAction(tile.col, tile.row, e.button === 2, isTouch);
  });

  canvas.addEventListener("focus", function () {
    if (state.screen !== "playing" || state.paused || lastPointerWasTouch) return;
    if (state.phase !== "setup" && state.phase !== "running") return;
    state.boardFocused = true;
    if (!state.keyboardTile) state.keyboardTile = { col: 0, row: 0 };
    state.hoverTile = state.keyboardTile;
    updateHoverReadout();
  });

  canvas.addEventListener("blur", function () {
    state.boardFocused = false;
    if (state.hoverTile === state.keyboardTile) {
      state.hoverTile = null;
      updateHoverReadout();
    }
  });

  canvas.addEventListener("keydown", function (e) {
    lastPointerWasTouch = false;
    if (state.screen !== "playing" || state.paused) return;
    if (state.phase !== "setup" && state.phase !== "running") return;

    let col = state.keyboardTile ? state.keyboardTile.col : 0;
    let row = state.keyboardTile ? state.keyboardTile.row : 0;
    let moved = false;

    if (e.key === "ArrowLeft") {
      col = Math.max(0, col - 1);
      moved = true;
    } else if (e.key === "ArrowRight") {
      col = Math.min(state.level.cols - 1, col + 1);
      moved = true;
    } else if (e.key === "ArrowUp") {
      row = Math.max(0, row - 1);
      moved = true;
    } else if (e.key === "ArrowDown") {
      row = Math.min(state.level.rows - 1, row + 1);
      moved = true;
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      state.boardFocused = true;
      state.hoverTile = state.keyboardTile;
      handleCanvasAction(col, row, false, false);
      return;
    }

    if (moved) {
      e.preventDefault();
      state.boardFocused = true;
      state.keyboardTile = { col: col, row: row };
      state.hoverTile = state.keyboardTile;
      updateHoverReadout();
    }
  });

  canvas.addEventListener("contextmenu", function (e) {
    e.preventDefault();
  });

  // Toolbar & Menu Events
  toolButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setTool(btn.getAttribute("data-tool"));
    });
  });

  btnStartShift.addEventListener("click", startShift);

  if (btnFreeReset) {
    btnFreeReset.addEventListener("click", function () {
      if (state.paused) return;
      clearPendingTransition();
      if (isCloudDrillMode()) loadLevel(1, false, "cloud-drill");
      else if (isDrillMode()) loadLevel(0, false, "drill");
      else loadLevel(0, false, "freebuild");
    });
  }

  if (btnBatteryDrill) {
    btnBatteryDrill.addEventListener("click", function () {
      if (state.paused) return;
      clearPendingTransition();
      loadLevel(0, false, isDrillMode() ? "freebuild" : "drill");
    });
  }

  if (btnCloudDrill) {
    btnCloudDrill.addEventListener("click", function () {
      if (state.paused) return;
      clearPendingTransition();
      if (isCloudDrillMode()) loadLevel(0, false, "freebuild");
      else loadLevel(1, false, "cloud-drill");
    });
  }

  if (btnCloudSweep) {
    btnCloudSweep.addEventListener("click", startCloudDrillSweep);
  }

  if (btnToggleSchedule) {
    btnToggleSchedule.addEventListener("click", function () {
      if (state.paused) return;
      state.scheduleExpanded = !state.scheduleExpanded;
      syncScheduleVisibility();
    });
  }

  if (btnUndo) {
    btnUndo.addEventListener("click", undoLastAction);
  }

  if (btnPinUnit) {
    btnPinUnit.addEventListener("click", function () {
      if (state.paused || state.tool !== "inspect" || !state.inspectedTile) return;
      const eq = getEquipmentAt(state.inspectedTile.col, state.inspectedTile.row);
      if (!eq) return;
      state.pinnedUnitId = state.pinnedUnitId === eq.id ? null : eq.id;
      updateUI();
    });
  }

  if (btnClearPin) {
    btnClearPin.addEventListener("click", function () {
      if (state.paused) return;
      state.pinnedUnitId = null;
      updateUI();
    });
  }

  if (btnPause) {
    btnPause.addEventListener("click", function () {
      if (state.paused) resumeGame();
      else pauseGame();
    });
  }

  btnPauseResume.addEventListener("click", resumeGame);
  btnPauseRestart.addEventListener("click", function () {
    state.paused = false;
    clearPendingTransition();
    loadLevel(state.levelIndex, false);
  });
  btnPauseMenu.addEventListener("click", openMainMenu);

  document.addEventListener("focusin", function (e) {
    if (state.paused && overlayPause && !overlayPause.contains(e.target)) {
      if (btnPauseResume) btnPauseResume.focus();
    }
  });

  document.getElementById("btn-restart").addEventListener("click", function () {
    if (state.paused) return;
    clearPendingTransition();
    loadLevel(state.levelIndex, false);
  });

  document.getElementById("btn-menu").addEventListener("click", function () {
    if (state.paused) return;
    openMainMenu();
  });

  btnContinue.addEventListener("click", function () {
    startLevelWithTransition(getContinueLevelIndex());
  });

  btnPlay.addEventListener("click", function () {
    startLevelWithTransition(0);
  });

  const btnFreeBuild = document.getElementById("btn-free-build");
  if (btnFreeBuild) {
    btnFreeBuild.addEventListener("click", function () {
      if (state.isBooting || state.isTransitioning) return;
      clearPendingTransition();
      loadLevel(0, false, "freebuild");
    });
  }

  if (btnSoundMenu) btnSoundMenu.addEventListener("click", toggleSound);
  if (btnSoundHud) btnSoundHud.addEventListener("click", toggleSound);

  document.addEventListener("pointerdown", function () {
    ensureAudioContext();
  }, { once: true, passive: true });

  document.addEventListener("keydown", function () {
    ensureAudioContext();
  }, { once: true, passive: true });

  document.getElementById("btn-level-select").addEventListener("click", function () {
    if (state.isBooting || state.isTransitioning) return;
    renderLevelSelect();
    showOnlyOverlay(overlayLevels);
  });

  document.getElementById("btn-levels-back").addEventListener("click", function () {
    if (state.isTransitioning) return;
    showOnlyOverlay(overlayMenu);
  });

  function closeHelpToMenu() {
    if (state.isTransitioning) return;
    showOnlyOverlay(overlayMenu);
    if (btnHowToPlay) btnHowToPlay.focus();
  }

  btnHowToPlay.addEventListener("click", function () {
    if (state.isBooting || state.isTransitioning) return;
    showOnlyOverlay(overlayHelp);
    if (btnHelpBack) btnHelpBack.focus();
  });

  btnHelpBack.addEventListener("click", closeHelpToMenu);

  btnNextLevel.addEventListener("click", function () {
    if (state.levelIndex + 1 < LEVELS.length) {
      startLevelWithTransition(state.levelIndex + 1);
    }
  });

  if (btnRetrySame) {
    btnRetrySame.addEventListener("click", retryWithSameLayout);
  }

  document.getElementById("btn-retry").addEventListener("click", function () {
    loadLevel(state.levelIndex, false);
  });

  document.getElementById("btn-result-menu").addEventListener("click", openMainMenu);

  window.addEventListener("keydown", function (e) {
    if (state.screen === "menu" && e.key === "Escape" && !overlayHelp.classList.contains("hidden")) {
      e.preventDefault();
      closeHelpToMenu();
      return;
    }
    if (state.screen !== "playing") return;
    if (state.paused) {
      if (e.key === "Escape") {
        e.preventDefault();
        resumeGame();
        return;
      }
      if (e.key === "Tab") {
        const focusables = [btnPauseResume, btnPauseRestart, btnPauseMenu];
        const idx = focusables.indexOf(document.activeElement);
        e.preventDefault();
        if (e.shiftKey) {
          const prev = idx <= 0 ? focusables.length - 1 : idx - 1;
          focusables[prev].focus();
        } else {
          const next = idx === -1 || idx >= focusables.length - 1 ? 0 : idx + 1;
          focusables[next].focus();
        }
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
      if (undoLastAction()) {
        e.preventDefault();
      }
      return;
    }
    if (e.key === "1") setTool("panel");
    else if (e.key === "2") setTool("battery");
    else if (e.key === "3") setTool("move");
    else if (e.key === "4") setTool("remove");
    else if (e.key === "5") setTool("inspect");
    else if (e.key === "Escape") {
      if (state.movingItem) {
        e.preventDefault();
        cancelMove();
      } else if (state.phase === "running") {
        e.preventDefault();
        pauseGame();
      }
    } else if ((e.key === " " || e.key === "Enter") && state.phase === "setup") {
      if (e.target && e.target.tagName === "BUTTON") return;
      e.preventDefault();
      startShift();
    }
  });

  // =========================================================================
  // Main Loop
  // =========================================================================

  let uiRefreshAccumulator = 0;

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - state.lastTickTime) / 1000));
    state.lastTickTime = now;

    updateSimulation(dt);
    render();

    uiRefreshAccumulator += dt;
    if (state.screen === "playing" && uiRefreshAccumulator >= 0.1) {
      uiRefreshAccumulator = 0;
      updateUI();
    }

    window.requestAnimationFrame(frame);
  }

  // Expose tiny debug hook for automated verification if needed (read-only/test friendly)
  window.__SOLAR_FARM_STATE__ = state;

  // =========================================================================
  // Initialization Sequence (tied to loading screen battery bar)
  // =========================================================================

  function setLoadingProgress(percent, stepMessage) {
    if (loadingBarFill) loadingBarFill.style.width = percent + "%";
    if (loadingStep) loadingStep.textContent = stepMessage;
  }

  function runInitSequence() {
    // Step 1: Validate level data & grid templates
    setLoadingProgress(32, "Loading level data…");
    if (!Array.isArray(LEVELS) || LEVELS.length === 0) {
      setLoadingProgress(32, "Level data missing.");
      return;
    }

    window.setTimeout(function () {
      // Step 2: Restore saved progress from localStorage
      setLoadingProgress(68, "Restoring saved progress…");
      saveData = loadSave();
      updateMenuButtons();
      updateSoundButtons();

      window.setTimeout(function () {
        // Step 3: Prepare canvas, menu preview farm & start render loop
        setLoadingProgress(100, "Preparing canvas…");
        state.screen = "menu";
        loadLevel(0, true);
        render();
        showOnlyOverlay(overlayMenu);
        window.requestAnimationFrame(frame);

        // Short intentional fade from loading screen into main menu
        window.setTimeout(function () {
          state.isBooting = false;
          if (loadingScreen) {
            loadingScreen.classList.add("is-fading");
            window.setTimeout(function () {
              loadingScreen.classList.add("hidden");
              loadingScreen.classList.remove("is-fading");
            }, 260);
          }
        }, 200);
      }, 200);
    }, 180);
  }

  runInitSequence();
})();
