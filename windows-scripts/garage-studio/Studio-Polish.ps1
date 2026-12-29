<#
 Studio-Polish.ps1 - turn an OBS recording into a YouTube-ready file.   (Acer, ffmpeg only)
   powershell -NoProfile -ExecutionPolicy Bypass -File Studio-Polish.ps1 -In "C:\Users\jeffl\Videos\2026-11-18 23-20-07.mp4"
 Video is COPIED (no re-encode, no quality loss). Audio chain:
   high-pass 80 Hz (rumble) -> -2 dB @200 Hz (box/mud) -> +2 dB @3.5 kHz (presence) -> de-esser
   -> two-pass loudnorm to -14 LUFS integrated, -1.5 dBTP true peak (YouTube's reference), AAC 192k 48 kHz.
 Prints loudness BEFORE and AFTER (ebur128) so the result is measured, not assumed.
#>
param([Parameter(Mandatory)][string] $In, [string] $Out, [double] $Target = -14.0, [double] $TruePeak = -1.5, [double] $Lra = 9.0)
$ErrorActionPreference = 'Continue'   # ffmpeg writes to stderr; PS 5.1 would treat that as fatal under 'Stop'
if (-not (Test-Path $In)) { throw "no such file: $In" }
if (-not $Out) { $Out = [IO.Path]::Combine([IO.Path]::GetDirectoryName($In), [IO.Path]::GetFileNameWithoutExtension($In) + ' (YouTube).mp4') }
# ffmpeg talks on stderr; PowerShell 5.1 wraps that in error records and loses it. Run through cmd so the text is intact.
function Ff([string] $a) { (cmd /c "ffmpeg -hide_banner -nostats $a 2>&1") | Out-String }
function Measure-Loud([string] $f) {
    $x = Ff "-i `"$f`" -vn -af ebur128=peak=true -f null NUL"
    $x = $x.Substring($x.LastIndexOf('Summary'))
    $i  = [regex]::Match($x, 'I:\s+(-?[\d.]+) LUFS').Groups[1].Value
    $lr = [regex]::Match($x, 'LRA:\s+([\d.]+) LU').Groups[1].Value
    $pk = [regex]::Match($x, 'Peak:\s+(-?[\d.]+) dBFS').Groups[1].Value
    "{0} LUFS integrated | LRA {1} LU | true peak {2} dBTP" -f $i, $lr, $pk
}
"BEFORE : " + (Measure-Loud $In)
$eq = 'highpass=f=80,equalizer=f=200:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1:g=2,deesser=i=0.3'
$p1 = Ff "-i `"$In`" -vn -af `"$eq,loudnorm=I=${Target}:TP=${TruePeak}:LRA=${Lra}:print_format=json`" -f null NUL"
$j = [regex]::Match($p1, '\{[^{}]*"input_i"[^{}]*\}').Value | ConvertFrom-Json
if (-not $j) { throw 'loudnorm pass 1 produced no measurement' }
$ln = "loudnorm=I=${Target}:TP=${TruePeak}:LRA=${Lra}:measured_I=$($j.input_i):measured_TP=$($j.input_tp):measured_LRA=$($j.input_lra):measured_thresh=$($j.input_thresh):offset=$($j.target_offset):linear=true"
$null = Ff "-loglevel error -i `"$In`" -c:v copy -af `"$eq,$ln`" -ar 48000 -c:a aac -b:a 192k -movflags +faststart -y `"$Out`""
if (-not (Test-Path $Out)) { throw 'polish failed - no output' }
"AFTER  : " + (Measure-Loud $Out)
"OUTPUT : $Out  ($([math]::Round((Get-Item $Out).Length/1MB,1)) MB)"
