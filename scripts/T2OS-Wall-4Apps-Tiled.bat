@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "Add-Type -AssemblyName System.Windows.Forms; " ^
  "$area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; " ^
  "$hw = [int]($area.Width / 2); $hh = [int]($area.Height / 2); " ^
  "$cands = @(\"$env:ProgramFiles\Google\Chrome\Application\chrome.exe\", \"${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe\", \"$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe\", \"${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe\", \"$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe\"); " ^
  "$browser = $cands | Where-Object { Test-Path $_ } | Select-Object -First 1; " ^
  "if (-not $browser) { Write-Error 'Chrome/Edge not found'; exit 1 }; " ^
  "$quads = @(@{u='https://t2os.app/wall'; x=$area.X; y=$area.Y; id='tl'}, @{u='https://tech.t2os.app/wall'; x=($area.X+$hw); y=$area.Y; id='tr'}, @{u='https://studio.t2os.app/wall'; x=$area.X; y=($area.Y+$hh); id='bl'}, @{u='https://sales.t2os.app/wall'; x=($area.X+$hw); y=($area.Y+$hh); id='br'}); " ^
  "foreach ($q in $quads) { $prof = Join-Path $env:TEMP ('t2wall-' + $q.id); Start-Process $browser -ArgumentList @('--app=' + $q.u, '--user-data-dir=' + $prof, ('--window-position=' + $q.x + ',' + $q.y), ('--window-size=' + $hw + ',' + $hh), '--new-window') }"
endlocal
