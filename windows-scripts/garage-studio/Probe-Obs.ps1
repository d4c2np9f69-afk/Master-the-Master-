# READ-ONLY probe of the Acer's OBS install. Writes nothing.
$ErrorActionPreference = 'Continue'
$out = @()
$out += "HOST            : $env:COMPUTERNAME"
$out += "WHEN            : " + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')
$out += "obs64 running   : " + [bool](Get-Process obs64 -ErrorAction SilentlyContinue)

$ini = Join-Path $env:APPDATA 'obs-studio\global.ini'
$out += "global.ini      : $ini"
$out += "  exists        : " + (Test-Path $ini)
if (Test-Path $ini) {
    $fi = Get-Item $ini
    $out += "  size/mtime    : $($fi.Length) B / $($fi.LastWriteTime)"
    $raw = [System.IO.File]::ReadAllBytes($ini)
    $bom = ($raw.Length -ge 3 -and $raw[0] -eq 0xEF -and $raw[1] -eq 0xBB -and $raw[2] -eq 0xBF)
    $out += "  utf8 BOM      : $bom"
    $txt = [System.IO.File]::ReadAllText($ini)
    $out += "  CRLF          : " + ($txt -match "`r`n")
    $out += "  --- [OBSWebSocket] section ---"
    $lines = Get-Content $ini
    $in = $false; $found = $false
    foreach ($l in $lines) {
        if ($l -match '^\s*\[') { $in = ($l -match '^\s*\[OBSWebSocket\]\s*$'); if ($in) { $found = $true } ; continue }
        if ($in -and $l.Trim()) {
            if ($l -match '^\s*ServerPassword\s*=') { $out += "    ServerPassword = <present, not printed>" }
            else { $out += "    $l" }
        }
    }
    if (-not $found) { $out += "    (NO [OBSWebSocket] SECTION - obs-websocket has never been enabled)" }
    $out += "  --- section names present ---"
    $out += "    " + (($lines | Where-Object { $_ -match '^\s*\[' }) -join ' ')
}

$sc = Join-Path $env:APPDATA 'obs-studio\basic\scenes'
$out += "scene collections: $sc"
if (Test-Path $sc) {
    Get-ChildItem $sc -Filter *.json | ForEach-Object { $out += "  - $($_.Name)  ($($_.Length) B, $($_.LastWriteTime))" }
} else { $out += "  (none - OBS wizard never completed)" }

$pf = Join-Path $env:APPDATA 'obs-studio\basic\profiles'
if (Test-Path $pf) { Get-ChildItem $pf -Directory | ForEach-Object { $out += "profile: $($_.Name)" } }

$out += "--- DirectShow video devices (ffmpeg) ---"
$ff = 'C:\Users\jeffl\HCC-SETUP\ffmpeg\bin\ffmpeg.exe'
if (-not (Test-Path $ff)) { $ff = (Get-Command ffmpeg -ErrorAction SilentlyContinue).Source }
$out += "ffmpeg: $ff"
if ($ff) {
    $e = & $ff -hide_banner -list_devices true -f dshow -i dummy 2>&1
    $out += ($e | Where-Object { $_ -match '"' } | ForEach-Object { "  $_" })
}

$out += "--- monitors right now ---"
try {
  Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID | ForEach-Object {
    $n = ($_.UserFriendlyName | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join ''
    $m = ($_.ManufacturerName | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join ''
    $out += "  $m / $n  active=$($_.Active)"
  }
} catch { $out += "  (WmiMonitorID failed: $_)" }

$out -join "`r`n" | Out-File -FilePath 'C:\Users\jeffl\obs-probe.txt' -Encoding utf8
Write-Output ($out -join "`n")
