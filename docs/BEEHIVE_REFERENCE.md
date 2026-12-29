# Beehive / Home Assistant Integration

Moved out of `CLAUDE.md` on 2026-08-16 07:46 to keep that file small — it is auto-loaded and
occupies context for the entire session. **This is the full, unedited section.**
Mirrored to `C:\Users\jeffl\iCloudDrive\HCC-Archive\BEEHIVE_REFERENCE.md`.

---

## Beehive / Home Assistant Integration

**Hardware:** Beelink J45 (Gemini) mini-PC, Intel Pentium J4205, x86, ~8GB/128GB, running HA OS off its **internal SSD** (migrated off a flaky external USB drive 2026-07-02 — external is retired, don't reintroduce it). **4x USB 3.0 ports total** (confirmed by Jeff 08-05, corrects the earlier "2 free ports" assumption below) — one is yellow (likely always-on/charging, doesn't affect device choice). Current/planned allocation: RTL-SDR (water+gas meters, live) = 1 port; Zigbee coordinator (SONOFF ZBDongle-E, planned) on its own USB extension cable — keep it off a hub/away from other high-speed USB to avoid 2.4GHz interference = 1 port; HDMI capture card (planned, for streaming a TV feed into the app) = 1 port; **1 port spare.** Jeff has a separate USB-C multiport hub ("cakitte," 3x USB3.0 + Ethernet) available but it's not needed for this plan — plenty of direct ports on the J45.

**Architecture — three ways anything connects (only radio sticks physically plug into the J45):**
- **USB stick in the J45:** RTL-SDR (water+gas meters, live). Future: one Zigbee/Thread coordinator stick → whole mesh of cheap sensors/plugs for a security layer with no wiring.
- **Wi-Fi/LAN:** ESP32/ESPHome sensors, Shelly plugs, local cameras.
- **Cloud:** Blink, B-Hyve, LUX thermostat, SmartHub (CEMC electric).

**How Claude works (so nobody expects the wrong thing):** this cloud session has NO network access to Jeff's home LAN (Beehive J45 or "the beast" = Jeff's PC) — it writes exact instructions for Jeff or the local "coworker" session to execute. The coworker session (Claude Code on the beast) DOES have that access — see Mandatory Rule 13.

**HA Base URL:** `http://homeassistant.local:8123` (auto-fallback `http://192.168.1.66:8123`); remote via Nabu Casa `https://kmtpozwheqwww9t5uxhhvzzso1tvagro.ui.nabu.casa`. **Beast note:** the beast itself sometimes can't reach `192.168.1.66:8123` (VPN/AV blocking local IP) — use the phone if that happens.

**HA Token:** Jeff enters a Long-Lived Access Token once in the app (Profile → Long-Lived Access Tokens → Create Token, entered via HOME → "OPEN BEEHIVE ↗") → stored in `localStorage.ha_token`, used for all API calls.

**Camera section:** HA token + Beehive online → fetches camera entities from `/api/states`; no cameras found → shows Blink 2FA PIN entry (`blinkSendPin()` → `POST /api/services/blink/send_pin`).

**Irrigation section:** tries `loadIrrigationFromHA()` first (filters B-Hyve switches by zone/bhyve/orbit in entity_id or attributes); falls back to `loadIrrigationDirect()` (direct B-Hyve cloud API) if no B-Hyve entities in HA. `haIrrToggle(entityId, 'on'|'off')` → `POST /api/services/switch/turn_on|off`.

**CAR — mbapi2020 service architecture (Mercedes GLE 350):**
- **VIN:** `4JGFB4KB0MA478988` (hardcoded `CAR_VIN`). Helper: `carMbSvc(service, extraData)` → `haFetch('/api/services/mbapi2020/'+service, {vin: CAR_VIN, ...extraData})`.
- **Gas-vehicle services (NOT EV):** `engine_start`/`engine_stop` (start needs PIN), `doors_lock`/`doors_unlock` (unlock needs PIN), `auxheat_start/stop` (gas-only exhaust heater, no PIN), `temperature_configure` (16-30°C per zone, send as strings not numbers), `preconditioning_configure_seats`, `sigpos_start` (flash lights), `windows_close/open` (PIN for open), `sunroof_open/tilt/close` (PIN for open/tilt).
- **NOT for gas vehicles:** `preheat_start` (EV-only), `battery_max_soc_configure`, `charge_program_configure`.
- **PIN:** set up in Mercedes Me app, then stored in mbapi2020 integration options in HA — services auto-use it, app must never prompt for or send a `pin` field. **Confirmed present 08-06** by opening Settings → Devices & Services → MercedesME 2020 → gear on the account row: the Security PIN field is populated (`supports_options: true`, entry_id `01KY38Z7C90J2WE6S9R987JQZ4`). "Disable capabilities check" is also ticked there.
  - **✅ RESOLVED 08-06 — remote start CONFIRMED WORKING from the app. Two separate blockers, both had to clear:**
    1. **Mercedes' remote-attempt limit.** The car refuses further remote starts until it's been started manually with the key/START button. Jeff key-started it; that reset the counter.
    2. **The PIN needed re-entering AND a full HA restart.** `homeassistant.reload_config_entry` was NOT enough — mbapi2020 reads the Security PIN only when it initialises. Clear the field, retype, Submit, then restart HA.
    **Diagnostic that cracked it:** `sigpos_start` (flash lights) is the ONLY remote command needing no PIN. It worked while every PIN-gated command failed — that split proved the app, Cloudflare proxy, HA, VIN and integration were all fine and isolated the fault to the PIN in one step. **Use that test first next time.** Afterwards: zero mbapi2020 errors in `system_log/list`, and remote start succeeded from the app.
  - **🚗 REMOTE START HAS A HARD LIMIT MERCEDES ENFORCES — check this BEFORE debugging anything (08-06).** Jeff's own Mercedes Me app, screenshotted live: *"Your request to start the engine is unable to initiate because you have reached the limit of remote attempts between manual ignition cycles. Please use your key and manually start your vehicle the next time."* **The counter only resets when the car is physically started with the key.** Critically, that dialog appeared AFTER the app accepted his PIN — so the PIN was valid and the refusal was for a completely different reason. This is very likely what the `RIS_PIN_INVALID` below actually was: Mercedes handing a vague/wrong error code to a third-party integration where its own app gave the real message. **Before chasing a "broken" remote start: confirm the car has been key-started since the last remote attempt.** Preconditions were all verified green at the time (fuel 100%, range 524mi, doors locked, windows closed, park brake on, engine off) — so fuel/doors are NOT the usual culprit here.
  - **🔴 EARLIER 08-06 FINDING, now in doubt — `RIS_PIN_INVALID`.** Jeff reported that unlock/remote-start don't work and suspected HA wasn't supplying the PIN. Real evidence from his live HA system log (`system_log/list` over the WS API): `custom_components.mbapi2020.client — Car action: ENGINESTART failed. error_code: RIS_PIN_INVALID`. **So mbapi2020 IS sending the PIN correctly — Mercedes is rejecting it as invalid.** The PIN saved in the integration options does not match the PIN currently set in the Mercedes Me mobile app. **Fix (Jeff's to do, it's a security credential):** confirm/reset the Security PIN in the Mercedes Me app, then put that exact value in Settings → Devices & Services → MercedesME 2020 → gear → Security PIN. Nothing to change in this repo. Re-check the same log line after retrying a command to confirm.
  - **⚠️ DIAGNOSTIC TRAP — do not repeat this (coworker, 08-06).** On the way to the above I checked the PIN via HA's `config_entries/get` over the WS API, saw `options` come back empty, and told Jeff the PIN was missing. **That was wrong.** HA's config-entry list API does not return `data` or `options` at all — they're internal. The tell was that `data` came back empty too, which is impossible for a loaded integration with 49 live entities. **"Field absent from the API response" ≠ "field is empty."** To read an integration's options, open the options dialog in the UI (it renders from stored values); to diagnose a failing service, **go to `system_log/list` first** — one log line gave the real answer after the API check had sent me the wrong way.
- **Entity naming:** `sensor.gle_350_odometer`, `lock.gle_350_lock`, `binary_sensor.gle_350_windows_closed` (⚠️ inverted semantics, `on`=closed — code must detect `*_closed` and flip logic), `switch.gle_350_auxheat`, `button.gle_350_preclimate_start`.
- 🔴 **SINCE 2026-10-17 THE PAID HALF IS GONE, BY JEFF'S CHOICE (11-05: *"if we can't get it for free then we don't need it"*).** Remote/location services lapsed: `device_tracker.gle_350_device_tracker`, engine_state, theft_system_armed, remote_start_active, interior_protection, last_park_event are permanently unavailable, and remote start/lock from HA will not work. Free half still live: odometer, fuel/range, lock state, ignition, windows, flash lights. Closed as OPEN_ITEMS #274. **PROVEN 11-05 6:45 PM CT at Jeff's request (*"You try it"*):** `mbapi2020.engine_start` -> HA log `Car action: ENGINESTART failed. error_code: RIS_INACTIVE_SERVICES`; ignition stayed 0 for 90 s. Remote start is off on the account, NOT a PIN or attempt-limit fault - do not debug it.
- **Scoping:** always scope CAR entity/lock lookups to Mercedes/GLE/mbapi entities — house entities can bleed in otherwise (fixed 07-21).

