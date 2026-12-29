# READ ONLY. What video outputs does the Acer actually have, and what can they drive?
$ErrorActionPreference='Continue'
Write-Output "HOST=$env:COMPUTERNAME TIME=$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

Write-Output "`n===== VIDEO OUTPUT CONNECTORS THE GPU REPORTS ====="
$ct = @{0='Unknown';1='VGA(HD15)';2='SVIDEO';3='Composite';4='Component';5='DVI';6='HDMI';7='LVDS';8='D_JPN';9='SDI';10='DisplayPort_ext';11='DisplayPort_emb';12='UDI_ext';13='UDI_emb';14='SDTV';15='Miracast';16='IndirectWired'}
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorConnectionParams -ErrorAction SilentlyContinue | ForEach-Object {
  $t = $ct[[int]$_.VideoOutputTechnology]; if(-not $t){$t="code $($_.VideoOutputTechnology)"}
  Write-Output ("  {0,-18} active={1}  {2}" -f $t, $_.Active, $_.InstanceName)
}

Write-Output "`n===== MONITORS ATTACHED RIGHT NOW ====="
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | ForEach-Object {
  $n = -join ($_.UserFriendlyName | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_})
  $m = -join ($_.ManufacturerName | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_})
  $sn= -join ($_.SerialNumberID  | Where-Object {$_ -gt 0} | ForEach-Object {[char]$_})
  Write-Output ("  {0} / {1}  sn={2}  year={3}  active={4}" -f $m,$n,$sn,$_.YearOfManufacture,$_.Active)
}

Write-Output "`n===== CURRENT DESKTOP LAYOUT (which is PRIMARY matters) ====="
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.Screen]::AllScreens | ForEach-Object {
  Write-Output ("  {0}  bounds={1}  PRIMARY={2}" -f $_.DeviceName, $_.Bounds, $_.Primary)
}

Write-Output "`n===== OBS: is it installed, and does it already have projector settings ====="
$g = "$env:APPDATA\obs-studio\global.ini"
if (Test-Path $g) {
  Write-Output "  global.ini FOUND: $g"
  Select-String -Path $g -Pattern 'Projector|Monitor|SysTray' -ErrorAction SilentlyContinue |
    ForEach-Object { Write-Output ("    " + $_.Line) }
} else { Write-Output "  no OBS global.ini yet (OBS has not been run on this profile)" }
$sc = "$env:APPDATA\obs-studio\basic\scenes"
if (Test-Path $sc) { Get-ChildItem $sc -Filter *.json | ForEach-Object { Write-Output ("  scene collection: " + $_.Name) } }
Write-Output "`n===== DONE ====="
