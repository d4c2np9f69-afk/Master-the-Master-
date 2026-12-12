@echo off
REM  Launch-Obs.cmd  --  start OBS on the garage Acer for the lab control channel (#300)
REM
REM  WHY A LAUNCHER AND NOT JUST obs64.exe:
REM    1. OBS dies with "Failed to find locale files" unless its working directory IS
REM       bin\64bit. schtasks /tr cannot set a working directory, so this sets it.
REM    2. --minimize-to-tray: a tray icon on Jeff's bench screen instead of a window
REM       taking over the display he is using.
REM    3. --disable-shutdown-check: suppresses the "OBS did not shut down cleanly"
REM       modal, which would block every websocket request behind a dialog nobody
REM       is standing at the bench to dismiss.
REM
REM  Run it through an INTERACTIVE scheduled task (/ru jeffl /it): OBS needs the real
REM  console session (session 1) for a GPU + desktop. Launched from an SSH session 0 it
REM  cannot render and exits.
tasklist /fi "imagename eq obs64.exe" | find /i "obs64.exe" >nul && exit /b 0
cd /d "C:\Program Files\obs-studio\bin\64bit"
if errorlevel 1 (
  echo [FAIL] OBS install path not found
  exit /b 1
)
start "" "obs64.exe" --minimize-to-tray --disable-shutdown-check
exit /b 0