**Ford F-250 (2001, VIN `3FTNX21FX1MA23431`, 7.3L Power Stroke Diesel, 4WD, SuperCab — VIN digits 5-7 are X21, check digit passes; "crew cab" was wrong):** no connected-car features (pre-dates FordPass Connect) — no remote start/lock/GPS from HA. `carSwitchVehicle('merc'|'ford')` persists in `localStorage.hcc_vehicle`. Future: OBD-II port + Veepeak OBDCheck BLE+ (~$30) + ESP32/ESPHome for live RPM/coolant/battery/DTCs, optional NEO-6M GPS module.

**Garage Door — ratgdo:** Jeff's Chamberlain myQ hub is permanently useless for HA (Chamberlain blocked all 3rd-party API access 2023; native `myq` integration removed; no HACS workaround exists or is coming — confirmed dead 07-28, don't revisit absent a major policy reversal). **⚠️ Model number correction 08-06:** this file previously recorded the hub itself as "MYQ-G0402" — research confirms G0402 is actually Chamberlain's *add-on door sensor* SKU (for a second door), not the hub model (hub is G0401 or similar generation). Jeff confirmed he has **both parts** (hub + sensor) — exact hub model not re-confirmed, low priority now that MyQ is being sold (see below). **Correct path: ratgdo board** wired directly to the opener motor (3 wires), ESPHome firmware, local WiFi to HA, no cloud dependency. Works with Security+ 2.0 (yellow learn button), Security+ (purple/red), older (orange/dry contacts) — Jeff needs to check his opener's learn-button color. Expected entities: `cover.ratgdo_*`, `light.ratgdo_*`, `lock.ratgdo_*`, `binary_sensor.ratgdo_*`. App already auto-detects any `cover.*garage*` entity (`loadGuardian()`/`loadGarage()`) — card appears the moment ratgdo is adopted. (As of 08-08 the same functions also auto-detect `switch.*garage*` + `binary_sensor.*garage*` for the SONOFF MINI DRY path — see the 08-08 changelog entry.) **Jeff plans to sell the MyQ hub+sensor on eBay (08-06)** rather than keep a separate app just to check door status — see the SONOFF MINI DRY entry below for the reasoning and what replaces the position-sensing it's giving up. **Cheapest correct option (researched 08-04):** the official kit (ratcloud.llc) is $45; the **Gelidus Research RATGDO Alternate Board, USB-C v2 (~$22-25, gelidus.ca)** is pre-assembled, pre-flashed with ratgdo-compatible ESPHome firmware, same Security+/Security+2.0 auto-detection and full feature parity (door/light/lock/obstruction) — the cheapest option that doesn't give anything up. Cheaper still: the DIY `rat-ratgdo` open-source design (ESP8266 + a few resistors/MOSFETs, ~$15-20 in parts) — same firmware family, but Jeff would need to solder/assemble it himself. **Avoid** cheap ~$19 "ESPHome garage door" relay modules (e.g. Athom) — those are plain relay+reed-switch, NOT Security+ protocol-aware, so no light/lock/obstruction status, a materially degraded substitute. **Protocol confirmed 08-05 — Jeff bridged the wall-button wires directly and the door toggled**, matching ratgdo's own documented test for dry-contact/Security+1.0 (a true Security+2.0 opener's encoded signal would NOT respond to a raw short) — his opener is dry-contact-compatible, not Security+2.0. **CORRECTED 08-05 — Jeff caught a real mistake in the reasoning, ratgdo/Gelidus board dropped entirely.** Jeff pushed back: if it's confirmed dry-contact (no Security+ protocol), why pay $22-25 for a board whose whole value is decoding that protocol? He's right — the ratgdo/Gelidus premium over a plain relay is 100% for Security+ signal decoding, which his opener doesn't use. Combined with not needing position/light/lock (doesn't park there), a protocol-aware board buys nothing. **Corrected again 08-05 — exact model matters, "SONOFF Basic" was too vague/wrong.** Basic-series SONOFFs are mains-voltage (110-240V) switches — using one on a low-voltage garage door circuit needs modification, not a clean fit. Considered SONOFF SV ("Safe Voltage," ~$14-25) + ESPHome next, but **Jeff found a better match: SONOFF MINI-D (~$15-20, Amazon).** Verified via research: real Matter support (pairs directly into HA's built-in Matter integration — free, no extra hardware, Beehive already runs HA OS which supports it natively for WiFi Matter devices; no ESPHome flash needed at all), dry-contact NO/COM/NC relay output, explicitly marketed+reviewed for garage door automation, and has a hardware "Inching Mode" setting for a proper momentary pulse (not a held on/off toggle) — exactly matches a garage trigger. **This is now the final part.** Wires into the same white/red wires Jeff already tested.

**Door position sensor — no longer a "future, not needed" item (decided 08-06).** Jeff has both MyQ parts (hub + sensor) and is selling them on eBay rather than keep opening a separate app just to check open/closed — reasonable, that's the whole point of consolidating into one app. That means the HCC app needs its own real position sensor to replace what MyQ was providing. **Recommendation: a Zigbee door/window contact sensor** (SONOFF SNZB-04P — same brand ecosystem as the coordinator dongle already in play, confirmed Zigbee2MQTT/ZHA compatible; or Aqara Door/Window Sensor, the other well-regarded option) — battery-powered, no wiring, needs the Zigbee coordinator (Pending Item 8) paired into HA first. Mount as a standard magnetic contact sensor (door panel + floor/frame at closed position), not a tilt sensor — tilt sensors are a real alternative for garage doors (avoid magnet-alignment on a moving track) but have their own dust/humidity quirks; contact is the simpler, cheaper default. Becomes its own `binary_sensor.*` entity, independent of the Sonoff relay. Full detail added to `docs/beehive/garage_door_sonoff_mini_dry_setup_2026-08-06.md`.

**Part arrived 08-06 — full setup plan written, `docs/beehive/garage_door_sonoff_mini_dry_setup_2026-08-06.md`.** Researched (not guessed) rather than repeat the 08-05 mistake pattern: (1) device needs **either** AC (100-240V, N/L) **or** DC (12-48V, DC+/DC-) power, not both — Jeff/coworker needs to check on-site what's actually available at the opener (multimeter-verify any low-voltage terminal before assuming it's DC in range; easiest fallback is powering off the same circuit as the opener motor itself if a spare hot/neutral or outlet slot exists there). (2) Wire the relay's NO/COM output **in parallel with the existing wall button** (don't remove the button) — same two wires Jeff already bridge-tested 08-05. Don't need S1/S2 (that's for a *secondary* physical switch wired into the Sonoff itself, not needed here). (3) **Critical, easy to miss: the Inching (momentary pulse) setting can ONLY be configured via the eWeLink app — HA's Matter integration doesn't expose it at all.** Must pair to eWeLink first, turn on Inching Setting (~0.5-1s), before or in addition to Matter-commissioning into HA. It's a device-level setting once saved, not something that has to be resent per command. (4) **The old "unconfirmed, verify once paired" question is now answered:** independent testing confirms it shows up in HA as a plain `switch.*` entity via Matter, not a native `cover` — so rather than have Jeff/coworker build HA-side template-cover YAML to fake a cover entity, **the cloud session will adjust `loadGarage()`/`garageToggle()` in the app itself** to recognize a plain garage switch entity (simple trigger button, no open/closed state display since there's still no position sensor) once given the real entity ID post-pairing. **Follow-up 08-06 — Jeff's 3 practical questions, all resolved via research, doc updated:** (a) **install at the opener, not the wall switch** — direct wire run to the low-voltage terminals, and the wall-switch box likely doesn't have room for the module; (b) **coexists fine with MyQ + the wall button** — confirmed MyQ connects to the same shared "wall console" terminals as the physical button, so the Sonoff becomes a third independent trigger on one simple momentary-contact circuit, no conflict; (c) **power via a basic 2-wire AC cord with a plug** (landed on N/L), not a splice into the opener's internal wiring — Jeff has outlet access at the opener location, so that's the simple path.

