$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$port = 8799
$cdpPort = 9289
$profileDir = Join-Path ([System.IO.Path]::GetTempPath()) ("solar-farm-reg-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null

$browserCandidates = @(
  "C:\Program Files\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)
$browserPath = $browserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browserPath) {
  throw "Could not find Chrome or Edge for headless browser regression tests."
}

# Start a scoped in-process static HTTP server on loopback
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Start()

$rs = [System.Management.Automation.Runspaces.RunspaceFactory]::CreateRunspace()
$rs.Open()
$rs.SessionStateProxy.SetVariable("Listener", $listener)
$rs.SessionStateProxy.SetVariable("RootDir", $repoRoot)
$psServer = [PowerShell]::Create()
$psServer.Runspace = $rs
[void]$psServer.AddScript({
  $mime = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".md"   = "text/markdown; charset=utf-8"
  }
  while ($Listener.IsListening) {
    try {
      $ctx = $Listener.GetContext()
      $rel = $ctx.Request.Url.AbsolutePath.TrimStart("/")
      if ([string]::IsNullOrEmpty($rel)) { $rel = "index.html" }
      $full = [System.IO.Path]::GetFullPath((Join-Path $RootDir $rel))
      if ($full.StartsWith($RootDir, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $full -PathType Leaf)) {
        $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
        $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
        $bytes = [System.IO.File]::ReadAllBytes($full)
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $ctx.Response.StatusCode = 404
      }
      $ctx.Response.Close()
    } catch {
      break
    }
  }
})
$serverHandle = $psServer.BeginInvoke()

$proc = $null
$ws = $null
$passed = 0
$failed = 0

function Assert-True($cond, $name, $detail) {
  if ($cond) {
    $script:passed++
    Write-Host "PASS: $name"
  } else {
    $script:failed++
    Write-Host "FAIL: $name -- $detail"
  }
}

