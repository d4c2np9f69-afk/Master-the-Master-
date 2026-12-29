# LAB GO-LIVE — the 25,000-ft view. Claude owns this. (started 2026-11-16 11:05 CT)

Jeff, 11-16: *"Look at this project from a 25000 foot level and work on it from that angle and then
drill into the components that are going to make the project be successful."*

Detail lives in `lab_studio_build_2026-11-14.md`. **This page is the management view: the outcome,
every layer, its MEASURED state, and who moves it.** Update a row in the same commit that changes it.

## THE OUTCOME — what "live" means

1. **Jeff walks in → the lab is ready.** Nothing to press. Screens, cameras, OBS and bench light come up.
2. **Scope goes on the bench → the scope is on the Dell.**
3. **He hits record → the lab is ON AIR.** OBS records; the light meter confirms the bench is lit for camera.
4. **He leaves → everything goes off.** Nothing is left burning, and nothing is left holding a camera.
5. **The bench electronics he builds** (ESP32 projects) are flashed and monitored from the Acer, and they **join HA by
   themselves**.
6. **Every piece is on the house map, and if something dies he hears about it.** He is never the one who
   finds it.

## THE LAYERS — measured 2026-11-16 10:28–11:00, re-proven 11:18 by `Test-LabGoLive.ps1` (12 PASS · 5 WAIT · 0 FAIL)

