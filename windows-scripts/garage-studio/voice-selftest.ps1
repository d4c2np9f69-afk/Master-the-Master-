# Prove step 7 of Studio-Voice-Check FLIPS TO PASS on real speech, not just FAILs on a quiet room.
# TTS runs in a Start-Job (Write-Output inside a function gets captured - that bug cost a round
# tonight and set the mic to 0%), the check script runs in the foreground.
Write-Host "--- speaker volume up so the mic can hear the Acer ---"
$job = Start-Job -ScriptBlock {
  Start-Sleep -Seconds 4
  Add-Type -AssemblyName System.Speech
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.Volume = 100; $s.Rate = 0
  $s.Speak("Jeff, this is the garage bench microphone talking to itself to prove the level is right.")
  $s.Speak("Hold the space bar and talk, and let go when you are done.")
  $s.Dispose()
}
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\Users\jeffl\Studio-Voice-Check.ps1
Receive-Job $job -ErrorAction SilentlyContinue | Out-Null
Remove-Job $job -Force -ErrorAction SilentlyContinue