try {
  $proc = Start-Process -FilePath $browserPath -ArgumentList @(
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=$cdpPort", "--user-data-dir=$profileDir", "--window-size=1280,800",
    "http://127.0.0.1:$port/"
  ) -PassThru

  $target = $null
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 250
    try {
      $resp = Invoke-RestMethod -Uri "http://127.0.0.1:$cdpPort/json" -TimeoutSec 2
      $page = $resp | Where-Object { $_.type -eq "page" } | Select-Object -First 1
      if ($page) { $target = $page; break }
    } catch {}
  }
  if (-not $target) { throw "Headless browser CDP endpoint did not start." }

  $ws = New-Object System.Net.WebSockets.ClientWebSocket
  $ct = [System.Threading.CancellationToken]::None
  $ws.ConnectAsync([Uri]$target.webSocketDebuggerUrl, $ct).Wait()
  $script:cmdId = 0
  $script:jsErrors = @()

  function Send-Cdp($method, $params) {
    $script:cmdId++
    $id = $script:cmdId
    $json = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $ws.SendAsync((New-Object System.ArraySegment[byte]($bytes, 0, $bytes.Length)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait()
    $buf = New-Object byte[] 1048576
    while ($true) {
      $ms = New-Object System.IO.MemoryStream
      do {
        $res = $ws.ReceiveAsync((New-Object System.ArraySegment[byte]($buf, 0, $buf.Length)), $ct).Result
        $ms.Write($buf, 0, $res.Count)
      } while (-not $res.EndOfMessage)
      $msg = ([System.Text.Encoding]::UTF8.GetString($ms.ToArray())) | ConvertFrom-Json
      if ($msg.method -eq "Runtime.exceptionThrown") {
        $script:jsErrors += ($msg.params.exceptionDetails | ConvertTo-Json -Compress)
      }
      if ($msg.id -eq $id) {
        if ($msg.error) { throw "CDP error: $($msg.error | ConvertTo-Json -Compress)" }
        return $msg.result
      }
    }
  }

  function Eval-Js($expr) {
    $res = Send-Cdp "Runtime.evaluate" @{ expression = $expr; returnByValue = $true; awaitPromise = $true }
    if ($res.exceptionDetails) { throw "JS eval error: $($res.exceptionDetails | ConvertTo-Json -Compress)" }
    return $res.result.value
  }

  function Set-Viewport($w, $h, $mobile) {
    Send-Cdp "Emulation.setDeviceMetricsOverride" @{ width = $w; height = $h; deviceScaleFactor = 1; mobile = $mobile } | Out-Null
    Send-Cdp "Emulation.setTouchEmulationEnabled" @{ enabled = $mobile } | Out-Null
  }

  function Click-Tile($col, $row) {
    $pt = Eval-Js "(() => { const c=document.getElementById('farm-canvas'), r=c.getBoundingClientRect(), s=window.__SOLAR_FARM_STATE__.level; return { x: Math.round(r.left + (($col+0.5)/s.cols)*r.width), y: Math.round(r.top + (($row+0.5)/s.rows)*r.height) }; })()"
    Send-Cdp "Input.dispatchMouseEvent" @{ type = "mouseMoved"; x = $pt.x; y = $pt.y } | Out-Null
    Send-Cdp "Input.dispatchMouseEvent" @{ type = "mousePressed"; x = $pt.x; y = $pt.y; button = "left"; clickCount = 1 } | Out-Null
    Send-Cdp "Input.dispatchMouseEvent" @{ type = "mouseReleased"; x = $pt.x; y = $pt.y; button = "left"; clickCount = 1 } | Out-Null
    Start-Sleep -Milliseconds 70
  }

  function Tap-Selector($sel) {
    $pt = Eval-Js "(() => { const r=document.querySelector('$sel').getBoundingClientRect(); return { x: Math.round(r.left+r.width/2), y: Math.round(r.top+r.height/2) }; })()"
    Send-Cdp "Input.dispatchTouchEvent" @{ type = "touchStart"; touchPoints = @(@{ x = $pt.x; y = $pt.y; id = 1 }) } | Out-Null
    Send-Cdp "Input.dispatchTouchEvent" @{ type = "touchEnd"; touchPoints = @() } | Out-Null
    Start-Sleep -Milliseconds 90
  }

  function Tap-Tile($col, $row) {
    $pt = Eval-Js "(() => { const c=document.getElementById('farm-canvas'), r=c.getBoundingClientRect(), s=window.__SOLAR_FARM_STATE__.level; return { x: Math.round(r.left + (($col+0.5)/s.cols)*r.width), y: Math.round(r.top + (($row+0.5)/s.rows)*r.height) }; })()"
    Send-Cdp "Input.dispatchTouchEvent" @{ type = "touchStart"; touchPoints = @(@{ x = $pt.x; y = $pt.y; id = 1 }) } | Out-Null
    Send-Cdp "Input.dispatchTouchEvent" @{ type = "touchEnd"; touchPoints = @() } | Out-Null
    Start-Sleep -Milliseconds 90
  }

  function Press-Key($key, $code, $vk, $withText) {
    $down = @{ type = "keyDown"; key = $key; code = $code; windowsVirtualKeyCode = $vk }
    if ($withText) { $down.text = $withText; $down.unmodifiedText = $withText }
    Send-Cdp "Input.dispatchKeyEvent" $down | Out-Null
    Send-Cdp "Input.dispatchKeyEvent" @{ type = "keyUp"; key = $key; code = $code; windowsVirtualKeyCode = $vk } | Out-Null
    Start-Sleep -Milliseconds 60
  }

  Send-Cdp "Runtime.enable" @{} | Out-Null
  Send-Cdp "Page.enable" @{} | Out-Null

  # 1. Fresh boot -> Setup state
  Set-Viewport 1280 800 $false
  Eval-Js "localStorage.clear()" | Out-Null
  Send-Cdp "Page.reload" @{ ignoreCache = $true } | Out-Null
  Start-Sleep -Milliseconds 1200

  Eval-Js "document.getElementById('btn-play').click()" | Out-Null
  Start-Sleep -Milliseconds 1250
  $setup = Eval-Js "({ screen: window.__SOLAR_FARM_STATE__.screen, phase: window.__SOLAR_FARM_STATE__.phase, elapsed: window.__SOLAR_FARM_STATE__.elapsed, pauseDisabled: document.getElementById('btn-pause').disabled, startDisabled: document.getElementById('btn-start-shift').disabled })"
  Assert-True ($setup.screen -eq "playing" -and $setup.phase -eq "setup" -and $setup.elapsed -eq 0 -and $setup.pauseDisabled -and -not $setup.startDisabled) "Setup phase waits for Start" ($setup | ConvertTo-Json -Compress)

  # 2. Mouse placement (valid sunny, blocked tree, budget limit)
  Click-Tile 2 1
  Click-Tile 4 0 # tree
  $afterBlocked = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.equipment.length, remPanels: window.__SOLAR_FARM_STATE__.remaining.panels, status: document.getElementById('hud-status').textContent })"
  Assert-True ($afterBlocked.len -eq 1 -and $afterBlocked.remPanels -eq 1 -and $afterBlocked.status -match "Blocked by tree") "Mouse blocked placement leaves grid/budget unchanged" ($afterBlocked | ConvertTo-Json -Compress)

  Click-Tile 4 1
  $afterTwoPanels = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.equipment.length, remPanels: window.__SOLAR_FARM_STATE__.remaining.panels, gen: window.__SOLAR_FARM_STATE__.totalGenKw })"
  Assert-True ($afterTwoPanels.len -eq 2 -and $afterTwoPanels.remPanels -eq 0 -and $afterTwoPanels.gen -eq 20) "Mouse valid placement updates grid and budget" ($afterTwoPanels | ConvertTo-Json -Compress)

  # 3. Touch placement on 375x667
  Set-Viewport 375 667 $true
  Start-Sleep -Milliseconds 120
  Tap-Selector "#tool-battery"
  Tap-Tile 2 3
  $afterTouch = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.equipment.length, remBatt: window.__SOLAR_FARM_STATE__.remaining.batteries, connected: window.__SOLAR_FARM_STATE__.equipment[2] && window.__SOLAR_FARM_STATE__.equipment[2].connected, sw: document.documentElement.scrollWidth, iw: window.innerWidth })"
  Assert-True ($afterTouch.len -eq 3 -and $afterTouch.remBatt -eq 0 -and $afterTouch.connected -and $afterTouch.sw -le $afterTouch.iw) "Touch battery placement connects and mobile fits viewport" ($afterTouch | ConvertTo-Json -Compress)

  # 4. Keyboard Remove & budget restoration
  Set-Viewport 1280 800 $false
  Start-Sleep -Milliseconds 100
  Press-Key "4" "Digit4" 52 $null
  Eval-Js "window.__SOLAR_FARM_STATE__.keyboardTile = { col: 4, row: 1 }; document.getElementById('farm-canvas').focus();" | Out-Null
  Press-Key "Enter" "Enter" 13 "`r"
  $afterKeyRemove = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.equipment.length, remPanels: window.__SOLAR_FARM_STATE__.remaining.panels, gen: window.__SOLAR_FARM_STATE__.totalGenKw })"
  Assert-True ($afterKeyRemove.len -eq 2 -and $afterKeyRemove.remPanels -eq 1 -and $afterKeyRemove.gen -eq 10) "Keyboard Remove deletes unit and restores panel budget" ($afterKeyRemove | ConvertTo-Json -Compress)

  # Restore panel at (4,1) via keyboard
  Press-Key "1" "Digit1" 49 $null
  Press-Key "Enter" "Enter" 13 "`r"

  # 5. Start, Pause & Resume
  Eval-Js "document.getElementById('btn-start-shift').click()" | Out-Null
  Start-Sleep -Milliseconds 400
  Eval-Js "document.getElementById('btn-pause').click()" | Out-Null
  Start-Sleep -Milliseconds 100
  $p1 = Eval-Js "({ paused: window.__SOLAR_FARM_STATE__.paused, elapsed: window.__SOLAR_FARM_STATE__.elapsed, modalVisible: !document.getElementById('overlay-pause').classList.contains('hidden') })"
  Start-Sleep -Milliseconds 450
  $p2 = Eval-Js "window.__SOLAR_FARM_STATE__.elapsed"
  Eval-Js "document.getElementById('btn-pause-resume').click()" | Out-Null
  Start-Sleep -Milliseconds 350
  $r1 = Eval-Js "({ paused: window.__SOLAR_FARM_STATE__.paused, elapsed: window.__SOLAR_FARM_STATE__.elapsed, modalHidden: document.getElementById('overlay-pause').classList.contains('hidden') })"
  Assert-True ($p1.paused -and $p1.modalVisible -and $p1.elapsed -eq $p2 -and -not $r1.paused -and $r1.modalHidden -and $r1.elapsed -gt $p2) "Pause freezes elapsed time and Resume continues shift" "$($p1 | ConvertTo-Json -Compress) -> $($r1 | ConvertTo-Json -Compress)"

  # 6. Retry from blackout
  Press-Key "4" "Digit4" 52 $null
  Click-Tile 2 1
  Click-Tile 4 1
  Eval-Js "window.__SOLAR_FARM_STATE__.blackout = 94" | Out-Null
  for ($w = 0; $w -lt 20; $w++) {
    Start-Sleep -Milliseconds 120
    if ((Eval-Js "window.__SOLAR_FARM_STATE__.phase") -eq "lost") { break }
  }
  $lossPhase = Eval-Js "window.__SOLAR_FARM_STATE__.phase"
  Eval-Js "document.getElementById('btn-retry').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  $afterRetry = Eval-Js "({ phase: window.__SOLAR_FARM_STATE__.phase, elapsed: window.__SOLAR_FARM_STATE__.elapsed, blackout: window.__SOLAR_FARM_STATE__.blackout, len: window.__SOLAR_FARM_STATE__.equipment.length, remP: window.__SOLAR_FARM_STATE__.remaining.panels, remB: window.__SOLAR_FARM_STATE__.remaining.batteries })"
  Assert-True ($lossPhase -eq "lost" -and $afterRetry.phase -eq "setup" -and $afterRetry.elapsed -eq 0 -and $afterRetry.blackout -eq 0 -and $afterRetry.len -eq 0 -and $afterRetry.remP -eq 2 -and $afterRetry.remB -eq 1) "Retry from blackout resets board, timers, and budget cleanly" ($afterRetry | ConvertTo-Json -Compress)

  # 7. Save persistence + New Best visibility on tied/lower/higher scores
  function Finish-Level1($targetScore) {
    Eval-Js "document.getElementById('tool-panel').click()" | Out-Null
    Click-Tile 2 1
    Click-Tile 4 1
    Eval-Js "document.getElementById('tool-battery').click()" | Out-Null
    Click-Tile 2 3
    Eval-Js "document.getElementById('btn-start-shift').click()" | Out-Null
    Start-Sleep -Milliseconds 120
    $preScore = [math]::Max(0, $targetScore - 2)
    Eval-Js "window.__SOLAR_FARM_STATE__.elapsed = 44.8; window.__SOLAR_FARM_STATE__.scoreFloat = $preScore" | Out-Null
    for ($w = 0; $w -lt 20; $w++) {
      Start-Sleep -Milliseconds 120
      if ((Eval-Js "window.__SOLAR_FARM_STATE__.phase") -eq "won") { break }
    }
    return Eval-Js "({ phase: window.__SOLAR_FARM_STATE__.phase, score: document.getElementById('result-score').textContent, best: document.getElementById('result-best').textContent, newBestHidden: document.getElementById('result-new-best').classList.contains('hidden') })"
  }

  $win1 = Finish-Level1 450
  $savedAfterWin1 = Eval-Js "JSON.parse(localStorage.getItem('solar_farm_g0295_save_v1'))"
  Send-Cdp "Page.reload" @{ ignoreCache = $true } | Out-Null
  Start-Sleep -Milliseconds 1200
  $continueText = Eval-Js "document.getElementById('btn-continue').textContent"
  Assert-True ($win1.phase -eq "won" -and $savedAfterWin1.unlockedLevel -eq 2 -and $continueText -eq "Continue (Level 2)") "Win persists save data across reload" "$($win1 | ConvertTo-Json -Compress) continue=$continueText"

  # Replay Level 1 with tied score (exact match to prevBest -> New Best! hidden)
  Eval-Js "document.getElementById('btn-play').click()" | Out-Null
  Start-Sleep -Milliseconds 1250
  $tiedScore = [int]$win1.score
  $winTied = Finish-Level1 $tiedScore
  Assert-True ($winTied.phase -eq "won" -and $winTied.newBestHidden -and [int]$winTied.best -eq $tiedScore) "Tied score keeps New Best! hidden" ($winTied | ConvertTo-Json -Compress)

  # Replay Level 1 with lower score -> New Best! hidden & best unchanged
  Eval-Js "document.getElementById('btn-retry').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  $winLower = Finish-Level1 ([math]::Max(100, $tiedScore - 40))
  Assert-True ($winLower.phase -eq "won" -and $winLower.newBestHidden -and [int]$winLower.best -eq $tiedScore) "Lower score keeps New Best! hidden and preserves best" ($winLower | ConvertTo-Json -Compress)

  # Replay Level 1 with higher score -> New Best! visible
  Eval-Js "document.getElementById('btn-retry').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  $winHigher = Finish-Level1 ($tiedScore + 25)
  Assert-True ($winHigher.phase -eq "won" -and -not $winHigher.newBestHidden -and [int]$winHigher.best -gt $tiedScore) "Higher score shows New Best! badge" ($winHigher | ConvertTo-Json -Compress)

  # 8. Retry Same Layout restores starting equipment cleanly in setup
  $sameBtnVis = Eval-Js "!document.getElementById('btn-retry-same').classList.contains('hidden')"
  Eval-Js "document.getElementById('btn-retry-same').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  $sameRestored = Eval-Js "({ phase: window.__SOLAR_FARM_STATE__.phase, elapsed: window.__SOLAR_FARM_STATE__.elapsed, len: window.__SOLAR_FARM_STATE__.equipment.length, remP: window.__SOLAR_FARM_STATE__.remaining.panels, remB: window.__SOLAR_FARM_STATE__.remaining.batteries, c2: window.__SOLAR_FARM_STATE__.equipment[2]?.charge })"
  Assert-True ($sameBtnVis -and $sameRestored.phase -eq "setup" -and $sameRestored.elapsed -eq 0 -and $sameRestored.len -eq 3 -and $sameRestored.remP -eq 0 -and $sameRestored.remB -eq 0 -and $sameRestored.c2 -eq 0) "Retry Same Layout restores starting equipment and fresh charge" ($sameRestored | ConvertTo-Json -Compress)

  # 9. Setup Undo (Place, Move, blocked ignored, cleared on Start)
  Eval-Js "document.getElementById('btn-restart').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  Click-Tile 4 0 # blocked tree
  $undoAfterBlocked = Eval-Js "window.__SOLAR_FARM_STATE__.undoStack.length"
  Click-Tile 2 1 # place
  Eval-Js "document.getElementById('tool-move').click()" | Out-Null
  Click-Tile 2 1; Click-Tile 4 1 # move
  Eval-Js "document.getElementById('btn-undo').click()" | Out-Null
  $afterUndoMove = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.equipment.length, col: window.__SOLAR_FARM_STATE__.equipment[0]?.col, undoLen: window.__SOLAR_FARM_STATE__.undoStack.length })"
  Eval-Js "document.getElementById('btn-undo').click()" | Out-Null
  $afterUndoPlace = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.equipment.length, remP: window.__SOLAR_FARM_STATE__.remaining.panels })"
  Click-Tile 2 1
  Eval-Js "document.getElementById('btn-start-shift').click()" | Out-Null
  Start-Sleep -Milliseconds 100
  $undoOnStart = Eval-Js "({ len: window.__SOLAR_FARM_STATE__.undoStack.length, hidden: document.getElementById('btn-undo').classList.contains('hidden') })"
  Assert-True ($undoAfterBlocked -eq 0 -and $afterUndoMove.col -eq 2 -and $afterUndoPlace.len -eq 0 -and $afterUndoPlace.remP -eq 2 -and $undoOnStart.len -eq 0 -and $undoOnStart.hidden) "Setup Undo restores Place/Move, ignores blocked actions, and clears on Start" "$($afterUndoMove | ConvertTo-Json -Compress) $($afterUndoPlace | ConvertTo-Json -Compress)"

  # 10. Existing 3-level save migration + Levels 4-5 campaign progression
  $legacySave = '{"unlockedLevel":3,"bestScores":{"1":440,"2":530,"3":610},"soundEnabled":false}'
  Eval-Js "localStorage.setItem('solar_farm_g0295_save_v1', '$legacySave')" | Out-Null
  Send-Cdp "Page.reload" @{ ignoreCache = $true } | Out-Null
  Start-Sleep -Milliseconds 1200
  Eval-Js "document.getElementById('btn-level-select').click()" | Out-Null
  Start-Sleep -Milliseconds 80
  $migrated = Eval-Js "({ count: document.querySelectorAll('.level-card').length, sound: document.getElementById('btn-sound-menu').textContent, cont: document.getElementById('btn-continue').textContent, l4Status: document.querySelectorAll('.level-card')[3].querySelector('.level-card-status').textContent, l5Status: document.querySelectorAll('.level-card')[4].querySelector('.level-card-status').textContent })"
  Assert-True ($migrated.count -eq 5 -and $migrated.sound -eq "Sound: Off" -and $migrated.cont -eq "Continue (Level 3)" -and $migrated.l4Status -eq "Locked" -and $migrated.l5Status -eq "Locked") "Legacy 3-level save migrates cleanly to 5-level campaign" ($migrated | ConvertTo-Json -Compress)

  function Advance-And-Win($levelIdx, $durationEnd, $scoreTarget) {
    Eval-Js "document.querySelectorAll('.level-card')[$levelIdx]?.click()" | Out-Null
    Start-Sleep -Milliseconds 1250
    Eval-Js "document.getElementById('btn-start-shift').click()" | Out-Null
    Start-Sleep -Milliseconds 100
    Eval-Js "window.__SOLAR_FARM_STATE__.elapsed = $durationEnd; window.__SOLAR_FARM_STATE__.scoreFloat = $scoreTarget" | Out-Null
    for ($w = 0; $w -lt 20; $w++) { Start-Sleep -Milliseconds 100; if ((Eval-Js "window.__SOLAR_FARM_STATE__.phase") -eq "won") { break } }
  }

  Advance-And-Win 2 64.8 620
  $afterL3 = Eval-Js "({ nextVis: !document.getElementById('btn-next-level').classList.contains('hidden'), unlocked: JSON.parse(localStorage.getItem('solar_farm_g0295_save_v1')).unlockedLevel })"
  Eval-Js "document.getElementById('btn-next-level').click()" | Out-Null
  Start-Sleep -Milliseconds 1250
  Eval-Js "document.getElementById('btn-start-shift').click()" | Out-Null
  Start-Sleep -Milliseconds 100
  Eval-Js "window.__SOLAR_FARM_STATE__.elapsed = 44.8; window.__SOLAR_FARM_STATE__.scoreFloat = 450" | Out-Null
  for ($w = 0; $w -lt 20; $w++) { Start-Sleep -Milliseconds 100; if ((Eval-Js "window.__SOLAR_FARM_STATE__.phase") -eq "won") { break } }
  $afterL4 = Eval-Js "({ nextVis: !document.getElementById('btn-next-level').classList.contains('hidden'), unlocked: JSON.parse(localStorage.getItem('solar_farm_g0295_save_v1')).unlockedLevel, name: window.__SOLAR_FARM_STATE__.level.name })"
  Eval-Js "document.getElementById('btn-next-level').click()" | Out-Null
  Start-Sleep -Milliseconds 1250
  Eval-Js "document.getElementById('btn-start-shift').click()" | Out-Null
  Start-Sleep -Milliseconds 100
  Eval-Js "window.__SOLAR_FARM_STATE__.elapsed = 49.8; window.__SOLAR_FARM_STATE__.scoreFloat = 500" | Out-Null
  for ($w = 0; $w -lt 20; $w++) { Start-Sleep -Milliseconds 100; if ((Eval-Js "window.__SOLAR_FARM_STATE__.phase") -eq "won") { break } }
  $afterL5 = Eval-Js "({ kicker: document.getElementById('result-kicker').textContent, title: document.getElementById('result-title').textContent, rows: document.querySelectorAll('#result-campaign-list .campaign-row').length, total: document.getElementById('result-total').textContent })"
  Assert-True ($afterL3.nextVis -and $afterL3.unlocked -eq 4 -and $afterL4.name -eq "Broken Ridge" -and $afterL4.nextVis -and $afterL4.unlocked -eq 5 -and $afterL5.kicker -eq "All 5 Shifts Cleared" -and $afterL5.title -eq "Campaign Complete!" -and $afterL5.rows -eq 5 -and [int]$afterL5.total -eq 2540) "Levels 3 -> 4 -> 5 progression unlocks and completes 5-level campaign" "$($afterL3 | ConvertTo-Json -Compress) $($afterL4 | ConvertTo-Json -Compress) $($afterL5 | ConvertTo-Json -Compress)"

  # 11. Cloud Drill isolation (practice does not mutate campaign save)
  $saveBeforeDrill = Eval-Js "localStorage.getItem('solar_farm_g0295_save_v1')"
  Eval-Js "document.getElementById('btn-result-menu').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  Eval-Js "document.getElementById('btn-free-build').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  Eval-Js "document.getElementById('btn-cloud-drill').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  Click-Tile 2 0; Click-Tile 3 0; Click-Tile 2 1
  Eval-Js "document.getElementById('btn-cloud-sweep').click()" | Out-Null
  for ($w = 0; $w -lt 45; $w++) { Start-Sleep -Milliseconds 200; if (-not (Eval-Js "window.__SOLAR_FARM_STATE__.cloudDrill.sweepActive")) { break } }
  $drillRan = Eval-Js "({ runs: window.__SOLAR_FARM_STATE__.cloudDrill.runsCompleted, drop: window.__SOLAR_FARM_STATE__.cloudDrill.maxDropKw })"
  Eval-Js "document.getElementById('btn-free-reset').click()" | Out-Null
  Start-Sleep -Milliseconds 120
  $drillReset = Eval-Js "({ equip: window.__SOLAR_FARM_STATE__.equipment.length, runs: window.__SOLAR_FARM_STATE__.cloudDrill.runsCompleted, saveUnchanged: localStorage.getItem('solar_farm_g0295_save_v1') === '$saveBeforeDrill' })"
  Assert-True ($drillRan.runs -eq 1 -and $drillRan.drop -gt 0 -and $drillReset.equip -eq 0 -and $drillReset.runs -eq 0 -and $drillReset.saveUnchanged) "Cloud Drill sweeps, restarts cleanly, and isolates campaign save" "$($drillRan | ConvertTo-Json -Compress) $($drillReset | ConvertTo-Json -Compress)"

  Assert-True ($script:jsErrors.Count -eq 0) "Zero uncaught JS runtime exceptions" ($script:jsErrors -join "; ")
}
finally {
  if ($ws) { $ws.Dispose() }
  if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
  try { $listener.Stop() } catch {}
  try { $psServer.Dispose(); $rs.Dispose() } catch {}
  Remove-Item $profileDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "SUMMARY: Passed=$passed Failed=$failed Skipped=0"
if ($failed -gt 0) { exit 1 }
exit 0
