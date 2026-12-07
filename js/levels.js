/**
 * Solar Farm (G0295) — Level Definitions & Balance Config
 *
 * How to customize a level:
 * - Tile legend in `map` strings:
 *   '.' = Sunny grass (100% sunlight, buildable)
 *   's' = Fixed shaded grass (40% sunlight, buildable)
 *   'p' = Power line tile (cannot build on it, batteries placed adjacent connect to grid)
 *   'H' = Power station hub (counts as grid connection for adjacent batteries)
 *   'T' = Tree obstacle (blocks placement)
 *   'R' = Rock / barn obstacle (blocks placement)
 *   'X' = Restricted tile / dirt road (blocks placement)
 *
 * - `budget`: { panels, batteries } available for the level.
 * - `demandSchedule`: sorted list of { time, demand, label } where `time` is elapsed seconds.
 * - `sunlightCurve`: sorted list of { time, factor } linearly interpolated between points.
 * - `clouds`: optional array of repeating cloud sweeps across row lanes.
 */

window.GAME_CONFIG = {
  TILE_SIZE: 64,
  PANEL_BASE_KW: 10,
  FIXED_SHADE_FACTOR: 0.4,
  CLOUD_SHADE_FACTOR: 0.4,
  BATTERY_CAPACITY: 120,      // Stored energy units (kWh-equivalent)
  BATTERY_CHARGE_RATE: 16,    // Max kW each battery can absorb per second
  BATTERY_DISCHARGE_RATE: 22, // Max kW each battery can supply per second
  BLACKOUT_FILL_BASE: 9,      // % per second when demand is unmet
  BLACKOUT_FILL_SCALE: 8,     // Extra % per second scaled by shortage severity
  BLACKOUT_RECOVER_RATE: 10,  // % per second recovery when demand is fully met
  POINTS_PER_SECOND: 10       // Score awarded for each second demand is met
};