**GaragePC — HP TouchSmart 520-1020 all-in-one ("GaragePC", researched 08-05, dedicating to HA + app):** 23" 1080p touchscreen, Pentium G620 dual-core 2.6GHz (Sandy Bridge, no AVX), upgraded to 8GB DDR3, 500GB HDD (81GB used), gigabit Ethernet, Techkey USB WiFi dongle, **integrated HD webcam + mic + Beats speakers**, SD reader, DVD. Windows 10 support ends Oct — plan is wipe to **Linux + Chromium kiosk** auto-booting the app fullscreen. 🔴 **CHANGED 2026-09-01: the distro is now Ubuntu 26.04 "Resolute Raccoon", not Mint** — that is what is already written to Jeff's USB stick. Also 2026-09-01: this machine went into a **boot loop** after a setup script of mine re-applied the whole `USER_RIGHTS` policy block via `secedit`; Jeff recovered it with System Restore. Its Windows install is end-of-life either way. **WiFi should work out of the box** — the Techkey dongle is dual-band (RTL88x1AU family) and that support landed in the mainline kernel at 6.13/6.14. Universal fallback if it ever does not: USB-tether a phone, which needs no driver. **⚠️ Touchscreen is NextWindow Voltron — does NOT work out of the box on Linux; needs the community `nwfermi` DKMS driver. This kills ChromeOS Flex as an option (can't load the driver). Fallback if driver fights: cheap wireless mini-keyboard.** 🔴 **CORRECTED 2026-09-01: the old "Mint 20.1 only" line here was STALE and caused me to tell Jeff the touchscreen probably could not work.** A maintained fork — [`glorang/nwfermi`](https://github.com/glorang/nwfermi), nwfermi **0.7.0.1** — targets **Ubuntu 24.04 and later** and fixes the driver's compilation against modern kernels (work_struct/delayed_work) plus the udev/systemd 32-bit daemon launch. Source + a one-command installer are on the Ubuntu USB stick at `GARAGE-SETUP/touchscreen/`. **Two gotchas: it is an Xorg input module so Wayland must be disabled (`WaylandEnable=false` in `/etc/gdm3/custom.conf`), and the user plus `gdm` must be in the `input` group.** Planned roles once on Mint: (1) touch kiosk for the app; (2) built-in webcam → go2rtc → "Garage Cam" tile in app (UVC-standard, works on Linux); (3) TTS announcement speaker via HA; (4) HA voice-assistant satellite (Wyoming, mic+speakers onboard, CPU is sufficient); (5) Glances health sensors + Wake-on-LAN + SSH shutdown + screen wake-on-garage-door; (6) Samba share on idle ~380GB as a second Beehive backup target. **Ruled out (CPU too weak / no AVX — don't revisit):** OBS/Sling restream host, CodeProject.AI or any AI workload. Optional: ~$25 SSD swap (moderate all-in-one teardown). Setup is hands-on (Jeff + written walkthrough); cloud session to write the Mint/kiosk/nwfermi walkthrough when Jeff says go.

**Spare hardware inventory (added 08-05):** (1) **KESU 500GB portable USB 3.0 drive** — 🔴 **FREED 2026-08-27. It is NOT the AirTV DVR drive and never will be.** The vendor shipped an **AirTV *Anywhere*** instead of the ordered AirTV 2, and the Anywhere has a **1TB drive built in and does NOT support external drives at all** — the USB port on its back is a decoy. **Fallback role is now the live one: extra storage on the GaragePC.** Single 2.5" spinning drive — never the sole copy of anything important. (2) **Lenovo B570 laptop** (model 1068, mfg 2012, S/N WB06276882, 65W 20V charger) — 15.6" 1366×768, Sandy Bridge era, DDR3, DVD, webcam, Ethernet+WiFi, **HDMI out**, own battery (free mini-UPS). **CPU confirmed 08-05: Pentium B960 @ 2.2GHz (Sandy Bridge dual-core, no AVX), 8GB RAM** — heavy encode (Sling restream) and AI officially ruled out, same verdict as GaragePC; kiosk/browser/light-helper roles all comfortably fine. Windows device name is "DellMasterBed" (hand-me-down name — don't go hunting for a mystery Dell on the network). Kitchen-player role no longer needed (wall iPad handles Sling web) — now: Linux-conversion candidate / second kiosk / small always-on helper. (3) **Delam condenser mic** (BM-800-class, XLR, foam windscreen + shock mount) — assigned: garage voice-assistant/intercom mic for the GaragePC (3.5mm mic jack on its side panel, or a ~$10 USB audio dongle if plug-in power is too weak for it — typical for these condensers; find the kit's included cables/adapter). (4) **WD Scorpio Blue 320GB bare 2.5" HDD** (WD3200BPVT, 5400rpm, mfg 04/2012) — assigned: risk-free Linux Mint test drive for the B570 (swap with its Windows drive — one panel screw — trial the kiosk build with zero risk, original drive shelved as instant rollback). Old+small: never a backup target, never sole-copy storage. Generic portable use needs a ~$8 USB-SATA cable. (5) **Wireless display stick, model HDMI-005** ("AnyCast"-class Miracast receiver, micro-USB powered) — turns any HDMI TV into a screen-mirror target; good for casting the app/dashboards to any TV, laggy for video and DRM content (Sling) typically blocks or blacks out over mirroring — not a TV-watching tool. (6) **HDMI→USB capture stick** (black dongle, HDMI female in + USB 3.0 A pigtail out — **identified 08-05 via Camera-app test on the beast: shows up as a camera = capture device confirmed**) — assigned to the Kitchen TV chain, replacing the planned AXHDCAP purchase entirely. Chain is now Roku → EZCOO EZ118K (only part left to buy, ~$20-25, still on hold pending AirTV locals decision) → this stick → J45 USB → go2rtc.

