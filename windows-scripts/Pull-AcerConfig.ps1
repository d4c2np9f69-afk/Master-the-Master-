# Pull-AcerConfig.ps1 - added 2026-12-12. Runs on the BEAST, nightly, task "HCC Acer Config Pull".
#
# WHY: 12-12 census (ssh .159, read-only): the Acer's studio + lab config lived on ONE disk with no
# copy anywhere - OBS scene collection HCC_Lab.json + profile, the Acer-only studio scripts
# (Lab-Speaker-Keepalive, Launch-Obs, studio-applied.json, the .bak history), C:\HCC (heartbeat,
# ssh watchdog, nightly updates), 111 of 125 files in C:\HCC-SETUP, the Homebox launcher scripts,
# and the HCC scheduled-task definitions. Homebox's DATA is pulled separately (Sync-HomeboxBackup.ps1).
#
# HOW: copies acer_config_stage.ps1 to the Acer, which freezes a snapshot, runs the SECRET GUARD
# (fails if any staged file holds an Acer HCC-secrets value) and writes a sha256 manifest. The
# snapshot comes back by scp; EVERY file is hash-checked against the manifest (and no extras).
# Any failure = exit 1 (task Last Result != 0); a half-written copy stays <date>.partial.
# Repo copy != the copy the Acer runs (4 studio scripts, by name) = exit 2, backup still saved.
# The ONE write to the Acer: its OpenClaw hcc-context is refreshed from the Beast's, but only files
# whose Acer bytes the Beast itself put there (record: $root\openclaw-pushed.json); an Acer-edited
# or Acer-only file is REFUSED by name = exit 2. Details at the drift check below.
# One dated folder per night under $root, newest $keep kept. The D: mirror (Mirror-BeastToD.ps1)
# carries $root to the second physical disk. Nothing else on the Acer changes except its temp folder.
#
#   -VerifyOnly <folder>  re-run the hash check on an existing copy (restore check / red test).
param([string]$VerifyOnly)
$ErrorActionPreference = 'Stop'
$acer   = 'jeffl@192.168.1.159'
$root   = 'C:\Users\jeffl\HCC-Backups\Acer'
$keep   = 14
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$stageS = Join-Path $here 'acer_config_stage.ps1'
$log    = 'C:\Users\jeffl\HCC-Scripts\acer_config_pull.log'
$remote = 'C:/Users/jeffl/AppData/Local/Temp/hcc-acer-pull'
$remW   = 'C:\Users\jeffl\AppData\Local\Temp\hcc-acer-pull'

