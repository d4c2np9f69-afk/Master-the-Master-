@echo off
rem Runs on the ACER at logon AND every 10 min (task HCC-MapBeastAtLogon -> C:\HCC-SETUP\map-beast.cmd),
rem hidden through Run-Hidden.vbs since 2026-12-21.
rem 2026-09-30: REWRITTEN after the 07:20 logon run hung on its first net use (network not up yet) and was
rem killed (0xC000013A) - Jeff had no Beast drives all morning. Now: wait for the Beast, retry, and only
rem touch a drive that is actually missing, so the 10-minute re-run is harmless when all is well.
rem O: = the Beast OneDrive. B: = EVERYTHING in Jeff Beast profile. Guest, empty password.
rem Explorer Network node connects BY NAME, so Guest IPC$ sessions per NAME are opened too (09-23 note in git).
rem MUST be CRLF.
rem ---- 2026-10-07: MAP BY NAME ----
rem The Beast is pinned at .194 by a BGW320 fixed allocation, but naming it BEAST keeps this
rem script correct if it is ever re-addressed, and matches the hosts block added the same day
rem on all four machines. The reverse problem bit hard: the Beast mapped the Acer at .159, its
rem WIRED address, which has never been plugged in - eight network checks reported a healthy
rem machine as broken until that was changed to a name.
setlocal
set LOG=C:\Users\jeffl\map-network.log
echo ==== %DATE% %TIME% ==== >> "%LOG%"
rem ---- 2026-12-21: AWAY FROM HOME = QUIT AT ONCE ----
rem Jeff 12-21: the Acer travels with him sometimes; "make sure it doesn't throw
rem a bunch of errors". Away, the wait below pinged a Beast that cannot answer for 3 min every
rem 10 min. Home = the gateway 192.168.1.254 having the MAC stored in C:\HCC-SETUP\home-gateway-mac.txt
rem (LOCAL ONLY - never in the public repo: a router MAC can locate the house). File missing = old
rem behaviour. Give the network 30 s to come up at logon; not the home router = log it and stop.
set HOMEMAC=
if exist C:\HCC-SETUP\home-gateway-mac.txt set /p HOMEMAC=<C:\HCC-SETUP\home-gateway-mac.txt
if not defined HOMEMAC goto athome
set /a H=0
:home
ping -n 1 -w 1000 192.168.1.254 >nul 2>&1
arp -a 192.168.1.254 | find /i "%HOMEMAC%" >nul && goto athome
set /a H+=1
if %H% GEQ 15 (echo Not on the home network - nothing to map, skipped >> "%LOG%" & exit /b 0)
timeout /t 2 /nobreak >nul
goto home
:athome
set /a N=0
:wait
ping -n 1 -w 1000 192.168.1.194 | find "TTL=" >nul && goto up
set /a N+=1
if %N% GEQ 90 (echo Beast not reachable after 3 min - giving up this round >> "%LOG%" & exit /b 1)
timeout /t 2 /nobreak >nul
goto wait
:up
echo Beast reachable after %N% tries >> "%LOG%"
rem ---- 2026-10-07: DRIVE LETTERS REMOVED ----
rem Jeff: "I should not need B and O if the network is clear and I can get to all computers
rem through the network!" The Guest IPC$ sessions per NAME are what open \\BEAST without a
rem password box; the drive letters were redundant. The :map helper is left in place so a letter
rem can be restored in one line if Jeff ever wants one.
net use \\BEAST\IPC$ /user:Guest "" >> "%LOG%" 2>&1
net use \\301SERVER\IPC$ /user:Guest "" >> "%LOG%" 2>&1
net use \\GARAGELAPTOP\IPC$ /user:Guest "" >> "%LOG%" 2>&1
rem 2026-10-24: KITCHENPC was missing from this list, so Network -> KitchenPC asked for a
rem password while the others opened clean. All four machines are in their permanent
rem locations as of 2026-10-24 (Jeff), so every peer gets a Guest session BY NAME.
net use \\KITCHENPC\IPC$ /user:Guest "" >> "%LOG%" 2>&1
echo -- proof: share enumeration BY NAME >> "%LOG%"
net view \\301SERVER >> "%LOG%" 2>&1
net view \\KITCHENPC >> "%LOG%" 2>&1
net use >> "%LOG%" 2>&1
exit /b 0
:map
if exist %1\ (echo %1 already OK >> "%LOG%" & exit /b 0)
for /l %%i in (1,1,5) do (
  net use %1 /delete /y >nul 2>&1
  net use %1 %2 /user:Guest "" /persistent:yes >> "%LOG%" 2>&1 && (echo %1 mapped on try %%i >> "%LOG%" & exit /b 0)
  timeout /t 5 /nobreak >nul
)
echo %1 FAILED after 5 tries >> "%LOG%"
exit /b 1