window.LEVELS = [
  {
    id: 1,
    name: "First Light",
    subtitle: "Learn placement, shade, and battery backup",
    tip: "First Light — Place a battery beside a panel or power line to connect it.",
    duration: 45,
    cols: 7,
    rows: 5,
    budget: {
      panels: 2,
      batteries: 1
    },
    // Fixed map layout: 7 columns x 5 rows
    map: [
      "ss..T..",
      "ss....R",
      "T..X...",
      "...X...",
      "..pHp.."
    ],
    // Constant full sunlight in Level 1
    sunlightCurve: [
      { time: 0, factor: 1.0 }
    ],
    clouds: [],
    // Low demand early so the battery charges, then one announced spike
    demandSchedule: [
      { time: 0,  demand: 12, label: "Morning baseline" },
      { time: 20, demand: 28, label: "Midday spike" },
      { time: 32, demand: 14, label: "Afternoon settle" }
    ],
    tutorial: true
  },

  {
    id: 2,
    name: "Cloud Crossing",
    subtitle: "Spread panels across lanes before cloud sweeps",
    tip: "Cloud Crossing — Spread panels across both lanes so clouds never cut all power.",
    duration: 55,
    cols: 8,
    rows: 5,
    budget: {
      panels: 4,
      batteries: 2
    },
    map: [
      "s......R",
      "s..T....",
      "......s.",
      "..X...sT",
      ".ppHpp.."
    ],
    sunlightCurve: [
      { time: 0, factor: 1.0 }
    ],
    // Predictable repeating cloud sweeps across horizontal row lanes.
    // `warnBefore` flashes the lane before the cloud enters from the left.
    clouds: [
      {
        startTime: 14,
        repeatEvery: 28,   // Repeats at 14s and 42s
        rowStart: 0,
        rowCount: 2,
        widthCols: 3,
        duration: 10,
        warnBefore: 2.5
      },
      {
        startTime: 29,
        repeatEvery: 28,   // Sweeps lower lane at 29s
        rowStart: 2,
        rowCount: 2,
        widthCols: 3,
        duration: 10,
        warnBefore: 2.5
      }
    ],
    demandSchedule: [
      { time: 0,  demand: 24, label: "Steady farm load" },
      { time: 14, demand: 38, label: "Irrigation pump" },
      { time: 24, demand: 22, label: "Recharge window" },
      { time: 32, demand: 42, label: "Barn equipment" },
      { time: 42, demand: 30, label: "Late afternoon" }
    ],
    tutorial: false
  },

  {
    id: 3,
    name: "Evening Rush",
    subtitle: "Declining sunlight, clouds, and two demand peaks",
    tip: "Evening Rush — Charge batteries early before sunlight fades and peaks arrive.",
    duration: 65,
    cols: 8,
    rows: 6,
    budget: {
      panels: 5,
      batteries: 3
    },
    map: [
      "s......R",
      "...T....",
      ".....s..",
      "..X..s.T",
      "..X.....",
      ".ppHpp.."
    ],
    // Sunlight stays high early so batteries can charge, then dims toward evening
    sunlightCurve: [
      { time: 0,  factor: 1.0 },
      { time: 20, factor: 1.0 },
      { time: 45, factor: 0.7 },
      { time: 65, factor: 0.5 }
    ],
    clouds: [
      {
        startTime: 20,
        repeatEvery: 26,   // Passes at 20s and 46s
        rowStart: 0,
        rowCount: 2,
        widthCols: 3,
        duration: 10,
        warnBefore: 2.5
      },
      {
        startTime: 33,
        repeatEvery: 26,   // Passes at 33s and 59s
        rowStart: 2,
        rowCount: 2,
        widthCols: 3,
        duration: 10,
        warnBefore: 2.5
      }
    ],
    demandSchedule: [
      { time: 0,  demand: 26, label: "Afternoon charge" },
      { time: 20, demand: 52, label: "Evening peak 1" },
      { time: 32, demand: 26, label: "Mid-evening dip" },
      { time: 46, demand: 48, label: "Evening peak 2" },
      { time: 58, demand: 28, label: "Closing load" }
    ],
    tutorial: false
  },

  {
    id: 4,
    name: "Broken Ridge",
    subtitle: "Bridge twin sunny basins across a shaded rocky ridge",
    tip: "Broken Ridge — Place sunny panels across both regions and tuck batteries beside the power line.",
    duration: 45,
    cols: 8,
    rows: 6,
    budget: {
      panels: 5,
      batteries: 2
    },
    map: [
      "RRsssRRR",
      "R..sR..R",
      "RRsRsRRR",
      "RRsRsRsR",
      "R.ssRs.R",
      "RppHpppR"
    ],
    sunlightCurve: [
      { time: 0, factor: 1.0 }
    ],
    clouds: [],
    demandSchedule: [
      { time: 0,  demand: 34, label: "Morning baseline" },
      { time: 15, demand: 62, label: "Ridge crossing peak" },
      { time: 27, demand: 36, label: "Mid-shift recharge" },
      { time: 37, demand: 60, label: "Twin basin surge" }
    ],
    tutorial: false
  },

  {
    id: 5,
    name: "Storm Front",
    subtitle: "Staggered cloud squalls and a late storm demand surge",
    tip: "Storm Front — Spread panels across top and mid lanes and charge batteries early before the late spike.",
    duration: 50,
    cols: 8,
    rows: 6,
    budget: {
      panels: 6,
      batteries: 3
    },
    map: [
      "........",
      "..T..s..",
      ".....T..",
      "..s...X.",
      "......R.",
      "TppHpp.."
    ],
    sunlightCurve: [
      { time: 0, factor: 1.0 }
    ],
    clouds: [
      {
        startTime: 14,
        repeatEvery: 22,
        rowStart: 0,
        rowCount: 2,
        widthCols: 3,
        duration: 9,
        warnBefore: 2.5
      },
      {
        startTime: 24,
        repeatEvery: 22,
        rowStart: 2,
        rowCount: 2,
        widthCols: 3,
        duration: 9,
        warnBefore: 2.5
      }
    ],
    demandSchedule: [
      { time: 0,  demand: 30, label: "Pre-storm charge" },
      { time: 14, demand: 46, label: "First squall line" },
      { time: 24, demand: 46, label: "Second squall line" },
      { time: 34, demand: 32, label: "Storm eye recharge" },
      { time: 40, demand: 78, label: "Late storm spike" }
    ],
    tutorial: false
  },

  {
    id: 6,
    name: "Narrow Valley",
    subtitle: "Fit five sunny panels and two linked batteries into canyon pockets",
    tip: "Narrow Valley — Pack panels into sunny pockets and use shaded corners for connected batteries.",
    duration: 40,
    cols: 7,
    rows: 5,
    budget: {
      panels: 5,
      batteries: 2
    },
    map: [
      "RR..RRR",
      "R..s..R",
      "RRs.sRR",
      "RR.p.RR",
      "RRRHRRR"
    ],
    sunlightCurve: [
      { time: 0, factor: 1.0 }
    ],
    clouds: [],
    demandSchedule: [
      { time: 0,  demand: 30, label: "Valley warmup" },
      { time: 16, demand: 62, label: "Sustained canyon peak" },
      { time: 30, demand: 38, label: "Afternoon settle" }
    ],
    tutorial: false
  },

  {
    id: 7,
    name: "Rolling Blackout",
    subtitle: "Repeated cloud sweeps with a recovery recharge window between peaks",
    tip: "Rolling Blackout — Spread panels across lanes and recharge connected batteries during the mid-shift dip.",
    duration: 54,
    cols: 8,
    rows: 6,
    budget: {
      panels: 6,
      batteries: 3
    },
    map: [
      "....s...",
      "..T.....",
      ".....T..",
      ".s....X.",
      ".......R",
      ".ppHpp.."
    ],
    sunlightCurve: [
      { time: 0, factor: 1.0 }
    ],
    clouds: [
      {
        startTime: 10,
        repeatEvery: 20,
        rowStart: 0,
        rowCount: 2,
        widthCols: 3,
        duration: 8,
        warnBefore: 2.5
      },
      {
        startTime: 20,
        repeatEvery: 20,
        rowStart: 2,
        rowCount: 2,
        widthCols: 3,
        duration: 8,
        warnBefore: 2.5
      }
    ],
    demandSchedule: [
      { time: 0,  demand: 32, label: "Initial reserve charge" },
      { time: 12, demand: 74, label: "First rolling peak" },
      { time: 24, demand: 30, label: "Recovery recharge" },
      { time: 38, demand: 78, label: "Second rolling peak" },
      { time: 49, demand: 36, label: "Grid recovery" }
    ],
    tutorial: false
  },

  {
    id: 8,
    name: "Last Light",
    subtitle: "Fading twilight, staggered clouds, and a final evening surge",
    tip: "Last Light — Connect all three batteries and build surplus early before twilight dims and the final surge arrives.",
    duration: 56,
    cols: 8,
    rows: 6,
    budget: {
      panels: 6,
      batteries: 3
    },
    map: [
      "R......R",
      "..T..s..",
      "...s..T.",
      ".X......",
      "s......s",
      ".ppHppp."
    ],
    sunlightCurve: [
      { time: 0,  factor: 1.0 },
      { time: 22, factor: 1.0 },
      { time: 42, factor: 0.7 },
      { time: 56, factor: 0.45 }
    ],
    clouds: [
      {
        startTime: 16,
        repeatEvery: 22,
        rowStart: 0,
        rowCount: 2,
        widthCols: 3,
        duration: 8,
        warnBefore: 2.5
      },
      {
        startTime: 26,
        repeatEvery: 22,
        rowStart: 2,
        rowCount: 2,
        widthCols: 3,
        duration: 8,
        warnBefore: 2.5
      }
    ],
    demandSchedule: [
      { time: 0,  demand: 28, label: "Golden hour charge" },
      { time: 22, demand: 46, label: "Twilight load" },
      { time: 34, demand: 30, label: "Reserve top-up" },
      { time: 44, demand: 54, label: "Last light surge" }
    ],
    tutorial: false
  }
];
