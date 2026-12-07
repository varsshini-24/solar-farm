# Solar Farm (G0295)

Build your farm. Keep the grid powered.

Solar Farm is an offline-ready, zero-dependency 2D solar grid strategy game built with vanilla HTML5 Canvas, CSS3, and JavaScript. Place solar panels on sunny land, connect battery storage to your power lines, adapt to moving clouds, terrain divides, and evening sunlight drops, and keep electricity supply ahead of rising farm demand across eight campaign shifts.

---

## Quick Start

No build step, package manager, or internet connection is required.

1. **Open directly**: Double-click `index.html` in any modern desktop or mobile browser.
2. **Or run via a local static server** from the repository root:
   - Python: `python -m http.server 8080` then open `http://localhost:8080`
   - Node: `npx serve .`

---

## Controls

### Mouse & Touch
- **Select a tool**: Click or tap **Panel**, **Battery**, **Move**, **Remove**, or **Inspect** in the bottom toolbar.
- **Place / Act**: Click or tap any farm tile to apply the active tool. Hover (desktop) or tap (touch) previews valid and blocked placements.
- **Setup Undo**: Click or tap **Undo** (or press `Ctrl+Z` / `Cmd+Z`) during campaign setup or Free Build to reverse your last successful Place, Move, or Remove action (including stored battery charge and equipment budget). Blocked actions and canceled moves do not modify Undo history, and Undo resets when a shift starts or the board resets.
- **Cancel Move**: While a unit is selected with **Move**, click or tap **Cancel Move** (or right-click / press `Esc`) to leave the unit on its original tile.
- **Quick Remove (Desktop)**: Right-click a placed unit to refund it directly to your equipment budget.
- **Inspect & Compare**: Select **Inspect** and click/tap any tile to view terrain type, current solar output (including permanent shade or active cloud cover), and battery connection/charge status. When inspecting a panel or battery, press **Pin Unit** to compare its live readings side by side (stacked on mobile) against any other inspected unit; removing the pinned unit or resetting the board clears the pin automatically.
- **Schedule, Audio & Replay**: Toggle **Schedule** in the HUD to view upcoming demand steps with a live time marker, use **Sound: On/Off** or **Pause** during a running shift, and choose **Retry Same Layout** on win or blackout screens to restore your exact starting layout in setup mode.

### Keyboard Shortcuts
- `1` — Select **Panel**
- `2` — Select **Battery**
- `3` — Select **Move** / **Cancel Move**
- `4` — Select **Remove**
- `5` — Select **Inspect**
- `Ctrl+Z` / `Cmd+Z` — **Undo** last Place, Move, or Remove action during campaign setup or Free Build
- `Tab` to focus the farm grid + `Arrow` keys — Move the tile cursor
- `Enter` or `Space` (while grid cursor is active) — Perform the active tool action on the focused tile
- `Enter` or `Space` (during setup when grid cursor is unfocused) — **Start** the shift
- `Esc` — Cancel a pending **Move**, or pause/resume a running shift

---

## Campaign Levels & Objectives

Each level starts in **Setup** mode so you can plan your layout before pressing **Start**. Each sunny panel produces `10 kW` at full sunlight (`4 kW` on permanent shade tiles or under a moving cloud). Each connected battery stores up to `120 kWh` from surplus power and discharges up to `22 kW` during demand deficits. Batteries must sit orthogonally adjacent to a solar panel, power line, or the power station to stay linked (`LINK`).

1. **Level 1 — First Light** (`7 x 5`, `45s`, Budget: `2` Panels, `1` Battery)
   - *Objective*: Follow the interactive setup tutorial, place sunny solar panels, connect a battery to the grid, and ride out the midday demand spike (`12 -> 28 -> 14 kW`).
2. **Level 2 — Cloud Crossing** (`8 x 5`, `55s`, Budget: `4` Panels, `2` Batteries)
   - *Objective*: Watch lane cloud warnings and spread solar panels across both upper and lower rows so passing cloud sweeps never starve the grid (`24 -> 38 -> 22 -> 42 -> 30 kW`).
3. **Level 3 — Evening Rush** (`8 x 6`, `65s`, Budget: `5` Panels, `3` Batteries)
   - *Objective*: Charge multiple connected batteries early in the shift while sunlight is at `100%` so stored reserves cover two steep peaks as evening sunlight fades to `70%` and `50%` (`26 -> 52 -> 26 -> 48 -> 28 kW`).
4. **Level 4 — Broken Ridge** (`8 x 6`, `45s`, Budget: `5` Panels, `2` Batteries)
   - *Objective*: Bridge two rocky sunny basins separated by a permanent shaded center ridge (`cols 3–4`) by spreading sunny panels across both regions and anchoring batteries beside the lower power line (`34 -> 62 -> 36 -> 60 kW`).
