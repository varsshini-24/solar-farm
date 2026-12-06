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

  const hudLevel = document.getElementById("hud-level");
  const hudSun = document.getElementById("hud-sun");
  const hudTime = document.getElementById("hud-time");
  const hudScore = document.getElementById("hud-score");
  const hudGen = document.getElementById("hud-gen");
  const hudDemand = document.getElementById("hud-demand");
  const hudSupplyLabel = document.getElementById("hud-supply-label");
  const hudSupplyStatus = document.getElementById("hud-supply-status");
  const hudNextDemand = document.getElementById("hud-next-demand");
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
  const toolButtons = Array.from(document.querySelectorAll(".tool-btn"));
  const btnStartShift = document.getElementById("btn-start-shift");
  const hintText = document.getElementById("hint-text");
  const hoverText = document.getElementById("hover-text");

  const levelListEl = document.getElementById("level-list");
  const resultTitle = document.getElementById("result-title");
  const resultReason = document.getElementById("result-reason");
  const resultScore = document.getElementById("result-score");
  const resultBest = document.getElementById("result-best");
  const resultTotalRow = document.getElementById("result-total-row");
  const resultTotal = document.getElementById("result-total");
  const resultReplayList = document.getElementById("result-replay-list");
  const btnNextLevel = document.getElementById("btn-next-level");

  // Persistent save data (restored during initialization sequence)
  let saveData = { unlockedLevel: 1, bestScores: { 1: 0, 2: 0, 3: 0 } };

  // Game runtime state
  const state = {
    screen: "menu", // 'menu' | 'playing'
    phase: "setup", // 'setup' | 'running' | 'won' | 'lost'
    isBooting: true,
    isTransitioning: false,
    transitionTimer: null,
    levelIndex: 0,
    level: null,
    grid: [],       // 2D array [row][col] of tile objects
    equipment: [],  // Array of placed { id, type, col, row, charge, connected, outputKw }
    nextEquipId: 1,
    remaining: { panels: 0, batteries: 0 },
    tool: "panel",  // 'panel' | 'battery' | 'move' | 'remove'
    movingItem: null,
    hoverTile: null, // { col, row }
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
    lastTickTime: performance.now()
  };

  // =========================================================================
  // Persistence (localStorage)
  // =========================================================================

  function loadSave() {
    const fallback = { unlockedLevel: 1, bestScores: { 1: 0, 2: 0, 3: 0 } };
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(LEVELS.length, Number(parsed.unlockedLevel) || 1)),
        bestScores: Object.assign({ 1: 0, 2: 0, 3: 0 }, parsed.bestScores || {})
      };
    } catch (err) {
      return fallback;
    }
  }

  function writeSave() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch (err) {
      // Ignore storage quota / privacy mode errors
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

  function loadLevel(index, isMenuPreview) {
    const level = LEVELS[index] || LEVELS[0];
    state.levelIndex = index;
    state.level = level;
    state.grid = initGridForLevel(level);
    state.equipment = [];
    state.nextEquipId = 1;
    state.remaining = {
      panels: level.budget.panels,
      batteries: level.budget.batteries
    };
    state.tool = "panel";
    state.movingItem = null;
    state.hoverTile = null;
    state.elapsed = 0;
    state.scoreFloat = 0;
    state.blackout = 0;
    state.batteryDischargeKw = 0;
    state.unmetKw = 0;
    state.shortageReason = "";
    state.demandMet = true;

    canvas.width = level.cols * CFG.TILE_SIZE;
    canvas.height = level.rows * CFG.TILE_SIZE;

    if (isMenuPreview) {
      // Populate a small demo farm behind the main menu
      placeEquipmentDirect("panel", 2, 1);
      placeEquipmentDirect("panel", 4, 1);
      placeEquipmentDirect("battery", 2, 3);
      state.equipment[2].charge = 85;
      state.phase = "setup";
    } else {
      state.screen = "playing";
      state.phase = "setup";
      showOnlyOverlay(null);
      hudEl.classList.remove("hidden");
      toolbarEl.classList.remove("hidden");
    }

    evaluateGridMetrics();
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
    const dState = getDemandState(level, state.elapsed);
    state.currentDemandKw = dState.demand;
    state.demandLabel = dState.label;
    state.nextDemand = dState.next;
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
    state.animTime += dt;

    if (state.screen !== "playing" || state.phase !== "running") {
      return;
    }
    if (dt <= 0) return;

    const level = state.level;
    state.elapsed = Math.min(level.duration, state.elapsed + dt);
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
      state.blackout = Math.max(0, state.blackout - CFG.BLACKOUT_RECOVER_RATE * dt);
      state.scoreFloat += CFG.POINTS_PER_SECOND * dt;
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
        state.blackout = Math.max(0, state.blackout - CFG.BLACKOUT_RECOVER_RATE * 0.6 * dt);
        state.scoreFloat += CFG.POINTS_PER_SECOND * dt;
      } else {
        state.demandMet = false;
        state.unmetKw = Math.round(unmetKw * 10) / 10;
        const severity = Math.min(1, unmetKw / Math.max(1, state.currentDemandKw));
        const fillRate = CFG.BLACKOUT_FILL_BASE + CFG.BLACKOUT_FILL_SCALE * severity;
        state.blackout = Math.min(100, state.blackout + fillRate * dt);
        state.shortageReason = buildShortageReason(unmetKw);
      }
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

  function finishLevel(won) {
    state.phase = won ? "won" : "lost";
    const levelId = state.level.id;
    const finalScore = Math.round(state.scoreFloat);

    if (won) {
      if (finalScore > (saveData.bestScores[levelId] || 0)) {
        saveData.bestScores[levelId] = finalScore;
      }
      if (levelId >= saveData.unlockedLevel && levelId < LEVELS.length) {
        saveData.unlockedLevel = levelId + 1;
      }
      writeSave();
    }

    showResultOverlay(won, finalScore);
    updateUI();
  }

  // =========================================================================
  // Player Actions (Place, Move, Remove, Start, Restart)
  // =========================================================================

  function setTool(toolName) {
    if (state.movingItem && toolName !== "move") {
      // Cancel pending move cleanly
      state.movingItem = null;
    }
    state.tool = toolName;
    updateUI();
  }

  function handleCanvasAction(col, row, isRightClick) {
    if (state.screen !== "playing") return;
    if (state.phase === "won" || state.phase === "lost") return;

    if (isRightClick) {
      if (state.movingItem) {
        state.movingItem = null;
      } else {
        removeEquipmentAt(col, row);
      }
      evaluateGridMetrics();
      updateUI();
      return;
    }

    if (state.tool === "panel") {
      if (state.remaining.panels <= 0) return;
      const check = validatePlacement(col, row, "panel", null);
      if (!check.ok) return;
      placeEquipmentDirect("panel", col, row, 0);
      state.remaining.panels -= 1;
    } else if (state.tool === "battery") {
      if (state.remaining.batteries <= 0) return;
      const check = validatePlacement(col, row, "battery", null);
      if (!check.ok) return;
      placeEquipmentDirect("battery", col, row, 0);
      state.remaining.batteries -= 1;
    } else if (state.tool === "move") {
      if (!state.movingItem) {
        const eq = getEquipmentAt(col, row);
        if (eq) {
          state.movingItem = eq;
        }
      } else {
        if (state.movingItem.col === col && state.movingItem.row === row) {
          state.movingItem = null;
        } else {
          const check = validatePlacement(col, row, state.movingItem.type, state.movingItem);
          if (check.ok) {
            state.movingItem.col = col;
            state.movingItem.row = row;
            state.movingItem = null;
          }
        }
      }
    } else if (state.tool === "remove") {
      removeEquipmentAt(col, row);
    }

    evaluateGridMetrics();
    updateUI();
  }

  function removeEquipmentAt(col, row) {
    const eq = getEquipmentAt(col, row);
    if (!eq) return false;
    state.equipment = state.equipment.filter(function (item) {
      return item !== eq;
    });
    if (eq.type === "panel") {
      state.remaining.panels += 1;
    } else {
      state.remaining.batteries += 1;
    }
    return true;
  }

  function startShift() {
    if (state.screen !== "playing" || state.phase !== "setup") return;
    state.phase = "running";
    evaluateGridMetrics();
    updateUI();
  }

  // =========================================================================
  // UI & HUD Synchronization
  // =========================================================================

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

  function getTutorialHint() {
    if (!state.level) return "";
    const placedPanels = state.equipment.filter(function (e) { return e.type === "panel"; });
    const placedBatteries = state.equipment.filter(function (e) { return e.type === "battery"; });
    const connectedBatt = placedBatteries.some(function (b) { return b.connected; });

    if (state.tool === "move" && state.movingItem) {
      return "Click or tap a green tile to place the moved unit.";
    }
    if (state.tool === "move") {
      return "Click or tap an existing panel or battery to move it.";
    }
    if (state.tool === "remove") {
      return "Click or tap an existing panel or battery to return it.";
    }

    if (state.level.tutorial) {
      if (state.phase === "setup") {
        if (placedPanels.length === 0) {
          return "Step 1: Place a Solar Panel on a bright sunny tile.";
        }
        if (placedBatteries.length === 0) {
          return "Step 2: Place a Battery next to your panel or power line.";
        }
        if (!connectedBatt) {
          return "Move the Battery next to a panel or power line to connect it.";
        }
        if (state.remaining.panels > 0) {
          return "Place your remaining panel on a sunny tile, then press Start.";
        }
        return "Step 3: Press Start to begin! Early low demand charges the battery.";
      }
      if (state.elapsed < 18) {
        return "Battery is charging. Watch the orange next-demand marker for the spike.";
      }
      if (state.elapsed < 33) {
        return "Demand spike active — stored battery energy covers the gap.";
      }
      return "Keep the grid balanced until the timer hits 0:00.";
    }

    if (state.level.id === 2) {
      if (state.phase === "setup") {
        return "Spread panels across both lanes so one cloud sweep won't drop all power.";
      }
      if (state.warningLanes.length > 0) {
        return "Cloud warning! Flashed lane will lose 60% sunlight shortly.";
      }
      return "Move panels or keep batteries linked to survive overlapping spikes.";
    }

    if (state.phase === "setup") {
      return "Build on sunny tiles and link all 3 batteries before pressing Start.";
    }
    if (state.sunFactor < 0.85) {
      return "Sunlight is fading — rely on charged batteries through Evening Peak 2.";
    }
    return "Charge batteries fully during low demand before the two evening peaks.";
  }

  function updateHoverReadout() {
    if (!state.hoverTile || state.screen !== "playing") {
      hoverText.textContent = "";
      return;
    }

    const c = state.hoverTile.col;
    const r = state.hoverTile.row;
    const eq = getEquipmentAt(c, r);

    if (state.tool === "panel" || (state.tool === "move" && state.movingItem && state.movingItem.type === "panel")) {
      if (state.tool === "panel" && state.remaining.panels <= 0) {
        hoverText.textContent = "No panels left in budget";
        return;
      }
      const check = validatePlacement(c, r, "panel", state.movingItem);
      hoverText.textContent = check.ok ? "Preview: " + check.reason : check.reason;
      return;
    }

    if (state.tool === "battery" || (state.tool === "move" && state.movingItem && state.movingItem.type === "battery")) {
      if (state.tool === "battery" && state.remaining.batteries <= 0) {
        hoverText.textContent = "No batteries left in budget";
        return;
      }
      const check = validatePlacement(c, r, "battery", state.movingItem);
      hoverText.textContent = check.ok ? "Battery: " + check.reason : check.reason;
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

  function updateUI() {
    if (state.screen !== "playing" || !state.level) return;

    const level = state.level;
    hudLevel.textContent = "Level " + level.id + ": " + level.name;
    hudSun.textContent = Math.round(state.sunFactor * 100) + "%";
    hudTime.textContent = formatTime(level.duration - state.elapsed);
    hudScore.textContent = String(Math.round(state.scoreFloat));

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

    // Battery totals
    const batteries = state.equipment.filter(function (e) { return e.type === "battery"; });
    let totalCharge = 0;
    let connectedCount = 0;
    for (let i = 0; i < batteries.length; i++) {
      totalCharge += batteries[i].charge;
      if (batteries[i].connected) connectedCount++;
    }
    const maxCap = Math.max(1, batteries.length * CFG.BATTERY_CAPACITY);
    const battPct = batteries.length > 0 ? Math.min(100, (totalCharge / maxCap) * 100) : 0;
    hudBattery.textContent = Math.round(totalCharge) + " / " + (batteries.length * CFG.BATTERY_CAPACITY) + " kWh";
    barBattery.style.width = battPct + "%";

    // Blackout meter
    hudBlackout.textContent = Math.round(state.blackout) + "%";
    barBlackout.style.width = Math.min(100, state.blackout) + "%";

    // Status message line
    hudStatus.className = "hud-status";
    if (state.phase === "setup") {
      if (batteries.length > 0 && connectedCount < batteries.length) {
        hudStatus.classList.add("is-warning");
        hudStatus.textContent = "Warning: A placed battery is not next to a panel or power line.";
      } else {
        hudStatus.textContent = "Setup phase (" + state.demandLabel + "): place equipment, then press Start.";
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
      hudStatus.textContent = "Grid stable (" + state.demandLabel + ") — earning " + CFG.POINTS_PER_SECOND + " pts/sec.";
    }

    // Toolbar counts and buttons
    countPanel.textContent = String(state.remaining.panels);
    countBattery.textContent = String(state.remaining.batteries);

    toolButtons.forEach(function (btn) {
      const t = btn.getAttribute("data-tool");
      btn.classList.toggle("active", t === state.tool);
    });

    btnStartShift.disabled = state.phase !== "setup";
    btnStartShift.textContent = state.phase === "setup" ? "Start" : (state.phase === "running" ? "Running" : "Ended");

    hintText.textContent = getTutorialHint();
    updateHoverReadout();
  }

  // =========================================================================
  // Overlays & Menus
  // =========================================================================

  function showOnlyOverlay(el) {
    if (appShellEl) {
      appShellEl.classList.toggle("is-main-menu", el === overlayMenu);
    }
    [overlayMenu, overlayLevels, overlayHelp, overlayResult, overlayTransition].forEach(function (panel) {
      panel.classList.toggle("hidden", panel !== el);
    });
  }

  function updateMenuButtons() {
    const hasProgress = saveData.unlockedLevel > 1;
    btnContinue.classList.toggle("hidden", !hasProgress);
    if (hasProgress) {
      btnContinue.textContent = "Continue (Level " + saveData.unlockedLevel + ")";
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

    // Kick off smooth bar animation on next frame
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        transitionBarFill.style.transition = "width 0.95s linear";
        transitionBarFill.style.width = "100%";
      });
    });

    state.transitionTimer = window.setTimeout(function () {
      state.transitionTimer = null;
      state.isTransitioning = false;
      loadLevel(targetIndex, false);
    }, 1050);
  }

  function openMainMenu() {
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
    showOnlyOverlay(overlayMenu);
  }

  function renderLevelSelect() {
    levelListEl.innerHTML = "";
    LEVELS.forEach(function (lvl, idx) {
      const unlocked = lvl.id <= saveData.unlockedLevel;
      const best = saveData.bestScores[lvl.id] || 0;

      const row = document.createElement("div");
      row.className = "level-item";

      const info = document.createElement("div");
      info.className = "level-item-info";
      info.innerHTML =
        "<strong>Level " + lvl.id + ": " + lvl.name + "</strong>" +
        "<span class='level-item-sub'>" + lvl.subtitle + " · Best: " + best + "</span>";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = unlocked ? "btn btn-primary btn-small" : "btn btn-small";
      btn.textContent = unlocked ? "Play" : "Locked";
      btn.disabled = !unlocked;
      btn.addEventListener("click", function () {
        startLevelWithTransition(idx);
      });

      row.appendChild(info);
      row.appendChild(btn);
      levelListEl.appendChild(row);
    });
  }

  function showResultOverlay(won, finalScore) {
    const lvl = state.level;
    const isCampaignComplete = won && lvl.id === LEVELS.length;

    if (isCampaignComplete) {
      resultTitle.textContent = "Campaign Complete!";
      resultReason.textContent = "You balanced the Solar Farm grid across all three shifts.";
    } else if (won) {
      resultTitle.textContent = "Level " + lvl.id + " Complete!";
      resultReason.textContent = "Grid stayed online until the end of the shift.";
    } else {
      resultTitle.textContent = "Grid Blackout";
      resultReason.textContent = state.shortageReason || "Blackout meter reached 100% when demand exceeded supply.";
    }

    resultScore.textContent = String(finalScore);
    resultBest.textContent = String(saveData.bestScores[lvl.id] || 0);

    if (isCampaignComplete) {
      const total =
        (saveData.bestScores[1] || 0) +
        (saveData.bestScores[2] || 0) +
        (saveData.bestScores[3] || 0);
      resultTotal.textContent = String(total);
      resultTotalRow.classList.remove("hidden");

      // Let player replay any unlocked level directly from Campaign Complete
      resultReplayList.innerHTML = "";
      LEVELS.forEach(function (item, idx) {
        if (item.id <= saveData.unlockedLevel) {
          const rBtn = document.createElement("button");
          rBtn.type = "button";
          rBtn.className = "btn btn-small";
          rBtn.textContent = "Replay L" + item.id;
          rBtn.addEventListener("click", function () {
            startLevelWithTransition(idx);
          });
          resultReplayList.appendChild(rBtn);
        }
      });
      resultReplayList.classList.remove("hidden");
    } else {
      resultTotalRow.classList.add("hidden");
      resultReplayList.classList.add("hidden");
    }

    const hasNext = won && lvl.id < LEVELS.length;
    btnNextLevel.classList.toggle("hidden", !hasNext);
    showOnlyOverlay(overlayResult);
  }

  // =========================================================================
  // Canvas Pixel-Art Sprites & Rendering
  // =========================================================================

  function render() {
    if (!state.level) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const level = state.level;
    const s = CFG.TILE_SIZE;

    // 1. Draw base terrain tiles
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        drawTerrainTile(c, r, state.grid[r][c].type);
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
      const isMovingThis = state.movingItem === eq;
      if (eq.type === "panel") {
        drawSolarPanel(eq.col, eq.row, eq.outputKw, isMovingThis);
      } else {
        drawBatteryUnit(eq.col, eq.row, eq.charge, eq.connected, isMovingThis);
      }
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

    // 8. Placement preview on hover (only during gameplay)
    if (state.screen === "playing" && (state.phase === "setup" || state.phase === "running") && state.hoverTile) {
      drawHoverPreview(state.hoverTile.col, state.hoverTile.row);
    }

    // 9. Animated Sun badge in top-right corner of farm
    drawSunBadge();
  }

  function drawTerrainTile(col, row, type) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    if (type === "shade") {
      ctx.fillStyle = "#5c7a58";
      ctx.fillRect(x, y, s, s);
      // Pixel dither spots for fixed shade
      ctx.fillStyle = "#4d684a";
      ctx.fillRect(x + 8, y + 12, 8, 4);
      ctx.fillRect(x + 36, y + 40, 12, 4);
      ctx.fillRect(x + 20, y + 26, 8, 4);
    } else if (type === "restricted") {
      // Farm dirt road
      ctx.fillStyle = "#b59d78";
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = "#9e8764";
      ctx.fillRect(x + 10, y + 14, 8, 4);
      ctx.fillRect(x + 40, y + 28, 6, 4);
      ctx.fillRect(x + 22, y + 48, 10, 4);
    } else {
      // Sunny meadow grass
      ctx.fillStyle = (col + row) % 2 === 0 ? "#85a86d" : "#7fa167";
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = "#93b57b";
      ctx.fillRect(x + 12, y + 16, 4, 4);
      ctx.fillRect(x + 44, y + 42, 4, 4);
      ctx.fillStyle = "#6f9158";
      ctx.fillRect(x + 32, y + 12, 4, 4);
    }

    // Crisp pixel tile border
    ctx.strokeStyle = "rgba(44, 56, 46, 0.22)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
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

    // Gravel strip under line
    ctx.fillStyle = "#6c786f";
    ctx.fillRect(cx - 4, cy - 4, 8, 8);

    ctx.fillStyle = "#3a4b59";
    if (isLineOrHub(col - 1, row)) ctx.fillRect(x, cy - 3, s / 2, 6);
    if (isLineOrHub(col + 1, row)) ctx.fillRect(cx, cy - 3, s / 2, 6);
    if (isLineOrHub(col, row - 1)) ctx.fillRect(cx - 3, y, 6, s / 2);
    if (isLineOrHub(col, row + 1)) ctx.fillRect(cx - 3, cy, 6, s / 2);

    // Inner copper/blue cable
    ctx.fillStyle = "#76b2d6";
    if (isLineOrHub(col - 1, row)) ctx.fillRect(x, cy - 1, s / 2, 2);
    if (isLineOrHub(col + 1, row)) ctx.fillRect(cx, cy - 1, s / 2, 2);
    if (isLineOrHub(col, row - 1)) ctx.fillRect(cx - 1, y, 2, s / 2);
    if (isLineOrHub(col, row + 1)) ctx.fillRect(cx - 1, cy, 2, s / 2);

    // Small wooden pylon post
    ctx.fillStyle = "#5c432c";
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.fillStyle = "#e6d8a8";
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }

  function drawPowerStationTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Concrete pad
    ctx.fillStyle = "#b8b4a6";
    ctx.fillRect(x + 4, y + 6, s - 8, s - 10);
    ctx.strokeStyle = "#2c382e";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, y + 7, s - 10, s - 12);

    // Station roof
    ctx.fillStyle = "#385d7c";
    ctx.fillRect(x + 8, y + 10, s - 16, 22);
    ctx.fillStyle = "#4d789c";
    ctx.fillRect(x + 10, y + 12, s - 20, 6);

    // Door & transformer coils
    ctx.fillStyle = "#4f585c";
    ctx.fillRect(x + 14, y + 36, 12, 16);
    ctx.fillStyle = "#8d9699";
    ctx.fillRect(x + 34, y + 36, 14, 14);

    // Animated status LED (blinks red during shortage, steady green when balanced)
    const blink = Math.floor(state.animTime * 4) % 2 === 0;
    ctx.fillStyle = !state.demandMet && blink ? "#d94e3f" : "#6ed478";
    ctx.fillRect(x + 42, y + 16, 6, 6);
  }

  function drawTreeTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Trunk
    ctx.fillStyle = "#5c4028";
    ctx.fillRect(x + 26, y + 40, 12, 16);

    // Layered pixel canopy
    ctx.fillStyle = "#2b472d";
    ctx.fillRect(x + 12, y + 16, 40, 28);
    ctx.fillStyle = "#3a613d";
    ctx.fillRect(x + 16, y + 10, 32, 26);
    ctx.fillStyle = "#4c784f";
    ctx.fillRect(x + 20, y + 14, 20, 14);
  }

  function drawRockTile(col, row) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    // Small rustic farm shed / boulder cluster
    ctx.fillStyle = "#6c7370";
    ctx.fillRect(x + 10, y + 20, 44, 30);
    ctx.fillStyle = "#8a918e";
    ctx.fillRect(x + 14, y + 16, 36, 24);
    ctx.fillStyle = "#a3aaa7";
    ctx.fillRect(x + 18, y + 20, 16, 10);
    ctx.strokeStyle = "#343b37";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 11, y + 20, 42, 29);
  }

  function drawSolarPanel(col, row, outputKw, isMoving) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    if (isMoving) ctx.globalAlpha = 0.45;

    // Shadow under panel frame
    ctx.fillStyle = "rgba(25, 34, 28, 0.35)";
    ctx.fillRect(x + 10, y + 14, 46, 42);

    // Metal frame
    ctx.fillStyle = "#cfd6d9";
    ctx.fillRect(x + 8, y + 10, 48, 42);

    // Navy solar surface
    ctx.fillStyle = "#1f3a57";
    ctx.fillRect(x + 11, y + 13, 42, 36);

    // Cell grid lines
    ctx.fillStyle = "#345f8a";
    ctx.fillRect(x + 13, y + 15, 18, 15);
    ctx.fillRect(x + 33, y + 15, 18, 15);
    ctx.fillRect(x + 13, y + 32, 18, 15);
    ctx.fillRect(x + 33, y + 32, 18, 15);

    // Animated sun glint when producing high output
    if (outputKw >= 8) {
      const glintStep = Math.floor(state.animTime * 2 + col) % 4;
      if (glintStep === 0) {
        ctx.fillStyle = "#a7d3f5";
        ctx.fillRect(x + 16, y + 18, 6, 4);
      }
    }

    // Small kW badge at bottom
    ctx.fillStyle = "#222b24";
    ctx.fillRect(x + 12, y + 46, 40, 12);
    ctx.fillStyle = outputKw >= 8 ? "#b6eb9d" : "#f3d488";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(formatKw(outputKw) + "kW", x + 32, y + 55);

    ctx.globalAlpha = 1;
  }

  function drawBatteryUnit(col, row, charge, connected, isMoving) {
    const s = CFG.TILE_SIZE;
    const x = col * s;
    const y = row * s;

    if (isMoving) ctx.globalAlpha = 0.45;

    // Shadow
    ctx.fillStyle = "rgba(25, 34, 28, 0.35)";
    ctx.fillRect(x + 14, y + 14, 38, 42);

    // Top terminals
    ctx.fillStyle = "#485154";
    ctx.fillRect(x + 18, y + 8, 8, 6);
    ctx.fillRect(x + 38, y + 8, 8, 6);

    // Gray steel casing
    ctx.fillStyle = "#879194";
    ctx.fillRect(x + 12, y + 12, 40, 42);
    ctx.strokeStyle = connected ? "#2c382e" : "#b37428";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 12, y + 12, 40, 42);

    // Charge bar slot
    ctx.fillStyle = "#2c3436";
    ctx.fillRect(x + 18, y + 20, 28, 16);

    const pct = Math.max(0, Math.min(1, charge / CFG.BATTERY_CAPACITY));
    const fillW = Math.round(24 * pct);
    ctx.fillStyle = pct > 0.25 ? "#5fc769" : "#e3a43b";
    if (fillW > 0) {
      ctx.fillRect(x + 20, y + 22, fillW, 12);
    }

    // Connection status indicator on bottom
    ctx.fillStyle = "#222b24";
    ctx.fillRect(x + 14, y + 41, 36, 11);
    ctx.fillStyle = connected ? "#88e091" : "#f29d52";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(connected ? "LINK" : "NO LINK", x + 32, y + 49);

    ctx.globalAlpha = 1;
  }

  function drawPowerFlowPulses() {
    if (state.totalGenKw <= 0 && state.phase === "setup") return;
    const s = CFG.TILE_SIZE;
    const pulse = (state.animTime * 1.4) % 1;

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
    const flashOn = Math.floor(state.animTime * 6) % 2 === 0;
    if (!flashOn) return;

    for (let i = 0; i < state.warningLanes.length; i++) {
      const w = state.warningLanes[i];
      const y = w.rowStart * s;
      const h = w.rowCount * s;

      ctx.fillStyle = "rgba(213, 226, 236, 0.35)";
      ctx.fillRect(0, y, canvas.width, h);
      ctx.strokeStyle = "#385d7c";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(2, y + 2, canvas.width - 4, h - 4);
      ctx.setLineDash([]);

      ctx.fillStyle = "#264158";
      ctx.fillRect(6, y + 6, 94, 16);
      ctx.fillStyle = "#f5f0e1";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "left";
      ctx.fillText("CLOUD IN " + Math.ceil(w.timeLeft) + "s", 11, y + 17);
    }
  }

  function drawActiveClouds(s) {
    for (let i = 0; i < state.activeClouds.length; i++) {
      const cl = state.activeClouds[i];
      const x = cl.leftCol * s;
      const y = cl.rowStart * s;
      const w = (cl.rightCol - cl.leftCol) * s;
      const h = cl.rowCount * s;

      // Ground shadow cast across covered tiles
      ctx.fillStyle = "rgba(26, 40, 54, 0.36)";
      ctx.fillRect(x, y, w, h);

      // Pixel-art cloud puff drifting slightly above (translucent so tile readouts stay legible)
      const puffY = y + 8;
      ctx.fillStyle = "rgba(235, 240, 245, 0.52)";
      ctx.fillRect(x + 12, puffY + 12, Math.max(16, w - 24), Math.max(16, h - 40));
      ctx.fillRect(x + 28, puffY, Math.max(16, w - 56), Math.max(16, h - 24));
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
      // Neutral cursor outline for Move-select or Remove
      ctx.strokeStyle = state.tool === "remove" ? "#a94438" : "#f5f0e1";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);
      return;
    }

    const outOfBudget =
      (state.tool === "panel" && state.remaining.panels <= 0) ||
      (state.tool === "battery" && state.remaining.batteries <= 0);

    const check = validatePlacement(col, row, previewType, ignoreItem);
    let fill = "rgba(169, 68, 56, 0.42)";
    let stroke = "#a94438";

    if (!outOfBudget && check.ok) {
      if (previewType === "battery" && !check.connected) {
        fill = "rgba(217, 155, 38, 0.38)";
        stroke = "#b37428";
      } else {
        fill = "rgba(76, 165, 88, 0.42)";
        stroke = "#2b8a3e";
      }
    }

    ctx.fillStyle = fill;
    ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, s - 6, s - 6);

    // Compact label inside preview
    ctx.fillStyle = "#222b24";
    ctx.fillRect(x + 6, y + 22, s - 12, 16);
    ctx.fillStyle = "#f5f0e1";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";

    let label = outOfBudget ? "0 LEFT" : "BLOCKED";
    if (!outOfBudget && check.ok) {
      label = previewType === "panel"
        ? "+" + formatKw(check.expectedKw) + "kW"
        : (check.connected ? "GRID OK" : "NO LINK");
    }
    ctx.fillText(label, x + s / 2, y + 33);
  }

  function drawSunBadge() {
    const cx = canvas.width - 14;
    const cy = 14;
    const ray = Math.floor(state.animTime * 2) % 2;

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

  canvas.addEventListener("pointermove", function (e) {
    state.hoverTile = pointerToTile(e.clientX, e.clientY);
    updateHoverReadout();
  });

  canvas.addEventListener("pointerleave", function () {
    state.hoverTile = null;
    updateHoverReadout();
  });

  canvas.addEventListener("pointerdown", function (e) {
    const tile = pointerToTile(e.clientX, e.clientY);
    if (!tile) return;
    state.hoverTile = tile;
    handleCanvasAction(tile.col, tile.row, e.button === 2);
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

  document.getElementById("btn-restart").addEventListener("click", function () {
    clearPendingTransition();
    loadLevel(state.levelIndex, false);
  });

  document.getElementById("btn-menu").addEventListener("click", openMainMenu);

  btnContinue.addEventListener("click", function () {
    const startIdx = Math.min(saveData.unlockedLevel - 1, LEVELS.length - 1);
    startLevelWithTransition(startIdx);
  });

  btnPlay.addEventListener("click", function () {
    startLevelWithTransition(0);
  });

  document.getElementById("btn-level-select").addEventListener("click", function () {
    if (state.isBooting || state.isTransitioning) return;
    renderLevelSelect();
    showOnlyOverlay(overlayLevels);
  });

  document.getElementById("btn-levels-back").addEventListener("click", function () {
    if (state.isTransitioning) return;
    showOnlyOverlay(overlayMenu);
  });

  document.getElementById("btn-how-to-play").addEventListener("click", function () {
    if (state.isBooting || state.isTransitioning) return;
    showOnlyOverlay(overlayHelp);
  });

  document.getElementById("btn-help-back").addEventListener("click", function () {
    if (state.isTransitioning) return;
    showOnlyOverlay(overlayMenu);
  });

  btnNextLevel.addEventListener("click", function () {
    if (state.levelIndex + 1 < LEVELS.length) {
      startLevelWithTransition(state.levelIndex + 1);
    }
  });

  document.getElementById("btn-retry").addEventListener("click", function () {
    loadLevel(state.levelIndex, false);
  });

  document.getElementById("btn-result-menu").addEventListener("click", openMainMenu);

  window.addEventListener("keydown", function (e) {
    if (state.screen !== "playing") return;
    if (e.key === "1") setTool("panel");
    else if (e.key === "2") setTool("battery");
    else if (e.key === "3") setTool("move");
    else if (e.key === "4") setTool("remove");
    else if (e.key === "Escape") {
      state.movingItem = null;
      updateUI();
    } else if ((e.key === " " || e.key === "Enter") && state.phase === "setup") {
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
