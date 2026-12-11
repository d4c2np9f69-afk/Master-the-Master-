# READ ONLY. What is attached to the bench this morning? Nothing is changed.
$ErrorActionPreference='Continue'
Write-Output "HOST=$env:COMPUTERNAME TIME=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

Write-Output "`n===== VENDORS OF INTEREST ====="
$vids = [ordered]@{
  'VID_17E9'='DisplayLink (WAVLINK dual-HDMI often uses this)'
  'VID_534D'='MacroSilicon (HDMI->USB capture, or cheap display dongle)'
  'VID_2109'='VIA Labs (USB hub / some display adapters)'
  'VID_1532'='Razer (Kiyo Pro)'
  'VID_0B95'='ASIX (the USB gigabit ethernet = .159)'
  'VID_0738'='VTIN headset'
}
foreach ($v in $vids.Keys) {
  $d = @(Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like "*$v*" })
  if ($d.Count) { Write-Output ("--- {0}  {1} ---" -f $v, $vids[$v]); $d | Select-Object Status,Class,FriendlyName | Format-Table -AutoSize | Out-String -Width 160 }
  else { Write-Output ("--- {0}  {1}  : NOT PRESENT" -f $v, $vids[$v]) }
}

Write-Output "`n===== EVERY IMAGING DEVICE (a USB microscope lands here) ====="
Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue |
  Where-Object { $_.Class -in @('Camera','Image','Media') } |
  Select-Object Status,Class,FriendlyName | Format-Table -AutoSize | Out-String -Width 160

Write-Output "`n===== WHAT DIRECTSHOW SEES (the real capture list) ====="
$ff = (Get-Command ffmpeg -ErrorAction SilentlyContinue).Source
if ($ff) {
  $l = & ffmpeg -hide_banner -list_devices true -f dshow -i dummy 2>&1 | Out-String
  ([regex]::Matches($l,'"([^"]+)"\s+\((video|audio)\)')) | ForEach-Object { Write-Output ("  {0,-6} {1}" -f $_.Groups[2].Value, $_.Groups[1].Value) }
} else { Write-Output "  ffmpeg NOT on PATH" }

Write-Output "`n===== DISPLAY ADAPTERS + MONITORS ====="
Get-PnpDevice -Class Display -PresentOnly -ErrorAction SilentlyContinue | Select-Object Status,FriendlyName | Format-Table -AutoSize | Out-String -Width 160
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | ForEach-Object {
  $n = -join ($_.UserFriendlyName | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_})
  $m = -join ($_.ManufacturerName | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_})
  Write-Output ("  MONITOR {0} / {1}  active={2}" -f $m,$n,$_.Active)
}

Write-Output "`n===== DISPLAY/CAPTURE SOFTWARE INSTALLED ====="
$u = Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue |
     Where-Object { $_.DisplayName -match 'WAVLINK|DisplayLink|MacroSilicon|Fresco|Andonstar|OBS|Microscope|Capture' } |
     Select-Object DisplayName,DisplayVersion
if ($u) { $u | Format-Table -AutoSize | Out-String -Width 160 } else { Write-Output "  none of WAVLINK/DisplayLink/MacroSilicon/Andonstar/OBS found in Uninstall" }
if (Test-Path 'C:\Program Files\obs-studio\bin\64bit\obs64.exe') { Write-Output "  OBS present at C:\Program Files\obs-studio" }

Write-Output "`n===== MQTT / HA REACHABLE FROM THE BENCH ====="
foreach ($t in @(@('192.168.1.66',8123,'HomeAssistant'),@('192.168.1.66',1883,'MosquittoMQTT'))) {
  $ok = Test-NetConnection -ComputerName $t[0] -Port $t[1] -InformationLevel Quiet -WarningAction SilentlyContinue
  Write-Output ("  {0,-16} {1}:{2}  reachable={3}" -f $t[2],$t[0],$t[1],$ok)
}
Write-Output "`n===== DONE ====="
