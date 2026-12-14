# ✅ HCC — THE TODO LIST. **TEN SLOTS, AND NOTHING OF JEFF'S ON IT.**

🔴🔴 **JEFF'S RULE, 2026-11-16 10:17 AM — VERBATIM:** *"From now on agents are not
allowed to put items on the todo list unless there are less the 10 items on it! To add a item one
has to be taken off, solved, completed, finished."*

**It is a GATE, not a promise to remember:** `node scripts/todo-cap-test.js` counts the rows below
and FAILS the whole suite at eleven. To add one, finish one. **Do not raise the cap** — the cap is
the point. (`run-all-gates.js` picks it up automatically.)

**Two lists, because he asked for two:**
| list | what is on it | who moves it |
|---|---|---|
| **this file** | work that needs no hands and no password | **CLAUDE**, fastest first |
| **`docs/JEFF_HANDS.md`** | plug it in / press it / sign in / one word | **JEFF** — each one re-measured 2026-11-16 |

**Long rows are headlines. The full text is in `docs/OPEN_ITEMS_DETAIL.md`; read the row there before working it.**

**RULE: strike an item in the same commit that finishes it, naming the command or observation that
proved it.** A list that disagrees with reality makes the next session confidently wrong.

---

## 🔨 MY LIST — FASTEST FIRST. 8 of 10 slots used.