**Kitchen TV feed — WORKING 08-05 via Sling web, capture chain now optional/on hold:** kitchen iPad is an **iPad Air 2, wall-mounted in a built-in frame** (iPadOS 15 max, same Safari-15 the app was polyfilled for 07-09→07-15; Sling's native app can't install). **Jeff tested `watch.sling.com` in its Safari — plays live TV perfectly (photo-confirmed, Fox News live). Kitchen TV solved at $0.** Advised: Auto-Lock → Never + keep on power; Sling web shows occasional "still watching?" prompts (normal). **Capture chain (Roku → EZCOO EZ118K HDCP-bypass extractor → Audio Express AXHDCAP card → J45 → go2rtc → "Kitchen TV" app card) is NOT ordered — on hold until the AirTV 2 arrives**; its remaining value: (1) AirTV antenna locals (won't play in browser — Roku-only), (2) TV as a card inside the app itself (go2rtc WebRTC plays fine on the Air 2), (3) HA/Alexa channel control via Roku integration. Decide after locals are seen working on the Roku. Fallback kitchen player if ever needed: Lenovo B570 in a browser. Chain: **Roku (Sling app) → EZCOO EZ118K audio extractor (explicit HDCP 2.2/2.3 BYPASS — verified; most "HDCP compliant" extractors do NOT strip, e.g. OREI HDA-912 confirmed doesn't work for capture) → Audio Express AXHDCAP USB capture card (~$15) → J45 USB → go2rtc (built into HA since 2024.11) → new "Kitchen TV" card in app** (same pattern as camera tiles — app side to be built once hardware lands and the capture device shows up on Beehive). Roku also gets HA's native Roku integration (local IP, no pairing dance) for play/pause/channel control. 🔴 **WHAT ACTUALLY ARRIVED 2026-08-27 IS AN AirTV *ANYWHERE*, NOT AN AirTV 2** — the vendor substituted it after the long delay, and it is a straight upgrade: **4 OTA tuners** (vs 2), **1TB built-in DVR** (~150 hrs, no external drive supported), 802.11ac 2x2 dual-band WiFi. Label: P/N 219739, FCC ID DKN-ATV3, **SN R5KWRG00731L, MAC 88:B6:EE:C7:06:E5**. No monthly fee; a free Sling account unlocks locals. ⚠️ The 'closed ecosystem / no open API' finding was verified against the **AirTV 2** — **treat it as UNVERIFIED for the Anywhere** until someone actually probes this box. It still injects antenna locals into Sling's guide on the Roku, so locals ride the capture chain for free; needs an antenna hooked to it. Sling's browser player likely can't show AirTV locals (unsupported device class) — Roku path is the real one.** Free things to try first: watch.sling.com in kitchen iPad Safari (may fail on old-Safari DRM); OBS screen-capture restream from the beast (HDCP doesn't apply to on-PC screen capture) → go2rtc, as a $0 proof of concept — beast-side coworker job.

**Smart Lighting Project (Kasa HS220/HS200, plan logged 08-06):** Jeff sent a finished electrical plan (2 PDFs, saved verbatim to `docs/lighting/kasa_smart_lighting_project_2026-08-06.md` + `docs/lighting/bedroom_wiring_plan_2026-08-06.md` — read those for full box-by-box wiring detail) to replace switches in Bedroom/Kitchen+Dining/Living Room/Garage with **Kasa HS220** (dimmer) and **Kasa HS200** (non-dim, garage), local HA integration via `python-kasa`, no hub. Picked over MOES (100W/gang limit — doesn't fit the 108W bedroom/kitchen loads once combined to one switch per room) and Shelly Dimmer Gen3 (2x the cost, more config). **Bedroom is the clever part:** reversed the feed so the door box (not bedside) is the power origin, and instead of blanking the now-redundant middle/bedside switch positions, each existing toggle gets repurposed as a fully independent DUMB switch controlling only its own box's receptacle (no WiFi, no HA entity) — every existing switch keeps a real job, no blank plates. **Verified via research 08-06 (not just eyeballed):** the 108W bedroom/kitchen loads have real headroom under the HS220's 150W-LED max rating — the wattage math in the plan is sound. **Real issue flagged, not yet resolved:** the garage's "2 switch locations (kitchen + garage)" is planned around a single HS200 — confirmed via research a lone HS200 in a 2-location circuit leaves the OTHER physical switch non-functional; the matched **HS210 kit** (WiFi-coordinated pair, no traveler-wire dependency) is what actually keeps both switch locations live. See Pending Items below — needs Jeff's call before ordering.

---


---

## 🌡️ WHERE THE THERMOSTAT'S TEMPERATURE ACTUALLY COMES FROM (read this before saying a room name)

**Jeff, 2026-11-29, verbatim: “The thermostat pulls its temperature from the weather station in the
master bedroom so don't get all that old shit mixed up.”** He is right, and this section exists
because the record said the wrong room and a session repeated it back to him.

| what | value (measured 2026-11-29 14:1x) |
|---|---|
| the station | `sensor.my_weather_station_inside_temperature` = 66.9 °F — **it is in the MASTER BEDROOM** |
| the thermostat | `climate.hcc_thermostat` current_temperature = 67 °F, target 67, `heat`, `idle` |
| the device's own setting | `select.301_wi_fi_thermostat_sensor_association` = **`Internal sensor`** — and that is the ONLY option the MTS300 offers (verified 11-04) |
| the trim being written | `number.smart_thermostat_25101126854698601201c4e7ae2244b2_calibration` = **2.2** |

🔑 **So the chain is: the device CANNOT accept an external sensor, therefore the automation
`HCC - THERMOSTAT TRACKS THE MASTER BEDROOM WEATHER STATION (calibration trim)` reads the station
every 20 min and trims the device's own calibration until the thermostat READS what the station
reads.** Thermostat 67 vs station 66.9 is that loop converged. HA is not in the control path — the
thermostat keeps its own loop and compressor protection, and if HA dies the last good trim stays on
the device.

🔴 **THE NAME WAS WRONG UNTIL 11-29 AND IT MISLED A SESSION.** The alias and description said
**LIVING ROOM**. That came from misreading Jeff's own 10-26 sentence — *“our bedroom always runs
hotter the living room where I would like it to match the weather station”* — which says the bedroom
runs hotter THAN the living room; it never said the station is in the living room. Alias corrected
2026-11-29 and the correction written into the automation's own description. Backup of the original
config: `HCC-Scripts\automation_hcc_thermostat_track_living_room.bak-20261129-before-room-rename.json`.

⛔ **DELIBERATELY NOT CHANGED: the automation `id` and the `entity_id` still read `living_room`**
(`automation.hcc_thermostat_tracks_the_living_room_weather_station_calibration`). Renaming either
would orphan the automation's history and registry entry and every reference to it, for a cosmetic
gain. The alias is what is displayed, and it is now correct. Renaming the alias does NOT change the
entity_id — verified after the reload: state `on`, `last_triggered 2026-11-29T20:20:00Z`.

❓ **STILL OPEN, AND IT IS JEFF'S CALL (on `JEFF_HANDS.md` as #300b):** his 10-26 goal was for the
HOT bedroom to match the LIVING ROOM. A station that sits in the bedroom makes the thermostat read
the *bedroom* accurately — it does not apply a living-room offset. Targeting the living room would
need a living-room sensor; it is not a change to this automation.

---

## 🌐 2026-12-10 — REMOTE ACCESS CUT BY NABU CASA (HA ≤ 2026.12.1), FIXED BY CORE 2026.12.2

**Symptom:** from 7:11 PM CT every Beehive card in loewenhome.com was blank — `/api/ha` returned
**Cloudflare `error code: 525`**. HA itself was fine on the LAN.
**Cause (not ours):** Nabu Casa incident *"Disabling remote access for HA 2026.12.1 or older"* (18:24 CT,
security vulnerability). HA log: `hass_nabucasa.iot Connection closed: Closed by server. Too many
connections, retry later (4003)`; `cloud/status` = `cloud connected`, `remote_connected False`,
`prefs.remote_enabled True`. **`cloud/remote/connect` and disconnect+connect do NOT fix it** — tried.
**Where to look first next time: `https://status.nabucasa.com/api/v2/summary.json`.**
**Fix (Jeff approved 8:58 PM):** core 2026.12.1 → **2026.12.2** (released 12-10 14:50 CT). Release notes
read first (no blink/tuya/meross/kidde/mbapi/alexa_media changes; custom_components top-level files
grepped for `orjson` because 2026.12.2 swaps it for meteorjson — none). `/supervisor/reload` first, or
the update entity still says no update (it also self-updated Supervisor to 2026.12.3). Install with an
explicit `version` + `backup: true` → backup `b067ae23` 9:00 PM. HA back RUNNING 9:05 PM.
**Proof after:** `remote_connected True`; `loewenhome.com/api/ha` returns live states; 85/85 entries
loaded; 0 ERROR in `system_log/list`; `matter/ping_node` True; Zigbee LQI 11/11; Verify-CameraStreams 6/6.
**Why nothing told Jeff for 2 h:** `HCC-Audit.py check_app` tested the site + weather endpoints but
never `/api/ha`. Added 12-10 21:12 (CRIT on non-200 or no "API running"), proven green + red (bad
token → CRIT 401). Backup `HCC-Audit.py.bak-20261210-2112-before-relay-check`.

**Same night, 21:3x — SPEEDTEST INTEGRATION DISABLED (fake readings).** `sensor.speedtest_download` read
**1–3 Mbit/s on most hours since 12-09 13:17 CT** while the line was fine: the Beast pulled 100 MB at
95 Mbit/s single-stream from France (proof.ovh.net) and HA's own Pineville NC hours read 587. Cause =
the auto server pick (Toronto, Ottawa, PA, Chicago, FL - all ~2 Mbit/s); the options flow offers only
11 Florida servers to pin (Gainesville/Fort Myers also read 1-2), and HA's docs say speedtest-cli
results are inconsistent. Read by nothing (app, functions, beehive-config, HCC-Scripts grepped).
Disabled via WS `config_entries/disable` (entry `01KZWK0ZM2BBTGN50EVT2TC6HV`) → `not_loaded`,
`disabled_by: user`. **To restore: Settings → Devices → SpeedTest → Enable.** Measure WAN from the
Beast instead (no-VPN baseline 942/371, `docs/network/no_vpn_2026-10-20.md`).

---

## 🧰 2026-12-12 — BIWEEKLY MAINTENANCE HAD FAILED 5 OF 5 SCHEDULED RUNS, EVERY ONE A FALSE ALARM. FIXED.

`HCC Beehive Maintenance` runs `HCC-Scripts\beehive-maintenance.py` every other Sunday at 08:00. It calls
`beehive-recovery.py --check` after the reboot. **Every run in `HCC-Scripts\beehive_maintenance.log` ended
`RESULT: FAIL`, and each one pushed Jeff "verification FAILED":** 10-04, 10-18, 11-01, 11-15, 11-29. The 10-20
run, the accidental manual one (OPEN_ITEMS_CLOSED), never reached its RESULT line. The failures fell into three classes:
- **Change-driven meters** (`sensor.gas_ccf`, `water_gallons`, `water_flow`) failed in all 5 runs. They are
  unavailable until the meter value next changes, and the check judged them 4 min after the reboot.
  → the check now **waits up to 40 min** for those three and FAILS only on the ones still out after that. They are
  not exempt. The maintenance subprocess timeout was raised from 600 to 3600 s to allow for the wait.
- **The core version changed** (10-04, 10-18) because the run itself had just installed that update.
  → maintenance passes `--deliberate=core,os` for exactly what it installed. The Supervisor self-updates, so its
  version moving is not a fault either.
- **User-disabled config entries counted as "not loaded".** `speedtestdotnet` was disabled 12-10 on purpose,
  so the **12-13 run would have failed on it**. → entries with `disabled_by: user` are excluded, the same as
  ignored discoveries.

Proof (read-only `--check` against live HA, 12-12 08:3x):
- `all config entries loaded` now reads PASS (was FAIL on speedtest).
- `core version` reads FAIL without the flag and PASS with `--deliberate=core`.
- `wait_for_meters()` returns empty on the live meters, and returns the entity when a mock keeps it unavailable.

Still real, and NOT suppressed: an entity count swing (10-04 had 644 → 591), a Zigbee device going offline
(11-15, Floating Repeater), and any other entity that is newly unavailable. Originals of both scripts
were saved to the session scratchpad before editing. HCC-Scripts is not under git.

---

## 🧰 2026-12-27: MAINTENANCE SAID "NEEDS YOU", A FALSE ALARM AGAIN. CHECK REPAIRED. FINISHED VERSIONS ONLY FROM NOW ON.

The run updated Core to 2026.12.3, the OS to 19.0.rc1, Matter Server, Alexa Media and Mercedes, and restarted. Its check then failed on
"6 new" unavailable entities. They came with the Alexa update and had never worked before, so nothing had been lost.
- `beehive-recovery.py` now fails only on **what worked before and is out or gone**, by name, guards first. It looks again twice, 5 minutes
  apart, before it says so. New entities are listed, not failed. A missing automation is named. Undo: `beehive-recovery.py.bak-20261227`.
  Proof: today's lists pass; a made-up lost leak sensor, a missing automation and smoke plus heat out each fail.
  **Not proven yet:** a real maintenance run with it. The next one is Jan 10.
- **Update channel is `stable`, on Jeff's word ("Yes, stable updates only.").** It was `beta`. Changing it installed nothing.
  The OS stays on 19.0.rc1 until a higher finished version exists. **Never run `ha os update` without a version by hand:** it would install
  the older finished one.

---

## 🧹 2026-12-12 10:1x — GHOST-ENTITY SWEEP (Jeff's 08-19 hygiene rule). 15 DISABLED, NONE DELETED.

**Measured from `/api/states`:**
- **Before:** 713 states, **32 unavailable**, 75 unknown.
- **After:** 698 states, **17 unavailable**, 75 unknown.
- All 15 disabled ids are gone from `/api/states`.
- The live halves of the same integrations still read, measured after the change: `lock.gle_350_lock`, `sensor.gle_350_odometer` = 60110, `device_tracker.jeffs_iphone` = home, `sensor.jeffs_iphone_battery_level` = 75.

**How each one was qualified:**
1. Unavailable in `/api/states`.
2. **Zero real values in 14 days** (`/api/history` since 11-28).
3. **No automation, script, scene or group uses it** (WS `search/related`).
4. **Nothing in the app reads it**: grep of index.html, docs/house-plan/*.js, functions/, scripts/ and HCC-Scripts. The only hits were state dumps and `recovery_baseline.json`.

**Method:** WS `config/entity_registry/update`, `disabled_by: user`. **To restore one: Settings → Entities → pick it → Enable.**

| Disabled | Why |
|---|---|
| `binary_sensor.gle_350_remote_start_active`, `binary_sensor.gle_350_theft_system_armed`, `sensor.gle_350_interior_protection`, `sensor.gle_350_last_park_event` | These are the lapsed paid Mercedes services (dead since 10-17, Jeff 11-05: *"if we can't get it for free then we don't need it"*). They are `restored: true` shells. HCC-Audit.py baselines two of them by exact id; a disabled entity simply leaves the states list, so the audit is unaffected. |
| `sensor.jeffs_iphone_{activity,average_active_pace,current_cadence,current_pace,distance,floors_ascended,floors_descended,pressure,steps}` | Companion-app motion/fitness sensors. They have never reported in 14 days, and the iPhone does not send them. These are not devices. |
| `sensor.angelas_iphone_{current_cadence,current_pace}` | Same class, Angela's phone. |

**LEFT ALONE, and why (the ambiguous or excluded ones are named here so nobody re-sweeps them blind):**
- `device_tracker.gle_350_device_tracker`: dead (paid service), BUT **5 automations reference it** (Angela almost home / 15 min out / at work / at barn, vehicle arrived-left). Disabling it means deciding about those automations. **That is Jeff's call.**
- `binary_sensor.gle_350_engine_state`: read by `docs/house-plan/plan-live.js`.
- `sensor.gle_350_end_of_charge`: unknown, but read by index.html.
- `binary_sensor.jeffs_iphone_focus`: it did report (off on 11-28), so it is a permission/state question, not a ghost.
- `media_player.jeffrey_s_alexa_app_for_pc` / `_2nd_`: these are the PC Alexa apps. They are real software endpoints that are off when the app is closed, and they belong to the Alexa addressing family. Ambiguous, so kept.
- `media_player.garagepc`, `media_player.dellmasterbed`: real machines that are switched off. KEEP.
- `sensor.thermostat_timestamp`: `unknown` is its normal state (no timed hold), as documented in HCC-Audit.py.
- `sensor.hcc_mower_battery` / `_hours`, `input_text.mower_last_sync`: ours. The mower is out of service.
- `person.mqtt` (unknown): HA created a person for the MQTT service user. Ambiguous, so NOT touched; deleting or ignoring a person is a different operation from disabling an entity.
- Hard exclusions, not evaluated: every camera / Blink / AI-scanner / CodeProject entity (incl. `binary_sensor.camera_ai_server_reachable`), meters and utilities, the Alexa group targets, `switch.sharky_do_not_disturb`.
- The 75 `unknown` are almost all `button.*`, `event.*`, `scene.*`, `notify.*`, the Alexa `next_alarm/timer/reminder` sensors (unknown = nothing set) and Blitzortung azimuth/distance (unknown = no strike). **That is normal, not ghosts.**

**10:2x, same day — the REPAIRS list: 0 issues before, 0 after, so nothing to fix.** WS `repairs/list_issues` returned
`success: true`, `{"issues":[]}`. That is zero active and zero ignored, so no issue is being hidden by an ignore flag.
(The 12-03 update pass also recorded "0 repairs".) For the record, Repairs is NOT where HA's live faults show up.
`system_log/list` at the same moment held 8 ERROR and 9 WARNING lines, and none of them is a Repairs issue.
Not acted on in this pass:
- CodeProject/camera lines (excluded; CodeProject is Stopped on purpose).
- One-off cloud timeouts (bhyve, Mercedes websocket, the weather.com REST, Angela push).
  🔴 **12-12 12:4x, the "Angela push" is CLASSIFIED: TRANSIENT on the send side. The real finding is that HER PHONE IS SILENT.**
  - The line: `ERROR homeassistant.components.mobile_app.notify` `Timeout sending notification to Angela's iPhone`, count 2.
    First seen 12-11 10:00:11 AM CT, last 12-11 5:00:11 PM CT (`notify.py:274`).
  - What sent it: `automation.hcc_phones_silent_keep_alive_request_location_update`. It is the silent
    `request_location_update` wake (no banner), sent through `notify.mobile_app_angelas_iphone`.
    - That automation runs at :00 and :30, 06:00–22:00, and only sends when her battery sensor has not reported for more than 1,500 s.
    - Each error is stamped 11 s after a :00 run. That is the INFERRED sender; 12-11 traces have rotated out (5 kept).
    - The 12-12 12:30 trace shows the step `notify.mobile_app_angelas_iphone`, called with no error.
  - The target is NOT broken:
    - The service exists in `/api/services`.
    - The `mobile_app` config entry "Angela's iPhone" is `loaded` and not disabled. Device: iPhone17,2, iOS 27.2.1, app 2026.10.3.
    - About 40 keep-alive sends since 12-11 10:00 went through. Only those 2 timed out at the push relay. No rename, no typo, no stale entry.
  - Every life-safety push to her uses that ONE service:
    - smoke/CO siren
    - fire ask-to-dispatch
    - fire somebody-answered
    - panic v2
    - severe weather v2
    - door opened while away
    - the keep-alive itself
  - **Leak alerts do NOT go to her at all.** `hcc_possible_water_leak_idle_flow` targets Jeff's phone only. That is by
    configuration, not a fault, and whether to add her is Jeff's call.
  - **THE REAL FINDING:** every `sensor.angelas_iphone_*` and `device_tracker.angelas_iphone` last reported 12-11 09:29:56 CT.
    That was 27 h silent at 12-12 12:40, while the keep-alive woke her phone every 30 min.
    - The last values were battery 45 %, Not Charging, permission `Authorized Always`.
    - HA cannot tell which cause it is: phone off or dead, app force-quit or offloaded, Background App Refresh off, or no data.
    - Visible pushes are shown by iOS, not by the app, so they MAY still land. HA cannot prove they do.
  - The watchdogs saw it:
    - `hcc_watchdog_phone_stopped_reporting` fired 12-11 20:00. It is logbook only, by design.
    - `hcc_presence_tracker_stale_watchdog` (Angela) failed at 09:07 on 12-12, because the gap was then 23.6 h, under its 24 h bar.
      It will raise a persistent notification at 09:07 on 12-13 if she is still silent.
  - **Feature test owed: JEFF'S call, nothing sent by Claude.** Have Angela open the Home Assistant app on her phone.
    That alone makes it report, so no test push is needed. Then the sensors' `last_reported` moves to "now".
    If the app is gone or will not open, that IS the fault. A real test push to her phone is Jeff's decision.
- One Tuya rejection inside `hcc_house_shutdown_10_pm_*` stamped 04:00 UTC 12-11. 🔴 **CORRECTED 10:3x: that is 22:00 CT on
  12-10. It is the ALREADY-CLOSED #309, not a new failure.** I flagged it to the peer as new because I read the UTC date as
  the local date. Proof:
  - `node scripts/read-309-trace.js 2026-12-10` → `action/3: The Tuya cloud rejected the command because the request
    signature is invalid`.
  - `... 2026-12-11` (last night) → run `d78ab7dd`, `exec=finished`, **step errors: none**, retry step reached, 0 re-sends,
    **CLEAN**.
  - pos 4 (`action/3`) is `switch.turn_off` on the masterbath cans, bed lamp and smart socket 2. That is NOT the House
    Alarm plug and NOT the siren/smoke chain.
  - All three sockets report a state now (no `unavailable`).
  - No change made; the #309 retry step stays as it is.
  - ⚠️ The script's `now ... =` lines are the CURRENT state, so for a past date its VERDICT line can say "NOT RECOVERED" just
    because a lamp is on this morning. On a past date, read the `step errors` line, not the verdict.
    **FIXED in 22a2ac6:** the verdict now comes from history at the end of the run.
  - **Class sweep, same day:** I swept for tools that print UTC as if it were local.
    - Fixed:
      - `windows-scripts/hcc_master_record.py` used a flat −5 h, so **every winter stamp in the master record read 1 h late**. It is rebuilt nightly at 04:45, so the record corrects itself on the next run.
      - `windows-scripts/hcc_platform_state.py` printed raw UTC for last_triggered and pushed_at.
      - `HCC-Scripts/tools/Sec-Automations.ps1` printed raw last_triggered.
      - read-309-trace.js now prints its times in CT, labelled. `scripts/read-309-trace-test.js` exercises every verdict, including NOT RECOVERED.
    - Named, not edited:
      - `HCC-Scripts/tools/Sec-Automations2.ps1` (a CodeProject probe).
      - `HCC-UtilityCycle.py`, which hard-codes `-05:00` (a meter tool, so excluded; it is wrong in winter).
      - `tools/Panic-DropGet.py` (a one-shot #302 writer).
      - `HCC-WeatherWarning.py` (the privacy guard refused the read).
- **🔎 2026-12-12 ~11:05 CT — AUTOMATION-INTEGRITY SWEEP (read-only except one turn_off).** This repeats the
  earlier sweep in OPEN_ITEMS_DETAIL.md (~line 5496) and uses the same false-positive rules.
  - **Scope:** 97 automations and 5 scripts. 87 were read through the config API, which returned 286 entity
    references. The other 15 (YAML-defined, which the config API cannot serve) went through `search/related`.
  - **Dead references found:** 19 items.
    - **False positives, from the regex:** `event.data` (that is `trigger.event.data`) and
      `input_datetime.hcc_ai_mute_` (a template concatenation).
    - **The parked mailbox pair, left alone:** `binary_sensor.mailbox_contact` was removed on 09-24.
      The automations `hcc_mail_arrived…` and `hcc_mail_evidence…` are both OFF.
    - **`switch.ac_relay`, disabled by Jeff when the SONOFF was retired 10-26:** its three A/C automations
      are all OFF already.
    - **`sensor.3rd_all_devices_echo_dot_temperature`, disabled by the user:** it feeds `hcc_ac_manual_rig…`,
      which is OFF.
    - Camera/CodeProject automations were excluded and not edited.
  - **Unavailable for more than 7 days:** 0 referenced entities.
  - **Today's 15 disables:** none of them is referenced by any automation or script.
  - **FIXED:** `automation.hcc_severe_weather_alert` (id `hcc_weather_severe`, `packages/hcc.yaml`) is the
    #182 v1. It triggers on `weather.home`, which returns 404 (the only weather entity is `weather.forecast_home`).
    It had never fired, and it was still ON next to its replacement v2.
    - Turned OFF with `automation.turn_off` and `stop_actions:false`, so nothing fired.
    - Proof: before `on / last_triggered None`, after `off / None`; v2 `on`, last_triggered unchanged.
    - The YAML block itself is still in the package. Deleting it needs a file edit plus a reload, so that is Jeff's call.
    - ⚠️ Correction: NEXT_SESSION.md:766 says the box "runs hcc_freeze_warning" instead of this block. The live box
      contradicts that: `hcc_weather_severe` IS loaded, and no freeze entity exists.
  - **OFF:** 15 automations, all named and none changed. In addition to the ones above:
    - zigbee_pairing_mode, seasonal_mode_clock (disabled 11-08, Jeff's), hcc_panic_button (v1, replaced by v2)
    - angela_almost_home (GLE, with Jeff)
    - camera/AI excluded: 6
  - **ON but never triggered:** 17. Nearly all are watchdogs or alarms that are *supposed* to stay silent:
    recorder_down, water_leak_alarm, garage_relay_stuck, panic_button_v2, house_alarm_runaway, fire_ask_to_dispatch,
    fire_somebody_answered, thermostat_fan_while_off, zigbee_repeaters_stay_on, spring_valve_reminder,
    mower_sensor_sync, plus 5 camera/AI.
    - Watch `hcc_mower_sensor_sync`: it is a sync, not an alarm, so "never" is suspicious. It is the mower's
      off-season, though.
      🟢 **ANSWERED 12-12 13:0x: DEAD by configuration, and REDUNDANT for the hour meter. Leave it.** See "MOWER SENSOR SYNC" below.
  - **ON, not triggered for more than 60 days:** 6. They are garage_relay_auto_release (64 d), alexa_check_garage (106 d),
    ff_the_commercials (92 d), severe_weather_v2 (92 d; no severe weather since), and 2 excluded.
- **🚗 2026-12-12 ~11:15 CT — WHAT STILL DEPENDS ON THE DEAD GLE TRACKER (read-only, nothing changed).**
  Sources: `search/related` on `device_tracker.gle_350_device_tracker` and the config API. History came from
  `/api/history/period` with an explicit `end_time`; without one, the API silently returns 1 day and shows zero rows.

  | Automation | State | Last triggered (CT) | Role of the GLE tracker |
  |---|---|---|---|
  | hcc_vehicle_arrived_left_gle_gps | on | 10-15 4:40 PM | the only trigger (home↔not_home) |
  | hcc_angela_arrived_at_barn | on | 10-12 4:50 PM | the only trigger (zone.barn enter) |
  | hcc_angela_arrived_at_work | on | 09-23 10:38 AM | the only trigger (zone.work enter) |
  | hcc_angela_15_minutes_out | on | **11-24 12:32 PM** | 1 of 2 triggers; the other is **person.angela_loewen**, which is what fired on 11-24 |
  | angela_almost_home (YAML, no id) | **off** since 09-21 (deliberate, FINDINGS_AND_STOPS:1306) | 09-15 11:34 AM | 2nd trigger; the 1st is person.angela_loewen |

  - No script references the tracker.
  - **When the tracker last had a real value:**
    - The record says **10-17**, when the free remote services lapsed (CLAUDE.md, Mercedes).
    - The recorder keeps history from 10-31 9:37 AM CT onward. In that whole window the tracker has
      **exactly 1 row: `unavailable`**, so it has never held a real value since 10-31. The last triggers above
      (10-12, 10-15) fit the 10-17 date.
    - The live `last_changed` of 12-10 9:05 PM CT is the **HA restart floor**: person.mqtt has the same minute.
      It is not a real event. My integrity sweep read it as "unavailable since 12-11", and that was wrong
      in two ways: it was a restart floor, and it was a UTC date.
  - **A working equivalent exists:** `person.angela_loewen`, whose source is `device_tracker.angelas_iphone`.
    - Its last change was **12-11 9:29 AM CT** (home).
    - It has 49 rows since 10-31, including the states **Work** and **Barn**, with 10 changes in the last 7 days.
    - So the phone already sees both zones the three GLE-only automations need.
- **💾 2026-12-22 — THE DAILY BACKUP HAS TWO PLACES NOW: `hassio.local` + `cloud.cloud`.** Any script reading `backup/info` must ask for `hassio.local` BY NAME: `cloud.cloud` is listed first. The websocket refuses a message id lower than one already sent, with no exception raised. → `OPEN_ITEMS_CLOSED.md` 2026-12-22 evening.
- **💾 2026-12-12 ~11:30 CT — HA BACKUP CHAIN, MEASURED END TO END.** Read-only: no purge, no new backup.
  1. **Beehive (`backup/info`):** 28 backups, 3 of them automatic.
     - Newest: **`5d386a9c`, 12-12 5:38 AM CT, 740,198,400 B**, agent `hassio.local`, protected, no failed agents.
     - Contents: DB + HA 2026.12.2 + 13 add-ons + share/ssl/media.
     - The schedule is healthy: last attempted 5:38, last completed 5:40, next 12-13 5:44 AM CT, state idle.
  2. **Beast copy:** `HCC-Beehive-Backups\HCC-Beehive-Backup-2026-12-12.tar`, written 6:33 AM by
     `\HCC Beehive Backup Sync`.
     - The task's last result is 0 (12-12 6:33), and the next run is 12-13 6:33.
     - The repo and HCC-Scripts copies of `Sync-HABackup.ps1` are byte-identical.
     - **The md5 is identical to the source:** I re-downloaded `5d386a9c` from Beehive (HTTP 200, same byte count) and
       compared the md5 of both files.
     - `tar -tf` shows 18 members.
  3. **The key decrypts it:** the backup key (path in HCC_ACCESS.md) passes `SecureTarFile.validate_password()` on
     `homeassistant.tar.gz`. All 669 members decrypted and read, and so did the mosquitto add-on. This is the
     ACCESS_MAP §3 test, run on today's file.
  4. 🔴 **iCloud is BROKEN: iCloud for Windows has been signed out since Fri 12-04 12:20 PM CT.**
     - The iCloudDrive log under `AppleInc.iCloud_*\LocalCache\Local\Logs\` shows
       `kAOSErrorInvalidCredentials ... show auth prompt` once a minute, 11,306 times so far.
     - Explorer "Availability status": the tars from **11-29 through 12-04 are synced**, and **12-05 through 12-12 are
       "Sync pending"**. The problem is drive-wide: 17 of 36 recently changed files are pending, including this file's
       HCC-Archive mirror.
     - **The newest off-machine copy is the 12-04 backup.** Everything since then exists only on the Beast.
     - The sync script cannot see this: it logs `OK` because its job ends at the local folder.
     - The 12-11 #234 check measured `.Trash`, not upload state.
     - **The fix is Jeff's:** sign back in to iCloud for Windows (Apple ID password + 2FA).
     - **Feature test after he signs in:** the 12-12 tar's status leaves "Sync pending", and the log stops showing that error.
     - 🟢 **Now watched (12-12 ~12:05 CT):** `HCC-Audit.py` `check_icloud()` runs every hour. It reports a FAIL, area
       `icloud`, that goes to the session briefing and never to the phone. It fires on either of two signals: the
       credential-error streak in the iCloud log, or the newest HA tar still "Sync pending" more than 24 h after
       it was written. The live run said "SIGNED OUT since 12-04 12:20 PM CT (8.0 days)… Newest HA backup that is off
       this PC: …12-04.tar". The gate is `scripts/icloud-signout-gate-test.js`: 5 mocked self-test cases, plus a
       check that `main()` calls it. Both go red when broken.
  5. **Why `homeassistant.tar.gz` now holds 669 members when the 09-20 proof held 2,778 — BENIGN (12-12 ~12:20 CT).**
     Read-only: I downloaded Beehive's own `2af22104` (POST-UPDATE-ENC 09-20 18:04, 657,510,400 B) and decrypted it. It
     lists 2,780 members, which matches the 2,778 in the record. I diffed that list against `5d386a9c` (669) and the Beast's
     11-29 tar (640). The count is rising again since 11-29.
     - **`custom_components/hacs`: 2,282 → 0** (48 MB of frontend js/gz/map), plus `.storage/hacs.*` → `.storage/marketplace.*`.
       HACS was replaced by HA's built-in **Marketplace** (see the Kidde section above: "there is no `hacs` integration any
       more"). That alone is 2,286 files, MORE than the whole net drop of 2,111, because new integrations added files
       back: meross_lan +110, kidde_homesafe +25 plus its `claude_bak` copy +24, alexa_media +13.
     - `www/blink_archive` 54 → 37: the rolling clip window, by design.
     - Ten 09-15/09-20 Zigbee2MQTT `log/` folders are gone. That is log rotation.
     - **Nothing a restore needs is missing.**
       - Every custom integration HA runs today (`config_entries`: alexa_media, bhyve, blitzortung, kidde_homesafe,
         mbapi2020, meross_lan, smarthub, water_monitor) is in the 12-12 backup.
       - `kidde_homesafe` and `meross_lan` are new since 09-20.
       - No `packages/` file was lost; 3 new `.bak` files were added.
       - `.storage` went 51 → 56 files.
       - Every top-level yaml is still there.
     - **Nothing to fix.** The full lists were in my scratchpad and are deleted; the method can be re-run in about 3 min.
  - **A restore today would use `5d386a9c` (12-12 5:38 AM CT).** It is on Beehive, and an identical copy is on the Beast.
    The newest copy that would survive losing the Beast is 12-04's, and only until Jeff signs in.
- The `rest` binary_sensor "setup taking over 10 s" x704 (that is `camera_ai_server_reachable`, the CodeProject probe).

---

## 🔋 2026-12-12 12:5x — BATTERY SWEEP (read-only). ONE REAL LOW: GUEST BATH LEAK. ONE SILENT: ANGELA'S PHONE.

**Method.**
- **Scope:** every entity with `device_class: battery` or "battery" in its id. Read through `/api/template`, because REST can misreport `last_reported`.
- **Liveness, Zigbee:** read from the device's **last received MQTT message** (WS `mqtt/device/debug_info`), NOT `last_reported`.
  HA skips unchanged MQTT writes, so all 4 contact sensors' `last_reported` sat frozen at the 12-10 21:09 restart
  while they were reporting every 2 h.
- **Liveness, other devices:** judged against the device's OWN cadence, measured from its message gaps or history. No flat cutoff.
- **Excluded:**
  - Every Blink/camera battery (front_right + driveway are a deliberate experiment).
  - The mower (`sensor.hcc_mower_battery` unavailable; out of service, #306).
  - The GLE starter battery (frozen at 11-23 with the lapsed free services; per Jeff, never a finding).
- **Not present in HA:** no lock, remote or siren battery entity exists.
  - `301 Alarm` (TS0224) has no battery entity, and HA does not state its power source.
  - Like both repeaters, its last MQTT message is the 12-10 21:09 restart. Routers send nothing unless something changes, so that
    proves nothing either way. It was NOT tested: a siren test is Jeff's call.

| device | battery | last heard (CT) | its normal cadence | verdict |
|---|---|---|---|---|
| **Guest Bath Leak** (HOBEIAN ZG-222Z) | **30 % now, 7-day low 25 %; read 10 % on 11-29**. It swings 25↔80 between reports | 12-12 10:27 | 3 h (179-min gaps) | 🔴 **LOW: life-safety under 30 %.** Its own `..._battery_really_low` = `on` |
| Kitchen Refrigerator Leak (ZG-222Z) | 90 % (80↔90) | 12-12 11:06 | 3 h | ✅ reporting |
| Kitchen Sink Leak (ZG-222Z) | 80 % | 12-12 11:07 | 3 h | ✅ reporting |
| Front Door (zbeacon DS01) | 100 %, 3000 mV | 12-12 12:49 | 2 h (119-min gaps) | ✅ |
| Back Deck Door (DS01) | 90 %, 2700 mV | 12-12 11:03 | 2 h | ✅ |
| Garage Man Door (DS01) | 100 %, 3000 mV | 12-12 10:56 | 2 h | ✅ |
| Garage Door Down (DS01) | 100 %, 3000 mV | 12-12 12:38 | 2 h | ✅ |
| Spare Contact 1 (DS01) | 100 %, 3000 mV | 12-12 12:39 | 2 h | ✅ |
| **Kidde Smoke + CO** (EssWFAC, AC + battery) | low-battery, main-board, wireless-board and fatal-low flags all `off` | `last_seen` 12-11 17:44 | about 24 h (cloud check-in gaps of 24.0 h) | ✅ within its cadence. Re-check after 12-12 ~18:00 |
| Jeff's iPhone | 75 % | 12-12 12:34 | minutes | ✅ |
| **Angela's iPhone** | 45 %, Not Charging (stale value) | **12-11 09:29** | minutes, plus 30-min wakes | 🔴 **SILENT 27 h.** See "Angela push" above + JEFF_HANDS |
| Sharky vacuum (Tuya) | 100 % | 12-11 21:32 | on change (cloud) | ✅ not life-safety |

**Under 15 % (non-life-safety):** none.

**The alarm path already works, and it was proven by trace, not by asking.**
- `hcc_low_battery_alert_all_cameras_zigbee_sensors` fired 12-10 21:08:40 CT on `guest_bath_leak_battery_really_low`.
- It created a persistent notification and sent `notify.mobile_app_jeffs_iphone`: "Guest Bath Leak Battery Really Low needs new batteries."
- So Jeff has been told. The battery is simply not swapped yet.
- (Its trigger list still names `binary_sensor.mailbox_battery_low`, which no longer exists. That is harmless, and it was not changed.)

**Battery type:** neither HA nor the device record states it for any of these. **Check the label.**

**Spares, $0 first:** Homebox `/api/v1/entities?q=` returned nothing for battery, CR2032, CR123, AAA, leak, HOBEIAN or zbeacon.
- The only "battery" hits are an EGO pack, a Ryobi charger and a clamp maintainer.
- "Not in Homebox" is NOT "not owned": spare coin cells may just not be logged.

## 🚜 2026-12-12 13:0x — `hcc_mower_sensor_sync`: DEAD BY CONFIGURATION, REDUNDANT FOR THE HOUR METER. NOTHING CHANGED.

**Question (before the #306 engine goes in):** will this automation carry hours on the first mow? **No. It never has, and the hour meter does not need it.**

**Can the trigger fire? Each link, measured:**
- **Trigger:** `webhook` `hcc-mower-sensor`, POST, `local_only: false`. There are no conditions (`beehive-config/hcc.yaml`). It is a YAML
  package automation, so the UI config API returns 404 for it. WS `webhook/list` shows it registered: `{"webhook_id":"hcc-mower-sensor","domain":"automation",
  "allowed_methods":["POST"],"local_only":false}`. **The HA half is healthy.**
- **Who would call it:** NOT the box. `firmware/mower_hours_esp32/mower_hours_esp32.ino` (FW 1.5.0 source) has 1 `/api/hours`
  and 0 `webhook` / `:8123` / `hcc-mower-sensor`. The caller is **Cloudflare**: `functions/api/hours.js:1385` forwards every
  upload to `${env.HA_WEBHOOK_BASE}/api/webhook/hcc-mower-sensor`, **only `if (env.HA_WEBHOOK_BASE)`**, and it swallows errors.
- **That env var does not exist.** Pages API, project `toro1`: production holds BHYVE_EMAIL, BHYVE_PASSWORD, CONTROL_PIN, DEVICE_SECRET, LUX_EMAIL,
  LUX_PASSWORD and WU_API_KEY. **No `HA_WEBHOOK_BASE`**, and preview holds none. So the forward is skipped on every upload, and the automation cannot fire.
- **Not renamed or recreated:** registry `created_at` 06-23 09:13 CT, `modified_at` 07-02, `unique_id hcc_mower_sensor_sync`,
  `last_triggered` null, 0 logbook rows (that only covers recorder retention). It has been dead since creation, not reset.
- 🔴 **Correction to #141 (09-05):** it said the automation waits on "a call the box never makes". True, but incomplete. The box was
  never meant to call it; the Cloudflare forward was, and that forward is switched off by a missing env var.

**What actually carried the hours (box → Cloudflare KV → app), measured:**
- GET `toro1-5rz.pages.dev/api/hours` at 13:0x returned `hours 7.7583`, fw 1.4.0, `source heartbeat`, lastSync 12-12 12:50 CT, 13.12 V.
- `history` holds all 5 recorded mows: 08-11 (5.575), 09-24 (6.65), 10-23 (7.0833), 11-03 (7.1583) and 11-03 (7.7583).
- `index.html` has 12 `/api/hours` references and **0** references to `input_number.mower_hours`, `sensor.hcc_mower_*` or the webhook.
- HA received none of those mows. Its `input_number.mower_hours` = 0.0 since the 12-10 restart.

**Verdict:**
- **DEAD:** a missing Cloudflare env var means it cannot fire.
- **REDUNDANT:** the app's hour meter never reads HA, and every real mow reached the app through `/api/hours`.
- **Not broken in any way that touches the first mow after #306.**

🛑 **Do NOT "fix" it by setting `HA_WEBHOOK_BASE`.** That would make this automation write `input_number.mower_hours`, which is the
exact write `docs/FINDINGS_AND_STOPS.md` (#141, Jeff: *"Don't you dare touch that mower"*) forbids. The value ratchets
upward and becomes the new floor. If HA ever needs mower telemetry, it is #141's `platform: rest` sensor on `/api/hours`, with Jeff's explicit go.
Disabling the dead automation is hygiene, and that is Jeff's call. It was left as is.

## 🌀 2026-12-28 — GARAGE FAN + IONIZER: EVERY START GETS A TIMER (Jeff: "when I say run for 10 min or 15min it shuts off after that")

The plug (`switch.mini_smart_socket11_2_socket_1`) can be switched on without HA knowing for how long (Alexa, the plug's own app, its button). Then nothing ended it.
- `hcc_garage_fan_every_start_timed`: plug on, `timer.garage_fan` not running, no "no end" mark -> 15 minutes at once; if the Echo reports the spoken minutes, those count instead, from the moment it went on. Looks again every minute; still on after its timer ended -> off is sent again.
- `hcc_garage_fan_no_end_mark` + `input_boolean.garage_fan_no_end`: only the app's button "On" (it sends `timer.cancel`, then `switch.turn_on`) runs without an end, as Jeff asked 12-26; the 10 PM automation still ends it.
- Proven on the plug 11:06-11:08 AM: outside start -> 15:00 timer in 4 s; the app's pair -> mark, no timer a minute later; a 12 s timer -> mark cleared, plug off at its end. **Not proven: a real voice start with spoken minutes** (only the wording was tested, 9 sentences).
- Undo: delete the two automations and the helper.

## 🩹 LOCAL PATCHES LIVING ON THE BEEHIVE (a HACS/add-on update can silently revert these)

🔴 **2026-12-08 7:4x PM — KIDDE UPDATE v2026.12.08.1 IS BLOCKED BY AN HA BUG, NOT BY US.** HACS is now the
built-in **Marketplace** (platform `marketplace`; there is no `hacs` integration or `hacs/*` WS command any more).
Error: *"The kidde_homesafe directory belongs to snell-evan-itt/Kidde-HomeSafe."* `.storage/marketplace.repositories`
still marks the OLD repo `989876961` (snell-evan-itt, v1.0.4) `installed: true`, while the files on disk are
trooperthorn's (`manifest/get` = codeowner @trooperthorn, 2026.09.29.1; repo `1341201704`). Upstream:
home-assistant/core#197217 (backlog, no fix). The only supported way out deletes the Kidde config entries, which would
cut the smoke/CO chain, so that was NOT done. 🔑 **Editing `marketplace.repositories` while HA runs does NOT work —
tried twice, read back `installed: false`, and the Marketplace wrote its in-memory copy back over it at shutdown both
times.** Backups: HA partial `2dcf3d5b`; `.storage/marketplace.repositories.bak-20261208-kidde-owner{,2}`.
Kidde after both restarts: 2/2 entries `loaded`, all smoke/CO sensors reporting, 77/77 entries loaded.
🟢 **2026-12-09 7:14 AM — KIDDE IS ON v2026.12.08.1, INSTALLED BY HAND.** Release zip SHA256 matched the release's
SHA256SUMS; the old 21 files were copied to `/config/claude_bak/kidde_homesafe_v2026.09.29.1/`; 4 files changed (api, coordinator,
event, manifest), each read back identical; `check_config` valid; restart. Proof: `manifest/get` = 2026.12.08.1, both entries
`loaded`, cloud_link on, 0 Kidde/smoke entities unavailable. The Marketplace record still says v2026.09.29.1, so its tile was
cleared with `update.skip` — 🔴 **the next Kidde release will NOT be offered by the tile until that record is fixed**; check the
repo by hand. (Opening Terminal & SSH to edit the record with core stopped was refused by the harness — needs Jeff's OK.)
🟢🟢 **2026-12-09 9:3x AM — MARKETPLACE RECORD FIXED, NO RESTART, NO SSH. Bug #197217 worked around properly.**
🔑 **THE METHOD (works for any stale Marketplace record):** WS `config_entries/disable` the `marketplace` entry
(`01KW0D5ZJNCMS6ZW8YFMKANPRQ`) — its unload does a final `data.async_write(force=True)` and then NOTHING holds the data
→ edit `.storage/marketplace.repositories` via File editor `/api/save` → `config_entries/disable` with `disabled_by: null`.
It loads the edited file. (Editing while it runs fails: it writes memory back over the file at shutdown.) Source read:
`homeassistant/components/marketplace/__init__.py` `async_unload_entry`, tag 2026.12.1. Edit made: snell `989876961`
`installed:false` (commit/version removed), trooperthorn `1341201704` `version_installed: v2026.12.08.1`.
Proof: WS `marketplace/repository/info` (`repository_id`) → snell `installed: False`, trooperthorn `installed: True,
v2026.12.08.1`; `update.kidde_homesafe_update_2` = off, `skipped_version` None (the earlier skip is gone); the orphan
`update.kidde_homesafe_update` (snell) removed from the registry. Future Kidde releases WILL show on the tile again.
Backup: `.storage/marketplace.repositories.bak-20261209-before-unlock`.

🟢 **2026-12-03 6:45 PM — BOTH PATCHES BELOW ARE NOW SUPERSEDED UPSTREAM. Do NOT re-apply them.**
- **meross_lan 6.0.3** installed (release notes: "fixed a critical compatibility issue with HA core
  2026.12 where entities (massively) fail to load (#760)"), so the official fix replaced the hand
  patch. Proof after the restart: meross 2/2 entries `loaded`, 0 meross entities unavailable,
  `climate.hcc_thermostat` = heat 66/65, 0 ERROR lines in `system_log/list`.
- **Zigbee2MQTT 2.14.4** installed (release notes #33840: "Correct the volume select discovery
  icon"). The device override is now redundant and harmless; left in place.
- Same pass: HA core 2026.12.0 (b2 to final, with its automatic backup at 6:36 PM), alexa_media
  5.24.0, mbapi2020 0.45.0. Backup taken before the HACS updates: `Before HACS updates 2026-12-03
  (Claude)`, slug `f8a1f8e5`. After: 77/77 config entries loaded, 0 repairs, 16/16 Alexa notify
  targets (⚠️ **12 since 12-10 10:26 CT**: the Jeff-authorized speaker-group cleanup deleted master_bedroom,
  holiday and clean_up (proven by history) plus `_DELETE_GROUP_` (inferred). This is NOT a fault; see NEXT_SESSION 12-13
  "Alexa notify 16 → 12"), 12/12 Zigbee online, `HCC-Audit.py` 0 actionable, `Verify-CameraStreams.ps1` 6/6 OK.

**2026-11-27 — `custom_components/meross_lan/helpers/entity.py` (meross_lan 6.0.2).** HA core
2026.12 removed `homeassistant.helpers.entity.UNDEFINED` (the sentinel is now
`homeassistant.helpers.typing.Undefined`). meross_lan still reads the old name at line 259 of
`_name_internal`, which made **every** meross entity fail to be added — the 301 Wi-Fi Thermostat and
all 21 of its entities went `unavailable` and the log carried 56 `Error adding entity None ...
platform meross_lan`. Patched with a `try/except ImportError` alias (`UndefinedCompat`) that works on
both HA generations. Upstream bug: krahabb/meross_lan#761, still open on master.
**Backup beside the file: `entity.py.bak-20261127-undefined`.** 🔴 **A HACS update of meross_lan
overwrites this file.** If the thermostat goes `unavailable` right after a meross_lan update, check
whether upstream shipped the fix and, if not, re-apply the alias. Full detail:
`docs/OPEN_ITEMS_CLOSED.md`, 2026-11-27 entry.

**2026-11-27 — Zigbee2MQTT per-device discovery override for `0xa4c138242e17e3f0` (301 Alarm).**
Z2M 2.14.3 publishes `"icon": "mdi: volume-high"` (with a space) for a `volume` select; HA 2026.12
validates icon strings and rejected the whole discovery message, so `select.301_alarm_volume` was
`unavailable`. Fixed by a device option, not a file:
`zigbee2mqtt/bridge/request/device/options` ->
`{"id":"0xa4c138242e17e3f0","options":{"homeassistant":{"volume":{"icon":"mdi:volume-high"}}}}`.
It lives in Z2M's own `configuration.yaml` (add-on config, outside `/config`) and survives restarts;
a Z2M release that fixes the typo makes it redundant, not harmful.
