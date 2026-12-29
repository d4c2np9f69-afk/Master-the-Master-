# Pulls the latest Home Assistant automatic backup from Beehive and copies it into iCloud Drive.
# Run daily via Windows Scheduled Task (see task "HCC Beehive Backup Sync").
#
# 2026-08-19: made endpoint-agnostic. Proton VPN (free plan) blocks all LAN traffic from this
# PC and "Allow LAN connections" is a paid-only feature, so whenever the VPN is running the
# old ws://homeassistant.local path failed and the backup silently did not sync. The script
# now tries the LAN first (fast, no relay bandwidth) and falls back to the Nabu Casa remote
# URL, which works with the VPN up. See docs/incidents/beehive_false_offline_protonvpn_2026-08-19.md

$ErrorActionPreference = "Stop"

$tokenPath = "C:\Users\jeffl\HCC-secrets\ha_backup_token.txt"
$destDir   = "C:\Users\jeffl\iCloudDrive\HCC-Beehive-Backups"
$logPath   = "C:\Users\jeffl\HCC-Scripts\backup_sync.log"
$keepCount = 14

# 2026-11-15: $keepCount alone never actually freed anything. Deleting a file inside iCloudDrive
# leaves a copy in C:\Users\jeffl\iCloudDrive\.Trash, and that folder does NOT self-purge (oldest
# item measured: 2775 days). Proof it is this script: every tar in .Trash has a matching "PRUNED:"
# line in backup_sync.log on the expected date, 5 for 5, each present twice - 58 files, 20.15 GB.
# Set this to $true to make "keep 14" mean what it says. It is $false by default because flipping
# it PERMANENTLY deletes completed HA backups older than 14 days, which is Jeff's call to make.
# Incomplete .partial files are different - they were never valid backups - so those are always
# purged from .Trash and do not depend on this flag.
$PurgeTrashCopies = $false
$iCloudTrash = "C:\Users\jeffl\iCloudDrive\.Trash"

# Removes the .Trash shadow of a file this script just deleted, by exact name only.
function Remove-TrashCopy {
    param([string]$Name)
    if (-not (Test-Path $iCloudTrash)) { return 0 }
    $freed = 0
    Get-ChildItem $iCloudTrash -Force -Filter $Name -ErrorAction SilentlyContinue | ForEach-Object {
        $freed += $_.Length
        Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue
    }
    return $freed
}

# 2026-11-13 06:33:15 lost that whole day to "the process cannot access the file because it is
# being used by another process" - iCloud or Defender holding the file we had just written. One
# retry would have saved it. On final failure this rethrows, so behaviour is unchanged.
function Invoke-WithLockRetry {
    param([scriptblock]$Action, [string]$What, [int]$Tries = 3, [int]$DelaySec = 20)
    for ($i = 1; $i -le $Tries; $i++) {
        try { & $Action; return }
        catch {
            if ($i -eq $Tries) { throw }
            Write-Log ("LOCKED: {0} failed (attempt {1}/{2}): {3} -- retrying in {4}s" -f $What, $i, $Tries, $_.Exception.Message, $DelaySec)
            Start-Sleep -Seconds $DelaySec
        }
    }
}

# LAN first: it is fast and does not consume Nabu Casa relay bandwidth (backups are ~400 MB).
# Nabu Casa second: works when the VPN is up or when this PC is off the home network.
#   LAN-IP first  - no mDNS lookup, connects in milliseconds.
#   LAN-mDNS next - covers the case where Beehive's IP ever changes (measured 5.8 s to
#                   resolve homeassistant.local on 2026-08-19, so it needs a roomy timeout).
#   NabuCasa last - works with a VPN up or off-site, but relays ~400 MB, so it is the fallback.
$endpoints = @(
    @{ Name = "LAN-IP";   Ws = "ws://192.168.1.66:8123";                                     Http = "http://192.168.1.66:8123";                                     ConnectMs = 5000;  DownloadSec = 1800 },
    @{ Name = "LAN-mDNS"; Ws = "ws://homeassistant.local:8123";                              Http = "http://homeassistant.local:8123";                              ConnectMs = 15000; DownloadSec = 1800 },
    @{ Name = "NabuCasa"; Ws = "wss://kmtpozwheqwww9t5uxhhvzzso1tvagro.ui.nabu.casa";        Http = "https://kmtpozwheqwww9t5uxhhvzzso1tvagro.ui.nabu.casa";        ConnectMs = 25000; DownloadSec = 1800 }
)

function Write-Log($msg) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $msg"
    Add-Content -Path $logPath -Value $line
    Write-Output $line
}

function Recv($ws, $cts) {
    $buffer = New-Object byte[] 1048576
    $seg = New-Object System.ArraySegment[byte] (,$buffer)
    $all = ""
    do {
        $result = $ws.ReceiveAsync($seg, $cts.Token).Result
        $all += [System.Text.Encoding]::UTF8.GetString($buffer, 0, $result.Count)
    } until ($result.EndOfMessage)
    return $all
}
function Send($ws, $cts, $text) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
    $seg = New-Object System.ArraySegment[byte] (,$bytes)
    $ws.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $cts.Token).Wait()
}