function Write-Log($m) { $l = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m; Add-Content -Path $log -Value $l; Write-Output $l }
function Invoke-Native([string]$what, [scriptblock]$cmd) {
    $out = & $cmd
    if ($LASTEXITCODE -ne 0) { throw "$what failed (exit $LASTEXITCODE): $out" }
    return $out
}
function Test-Copy([string]$dir) {
    $man = Get-Content (Join-Path $dir 'manifest.json') -Raw | ConvertFrom-Json
    $files = Join-Path $dir 'files'
    $bad = @(); $miss = @(); $n = 0
    foreach ($p in $man.PSObject.Properties) {
        $n++
        $f = Join-Path $files $p.Name
        if (-not (Test-Path -LiteralPath $f)) { $miss += $p.Name; continue }
        if ((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $p.Value) { $bad += $p.Name }
    }
    $have = @(Get-ChildItem $files -Recurse -File -Force).Count
    $r = [ordered]@{ manifest = $n; on_disk = $have; identical = $n - $bad.Count - $miss.Count; differs = $bad.Count; missing = $miss.Count; first = @($bad + $miss | Select-Object -First 3) }
    $r.ok = ($n -gt 0 -and $bad.Count -eq 0 -and $miss.Count -eq 0 -and $have -eq $n)
    return [pscustomobject]$r
}

if ($VerifyOnly) {
    $r = Test-Copy $VerifyOnly
    Write-Output ($r | ConvertTo-Json -Compress)
    if ($r.ok) { exit 0 } else { exit 1 }
}

$day  = Get-Date -Format 'yyyy-MM-dd'
$dest = Join-Path $root $day
$tmp  = "$dest.partial"
try {
    New-Item -ItemType Directory -Force -Path $root | Out-Null
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    New-Item -ItemType Directory -Path $tmp | Out-Null

    Invoke-Native 'ssh mkdir' { ssh -o BatchMode=yes -o ConnectTimeout=20 $acer "if not exist $remW mkdir $remW" } | Out-Null
    Invoke-Native 'scp stage script' { scp -q -o BatchMode=yes $stageS "${acer}:$remote/acer_config_stage.ps1" } | Out-Null
    $s = Invoke-Native 'stage on the Acer' { ssh -o BatchMode=yes $acer "powershell -NoProfile -ExecutionPolicy Bypass -File $remW\acer_config_stage.ps1 -Stage $remW\stage" }
    $sum = ($s | Select-Object -Last 1) | ConvertFrom-Json
    Invoke-Native 'scp manifest' { scp -q -o BatchMode=yes "${acer}:$remote/stage/manifest.json" "$tmp\manifest.json" } | Out-Null
    Invoke-Native 'scp files' { scp -q -r -o BatchMode=yes "${acer}:$remote/stage/files" "$tmp\files" } | Out-Null
    Invoke-Native 'ssh cleanup' { ssh -o BatchMode=yes $acer "rmdir /s /q $remW" } | Out-Null

    $v = Test-Copy $tmp
    if (-not $v.ok) { throw ('HASH CHECK FAILED: ' + ($v | ConvertTo-Json -Compress)) }
    if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
    Rename-Item $tmp (Split-Path -Leaf $dest)
    Get-ChildItem $root -Directory | Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}$' } | Sort-Object Name -Descending |
        Select-Object -Skip $keep | ForEach-Object { Remove-Item $_.FullName -Recurse -Force }
    Write-Log ("PULL OK: {0} files, {1} MB, every file sha256-identical to the Acer snapshot; secret guard checked {2} values, 0 hits -> {3}" -f $v.identical, $sum.mb, $sum.secret_values_checked, $dest)
    # DRIFT CHECK (added 12-12): the Acer's tasks run their LOCAL copies, and on 12-12 two repo copies
    # were found older than what runs (a restore from the repo would have brought back the 1000 Hz
    # tone and the double-launch bug). Compare each pair by sha256 with CR stripped (the repo checks
    # out CRLF via autocrlf; the Acer files are CRLF). The backup above is already saved either way.
    # Drift = exit 2, so the task's Last Result shows it, distinct from a failed pull (1).
    $drift = @()
    foreach ($pair in @(
        @('HCC-Scripts\Lab-Speaker-Keepalive.ps1', 'garage-studio\Lab-Speaker-Keepalive.ps1'),
        @('HCC-Scripts\Launch-Obs.cmd',            'garage-studio\Launch-Obs.cmd'),
        @('HCC-Scripts\Studio-Obs.ps1',            'garage-studio\Studio-Obs.ps1'),
        @('HCC-Scripts\Studio-Polish.ps1',         'garage-studio\Studio-Polish.ps1'))) {
        $h = foreach ($f in @((Join-Path $dest ('files\' + $pair[0])), (Join-Path $here $pair[1]))) {
            if (-not (Test-Path -LiteralPath $f)) { 'MISSING'; continue }
            $b = [IO.File]::ReadAllBytes($f) | Where-Object { $_ -ne 13 }
            [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([byte[]]@($b))).Replace('-', '')
        }
        if ($h[0] -ne $h[1]) { $drift += ('{0} (Acer {1} / repo {2})' -f $pair[1], $h[0].Substring(0, [Math]::Min(8, $h[0].Length)), $h[1].Substring(0, [Math]::Min(8, $h[1].Length))) }
    }
    # OPENCLAW hcc-context: AUTO-REFRESH, ONE-WAY Beast -> Acer, ONLY WHEN PROVABLY OURS (12-12 17:4x).
    # The Acer's OpenClaw-HCC\hcc-context is a copy of the Beast's (which mirror-drift-gate-test.js holds
    # equal to the live memory + docs); 12-12 it was 10 stale + 16 missing since 11-19. But OpenClaw's own
    # AGENTS.md calls hcc-context "your memory" (read/write) and says "Fix every copy", so an Acer file may
    # one day hold an OpenClaw correction. Rule (same as sync-mirrors.js "provably older"):
    #   $pushedF records every sha256 the Beast ever put there, per file.
    #   Acer bytes in that record (or file absent)  -> push the Beast's bytes, verify by sha256 on the Acer.
    #   Acer bytes NOT in the record                -> REFUSED by name, file untouched, exit 2. Reconcile by hand.
    #   Acer-only files -> named, exit 2, never deleted; anything under an _old\ folder is never touched.
    # Backup of every overwritten Acer file = tonight's snapshot above ($ocA), taken before the push.
    # Seed (no record yet): only files whose Acer bytes already equal the Beast's count as ours.
    $ocB = 'C:\Users\jeffl\OpenClaw-HCC\hcc-context'
    $ocA = Join-Path $dest 'files\OpenClaw-HCC\hcc-context'
    $ocR = 'C:/Users/jeffl/OpenClaw-HCC/hcc-context'
    $pushedF = Join-Path $root 'openclaw-pushed.json'
    $ocBad = @(); $ocDone = @(); $ocOld = 0; $b = @{}
    function Get-AcerOcHashes([string[]]$rels) {
        # sha256 of the LIVE Acer files (not the snapshot), 15 per ssh call to stay under the command limit
        $out = @{}
        for ($i = 0; $i -lt $rels.Count; $i += 15) {
            $grp = @($rels[$i..([Math]::Min($i + 14, $rels.Count - 1))])
            $list = ($grp | ForEach-Object { "'" + ($_ -replace "'", "''") + "'" }) -join ','
            $cmd = "foreach(`$f in @($list)){ `$p='C:\Users\jeffl\OpenClaw-HCC\hcc-context\'+`$f; if(Test-Path -LiteralPath `$p){ `$f+'|'+(Get-FileHash -LiteralPath `$p -Algorithm SHA256).Hash } }"
            $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
            $r = Invoke-Native 'ssh hash check' { ssh -o BatchMode=yes $acer "powershell -NoProfile -EncodedCommand $enc" }
            foreach ($ln in @($r)) { $p = "$ln".Trim() -split '\|'; if ($p.Count -eq 2) { $out[$p[0]] = $p[1] } }
        }
        return $out
    }
    if ((Test-Path $ocB) -and (Test-Path $ocA)) {
        $hashes = { param($r) $h = @{}; Get-ChildItem $r -Recurse -File -Force | ForEach-Object { $h[$_.FullName.Substring($r.Length + 1)] = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }; $h }
        $b = & $hashes $ocB; $a = & $hashes $ocA
        foreach ($k in @($b.Keys)) { if ($k -like '_retired\*') { $b.Remove($k) } }
        $pushed = @{}
        if (Test-Path $pushedF) { (Get-Content $pushedF -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $pushed[$_.Name] = @($_.Value) } }
        $ours = { param($k, $h) $pushed.ContainsKey($k) -and ($pushed[$k] -contains $h) }
        $remember = { param($k, $h) if (-not $pushed.ContainsKey($k)) { $pushed[$k] = @() }; if ($pushed[$k] -notcontains $h) { $pushed[$k] += $h } }
        $toPush = @()
        foreach ($k in ($b.Keys | Sort-Object)) {
            if (-not $a.ContainsKey($k)) { $toPush += $k }
            elseif ($a[$k] -eq $b[$k]) { & $remember $k $b[$k] }
            elseif (& $ours $k $a[$k]) { $toPush += $k }
            else { $ocBad += "Acer copy edited on the Acer, REFUSED: $k" }
        }
        foreach ($k in $a.Keys) {
            if ($b.ContainsKey($k) -or $k -like '_retired\*') { continue }
            if ($k -like '_old\*' -or $k -like '*\_old\*') { $ocOld++; continue }
            $ocBad += "only on Acer: $k"
        }
        if ($toPush) {
            # Re-read the LIVE Acer bytes just before writing: a file OpenClaw changed since the snapshot is refused.
            $live = Get-AcerOcHashes $toPush
            foreach ($k in $toPush) {
                if ($live.ContainsKey($k) -and -not ($live[$k] -eq $a[$k] -and ($a.ContainsKey($k)))) { $ocBad += "Acer copy changed since the snapshot, REFUSED: $k"; continue }
                $dirs = Split-Path $k -Parent
                if ($dirs) { Invoke-Native 'ssh mkdir' { ssh -o BatchMode=yes $acer "if not exist `"C:\Users\jeffl\OpenClaw-HCC\hcc-context\$dirs`" mkdir `"C:\Users\jeffl\OpenClaw-HCC\hcc-context\$dirs`"" } | Out-Null }
                Invoke-Native "scp $k" { scp -q -o BatchMode=yes (Join-Path $ocB $k) ("${acer}:$ocR/" + ($k -replace '\\', '/')) } | Out-Null
            }
            $after = Get-AcerOcHashes $toPush
            foreach ($k in $toPush) {
                if ($ocBad -like "*: $k") { continue }
                if ($after[$k] -eq $b[$k]) { & $remember $k $b[$k]; $ocDone += $k } else { $ocBad += "push did not verify: $k" }
            }
        }
        foreach ($k in @($pushed.Keys)) { if (-not $b.ContainsKey($k)) { $pushed.Remove($k) } }
        $pushed | ConvertTo-Json -Depth 3 | Set-Content -Path $pushedF -Encoding UTF8
        if ($ocDone) { Write-Log ("OPENCLAW PUSHED {0} file(s) Beast -> Acer, each sha256-verified on the Acer: {1}" -f $ocDone.Count, (($ocDone | Select-Object -First 8) -join ', ')) }
        if ($ocBad) { $drift += ('OpenClaw hcc-context {0} file(s): {1}' -f $ocBad.Count, (($ocBad | Sort-Object | Select-Object -First 5) -join ', ')) }
    } else { $drift += 'OpenClaw hcc-context: folder missing on ' + $(if (Test-Path $ocB) { 'the Acer' } else { 'the Beast' }) }
    if ($drift) { Write-Log ("DRIFT: copy differs from its source: " + ($drift -join '; ')); exit 2 }
    Write-Log ("DRIFT CHECK OK: 4 repo copies = the copies the Acer runs; Acer OpenClaw hcc-context = the Beast's, {0} files ({1} pushed tonight, {2} under _old\ left alone)" -f $b.Count, $ocDone.Count, $ocOld)
    exit 0
} catch {
    Write-Log ("PULL FAILED: " + $_.Exception.Message)
    exit 1
}
