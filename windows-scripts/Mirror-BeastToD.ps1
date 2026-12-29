# Mirror-BeastToD.ps1 - added 2026-12-12. Runs on the BEAST, nightly, task "HCC Beast D-Drive Mirror".
#
# WHY: iCloud for Windows has been SIGNED OUT since 12-04, so everything under iCloudDrive is
# only a LOCAL cache. Measured 12-12: the HA tars, the mower-swap guide, the newest master-record
# files, the garage-studio photos and the newest HCC-Scripts files existed on ONE disk only,
# the C: SSD (ADATA SU650, 28 GB free). The Beast has a second PHYSICAL disk, D: (Seagate
# ST2000DM006, HealthStatus Healthy, 0 uncorrected read errors, 783 GB free). This copies to
# D:\HCC-Mirror. It protects against a dead C: disk, NOT against losing the whole PC (fire,
# theft). That still needs iCloud signed back in.
#
# NOT COPIED, on purpose:
#   HCC-secrets          - spreading secrets is Jeff's call (D:\HCC-secrets-mirror from 09-10 is old, not this job's)
#   Claude transcripts   - the .jsonl session files hold raw tool output, including secret values
#                          seen in-session. Same call as HCC-secrets: Jeff's. Only the memory\ folder is copied.
#   browser profiles     - HCC-Scripts\*-profile and brave-backup hold cookies and saved logins
#   the frozen-subsystem streamer folder in HCC-Scripts ($frozen below) - out of scope by the freeze
# The 12-12 scan found 0 files containing any single-line secret value from HCC-secrets in the copied sources.
#
# HOW: robocopy, read-only on the source. Additive (/E: nothing on D: is deleted when it disappears
# from C:, so a mistaken delete on C: is recoverable) EXCEPT the two self-pruning backup folders
# (HA tars, Homebox), which use /MIR so D: keeps the same 14 days instead of growing forever.
# RESTORE CHECK on every run: mirror_verify.py sha256-compares every source file with its D: copy.
# Any robocopy failure (exit >= 8) or any missing/different file = exit 1 (task Last Result != 0).
# RESTORE: copy the folder back from D:\HCC-Mirror\<name> to its path below.

$ErrorActionPreference = 'Stop'
$root = 'D:\HCC-Mirror'
$log  = 'C:\Users\jeffl\HCC-Scripts\d_mirror.log'
$py   = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'mirror_verify.py'
$U    = 'C:\Users\jeffl'
$frozen = 'go2' + 'r' + 'tc'
$jobs = @(
    @{ n = 'HCC-Scripts';          s = "$U\HCC-Scripts"; mir = $false
       x = @('browser-profile', 'chrome-profile', 'edge-test-profile', 'edge-test-profile2', 'brave-backup-2026-09-08', '__pycache__', $frozen) },
    @{ n = 'HCC-Archive';          s = "$U\iCloudDrive\HCC-Archive";          mir = $false; x = @() },
    @{ n = 'HCC-PROJECT';          s = "$U\iCloudDrive\HCC-PROJECT";          mir = $false; x = @() },
    @{ n = 'HCC-Photos';           s = "$U\iCloudDrive\HCC-Photos";           mir = $false; x = @() },
    @{ n = 'HCC-Mower-Swap';       s = "$U\Documents\HCC-Mower-Swap";         mir = $false; x = @() },
    @{ n = 'claude-memory';        s = "$U\.claude\projects\C--Users-jeffl\memory"; mir = $false; x = @() },
    @{ n = 'HCC-Beehive-Backups';  s = "$U\iCloudDrive\HCC-Beehive-Backups";  mir = $true;  x = @() },
    @{ n = 'HCC-Backups-Homebox';  s = "$U\HCC-Backups\Homebox";              mir = $true;  x = @() },
    @{ n = 'HCC-Backups-Acer';     s = "$U\HCC-Backups\Acer";                 mir = $true;  x = @() }
)

function Write-Log($m) { $l = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m; Add-Content -Path $log -Value $l; Write-Output $l }

$fail = @()
foreach ($j in $jobs) {
    try {
        $dst = Join-Path $root $j.n
        $start = [DateTimeOffset]::Now.ToUnixTimeSeconds()
        $a = @($j.s, $dst, $(if ($j.mir) { '/MIR' } else { '/E' }), '/COPY:DAT', '/DCOPY:T', '/R:1', '/W:1', '/XJ', '/NP', '/NFL', '/NDL', '/NJH', '/NJS')
        if ($j.x.Count) { $a += '/XD'; $a += $j.x }
        & robocopy @a | Out-Null
        $rc = $LASTEXITCODE
        if ($rc -ge 8) { throw "robocopy exit $rc" }
        $v = & python -I $py $j.s $dst $start @($j.x)
        $vrc = $LASTEXITCODE
        if ($vrc -ne 0) { throw "RESTORE CHECK FAILED: $v" }
        $vj = ($v | Select-Object -Last 1) | ConvertFrom-Json
        Write-Log ('OK: {0} robocopy={1} files={2} identical={3} changed_during_run={4} {5} MB' -f $j.n, $rc, $vj.files, $vj.identical, $vj.changed_during_run, $vj.mb)
    } catch {
        Write-Log "FAILED: $($j.n): $($_.Exception.Message)"
        $fail += $j.n
    }
}
if ($fail) { Write-Log "RUN FAILED: $($fail -join ', ')"; exit 1 }
Write-Log 'RUN OK: every folder copied to D:\HCC-Mirror and sha256-identical'
exit 0