# 2026-11-15: housekeeping was unreachable on most days. It used to sit after the download inside
# the try, so the "SKIP: already exists" exit 0 and the catch on an ERROR day both bypassed it --
# cleanup only ran on a day a NEW file landed. Proven by running the script at 01:28: SKIP, exit 0
# in 1.1 s, orphan count unchanged. That is how 14 orphan files / 2.35 GB survived 33 days.
function Invoke-Housekeeping {
    param([string]$DestDir, [int]$KeepCount, [string]$TmpPath, [string]$IdPath)

    $old = Get-ChildItem $DestDir -Filter "HCC-Beehive-Backup-*.tar" -ErrorAction SilentlyContinue |
           Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepCount
    foreach ($f in $old) {
        $n = $f.Name
        Remove-Item $f.FullName -Force
        if ($PurgeTrashCopies) {
            $freed = Remove-TrashCopy -Name $n
            Write-Log ("PRUNED: {0} (+{1:N0} MB reclaimed from .Trash)" -f $n, ($freed / 1MB))
        } else {
            Write-Log "PRUNED: $n (a copy REMAINS in .Trash - set `$PurgeTrashCopies to reclaim it)"
        }
    }

    # Orphaned .partial sweep. A date-stamped .partial can only ever be resumed while it IS
    # today's target, so any OTHER day's partial is dead bytes: the resume logic cannot reach it
    # and the prune above cannot see it (-Filter "*.tar" does not match "*.tar.partial" - tested).
    # These were never valid backups, so their .Trash copies go too, unconditionally.
    $sweep = Get-ChildItem $DestDir -Filter "HCC-Beehive-Backup-*.tar.partial*" -ErrorAction SilentlyContinue |
             Where-Object { $_.FullName -ne $TmpPath -and $_.FullName -ne $IdPath }
    $sweptBytes = 0
    foreach ($f in $sweep) {
        $n = $f.Name; $sz = $f.Length
        Remove-Item $f.FullName -Force -ErrorAction SilentlyContinue
        $sweptBytes += $sz + (Remove-TrashCopy -Name $n)
    }
    if ($sweep) {
        Write-Log ("SWEPT {0} orphaned partial(s), {1:N0} MB reclaimed: {2}" -f $sweep.Count, ($sweptBytes / 1MB), (($sweep | ForEach-Object { $_.Name }) -join ', '))
    }
}