| # | What | Owner | State |
|---|---|---|---|
| 🟡 **#300** | 🎬 **LAB GO-LIVE — I OWN READINESS, END TO END.** **12-11 12:3x measured (ssh `.159`, HA):** `AutoAdminLogon=0`; `Autologon64.exe` on the Acer's OneDrive Desktop; task `HCC Studio Driver` = **Ready (enabled)** — the 11-19 "disabled on purpose / click NEXT on the Kiyo updater" note is obsolete (Kiyo fw 1.5.0.1 done 11-19); OBS running (1 `obs64`), studio heartbeat 18:30Z, `bench_meter_status` = `ok`; board `sensor.hcc_studio_lab_ready` = **11 of 15, 0 FAIL, 4 WAIT** (checked 12:19) — the 4 are all hands: Kiyo on a USB 2 link `ACPI(HS01)`, bench light 16 %, microscope not arrived, no ESP32 plugged in. **12-14 13:40 re-measured:** `AutoAdminLogon` still `0` (ssh `.159` `reg query`), board `sensor.hcc_studio_lab_ready` = `11 of 15` (HA, updated 19:34Z) — still waiting on the click. ▶ **Next:** Jeff clicks Enable in Autologon64 → CLAUDE announces one reboot and proves `AutoAdminLogon=1`, OBS + `hcc_studio_*` live, and Homebox answering before anyone signs in (#307). Not provable over SSH: `/voice` (JEFF_HANDS #282/#295). *(history: OPEN_ITEMS_DETAIL.md #300 + §12-11 trim)* | **CLAUDE** (Jeff: the Enable click) | 🟡 **waits on one click** |
| 🟠 **#302** | 🚨 **PANIC WEBHOOK — CODE WRITTEN, THE DEPLOY IS HIS.** The live v2 registration is POST-only; ⚠️ v1 and v2 share one `webhook_id` — never re-enable v1 (it can steal the hook from v2). The id is public in `index.html` by construction; the fix moves it server-side. **12-11 12:3x measured:** local branch `panic-env-var-302` @ `4c68efd`, **not pushed** (`git branch -v`); `automation.hcc_panic_button_v2_actually_reaches_people` = `on`, `last_triggered` None; v1 `off`. `panic-endpoint-test.js` 11/11 on that branch. ▶ **Next (Jeff, daylight, home):** rotate the id in Cloudflare + HA together, then merge — order and proofs in `docs/beehive/PANIC_302_DEPLOY.md` on that branch. *(history: OPEN_ITEMS_DETAIL.md #302 + §12-11 trim)* | **JEFF** (deploy) | 🟢 **code ready, unpushed** |
| 🟡 **#273** | 🚜 **MOWER FIRMWARE 1.5.0 — BUILT AND COMMANDABLE, WAITS ON A RUNNING MOWER.** Fixes the per-start hour under-count. **12-11 12:3x measured:** `merged.bin` + parts present in `HCC-secrets\mower-fw-1.5.0-2026-11-15\out2\` (secrets inside, never in the repo); server OTA path is LAN-only (`mower-hours-test.mjs` 182/182, in today's gate run). ▶ **Next, after #306 runs:** serve the `.bin` on the LAN, queue `do:'ota'` (needs the family password — the maintenance token was retired 10-15), prove the version in the next sync. QEMU boot test = optional and **needs Jeff's OK** (refused twice by the classifier 12-10). Leftover scratch folders `fwtest` + `qemu-dl2` still present (no secrets; deletion was refused — his to remove). **12-12 14:5x, re-checked from the code + record (NOT run):** the engine is **not** needed for the OTA itself: the running **1.4.0** acts on the downlink after every successful upload, parked heartbeats included (`git show afe569d^:firmware/...ino` ~:835, radio still up), and the box is heartbeating now (#306). ⚠️ **But this hop runs on 1.4.0's `doOta()`, which is TLS-only** (`WiFiClientSecure`, ~:584). The 11-15 transport fix is in 1.5.0 only, so **the planned plain `http://` LAN URL would fail in the handshake on the first hop.** The code allows an `https://` LAN URL (`otaUrlIsLan` takes http or https; 1.4.0 `setInsecure()` accepts a self-signed cert). Never run on hardware, so that is inferred, not proven. Still needed: Jeff's OK + the family password, telling Jeff first (an OTA reboots the box), and a real mow to PROVE the under-count fix. 1.4.0's own comment: no bootloader rollback, 'every image goes on the bench over USB first'. *(history: OPEN_ITEMS_DETAIL.md #273 + §12-11 trim)* | **CLAUDE** | 🟡 **waits on #306** |
| 🔴 **#283** | 💥 **BEAST CRASH #11 (`0x7A`, 11-09) — DIAGNOSED, OBSERVING.** The dump puts the bugcheck in the memory manager (failed page-in), not `dxgmms2`; Driver Verifier (Special pool + Force IRQL) is now a confound that multiplies page-ins. RAM + BIOS out of scope (Jeff 11-04). **12-11 12:3x measured:** boot 12-02 14:34, uptime 8.92 d; System Event 41/1001/6008 since 11-10 = **0** ⇒ **32 days crash-free**; `verifier /querysettings` = Special pool + Force IRQL still armed. ▶ **Next:** at `ai.done` (#308) + Jeff's one word (JEFF_HANDS) → `verifier /reset` → reboot → prove no verified drivers → 19 clean days (plan in DETAIL §12-10). Not resetting it myself. *(history: OPEN_ITEMS_DETAIL.md #283 + §12-11 trim)* | **CLAUDE** (observing) | 🟡 **32 d clean, Verifier armed** |
| 🔴 **#306** | 🚜 **MOWER ENGINE DEAD (crankcase holed, 12-02) — REPLACEMENT RECEIVED 12-11.** Jeff 12-11 09:4x: *"I received the engine and I'm preparing it for install"*. **12-11 12:3x measured:** app banner `index.html:5050` `MOWER_OUT_OF_SERVICE` = "…replacement engine received 12-11, being prepped for install" (live); ~~mower box entities `unavailable` (box flat/unpowered — expected while down)~~. **12-12 14:5x MEASURED, corrects the struck line:** the box is BACK, heartbeating to `/api/hours` since **12-10 4:04 PM CT** (`boot_count` 48, now 49; a post about every 15 min; **13.53 V at 2:19 PM today**; `engine_running` false in all 189 rows since 12-02; hours still 7.7583). The 3 HA entities (`sensor.hcc_mower_hours/_battery/_status`) ARE still `unavailable`/`Unknown`, but **not because of the box**: they read `input_number.mower_hours`/`_battery_voltage` = 0.0, which only the webhook automation writes, and it has never fired (`last_triggered null`, fa8a7e3). The 12-10 fake-green sweep turned that 0 into `unavailable` (went so 12-11 03:05Z, five hours AFTER the box was back). They stay that way with a running mower too; the app reads `/api/hours`. 🛑 **12-12 15:2x, the 3 HA mower sensors: CONSUMERS LISTED, NOTHING CHANGED, JEFF DECIDES.** Consumers, measured: WS `search/related` on all 6 ids (3 sensors, 2 input_numbers, the sync automation) = only their own template/automation links. 0 dashboards (`map`; default = none). The text of every live automation + script was grepped. The app has 0 refs (it reads `/api/hours`). Repo: only `hcc.yaml`, the stale installers `functions/setup.js` + `beehive/install.sh`, and `fake-green-gate-test.js` §7. **The one real consumer is `HCC-Audit.py` `baselined()`** (the clock's spoken house status): it exempts hours/battery ONLY while this row says MOWER ENGINE DEAD. ⚠️ **So the day #306 closes, the clock starts reporting 2 errors that are not faults.** **Both fixes are reserved for Jeff by the record:** (a) a `platform: rest` sensor on `/api/hours` *\"needs Jeff's explicit go\"* (FINDINGS_AND_STOPS #141); (b) disabling the dead automation *\"is Jeff's call\"* (BEEHIVE_REFERENCE 12-12 13:0x). A peer's request is not his go. If (b): the 3 template sensors have **no unique_id** (registry list), so they cannot be registry-disabled. They would have to be commented out of `packages/hcc.yaml` (template reload). The input_numbers + automation CAN be registry-disabled. Recommendation: **(b)**. Nothing reads them, and (a) would show the box's last values even when it goes silent (change-driven, not a heartbeat). **Needed BEFORE #306 closes.** Swap guide: `Documents\HCC-Mower-Swap\TimeMaster-Engine-Swap-Guide.pdf` (15 pp, torque card). ▶ **Next:** Jeff installs → CLAUDE: sensor-box re-mount check + first-run hours (meter 15.5 h on 11-05), set `MOWER_OUT_OF_SERVICE = ''` (fake-green-gate-test 11a pairs it), close. Engine-options doc (12-02, annotated 12-12; fit, prices, telemetry ruled-outs, live box/battery state): `docs/mower/mower_engine_replacement_2026-12-02.md`. *(order/price/decal/forum history: OPEN_ITEMS_DETAIL.md #306 + §12-11 trim)* | **CLAUDE** (Jeff installs) | 🟢 **engine in hand** |
| 🟢 **#307** | 📦 **GARAGE INVENTORY — HOMEBOX + BIN LABELS, LIVE AND GROWING.** Homebox on the Acer, no login (`http://192.168.1.159/`). **12-11 12:3x measured:** `/api/v1/status` health:true; `/groups/statistics` = **223 items, 95 locations, $7,374.71**; tasks `HCC Homebox` + `HCC Homebox Open Door` = Running, AT STARTUP (fixed 10:15 after the 02:38 reboot outage). Next free bin = **18**. 🟢 **12-12 15:0x BACKED UP (it had NO copy anywhere: no task, no export, nothing in OneDrive or on the Beast).** Beast task **HCC Homebox Backup Pull**, daily 3:20 AM → `HCC-Backups\Homebox\<date>\`, keep 14. `windows-scripts/Sync-HomeboxBackup.ps1` + `homebox_snapshot.py`: SQLite online-backup of the live DB opened read-only (never a raw WAL copy) + the photos. ⚠️ **The photos are NOT in `Homebox\data`:** they are in `Homebox\app\.data` (299 files, 21.7 MB; storage path is relative to the working dir). Restore test every run: integrity ok, **items 223 / locations 95 / $7,374.71 = live `/groups/statistics`**, every DB-named photo present, all 299 files byte-identical to Acer-side sha256s. Red proven (1 byte appended + 1 file deleted → missing 1, mismatch 2). Task Last Result **0** (15:01:45). Not copied: `pepper.txt` (API-key secret only). **Off-site: none, it follows iCloud, signed out since 12-04, not worked around.** ▶ **Next:** prove it survives a REAL reboot at the #300 autologon reboot (read `/api/v1/status` before sign-in); add each photo the session it arrives (Bins 2, 8, 9–12 still need his photos). Rules: memory `reference_homebox_inventory_open`. *(history: OPEN_ITEMS_DETAIL.md #307 + §12-11 trim)* | **CLAUDE** (Jeff sends photos) | Ongoing |
| 🟡 **#357** | 🧭 **APP REDESIGN — JEFF'S PLAN, DECIDED 12-14 10:43.** Jeff: *"all of this stuff needs to be on Loewenhome.com so that they can be accessed everywhere and easily navigated … instead of having these platform[s] … that can cause issues"*. **Tabs 7 → 6:** 301 GUARDIAN · HMAP/INVENTORY · WEATHER · YARD · CAR · STUDIO. 🔴 **Jeff 12-14 12:40: *"the Guardian/Home tab always needs to be first"*** — HOME (later the merged 301 Guardian) is tab 1 and the landing tab; HMAP is tab 2 (hmap-tab-test enforces it). **Order:** (1) **HMap/Inventory** = the house map as its OWN working tab (not the claude.ai artifact; pinch-zoom, room jump, device search; edits saved on loewenhome.com — read the live artifact + its db and migrate FIRST, artifact kept as frozen backup) + the inventory incl. house supplies (toilet paper, groceries) with a min level per item, map rooms coloured by what is low, one button = "what to order" list, usable from anywhere (Homebox data brought into loewenhome.com, Homebox kept as backup). (2) **301 Guardian** = Home + Guardian merged; overlap list goes to Jeff first; camera grid moves as-is, no camera code touched. (3) **YARD** = Yard + Irrigation (MOWER / WATERING switch, car-picker pattern; hero photos contain Jeff — no crop). Every phase: rollback tag, full gate, screenshots 1536×864 + iPad + iPhone, proven on the served loewenhome.com. One builder at a time; jeffl-04 stays off index.html + docs/house-plan/. **12-14 12:00 PHASE 1 PROGRESS:** pinch-zoom (e4ed46d, map-nav-test 4/4) · family-only `/api/inventory` (KV `inv_v1`, inventory-api-test 21/21) · inventory on the map: rooms tint amber/red by what is low, "🛒 To order (n)", ± counts, phone header 250→67 px (8b2f8b9, inventory-map-test 14/14, proven red) · **Homebox imported LIVE: 223 items / $7,374.71 = Homebox's own totals; re-import added 0** (via the family login — `mower_ctrl_token` is RETIRED since 10-15, do not use it). Live walk 1536×864 + iPhone: 223 items, no page errors. **12-14 12:40:** HMAP/INVENTORY tab LIVE (bf28cb8 + bd9e277, hmap-tab-test, walked live TV/iPad/iPhone: 223 items, 0 errors) · map edits now save on loewenhome.com — `/api/plan` KV `plan_v1` (jeffl-04 7a20308, plan-api-test 25/25) + map wired (d29e43a, plan-edit-test 19/19, red 13 on old code); walked live logged in: "LIVE 52 reporting", Edit on, writes blocked. Rollback tag `backup/live-before-map-edits-2026-12-14`; the old artifact db held ONE edit (#79, already in plan-data.js) → backed up to `HCC-Archive\backups\house-map-claudeai-edits-2026-12-14.json`. **12-14 13:0x, house map real data (jeffl-04 f75a536, COMMITTED LOCALLY, NOT PUSHED — waits on Jeff's word on pushing during the clip job):** router census `docs/network/router_census_2026-12-14.md` → `plan-data.js`: every map MAC matched the router; #56 soundbar flagged NOT on the router (.68/4523 gone; 9927 not assumed to be it); #42 off = winterized; #82 router list wrong (.158 pings on its MAC). New `PLAN.unplaced` = the 11 router-only hosts with **NO x/y** (Jeff has not placed them), .109 guest-Wi-Fi Android = **unidentified**. ?v=20261214d re-recorded. map-nav / inventory-map / map-live / plan-edit PASS, each run alone; full gate was killed at 56 pass / 0 fail by a low-memory reap, NOT a clean run. ⚠️ `plan-app.js` does not render `unplaced` yet (needs wiring). **For Jeff (census §A):** which Echo Dot is .82 vs .161, where the .166 Echo and the .133 House Alarm plug are, whether .201 is the Beast's Vizio, what the .109 Android is, whether the soundbar (#56) is still in use. **Next:** Jeff sets "order at" levels (Homebox has no min field, so To order shows 0 until he does) · phase 2 (301 Guardian). | **CLAUDE** (builder, supervised) | 🟡 **phase 1 — tab + map + inventory + edits LIVE; HOME first** |
| 🔴 **#308** | 📷 **CAMERA AI IS OFF ON PURPOSE — TURN IT BACK ON WHEN THE VIDEO AI JOB ENDS.** Jeff 12-10 10:51: *"Turn off CodeProject while this is running so it can have all the resources"*. 🛑 Do NOT start it (a session did 12-10 14:34–14:41; caught). While off, the AI heartbeat alarm + spoken status report it — expected. **12-11 12:3x measured:** service `Stopped`, 0 CodeProject processes; job log `ai-progress.log` = **12 of 50 pieces** (last 12:30:44, ~7,700 s/piece ⇒ `ai.done` roughly 12-14/15 — estimate); `ai.done` absent. ⚠️ **12-14 10:52 measured: the job had DIED SILENTLY** — last piece 12-12 09:15 (22 of 50), `tmp_ai_022.mkv` last written 12-12 10:07, no video2x process, GPU 0 %; no reboot (boot 12-02), cause not identified (likely the app's process tree ending with a session). Restarted 10:53 via `Win32_Process.Create` (outside the app's tree); video2x running again at piece 022. **New estimate: 28 pieces × ~2 h 7 m ⇒ `ai.done` ≈ 12-16 ~22:00 CT.** ▶ **Next:** at `ai.done` Jeff runs `Start-Service 'CodeProject.AI Server'` (admin) → CLAUDE proves a detection POST to `127.0.0.1:32168/v1/vision/detection` (non-camera image) and strikes this row. *(history: OPEN_ITEMS_DETAIL.md §12-11 trim)* | **JEFF** (admin) / CLAUDE (proof) | 🔴 **OFF on purpose — 12 of 50** |

