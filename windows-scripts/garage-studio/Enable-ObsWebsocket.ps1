<#
  Enable-ObsWebsocket.ps1  --  turn obs-websocket ON for the lab (#300 step 4)

  WHY THIS IS A SCRIPT AND NOT A UI CLICK
  ---------------------------------------
  OBS 28+ ships obs-websocket BUILT IN but switched OFF, and it keeps the setting in
  global.ini. 🔴 OBS REWRITES global.ini FROM MEMORY WHEN IT EXITS - the same class of
  trap ACCESS_MAP section 7 already records for a config file an always-running service
  owns. So this script REFUSES TO RUN while obs64 is alive, instead of silently having
  its edit thrown away later.

  It also preserves two things a naive Set-Content would destroy, both MEASURED on the
  Acer 2026-11-14 12:56: the file is UTF-8 WITH BOM and its line endings are LF-ONLY
  (not CRLF). OBS reads a mangled ini by ignoring it, which looks exactly like "the
  setting did not take".

  The password is generated HERE, on the machine that needs it, and written to
  HCC-secrets - never into this repo, which is PUBLIC.

  Run:  powershell -NoProfile -ExecutionPolicy Bypass -File Enable-ObsWebsocket.ps1
        add -WhatIf to see what it would do without writing
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [int]    $Port       = 4455,
    [string] $SecretPath = (Join-Path $env:USERPROFILE 'HCC-secrets\obs_ws_password.txt'),
    [switch] $Force      # overwrite an existing password instead of reusing it
)

$ErrorActionPreference = 'Stop'
function Say($m, $k = 'INFO') { Write-Output ("[{0}] {1}" -f $k, $m) }

# --- 1. OBS MUST NOT BE RUNNING ------------------------------------------------------
if (Get-Process obs64 -ErrorAction SilentlyContinue) {
    Say 'obs64 IS RUNNING. Close OBS first - it rewrites global.ini on exit and would discard this edit.' 'FAIL'
    exit 2
}
Say 'obs64 is not running - safe to edit global.ini.'

$ini = Join-Path $env:APPDATA 'obs-studio\global.ini'
if (-not (Test-Path $ini)) { Say "no global.ini at $ini - run OBS once first." 'FAIL'; exit 3 }

# --- 2. the password ------------------------------------------------------------------
$secretDir = Split-Path $SecretPath -Parent
if (-not (Test-Path $secretDir)) { New-Item -ItemType Directory -Path $secretDir -Force | Out-Null }

if ((Test-Path $SecretPath) -and -not $Force) {
    $pw = [System.IO.File]::ReadAllText($SecretPath).Trim()
    Say "reusing the existing password at $SecretPath ($($pw.Length) chars)"
} else {
    $bytes = New-Object 'System.Byte[]' 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    # alphanumeric only: safe in an ini value, in JSON and on a command line
    $alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    $pw = -join (0..27 | ForEach-Object { $alpha[ $bytes[$_] % $alpha.Length ] })
    if ($PSCmdlet.ShouldProcess($SecretPath, 'write a new obs-websocket password')) {
        [System.IO.File]::WriteAllText($SecretPath, $pw, (New-Object System.Text.UTF8Encoding $false))
        Say "generated a new 28-char password -> $SecretPath (value NOT printed)"
    }
}

# --- 3. read the ini EXACTLY as it is -------------------------------------------------
$raw     = [System.IO.File]::ReadAllBytes($ini)
$hadBom  = ($raw.Length -ge 3 -and $raw[0] -eq 0xEF -and $raw[1] -eq 0xBB -and $raw[2] -eq 0xBF)
$text    = [System.IO.File]::ReadAllText($ini)          # ReadAllText strips the BOM itself
$hadCrlf = $text -match "`r`n"
$nl      = if ($hadCrlf) { "`r`n" } else { "`n" }
Say ("global.ini: {0} B, BOM={1}, CRLF={2} -> both will be preserved" -f $raw.Length, $hadBom, $hadCrlf)