try {
    $token = [System.IO.File]::ReadAllText($tokenPath).Trim()

    # ---- Ask Beehive for its backup list, over whichever endpoint answers ----
    $infoResp = $null
    $used     = $null
    $failures = @()

    foreach ($ep in $endpoints) {
        $ws = $null
        try {
            $ws = New-Object System.Net.WebSockets.ClientWebSocket
            $cts = New-Object System.Threading.CancellationTokenSource
            $cts.CancelAfter($ep.ConnectMs)
            $ws.ConnectAsync([Uri]"$($ep.Ws)/api/websocket", $cts.Token).Wait()

            Recv $ws $cts | Out-Null
            Send $ws $cts (@{type = "auth"; access_token = $token} | ConvertTo-Json -Compress)
            $authResp = Recv $ws $cts | ConvertFrom-Json
            if ($authResp.type -ne "auth_ok") {
                throw "HA auth failed: $($authResp.message)"
            }

            Send $ws $cts (@{id = 1; type = "backup/info"} | ConvertTo-Json -Compress)
            $resp = Recv $ws $cts | ConvertFrom-Json
            $ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, "done", $cts.Token).Wait()

            if (-not $resp.success) { throw "backup/info call failed" }

            $infoResp = $resp
            $used     = $ep
            break
        }
        catch {
            $msg = $_.Exception.Message
            if ($_.Exception.InnerException) { $msg = $_.Exception.InnerException.Message }
            $failures += "$($ep.Name): $msg"
            if ($ws) { try { $ws.Dispose() } catch { } }
        }
    }

    if (-not $infoResp) {
        throw "No endpoint reachable -- $($failures -join ' | ')"
    }
    if ($failures.Count -gt 0) {
        Write-Log "NOTE: used $($used.Name) after failure(s) -- $($failures -join ' | ')"
    }

    $automaticBackups = $infoResp.result.backups | Where-Object { $_.with_automatic_settings -eq $true }
    if (-not $automaticBackups) {
        throw "No automatic backups found"
    }
    $latest = $automaticBackups | Sort-Object date -Descending | Select-Object -First 1

    # 2026-12-22: each backup now has TWO copies (hassio.local and cloud.cloud). "First" could be the
    # cloud one, which would pull 700 MB back down through the internet. Always the Beehive's own copy.
    $agentNames = @($latest.agents.PSObject.Properties.Name)
    $agentId = if ($agentNames -contains 'hassio.local') { 'hassio.local' } else { $agentNames[0] }
    $expectedSize = $latest.agents.$agentId.size
    $dateStr = ([DateTimeOffset]$latest.date).ToString("yyyy-MM-dd")
    $destPath = Join-Path $destDir "HCC-Beehive-Backup-$dateStr.tar"

    if (Test-Path $destPath) {
        Write-Log "SKIP: $destPath already exists (backup_id $($latest.backup_id))"
        # Housekeeping runs on THIS path too now - see the Invoke-Housekeeping comment above.
        Invoke-Housekeeping -DestDir $destDir -KeepCount $keepCount -TmpPath "$destPath.partial" -IdPath "$destPath.partial.id"
        exit 0
    }

    if (-not (Test-Path $destDir)) {
        New-Item -ItemType Directory -Force -Path $destDir | Out-Null
    }

    $url = "$($used.Http)/api/backup/download/$($latest.backup_id)?agent_id=$agentId"
    $tmpPath = "$destPath.partial"
    $idPath  = "$destPath.partial.id"

    # 2026-10-08: RESUMABLE. The scheduled task carries ExecutionTimeLimit PT15M while this script
    # allows DownloadSec 1800 (30 min), so a slow run is KILLED by Windows -- LastTaskResult 267014
    # SCHED_S_TASK_TERMINATED. On 10-08 that stopped it 6 MB short of a 638 MB file at exactly 06:45,
    # 15 minutes after its 06:30 start. The old code then DELETED the .partial on any size mismatch,
    # so every killed run restarted from zero and the backup could never get across on a slow day.
    # Now it resumes with an HTTP Range request: a killed run keeps its bytes and the next run
    # finishes the job. Raising the task limit (needs admin) is still worth doing, but this means
    # the sync no longer DEPENDS on it.
    # The .id sidecar guards the one way resuming could corrupt a file: two automatic backups on the
    # same calendar day share destPath but have different backup_ids, so appending the second onto
    # the first would produce a valid-looking tar that is garbage. Different id -> start over.
    $resumeFrom = 0
    if (Test-Path $tmpPath) {
        $priorId = if (Test-Path $idPath) { (Get-Content $idPath -Raw).Trim() } else { "" }
        if ($priorId -eq $latest.backup_id) {
            $resumeFrom = (Get-Item $tmpPath).Length
            if ($resumeFrom -ge $expectedSize) { $resumeFrom = 0; Remove-Item $tmpPath -Force }
            else { Write-Log "RESUME: $resumeFrom of $expectedSize bytes already on disk (backup_id $priorId)" }
        } else {
            Write-Log "DISCARD: partial belongs to backup_id '$priorId', want '$($latest.backup_id)'"
            Remove-Item $tmpPath -Force
        }
    }
    Set-Content -Path $idPath -Value $latest.backup_id -Encoding ascii

    $req = [System.Net.HttpWebRequest]::Create($url)
    $req.Headers.Add("Authorization", "Bearer $token")
    $req.Timeout          = $used.ConnectMs
    $req.ReadWriteTimeout = $used.DownloadSec * 1000
    if ($resumeFrom -gt 0) { $req.AddRange([long]$resumeFrom) }

    $resp = $req.GetResponse()
    # 206 = the server honoured the Range. 200 with a resume pending means it ignored it and is
    # sending the whole file, so the local bytes must be thrown away or the file would be doubled.
    $append = ($resumeFrom -gt 0 -and [int]$resp.StatusCode -eq 206)
    if ($resumeFrom -gt 0 -and -not $append) { Write-Log "NOTE: server ignored Range (HTTP $([int]$resp.StatusCode)) -- restarting the download" }

    $in  = $resp.GetResponseStream()
    $out = New-Object System.IO.FileStream($tmpPath, $(if ($append) { [System.IO.FileMode]::Append } else { [System.IO.FileMode]::Create }), [System.IO.FileAccess]::Write)
    try {
        $buf = New-Object byte[] 1048576
        while (($n = $in.Read($buf, 0, $buf.Length)) -gt 0) { $out.Write($buf, 0, $n) }
    } finally {
        $out.Dispose(); $in.Dispose(); $resp.Dispose()
    }

    $actualSize = (Get-Item $tmpPath).Length
    if ($actualSize -ne $expectedSize) {
        # Deliberately KEPT, not deleted -- these bytes are what the next run resumes from.
        throw "Size mismatch: expected $expectedSize, got $actualSize (partial kept for resume)"
    }
    Remove-Item $idPath -Force -ErrorAction SilentlyContinue

    Invoke-WithLockRetry -What "Move-Item to $destPath" -Action { Move-Item $tmpPath $destPath }
    Set-ItemProperty -Path $destPath -Name IsReadOnly -Value $true
    Write-Log "OK: downloaded $destPath ($actualSize bytes, backup_id $($latest.backup_id)) via $($used.Name)"

    Invoke-Housekeeping -DestDir $destDir -KeepCount $keepCount -TmpPath $tmpPath -IdPath $idPath
}
catch {
    Write-Log "ERROR: $($_.Exception.Message)"
    exit 1
}
