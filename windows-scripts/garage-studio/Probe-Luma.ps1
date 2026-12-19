# PROOF OF CONCEPT: can the Kiyo itself be the lab's light meter?
# Reads mean luma (YAVG 0-255) straight off the live feed. No light is fired, no sound is made,
# nothing is recorded to disk. Pure measurement.
$ErrorActionPreference='Continue'
Write-Output "HOST=$env:COMPUTERNAME TIME=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
$dev = 'USB Video Device'   # dshow name for the Kiyo on this box (PnP VID_1532) - see Test-StudioAcer.ps1
$raw = & ffmpeg -hide_banner -loglevel info -f dshow -rtbufsize 256M -i "video=$dev" `
        -frames:v 20 -vf "signalstats,metadata=print:key=lavfi.signalstats.YAVG" -f null NUL 2>&1 | Out-String
$vals = [regex]::Matches($raw,'lavfi\.signalstats\.YAVG=([\d.]+)') | ForEach-Object { [double]$_.Groups[1].Value }
if ($vals.Count -eq 0) { Write-Output "NO LUMA READINGS - ffmpeg said:"; Write-Output ($raw.Trim() -split "`n" | Select-Object -Last 12) ; exit 1 }
$avg = ($vals | Measure-Object -Average).Average
$min = ($vals | Measure-Object -Minimum).Minimum
$max = ($vals | Measure-Object -Maximum).Maximum
Write-Output ""
Write-Output ("  frames sampled : {0}" -f $vals.Count)
Write-Output ("  MEAN LUMA YAVG : {0:N1}  of 255   (min {1:N1} / max {2:N1})" -f $avg,$min,$max)
Write-Output ("  as a percentage: {0:N0} %" -f ($avg/255*100))
Write-Output ""
if     ($avg -lt 40)  { Write-Output "  -> VERY DARK. On camera this is unusable without light." }
elseif ($avg -lt 70)  { Write-Output "  -> DARK. Recordable but noisy; a key light would transform it." }
elseif ($avg -lt 110) { Write-Output "  -> WORKABLE but under a broadcast target." }
elseif ($avg -lt 150) { Write-Output "  -> GOOD. This is the band a lit studio sits in (~100-140)." }
else                  { Write-Output "  -> BRIGHT / possibly blown out. Check for clipped highlights." }
Write-Output ""
Write-Output "  NOTE: YAVG is the light AT THE CAMERA, IN FRAME - which is the only place it matters."
Write-Output "        A lux sensor on the wall measures the wall."
