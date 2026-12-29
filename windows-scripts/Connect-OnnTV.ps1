# Connect-OnnTV.ps1 - put the Acer's screen on the 32in onn Roku TV (Miracast), the way that worked 2026-12-19.
# Runs from task "HCC Cast To onn TV" (at logon, and from the desktop shortcut). Safe to run any time:
# if the TV is already connected it does nothing.
# Root cause it works around (12-19): the Roku accepted the request (RokuCast opened) but the Acer's
# Wi-Fi Direct link never formed until the QCA9377 Wi-Fi adapter was restarted. Network = Ethernet, unaffected.
Add-Type @"
using System;using System.Runtime.InteropServices;
public class KB{[DllImport("user32.dll")]public static extern void keybd_event(byte v,byte s,uint f,UIntPtr e);}
"@
$log = "$env:LOCALAPPDATA\HCC-CastOnnTV.log"
function Write-CastLog($m){ "$(Get-Date -f 'MM-dd HH:mm:ss') $m" | Out-File $log -Append -Encoding utf8 }
function Test-OnnConnected { [bool](Get-PnpDevice -Class Miracast -FriendlyName '*onn Roku*' -EA 0 | ? Status -eq 'OK') }
function Send-Key([byte[]]$down){ foreach($k in $down){[KB]::keybd_event($k,0,0,[UIntPtr]::Zero)}; [array]::Reverse($down); foreach($k in $down){[KB]::keybd_event($k,0,2,[UIntPtr]::Zero)} }

# 2026-12-21: AWAY FROM HOME = DO NOTHING. The Acer travels with Jeff sometimes. Away, this
# restarted the Wi-Fi adapter (= his ONLY network there) and pressed Win+K / Tab / Enter on his screen
# at every logon. Home = gateway 192.168.1.254 with the MAC in C:\HCC-SETUP\home-gateway-mac.txt (LOCAL ONLY -
# never in the public repo: a router MAC can locate the house). File missing = old behaviour.
function Test-AtHome {
    $mf = 'C:\HCC-SETUP\home-gateway-mac.txt'
    if (-not (Test-Path $mf)) { return $true }
    $mac = (Get-Content $mf -TotalCount 1).Trim().ToUpper()
    for ($i = 0; $i -lt 15; $i++) {
        $null = Test-Connection 192.168.1.254 -Count 1 -Quiet -EA 0
        if (Get-NetNeighbor -IPAddress 192.168.1.254 -EA 0 | ? { $_.LinkLayerAddress -eq $mac -and $_.State -ne 'Unreachable' }) { return $true }
        Start-Sleep 2
    }
    $false
}
if (-not (Test-AtHome)) { Write-CastLog 'not on the home network - skipped'; exit 0 }
if (Test-OnnConnected) { Write-CastLog 'already connected'; exit 0 }
for ($try = 1; $try -le 2; $try++) {
    Restart-NetAdapter -Name 'Wi-Fi' -Confirm:$false -EA SilentlyContinue
    Start-Sleep 10
    Send-Key 0x5B,0x4B          # Win+K = Cast panel
    Start-Sleep 12              # let it find the TV
    Send-Key 0x09; Start-Sleep 1 # Tab: focus the first display (the onn is the only one)
    Send-Key 0x0D               # Enter: connect
    for ($i = 0; $i -lt 20; $i++) { Start-Sleep 2; if (Test-OnnConnected) { break } }
    if (Test-OnnConnected) { Send-Key 0x1B; Write-CastLog "connected (try $try)"; exit 0 }
    Send-Key 0x1B               # Esc closes the panel before retrying
    Write-CastLog "try $try failed"
}
Write-CastLog 'FAILED after 2 tries'
exit 1
