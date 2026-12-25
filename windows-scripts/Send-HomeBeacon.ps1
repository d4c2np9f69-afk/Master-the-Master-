# Send-HomeBeacon.ps1 - tells loewenhome.com "this is the house's internet address" (OPEN_ITEMS #357).
#
# Jeff 2026-12-16: the app's INVENTORY tab opens Homebox (LAN only) when the device is at home and
# shows the saved copy when it is not. The app cannot see the LAN from https, so /api/athome compares
# the caller's public IP with the one this beacon reports. Runs every 10 min as the Beast task
# "HCC Home IP Beacon" (hidden, via Run-Hidden.vbs). If it stops, the app says it cannot tell and
# still offers the Open Homebox button plus the saved copy - nothing breaks.
#
# The family ctrl_token is read from HCC-secrets (never the repo - it is public).
$ErrorActionPreference = 'Stop'
$log = Join-Path $env:USERPROFILE 'HCC-Scripts\home_beacon.log'
$tokFile = Join-Path $env:USERPROFILE 'HCC-secrets\hcc_family_ctrl_token.txt'
function Write-Log($m) { Add-Content -Path $log -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $m) }
try {
  $tok = (Get-Content -Raw $tokFile).Trim()
  # Does Homebox answer? A device at home that has not logged in cannot ask Beehive (2026-12-25).
  $hb = $true; try { $null = Invoke-WebRequest -UseBasicParsing -Uri 'http://192.168.1.159/' -TimeoutSec 8 } catch { $hb = $false }
  $body = @{ ctrl_token = $tok; homebox = $hb } | ConvertTo-Json -Compress
  $r = Invoke-RestMethod -Method Post -Uri 'https://loewenhome.com/api/athome' -ContentType 'application/json' -Body $body -TimeoutSec 20
  if (-not $r.stored) { throw "not stored: $($r | ConvertTo-Json -Compress)" }
  # keep the log small: one line per hour on success
  if ((Get-Date).Minute -lt 10) { Write-Log 'ok' }
  exit 0
} catch {
  Write-Log ("FAIL " + $_.Exception.Message)
  exit 1
}
