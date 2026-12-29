<#
.SYNOPSIS
    Rebuilds the HCC MASTER RECORD in iCloud from every Claude Code session transcript.

.DESCRIPTION
    Built 2026-08-16 after decisions kept getting lost between sessions. Jeff:
    "I can't keep doing this every time the session changes."

    Regenerates, verbatim, into iCloudDrive\HCC-Archive\MASTER-RECORD\:
      HCC_MASTER_RECORD.md     every message ever, chronological
      HCC_ACTIONS_LOG.md       every tool action
      HCC_MASTER_INDEX.md      session table + topic->dates index
      HCC_DECISIONS_LEDGER.md  Jeff's decisions/rejections/price limits

    Runs daily via scheduled task "HCC Master Record Update". Safe to run any time.
#>

$ErrorActionPreference = 'Stop'
$py = "C:\Users\jeffl\AppData\Local\Programs\Python\Python313\python.exe"
$gen = Join-Path $PSScriptRoot "hcc_master_record.py"
$out = "C:\Users\jeffl\iCloudDrive\HCC-Archive\MASTER-RECORD"
$log = Join-Path $out "_update.log"

if (-not (Test-Path $py))  { throw "Python not found at $py" }
if (-not (Test-Path $gen)) { throw "Generator not found at $gen" }

New-Item -ItemType Directory -Force -Path $out | Out-Null
$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'

# 2026-12-21: with 'Stop' in force, PowerShell 5.1 turned the FIRST stderr line into a terminating
# error, so the log kept only "Traceback (most recent call last):" and lost the real cause.
# Capture ALL output (stdout + stderr) and judge success by Python's exit code instead.
$ErrorActionPreference = 'Continue'
$result = & $py $gen 2>&1 | ForEach-Object { "$_" } | Out-String
$code = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($code -ne 0) {
    Add-Content -Path $log -Value "[$stamp] FAILED (exit $code):`n$result" -Encoding utf8
    throw "hcc_master_record.py exited $code - full output in $log"
}
Add-Content -Path $log -Value "[$stamp] OK`n$result" -Encoding utf8
Write-Output $result
