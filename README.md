# Solar Farm (G0295)

A single-screen 2D HTML5 Canvas simulation game built with vanilla JavaScript, zero dependencies, and pixel-art Canvas sprites.

## How to Run

Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, or Safari). No build step or local server is required.

## Controls

- **Select Tool:** Click or tap **Panel**, **Battery**, **Move**, or **Remove** below the farm (or press keys `1`–`4`).
- **Keyboard Board Controls:** Press `Tab` to move focus onto the farm grid (keeping normal `Tab` navigation across the HUD and toolbar). Use `ArrowUp`, `ArrowDown`, `ArrowLeft`, and `ArrowRight` to move the tile cursor, and press `Enter` or `Space` to place, move, or remove with the selected tool.
- **Place Equipment:** Hover, tap, or focus a tile to preview placement. Green indicates valid placement; red indicates a blocked tile; amber on a battery indicates it is not yet next to a panel or power line. Click, tap, or press `Enter` / `Space` to place.
- **Move Equipment:** Select **Move**, pick up an existing unit, then select a valid destination tile. Press `Esc` or select the original tile to cancel.
- **Remove Equipment:** Select **Remove** and click, tap, or confirm on a placed unit (or right-click on desktop) to return it to your budget.
- **Start, Pause & Sound:** Press **Start** (or `Space` / `Enter` when the board or another button isn't focused) to begin the shift. Press **Pause** or `Esc` during a shift to pause/resume, and use **Sound: On/Off** to toggle audio cues.

## How Sunlight, Clouds, and Batteries Affect the Grid

- **Solar Panels:** Generate `10 kW` on sunny grass at `100%` sunlight. Fixed shade cuts output to `40%` (`4 kW`), and moving cloud shadows also cut covered tiles to `40%`. In Level 3, sunlight gradually fades toward evening.
- **Batteries:** Store surplus power when generation exceeds demand (`+16 kW/s` max charge rate, `120 kWh` capacity) and discharge when demand exceeds generation (`22 kW/s` max discharge rate). A battery must sit orthogonally next to a **Solar Panel**, **Power Line**, or the **Power Hub** to connect to the grid.
- **Demand & Blackout Meter:** Each second that generation plus battery discharge meets demand awards `10` points and lets the blackout meter recover. Any unmet deficit fills the blackout meter and displays the cause in the HUD; reaching `100%` ends the run.

## Project Structure

- `index.html` — Page layout, HUD, overlays, and equipment toolbar.
- `css/style.css` — Muted green/blue/cream responsive styling for desktop and mobile.
- `js/levels.js` — Global `GAME_CONFIG` constants, level grids, budgets, clouds, sunlight curves, and demand schedules.
- `js/game.js` — Grid collision checks, power simulation loop, Canvas pixel-art rendering, input handling, and `localStorage` save data.

## How to Edit or Add a Level

Open `js/levels.js` and edit any entry in `window.LEVELS`:

1. **Grid & Map Legend:** Adjust `cols`, `rows`, and the `map` string rows using `.` (sunny grass), `s` (fixed shade), `p` (power line), `H` (power hub), `T` (tree), `R` (rock/shed), and `X` (restricted road).
2. **Budget & Duration:** Update `budget.panels`, `budget.batteries`, `duration` (seconds), and `tip` (the transition tip shown before setup).
3. **Sunlight Curve:** Edit `sunlightCurve` (`{ time, factor }`) to control sunlight intensity over time.
4. **Clouds:** Add entries to `clouds` with `startTime`, `repeatEvery`, `rowStart`, `rowCount`, `widthCols`, `duration`, and `warnBefore`.
5. **Demand Schedule:** Update `demandSchedule` entries (`{ time, demand, label }`) to tune baseline loads and spikes.
