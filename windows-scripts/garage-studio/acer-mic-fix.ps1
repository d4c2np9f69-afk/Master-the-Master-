# ACER - RESTORE the capture level (my last script set it to 0%) then do the closed-loop
# speech test CORRECTLY. Narration goes to Write-Host so PowerShell cannot swallow it into
# a function's return value - that bug is exactly what set the level to 0.
$ErrorActionPreference='Continue'
Add-Type -AssemblyName System.Speech

$cs = @'
using System; using System.Runtime.InteropServices;
public class CA4 {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] internal class E { }
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IEnum { int N1(); int GetDefault(int f,int r,out IDev d); }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IDev { int Activate(ref Guid i,int c,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)] out object o); }
  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  internal interface IVol { int R(IntPtr p); int U(IntPtr p); int GC(out uint c);
    int SML(float l,Guid g); int SMLS(float l,Guid g); int GML(out float l); int GMLS(out float l); }
  static IVol V(int flow){ IDev d; var e=(IEnum)new E();
    Marshal.ThrowExceptionForHR(e.GetDefault(flow,0,out d));
    Guid i=typeof(IVol).GUID; object o;
    Marshal.ThrowExceptionForHR(d.Activate(ref i,23,IntPtr.Zero,out o)); return (IVol)o; }
  public static float GetCap(){ float f; Marshal.ThrowExceptionForHR(V(1).GMLS(out f)); return f; }
  public static void SetCap(float f){ Marshal.ThrowExceptionForHR(V(1).SMLS(f,Guid.Empty)); }
  public static float GetPlay(){ float f; Marshal.ThrowExceptionForHR(V(0).GMLS(out f)); return f; }
  public static void SetPlay(float f){ Marshal.ThrowExceptionForHR(V(0).SMLS(f,Guid.Empty)); }
}
'@
Add-Type -TypeDefinition $cs -Language CSharp -ErrorAction Stop

Write-Host ("FOUND capture level at : " + [math]::Round([CA4]::GetCap()*100,1) + " %   <-- 0 means my last script broke it")
[CA4]::SetCap(0.75); Start-Sleep -Milliseconds 400
Write-Host ("RESTORED to            : " + [math]::Round([CA4]::GetCap()*100,1) + " %")

$ffmpeg = (Get-Command ffmpeg -ErrorAction Stop).Source
Write-Host ("ffmpeg : " + $ffmpeg)
$devList = & $ffmpeg -hide_banner -list_devices true -f dshow -i dummy 2>&1 | Out-String
$mic = ([regex]::Matches($devList,'"([^"]+)"\s+\(audio\)') | ForEach-Object { $_.Groups[1].Value } |
        Where-Object { $_ -notmatch '(?i)hands-free' } | Select-Object -First 1)
Write-Host ("mic    : " + $mic)

$playWas = [CA4]::GetPlay()
[CA4]::SetPlay(0.70)
$phrase = "Testing the garage bench microphone. One two three four five. The quick brown fox jumps over the lazy dog."

$results = New-Object System.Collections.ArrayList
foreach ($cap in @(55,70,85)) {
  [CA4]::SetCap($cap/100.0); Start-Sleep -Milliseconds 500
  $wav = Join-Path $env:TEMP ("loop2-$cap.wav")

  # speak from a BACKGROUND job; record in the FOREGROUND. No Start-Process arg-quoting trap.
  $job = Start-Job -ScriptBlock {
    param($txt)
    Start-Sleep -Milliseconds 1500
    Add-Type -AssemblyName System.Speech
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $s.Volume = 100; $s.Rate = 0
    $s.Speak($txt); $s.Speak($txt)
    $s.Dispose()
  } -ArgumentList $phrase

  & $ffmpeg -hide_banner -loglevel error -f dshow -i ("audio=" + $mic) -ar 16000 -ac 1 -t 10 -y $wav 2>&1 | Out-Null
  Wait-Job $job -Timeout 25 | Out-Null
  Receive-Job $job -ErrorAction SilentlyContinue | Out-Null
  Remove-Job $job -Force -ErrorAction SilentlyContinue

  if (-not (Test-Path $wav)) { Write-Host ("  cap $cap% : CAPTURE FAILED"); continue }
  $det  = & $ffmpeg -hide_banner -i $wav -af volumedetect -f null NUL 2>&1
  $mTxt = ($det | Select-String 'mean_volume:' | Select-Object -First 1).ToString()
  $xTxt = ($det | Select-String 'max_volume:'  | Select-Object -First 1).ToString()
  $mean = [double](($mTxt -replace '.*mean_volume:\s*','') -replace '\s*dB.*','')
  $max  = [double](($xTxt -replace '.*max_volume:\s*','')  -replace '\s*dB.*','')
  $sz   = (Get-Item $wav).Length
  Write-Host ("  cap " + ([string]$cap).PadLeft(3) + "% -> SPEECH mean " + $mean + " dB  peak " + $max + " dB   [" + $sz + " bytes]")
  [void]$results.Add([pscustomobject]@{ cap=$cap; mean=$mean; max=$max })
  Remove-Item $wav -Force -ErrorAction SilentlyContinue
}

[CA4]::SetPlay($playWas)
Write-Host ""
Write-Host ("measurements taken: " + $results.Count)
if ($results.Count -eq 0) {
  [CA4]::SetCap(0.75)
  Write-Host "NO measurement succeeded - level LEFT AT A SAFE 75% and NOT chosen by guess"
} else {
  $ok = $results | Where-Object { $_.max -le -4.0 }
  if ($ok) { $best = $ok | Sort-Object { [math]::Abs($_.max + 9.0) } | Select-Object -First 1 }
  else     { $best = $results | Sort-Object max | Select-Object -First 1 }
  [CA4]::SetCap($best.cap/100.0); Start-Sleep -Milliseconds 400
  Write-Host ("CHOSEN  : " + $best.cap + " %  (speech peak " + $best.max + " dB, mean " + $best.mean + " dB)")
  Write-Host ("VERIFIED: " + [math]::Round([CA4]::GetCap()*100,1) + " % now reads back from Core Audio")
}
Write-Host "MIC FIX COMPLETE"