| # | Layer | State | Proof / gap | Owner |
|---|---|---|---|---|
| 1 | **Brain — Acer `.159`** | 🟢 | up 65.9 h, never sleeps on AC, lid = do nothing (`powercfg`) | — |
| 2 | **Second screen — Lenovo `.158`** | 🟢 | `deskflow-core client` ESTAB `.158→.159:24800`, autostart present | — |
| 3 | **HA + MQTT** | 🟢 | 14 `hcc_studio_*` entities live; `sensor.hcc_studio_studio_driver_heartbeat` 3 min old (board row 3). ⚠️ HA names these MQTT entities from the display **name**, not `object_id` — use the IDs written here | — |
| 4 | **OBS** | 🟢 | 33.0.1, websocket `:4455` listening, 5 scenes, both cams bound by PnP path (`Studio-Obs.ps1 status`) | — |
| 5 | **OBS starts by itself after a reboot** | 🟢 **FIXED 11-16** | `HCC OBS Launch` now has an **AtLogOn** trigger (+45 s); `Launch-Obs.cmd` exits if `obs64` is already running (proved: one PID, rc 0). 🔴 **12-11 A REAL REBOOT WAS OBSERVED, AND IT KILLED THE LAB:** task `HCC-NightlyUpdates` (`C:\HCC\auto-update.ps1`, 09-18) rebooted the Acer 02:37:10 after KB5143579 (System 1074, comment *"Claude: finishing Windows updates"*; same on 11-11). `AutoAdminLogon=0` + all 4 studio tasks are LogonType **Interactive** ⇒ AtLogOn never fires until Jeff signs in; every `hcc_studio_*` unavailable from 02:50. **The AtLogOn fix is correct but needs a logon.** Choice is Jeff's: sign-in after updates / auto-logon (his password) / no auto-reboot. The board alert missed it (unavailable has no `checked`) — fixed 06:19, see row 18 | **JEFF** (sign in) |
| 6 | **Overhead cam (Kiyo) = light meter** | 🟡 | on SuperSpeed port `ACPI(SS01)` (board row 6); luma 48 = 19 %, aimed too high and the task lights are not up yet <br>🔎 **12-10 23:3x METER-vs-OBS, measured read-only:** OBS 33.0.3 up since 12-09 13:44 on `00 IDLE`, not recording → the meter has published NOTHING for ~34 h, because `hcc-studio.ps1:515` refuses whenever `obs64` merely RUNS. But (a) `CAM Bench (Kiyo)` is built `deactivate_when_not_showing` — on IDLE OBS does not hold the device (`SaveSourceScreenshot` on it = `702 Failed to render`, i.e. inactive); (b) the `0x800705AA` wedge behind the 11-18 guard was FIXED 11-19 by Kiyo firmware 1.5.0.1 (OPEN_ITEMS_DETAIL #300 11-19). **Fix, no second DShow reader ever:** Kiyo source ACTIVE (a bench scene live) → luma from OBS's own frame via websocket `GetSourceScreenshot` (base64 PNG, existing auth in `Studio-Obs.ps1`); INACTIVE → OBS has released it → ffmpeg probe as before. 🟢 **23:50 INACTIVE BRANCH LIVE + PROVEN:** `Studio-Obs.ps1 json` now also returns `kiyoKnown/kiyoActive` (`GetSourceActive` on `CAM Bench (Kiyo)`, active OR showing; own try, cannot flip `ok`); `hcc-studio.ps1` probes while OBS runs ONLY when OBS answered, is not recording, and the Kiyo is neither active nor showing — unknown = no probe. Both copies hashed identical first (`2D80…C5A4`), `.bak-20261210-before-kiyo-*` on Beast + Acer, deployed, hashes equal after (`037b7f6e…` both; `Studio-Obs.ps1` `75f146da…`, Acer only). **Proof:** HA `sensor.hcc_studio_bench_meter_status` = `ok` @ 23:50:10, `bench_light_level` 16 %, `bench_luma_yavg` 39.7 — first reading since 12-09 13:43, with OBS still up on `00 IDLE`. ▶ **ACTIVE branch (daylight, needs a scene switch):** Kiyo live in OBS → luma from `GetSourceScreenshot`, no second reader. | **JEFF** tilt it + the 2 × 200 lm task lights |
| 7 | **Face cam (lid)** | 🟢 | bound in `30 TALKING HEAD` | — |
| 8 | **Microscope** | ⏳ | lands this week; auto-bind by exclusion is in `Studio-Obs.ps1 build`, `Test-Microscope.ps1` waiting | **CLAUDE** proves it on arrival |
| 9 | **Toshiba (HDMI)** | 🟢 | `WmiMonitorID` TOSHIBA-TV active | — |
| 10 | **Dell (VGA) = scope monitor** | 🔴 | not seen by `WmiMonitorID` — no cable | **JEFF** one VGA cable |
| 11 | **32in onn (Miracast)** | 🟡 | wireless on purpose; reconnect after a reboot is UNPROVEN | **CLAUDE** |
| 12 | **The brain reacts in seconds** | 🟢 **FIXED 11-16** | the driver now **ACTUATES** (edge-triggered: OBS scene per mode, never touches a live take) and task `HCC Studio Watcher` runs `hcc-studio.ps1 -Watch` (3 s poll, resurrected every 5 min). Measured: request 11:13:20 → applied 11:13:24; 11:13:29 → 11:13:31 | — |
| 13 | **Triggers** | 🟢 **FIXED 11-16, $0** | `automation.hcc_studio_walk_in_bench`: man door on / garage door opening → if OFF, request BENCH. **Feature-proven:** triggered 17:14:47Z → Acer `APPLY OFF -> BENCH` 11:14:51 → `sensor.hcc_studio_mode` changed 17:14:51Z; a second trigger while BENCH changed nothing | — |
| 14 | **"He left" (presence)** | 🟢 **BUILT 11-16** | `sensor.hcc_studio_bench_idle` (Acer keyboard/mouse idle, min) live — 2978 at 11:18. `automation.hcc_studio_nobody_at_the_bench_off`: idle > 90 AND mode unchanged 90 min AND not recording → OFF. 🔴 the first version pointed at a non-existent `..._idle_minutes` and could never fire — caught by the board, fixed 11:17. 🟡 first real OFF not yet observed | — |
| 15 | **Lights** | ⚪ **NOT AUTOMATED, BY DESIGN** | Jeff 11-16: the RGB strip is **decor** on its own WENICE 5 V IR-remote controller; task light = **2 × 200 lm over the bench at 5 ft + the boom lights**. Nothing to buy, nothing to drive. Plan §3e | **JEFF** installs the task lights |
| 16 | **Bench electronics toolchain** | 🟢 **FIXED 11-16** | Acer had **no** esptool / ESPHome / PlatformIO / arduino-cli / editor. Installed + put on PATH (proof: board row 16 resolves all 8 from a fresh PATH) | — |
| 17 | **USB-serial drivers (CH340 / CP210x)** | ⏳ | only Bluetooth COM ports today; Windows pulls the driver when a board is plugged in. Proven the first time one is | **CLAUDE** |
| 18 | **House map + alerting** | 🟢 **BUILT 12-10** | D87 (driver) + D88 (meter) were already live on the map; **D87 now also reads `sensor.hcc_studio_lab_ready`**: any FAIL = red + the row named, board >45 min old = amber, Acer off = black (`scripts/lab-board-map-test.js`, 6/6; 4 fail on the old code). Alert = HA `hcc_lab_board_alert`: FAIL for 30 min, or board silent 60 min with the Acer on → persistent notification always, phone 06:00–22:00, 06:05 re-check. ⚠️ Not yet seen firing on a real fault (none since built). | **CLAUDE** |
| 19 | **One go-live proof** | 🟢 **BUILT 11-16** | `HCC-Scripts\hcc-studio\Test-LabGoLive.ps1` on the Acer (outside the repo: it reads the HA token). Task `HCC Lab Board` runs it every 15 min and publishes **`sensor.hcc_studio_lab_ready`** ("12 of 17", failing/waiting rows as attributes, `expire_after` 1 h so a dead board goes `unavailable`, never stale-green). Exit code = FAIL count | — |

## BUILD ORDER — the critical path first

1. **#12 fast loop**: every other automation is only as fast as this.
2. **#13 + #14 triggers + presence**: walk in → BENCH; gone → OFF. Works today on OBS scenes and plugs into the lights the day they arrive.
3. **#5 OBS at logon**: a reboot must not silently kill the lab.
4. **#19 the go-live board**: then every row above is proven by one command.
5. **#18 map + alerting**: then he never finds a failure himself.

**Jeff's whole list for go-live: one VGA cable, the 2 × 200 lm task lights, tilt the Kiyo. Nothing to buy from me.**