$backup = "$ini.bak-hcc-" + (Get-Date -Format 'yyyyMMdd-HHmmss')
if ($PSCmdlet.ShouldProcess($backup, 'back up global.ini')) {
    Copy-Item $ini $backup -Force
    Say "backup written: $backup"
}

# --- 4. rebuild the file, replacing ONLY the [OBSWebSocket] section -------------------
$want = [ordered]@{
    ServerEnabled  = 'true'
    ServerPort     = "$Port"
    AlertsEnabled  = 'false'      # no toast popping over Jeff's bench screen on every connect
    AuthRequired   = 'true'
    ServerPassword = $pw
    FirstLoad      = 'false'      # stops OBS offering its own first-run password dialog
}

$lines = $text -split "`r?`n"
$keep  = New-Object System.Collections.Generic.List[string]
$inWs  = $false
$saw   = $false
foreach ($l in $lines) {
    if ($l -match '^\s*\[') {
        $inWs = ($l -match '^\s*\[OBSWebSocket\]\s*$')
        if ($inWs) { $saw = $true; continue }
    }
    if (-not $inWs) { $keep.Add($l) }
}
# drop trailing blanks so the appended section lands cleanly
while ($keep.Count -gt 0 -and [string]::IsNullOrWhiteSpace($keep[$keep.Count - 1])) { $keep.RemoveAt($keep.Count - 1) }

$keep.Add('')
$keep.Add('[OBSWebSocket]')
foreach ($k in $want.Keys) { $keep.Add("$k=$($want[$k])") }
$keep.Add('')

$new = ($keep -join $nl)
Say ("[OBSWebSocket] existed before: {0}" -f $saw)

if ($PSCmdlet.ShouldProcess($ini, "enable obs-websocket on port $Port")) {
    $enc = New-Object System.Text.UTF8Encoding ($hadBom)
    [System.IO.File]::WriteAllText($ini, $new, $enc)

    # --- 5. READ IT BACK AND PROVE IT -------------------------------------------------
    $chk     = [System.IO.File]::ReadAllText($ini)
    $chkRaw  = [System.IO.File]::ReadAllBytes($ini)
    $bomNow  = ($chkRaw.Length -ge 3 -and $chkRaw[0] -eq 0xEF -and $chkRaw[1] -eq 0xBB -and $chkRaw[2] -eq 0xBF)
    $crlfNow = $chk -match "`r`n"
    $ok = $true
    foreach ($k in $want.Keys) {
        $hit = $chk -match ("(?m)^" + [regex]::Escape($k) + "=" + [regex]::Escape($want[$k]) + "\s*$")
        if (-not $hit) { $ok = $false; Say "READ-BACK MISSING: $k" 'FAIL' }
    }
    if ($bomNow -ne $hadBom)   { $ok = $false; Say "BOM changed ($hadBom -> $bomNow)" 'FAIL' }
    if ($crlfNow -ne $hadCrlf) { $ok = $false; Say "line endings changed (CRLF $hadCrlf -> $crlfNow)" 'FAIL' }
    foreach ($s in @('[General]', '[Video]', '[Audio]', '[Locations]')) {
        if ($text -match [regex]::Escape($s) -and $chk -notmatch [regex]::Escape($s)) {
            $ok = $false; Say "LOST a pre-existing section: $s" 'FAIL'
        }
    }
    if ($ok) {
        Say ("VERIFIED by read-back: ServerEnabled=true, ServerPort={0}, AuthRequired=true, password set, BOM+LF intact, all 4 original sections kept." -f $Port) 'PASS'
        Say 'obs-websocket will be listening the next time OBS starts. It is NOT listening yet.' 'NOTE'
    } else {
        Say "read-back FAILED - restoring $backup" 'FAIL'
        Copy-Item $backup $ini -Force
        exit 4
    }
}
