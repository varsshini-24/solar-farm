# Solar Farm (G0295)

Build your farm. Keep the grid powered.

Solar Farm is an offline-ready, zero-dependency 2D solar grid strategy game built with vanilla HTML5 Canvas, CSS3, and JavaScript. Place solar panels on sunny land, connect battery storage to your power lines, adapt to moving clouds and evening sunlight drops, and keep electricity supply ahead of rising farm demand.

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
- **Cancel Move**: While a unit is selected with **Move**, click or tap **Cancel Move** (or right-click / press `Esc`) to leave the unit on its original tile.
- **Quick Remove (Desktop)**: Right-click a placed unit to refund it directly to your equipment budget.
- **Inspect**: Select **Inspect** and click/tap any tile to view terrain type, current solar output (including permanent shade or active cloud cover), and battery connection/charge status.
- **Schedule & Audio**: Toggle **Schedule** in the HUD to view upcoming demand steps with a live time marker, and use **Sound: On/Off** or **Pause** at any time during a shift.

### Keyboard Shortcuts
- `1` — Select **Panel**
- `2` — Select **Battery**
- `3` — Select **Move** / **Cancel Move**
- `4` — Select **Remove**
- `5` — Select **Inspect**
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

---

## Practice Modes (Free Build & Battery Drill)

Access **Free Build** directly from the main menu without affecting saved campaign progress (`localStorage`):

- **Free Build**: Uses the **First Light** farm board with unlimited panel and battery placements, a steady `12 kW` baseline load, and no countdown timer or blackout risk. Includes **Reset Board** and **Back to Menu**.
- **Battery Drill**: Launch **Battery Drill** inside Free Build for a 3-step guided exercise covering battery connection (`LINK`), charging with surplus solar power (`20 kWh` target), and surviving a live demand spike (`28+ kW`). Disconnecting the battery pauses progress and explains how to reconnect; use **Restart Drill** to practice again.

---

## Accessibility & Persistence

- **Shift Performance Summary**: Win and blackout screens summarize time with demand met (`%` and seconds, excluding setup/paused time), peak demand reached (`kW`), and lowest battery reserve.
- **Reduced Motion**: Respects `prefers-reduced-motion: reduce` across CSS animations/transitions and decorative Canvas effects while keeping cloud warnings, highlights, and gameplay timing unchanged.
- **Resilient Save Data**: Campaign unlocks, best scores, and sound mute state persist under `solar_farm_g0295_save_v1` with validation and graceful fallback when storage is corrupted or blocked.

---

## Browser Regression Tests

Run the local headless browser regression suite on Windows (requires Windows PowerShell 5.1 and Google Chrome or Microsoft Edge; automatically starts a scoped loopback test server and cleans up on exit):

```powershell
powershell -ExecutionPolicy Bypass -File tests/regression.ps1
```

Checks covered:
- Setup phase waiting for **Start**
- Mouse blocked & valid placements and equipment budget tracking
- Emulated mobile touch placement and `375 x 667` viewport fit
- Keyboard `Remove` tool and budget restoration
- **Pause** freezing simulation timers and **Resume** continuing
- **Retry** from blackout resetting board, timers, metrics, and budget
- Save persistence across reloads and **New Best!** visibility on tied, lower, and higher scores

---

## Project Structure

- `index.html` — App shell, HUD, demand schedule bar, main menu, level select, How to Play, overlays, and toolbar
- `css/style.css` — Responsive pixel-art styling, mobile `375 x 667` toolbar/HUD grid, and `prefers-reduced-motion` rules
- `js/levels.js` — `GAME_CONFIG` simulation constants and level definitions (`LEVELS`)
- `js/game.js` — Game state, Canvas pixel-art renderer, power/battery simulation, Free Build & Battery Drill, input handlers, and save sanitation
- `tests/regression.ps1` — Repeatable headless browser regression test suite
