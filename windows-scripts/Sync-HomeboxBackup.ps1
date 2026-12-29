# Sync-HomeboxBackup.ps1 - added 2026-12-12. Runs on the BEAST, nightly, task "HCC Homebox Backup Pull".
#
# WHY: Homebox (the garage inventory, on the Acer) existed in exactly one place. 12-12 measured:
# no scheduled copy, no export, nothing in OneDrive, nothing on the Beast. One dead Acer disk =
# 223 items, $7,374.71 of values and every bin photo gone.
#
# WHAT IT KEEPS, both halves (a DB without its photos is half a restore):
#   homebox.db   - consistent online-backup copy (homebox_snapshot.py snap, live DB opened read-only;
#                  NEVER a raw copy of the live WAL database)
#   source-hashes.json - sha256 of every source photo file, taken on the Acer at snapshot time
#   attachments\ - C:\Users\jeffl\Homebox\app\.data on the Acer. NOTE: the photos are NOT in
#                  Homebox\data - Homebox's storage default is relative to its working dir (app\).
# Each night is one dated folder under $root; the newest $keep are kept. Read-only against Homebox:
# nothing on the Acer is changed except a temp folder this script creates and removes.
# The restore test runs on every pull (homebox_snapshot.py verify): integrity_check, item/location/
# value counts equal to the live /groups/statistics, every photo the DB names present, and
# every copied file byte-identical to its source (sha256 taken on the Acer at snapshot time). Any failure = exit 1 (task Last Result != 0) and the
# half-written folder is left as <date>.partial, never mistaken for a good copy.
#
# NOT COPIED: Homebox\pepper.txt (a secret; only signs API keys - items, photos and logins do not
# depend on it). Off-site: none yet. It would follow iCloud, and iCloud for Windows has been
# SIGNED OUT since 12-04 - not worked around.
#
# RESTORE (Acer or any PC): install Homebox 0.27.1, stop it, put homebox.db where
# HBOX_DATABASE_SQLITE_PATH points and the attachments folder's contents into <workdir>\.data,
# start it. Proven on 12-12 only as far as the verify step reads the copy - not a full reinstall.

$ErrorActionPreference = 'Stop'
$acer   = 'jeffl@192.168.1.159'
$root   = 'C:\Users\jeffl\HCC-Backups\Homebox'
$keep   = 14
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$py     = Join-Path $here 'homebox_snapshot.py'
$log    = 'C:\Users\jeffl\HCC-Scripts\homebox_backup.log'
$remote = 'C:/Users/jeffl/Homebox/backup-tmp'

function Write-Log($m) { $l = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m; Add-Content -Path $log -Value $l; Write-Output $l }
function Invoke-Native([string]$what, [scriptblock]$cmd) {
    $out = & $cmd
    if ($LASTEXITCODE -ne 0) { throw "$what failed (exit $LASTEXITCODE): $out" }
    return $out
}

$day  = Get-Date -Format 'yyyy-MM-dd'
$dest = Join-Path $root $day
$tmp  = "$dest.partial"
try {
    New-Item -ItemType Directory -Force -Path $root | Out-Null
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    New-Item -ItemType Directory -Path $tmp | Out-Null

    Invoke-Native 'ssh mkdir' { ssh -o BatchMode=yes -o ConnectTimeout=20 $acer "if not exist C:\Users\jeffl\Homebox\backup-tmp mkdir C:\Users\jeffl\Homebox\backup-tmp" } | Out-Null
    Invoke-Native 'scp script' { scp -q -o BatchMode=yes $py "${acer}:$remote/homebox_snapshot.py" } | Out-Null
    $snap = Invoke-Native 'snapshot' { ssh -o BatchMode=yes $acer "python -I $remote/homebox_snapshot.py snap $remote/homebox.db $remote/source-hashes.json" }
    $s = ($snap | Select-Object -Last 1) | ConvertFrom-Json
    if ($s.integrity -ne 'ok') { throw "snapshot integrity on the Acer: $($s.integrity)" }
    Invoke-Native 'scp db' { scp -q -o BatchMode=yes "${acer}:$remote/homebox.db" "$tmp\homebox.db" } | Out-Null
    Invoke-Native 'scp hashes' { scp -q -o BatchMode=yes "${acer}:$remote/source-hashes.json" "$tmp\source-hashes.json" } | Out-Null
    Invoke-Native 'scp attachments' { scp -q -r -o BatchMode=yes "${acer}:C:/Users/jeffl/Homebox/app/.data" "$tmp\attachments" } | Out-Null
    Invoke-Native 'ssh cleanup' { ssh -o BatchMode=yes $acer "rmdir /s /q C:\Users\jeffl\Homebox\backup-tmp" } | Out-Null

    $v = (Invoke-Native 'verify' { python -I $py verify "$tmp\homebox.db" "$tmp\attachments" "$tmp\source-hashes.json" } | Select-Object -Last 1) | ConvertFrom-Json
    $live = Invoke-RestMethod -Uri 'http://192.168.1.159:7745/api/v1/groups/statistics' -TimeoutSec 20
    $why = @()
    if ($v.integrity -ne 'ok') { $why += "integrity=$($v.integrity)" }
    if ($v.items -ne $live.totalItems) { $why += "items copy=$($v.items) live=$($live.totalItems)" }
    if ($v.locations -ne $live.totalLocations) { $why += "locations copy=$($v.locations) live=$($live.totalLocations)" }
    if ([math]::Abs([double]$v.value - [double]$live.totalItemPrice) -gt 0.005) { $why += "value copy=$($v.value) live=$($live.totalItemPrice)" }
    if ($v.missing -or $v.hash_mismatch) { $why += "attachments missing=$($v.missing) bad=$($v.hash_mismatch) e.g. $($v.first_missing + $v.first_bad)" }
    if ($v.attachment_files -lt 1) { $why += 'no attachment rows in the copy' }
    if ($v.copied_files -ne $v.source_files) { $why += "files copy=$($v.copied_files) source=$($v.source_files)" }
    if ($why) { throw ('RESTORE TEST FAILED: ' + ($why -join '; ')) }

    [ordered]@{ taken = (Get-Date).ToString('o'); acer_snapshot = $s; restore_test = $v
                live = @{ items = $live.totalItems; locations = $live.totalLocations; value = $live.totalItemPrice } } |
        ConvertTo-Json -Depth 4 | Set-Content -Path "$tmp\manifest.json" -Encoding UTF8
    if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
    Rename-Item $tmp (Split-Path -Leaf $dest)

    $old = Get-ChildItem $root -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}$' } | Sort-Object Name -Descending | Select-Object -Skip $keep
    foreach ($o in $old) { Remove-Item $o.FullName -Recurse -Force; Write-Log "PRUNED: $($o.Name)" }
    $mb = ((Get-ChildItem $dest -Recurse -File | Measure-Object Length -Sum).Sum / 1MB)
    Write-Log ('OK: {0} items={1} locations={2} value={3} = live; {4} photos the DB names all present, {6} files byte-identical to source; {5:N1} MB' -f $day, $v.items, $v.locations, $v.value, $v.attachment_files, $mb, $v.copied_files)
    exit 0
} catch {
    Write-Log "FAILED: $($_.Exception.Message)"
    exit 1
}
