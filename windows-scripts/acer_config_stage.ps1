# acer_config_stage.ps1 - added 2026-12-12. Runs ON THE ACER, copied there and started by
# Pull-AcerConfig.ps1 on the Beast. Read-only against everything it copies: it only writes $Stage
# (a temp folder the Beast deletes afterwards).
#
# 1. Copies the Acer's one-disk config into $Stage\files (a frozen snapshot, so live logs cannot
#    change mid-transfer).
# 2. SECRET GUARD: reads the Acer's own HCC-secrets\*.txt values IN MEMORY and fails (exit 3) if
#    any staged file contains one. Values are never printed, only the count and the file names.
# 3. Writes $Stage\manifest.json = sha256 of every staged file, which the Beast checks its copy against.
param([Parameter(Mandatory)][string]$Stage)
$ErrorActionPreference = 'Stop'
$U = 'C:\Users\jeffl'
$files = Join-Path $Stage 'files'
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $files | Out-Null

# NOT copied, on purpose: HCC-secrets; obs-websocket (its config holds the websocket password);
# obs-browser (browser cache/cookies); Scripts\cookie-backups (Edge cookie DBs); Homebox\pepper.txt;
# .openclaw (credentials.sqlite); .claude (session transcripts = Jeff's call, same as on the Beast).
$jobs = @(
    @{ n = 'HCC-Scripts';  s = "$U\HCC-Scripts";            e = $true;  xd = @('__pycache__'); xf = @() },
    @{ n = 'obs-studio';   s = "$env:APPDATA\obs-studio";   e = $true;  xd = @('logs', 'crashes', 'profiler_data', 'updates', 'obs-browser', 'obs-websocket', '.sentinel'); xf = @() },
    @{ n = 'C-HCC';        s = 'C:\HCC';                    e = $true;  xd = @(); xf = @() },
    @{ n = 'C-HCC-SETUP';  s = 'C:\HCC-SETUP';              e = $true;  xd = @(); xf = @() },
    @{ n = 'Scripts';      s = "$U\Scripts";                e = $true;  xd = @('cookie-backups'); xf = @() },
    @{ n = 'V-SCOPE';      s = "$U\V-SCOPE";                e = $true;  xd = @(); xf = @() },
    @{ n = 'Homebox-top';  s = "$U\Homebox";                e = $false; xd = @(); xf = @('pepper.txt') },
    # 12-12 17:3x: the OpenClaw fallback workspace (its AGENTS/MEMORY/dreaming notes exist only here;
    # hcc-context\ is a COPY of the Beast's, which the Beast compares file by file - see Pull-AcerConfig).
    @{ n = 'OpenClaw-HCC'; s = "$U\OpenClaw-HCC";           e = $true;  xd = @(); xf = @() }
)
foreach ($j in $jobs) {
    if (-not (Test-Path $j.s)) { throw "source missing: $($j.s)" }
    $a = @($j.s, (Join-Path $files $j.n), '/COPY:DAT', '/DCOPY:T', '/R:1', '/W:1', '/XJ', '/NP', '/NFL', '/NDL', '/NJH', '/NJS')
    if ($j.e) { $a += '/E' }
    if ($j.xd) { $a += '/XD'; $a += $j.xd }
    if ($j.xf) { $a += '/XF'; $a += $j.xf }
    & robocopy @a | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "robocopy $($j.n) exit $LASTEXITCODE" }
}
# Scheduled-task definitions exist only in the Acer's task store - export them as files.
$td = Join-Path $files 'scheduled-tasks'
New-Item -ItemType Directory -Force -Path $td | Out-Null
Get-ScheduledTask | Where-Object { $_.TaskName -like 'HCC*' } | ForEach-Object {
    Export-ScheduledTask -TaskName $_.TaskName -TaskPath $_.TaskPath | Set-Content -Path (Join-Path $td ($_.TaskName + '.xml')) -Encoding UTF8
}

# SECRET GUARD
$vals = @()
Get-ChildItem "$U\HCC-secrets" -File -Force | ForEach-Object {
    foreach ($ln in (Get-Content $_.FullName)) {
        foreach ($v in @($ln.Trim(), ($ln -replace '^[^=:]*[=:]\s*', '').Trim())) {
            if ($v.Length -ge 8 -and $v -notmatch '^\S+@\S+\.\w+$') { $vals += $v }
        }
    }
}
$vals = $vals | Sort-Object -Unique
$hits = @()
Get-ChildItem $files -Recurse -File -Force | ForEach-Object {
    $t = [IO.File]::ReadAllText($_.FullName)
    foreach ($v in $vals) { if ($t.Contains($v)) { $hits += $_.FullName.Substring($files.Length + 1); break } }
}
if ($hits) { Write-Output ("SECRET GUARD: {0} staged file(s) contain a secret value: {1}" -f $hits.Count, ($hits -join ', ')); exit 3 }

# MANIFEST
$man = [ordered]@{}
$n = 0; $bytes = 0
Get-ChildItem $files -Recurse -File -Force | ForEach-Object {
    $man[$_.FullName.Substring($files.Length + 1)] = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
    $n++; $bytes += $_.Length
}
$man | ConvertTo-Json | Set-Content -Path (Join-Path $Stage 'manifest.json') -Encoding UTF8
Write-Output (@{ files = $n; mb = [math]::Round($bytes / 1MB, 2); secret_values_checked = @($vals).Count; secret_hits = 0 } | ConvertTo-Json -Compress)
