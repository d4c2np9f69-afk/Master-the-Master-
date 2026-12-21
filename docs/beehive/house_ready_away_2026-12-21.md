# House ready for an empty house — checklist, first run 2026-12-21

**Jeff, 12-21:** make sure the house is ready for us to be gone. Re-run this list before
any trip. Every row was read live 12-21 12:50–13:10 CT (`/api/states`, automation config API, Beast tasks).

| Check | Reading 12-21 | Verdict |
|---|---|---|
| Doors: front / back deck / garage man / garage down contacts | all `off` (closed) | ✅ |
| Garage door `cover.garage_door` | `closed` | ✅ · `hcc_garage_secure_at_10_pm` on |
| Leak sensors ×3 | dry; batteries 100 / 90 / 80; Z2M bridge `on` | ✅ alarm + 5-min clock repeat (`hcc_leak_alarm_repeat`) on |
| Idle-flow leak (`hcc_idle_flow_leak_alert`) | on, meter last_seen 11 min | ✅ (meter can lag — the leak sensors are the primary) |
| Smoke/CO (Kidde, hallway) | smoke 0, CO 0 ppm, online `on`; cloud `last_seen` 12-20 17:58 CT (~19 h) | ✅ inside its normal ~daily check-in; `hcc_sensor_silence_watchdog` flags it past 26 h. Hardwired horn needs no cloud |
| `hcc_smoke_co_alarm` (siren + both phones + every Echo) | on | ✅ |
| Door opened while AWAY (`hcc_door_opened_while_away`) | on; fires when Jeff not home and Angela not home; both phones' location = `Authorized Always`; critical push to both | ✅ |
| Phones reachable | `notify.mobile_app_jeffs_iphone` + `..._angelas_iphone` exist | ✅ |
| **Freeze** — forecast lows down to **25 °F** in the next 5 days | heat `67`, inside 67 °F (thermostat) / 67.5 °F (bedroom station) | ⚠️ **NOTHING watched inside temp → BUILT `hcc_house_too_cold`** (below) |
| Thermostat | `heat`, low setpoint 67 | Jeff's — not touched, never changed by an automation |
| Beast (runs HA's AI, clock, audit, UPS guard) | up 130 h; UPS 100 %; UPS Guard heartbeat 08:45 (every 6 h), mains on; Whole-Stack Audit rc 0 at 12:10 | ✅ |
| HA core update 2026.12.2 → 2026.12.3 | pending | Jeff decides — **do not update right before a trip** (09-03 update broke Blink + Alexa) |
| Acer leaving | see `docs/network/acer_travels_2026-12-21.md` | ✅ silent, state-based |
| Disabled automations | panic v1 (v2 is on, #302), severe-weather (retired, closed), A/C relay set, mail alerts, Zigbee pairing | all off on purpose per the record |
| Cameras | not touched (frozen) | — |

## `hcc_house_too_cold` — built 12-21

- Fires when **every** available reading — `climate.hcc_thermostat` `current_temperature` **and**
  `sensor.my_weather_station_inside_temperature` (master bedroom, the station the thermostat is trimmed to) — is
  **under 55 °F for 30 min**. One glitching sensor cannot fire it; one dead sensor leaves the other watching.
- Persistent notification always; push to Jeff **06:00–22:00 only** (house quiet rule); 06:05 re-check catches an
  overnight drop. Never touches the thermostat.
- **Proof:** the condition renders `False` at 55 and `True` with the limit raised to 70 (it can go red);
  message renders "House is 68 F inside (thermostat 67 F, bedroom station 67.5 F; heat set to 67 F, mode heat)";
  entity `automation.hcc_house_too_cold_heat_not_keeping_up_freeze_risk` = `on`.
- **Not proven:** the phone push itself was not fired (it would buzz Jeff's phone). It uses the same
  `notify.mobile_app_jeffs_iphone` call as the working alerts.
- Push goes to Jeff only; adding Angela is Jeff's call (same as the leak pushes).