5. **Level 5 — Storm Front** (`8 x 6`, `50s`, Budget: `6` Panels, `3` Batteries)
   - *Objective*: Spread panels across top and mid lanes to weather two staggered sweeping cloud squalls (`14s` and `24s`) and charge connected batteries early for the late `78 kW` storm surge (`30 -> 46 -> 46 -> 32 -> 78 kW`).
6. **Level 6 — Narrow Valley** (`7 x 5`, `40s`, Budget: `5` Panels, `2` Batteries)
   - *Objective*: Place five solar panels cleanly into sunny canyon pockets while keeping space along the central power line for two connected batteries (`30 -> 62 -> 38 kW`).
7. **Level 7 — Rolling Blackout** (`8 x 6`, `54s`, Budget: `6` Panels, `3` Batteries)
   - *Objective*: Weather repeated cloud sweeps and recharge connected batteries during the mid-shift dip between two steep rolling demand peaks (`32 -> 74 -> 30 -> 78 -> 36 kW`).
8. **Level 8 — Last Light** (`8 x 6`, `56s`, Budget: `6` Panels, `3` Batteries)
   - *Objective*: Build early reserve across three connected batteries while sunlight is full, weather staggered cloud passes, and sustain a late twilight surge as sunlight dims to `45%` (`28 -> 46 -> 30 -> 54 kW`).

---

## Practice Modes (Free Build, Battery Drill & Cloud Drill)

Access **Free Build** directly from the main menu without affecting saved campaign progress (`localStorage`):

- **Free Build**: Uses the **First Light** farm board with unlimited panel and battery placements, a steady `12 kW` baseline load, setup **Undo**, and no countdown timer or blackout risk. Includes **Reset Board** and **Back to Menu**.
- **Battery Drill**: Launch **Battery Drill** inside Free Build for a 3-step guided exercise covering battery connection (`LINK`), charging with surplus solar power (`20 kWh` target), and surviving a live demand spike (`28+ kW`). Disconnecting the battery pauses progress and explains how to reconnect; use **Restart Drill** to practice again.
- **Cloud Drill**: Launch **Cloud Drill** inside Free Build (`Cloud Crossing` two-lane board) to test clustered vs. spread panel layouts against a repeatable **Run Cloud** sweep, compare baseline vs. minimum output and `kW` drop live, and reset cleanly via **Restart Drill**.

---

## Accessibility, Results & Persistence

- **Shift Performance Summary & History Chart**: Win and blackout screens summarize time with demand met (`%` and seconds, excluding setup/paused time), peak demand reached (`kW`), lowest battery reserve, and a compact Supply vs. Demand SVG shift chart highlighting shortage intervals alongside an accessible text summary.
- **Reduced Motion**: Respects `prefers-reduced-motion: reduce` across CSS animations/transitions and decorative Canvas effects while keeping cloud warnings, highlights, and simulation timing unchanged.
- **Resilient Save Data**: Campaign unlocks, per-level best scores, and sound mute state persist under `solar_farm_g0295_save_v1` with automatic schema validation, seamless save migration across campaign expansions (for example, Level 5 clears automatically unlock Level 6 without replaying Level 5), and graceful fallback when `localStorage` is malformed or blocked.

---

## Browser Regression Tests

Run the local headless browser regression suite on Windows (requires Windows PowerShell 5.1 and Google Chrome or Microsoft Edge; automatically starts a scoped loopback test server and cleans up on exit):

```powershell
powershell -ExecutionPolicy Bypass -File tests/regression.ps1
```

Checks covered (`17` assertions total):
- Setup phase waiting for **Start**, mouse blocked & valid placements, and equipment budget tracking
- Emulated mobile touch placement and `375 x 667` viewport fit
- Keyboard `Remove` tool and budget restoration
- **Pause** freezing timers and **Resume** continuing
- **Retry** from blackout resetting board, timers, metrics, and budget
- Save persistence across reloads and **New Best!** badge on tied, lower, and higher scores
- **Retry Same Layout** restoring starting equipment with fresh battery charge
- Setup **Undo** across Place and Move, ignoring blocked actions, and clearing history on Start
- Legacy 3-level save migration and progression across Levels `3 -> 4 -> 5` (`Campaign Complete!`)
- **Cloud Drill** sweep execution, reset cleanup, and `localStorage` campaign save isolation
- Zero uncaught JS runtime exceptions

---

## Project Structure

- `index.html` — App shell, HUD, demand schedule bar, main menu, level select, How to Play, overlays, result chart/summary, inspector compare panel, and toolbar
- `css/style.css` — Responsive pixel-art styling, mobile `375 x 667` toolbar/HUD grid, result history chart styling, stacked/side-by-side compare cards, and `prefers-reduced-motion` rules
- `js/levels.js` — `GAME_CONFIG` simulation constants and 8-level campaign definitions (`LEVELS`)
- `js/game.js` — Game state, Canvas pixel-art renderer, power/battery simulation, Free Build, Battery Drill & Cloud Drill, setup Undo, Retry Same Layout, shift history sampling/charting, inspector compare view, and save hardening
- `tests/regression.ps1` — Repeatable headless browser regression test suite