🟢 **12-12 13:1x RE-MEASURED, all 7 rows unchanged:** `AutoAdminLogon`=0 (ssh `.159`); `panic-env-var-302` @ 4c68efd, not on origin; box fw 1.4.0 (`/api/hours`, lastSync 13:04 CT); engine banner `index.html:5050` unchanged; Homebox 223 / 95 / $7,374.71; CodeProject **Stopped**, video job 22 of 50, no `ai.done`; last bugcheck 11-09, Verifier armed. Today's new Jeff-lane rows (iCloud, Angela phone, leak battery, GLE) are in JEFF_HANDS, ordered in `NEXT_SESSION.md` 12-12.

**2 slots free (#357 added 12-14 10:4x, Jeff's app plan). #308 strikes itself the day the camera AI is proven back on.**

---

## 🔵 WAITING ON JEFF — **RE-VERIFIED 2026-12-11 12:3x.**

➜ **The whole list, with the one thing each needs: `docs/JEFF_HANDS.md`** — re-measured and trimmed 12-11 12:3x (ssh `.159`, HA `/api/states`, `Get-Disk`, iCloud `.Trash`). Grouped by where he is standing, shortest first.

🔴 **RULE: a row goes in his lane only if (a) a command run THIS DAY shows it is still open, and (b) nothing but his hands or his word can move it.** Otherwise it is mine, or it is closed. Origin, Jeff 2026-10-20: *"It has become a list of I'm too fucking lazy to do something so I put them on Jeff's list — most of those things have already been done or are not even relevant anymore."*

🟢 **12-11 12:3x — no longer his:** `.170` garage-fan socket answers (ping 2/2 from the Acer), `.183` MINI-D opener available in HA (`off`), `sensor.backyard_temperature` = 48 at 18:25Z (`.195` console up). The 11-29 / 12-10 notes about them are history → `OPEN_ITEMS_DETAIL.md` §12-11 trim.

---

### 🛑 STOP SIGNS — things that LOOK like faults and are not (re-checked 2026-11-16)

- 🟢 **SMOKE + CO EXIST IN HA. DO NOT BUY THE KIDDE SM120X RELAY.** An older block here said
  *"no smoke or CO sensor in Home Assistant"* for 27 days; it was true on 09-18 and became false on
  **10-19**. Measured today: `binary_sensor.smoke_and_co2_online` = **`on`**, last change
  **2026-11-16T14:27:08Z**, with `_smoke_alarm` / `_co_alarm` / `_hardwire_smoke_alarm` all present
  and the siren automations `on`. → `OPEN_ITEMS_CLOSED.md` #240/#243.
- 🔴 **DO NOT "FIX" THE PANIC BUTTON BACK**, and do not re-pitch the alarm subsystem as "not
  built". Measured 11-15: `automation.hcc_panic_button` = **`off`** and
  `hcc_panic_button_v2_actually_reaches_people` = **`on`** — correct since 10-13 — and
  `automation.hcc_house_alarm_siren` = `on` with `last_triggered` 2026-10-20T12:41:49Z, so the siren
  has really fired. **Re-arming v1 arms the one that reaches nobody.** Jeff 09-28: *"I didn't tell
  you to build the alarm yet"* — that subsystem is **his goal, not a chore he owes.**
- ⏸️ **MAILBOX — PARKED BY JEFF (#262, #196). DO NOT TOUCH THE DEVICE AND DO NOT RAISE IT.**
  `binary_sensor.mailbox_contact` no longer exists in HA at all (removed 09-24). The orphan
  signature it taught is worth keeping: **an orphan goes silent on BOTH the value and its LQI in the
  same minute**, and **a Z2M restart will NOT fix an orphan** — it only blinds the house for a
  minute. `doors-entity-test.js` re-arms its checks if it is ever re-paired.
- ⚠️ **Nine unrelated sensors all stale at *exactly* the same age is an HA RESTART flooring
  `last_updated`** — not nine simultaneous failures. Use `last_triggered` or Z2M availability.
  (The original case read 67.9 h across nine devices.)
- 🔴 **BLINK PIN-STORM TRIPWIRE (#191, deferred by Jeff 09-18: *"You got to much other stuff to
  finish leave it for now"*).** If another Blink verification text arrives, **this is why**: a reload
  while the entry sits in `setup_error` is a fresh login, and every login is a new PIN.
  `hcc_blink_needs_re_auth_alert` works (it fired correctly at 22:05). The fix — proving the two
  condition blocks against a broken entry — is inside the camera freeze, so it waits for his word.
  Prior occurrences 07-20, 08-19, 09-18. *(full: OPEN_ITEMS_DETAIL.md #191)*

---

## ⛔ FROZEN FOR THIS SESSION

Enforced by `windows-scripts/hooks/Hook-RequireRead.ps1`, listed in `.claude\session-freeze.txt` —
the gate blocks these, so it is not a matter of remembering.

- **Cameras** — Jeff, 2026-09-16: *"We said no cameras tonight."* Also `#181`'s remaining half.
- **Genealogy** — *"Genealogy is not the main priority here, the project is!"* → `docs/genealogy/OPEN_GENEALOGY.md`

---

## 📚 WHERE EVERYTHING ELSE WENT

| what | where |
|---|---|
| **His hands / his word — every row, with today's measurement** | `docs/JEFF_HANDS.md` |
| **Finished work** (651+ rows) and **everything retired in the 11-16 triage, with the reason** | `docs/OPEN_ITEMS_CLOSED.md` |
| **The full text of every row above** | `docs/OPEN_ITEMS_DETAIL.md` |
| **Findings, lessons, stop signs, constraints** (incl. Angela's work computers — read before touching them) | `docs/FINDINGS_AND_STOPS.md` |
| Genealogy (frozen subsystem) | `docs/genealogy/OPEN_GENEALOGY.md` |
| Live bid board | `docs/hvac/BID_TRACKER.md` |

⚠️ **NOT an item here, on purpose:** `backyard` (4 entities) is inside the camera freeze and Jeff
confirmed 2026-10-20 7:26 PM *"The camera are all fine on the blink app"* — HA-side reporting only.
One written fix is **deliberately unapplied**: a `SELF_HEALING` key in `HCC-Audit.py` that never
matches its real logger name, for an integration inside the frozen subsystem — the freeze hook
correctly refused it. **Needs Jeff's explicit OK and nothing else.**
