# 🖐️ JEFF'S HANDS — THE ONLY LIST THAT IS HIS

**Why this file exists, Jeff 2026-11-16 10:17 AM:** *"if it's something I have a to like plug
something in put the on a Jeff hands list."* Everything else came off his lane and onto mine
(`docs/OPEN_ITEMS.md`).

🔴 **THE RULE FOR PUTTING ANYTHING HERE:** (a) a command run **that day** shows it is still
open, and (b) **nothing but his hands or his word can move it.** If I can do it over SSH, with an
API, or by writing code — it is not his, and it does not belong in this file.

**Every row was re-measured 2026-12-22, 4:48–5:00 PM CT, and names its command and reading,** Finished rows and all older history are word for word in `OPEN_ITEMS_DETAIL.md` under "12-22 JEFF_HANDS trim". Where a row says "then CLAUDE", the moment he does his part, the rest is mine — he does not have to come back and ask.

**12-23, the quick ones, one word each:**
1. #283: **reset**, or **leave it armed**. "Reset" means one reboot of the Beast.
2. #109: the app counts $51.54 of irrigation sewer waste for a month when no water ran. **May CLAUDE lift the hold and fix that number?**
3. OneDrive: **yes** or **no** to the morning copy (its row is below).

**His queue, in order: life-safety, then data loss, then the rest:**

| # | row | why here |
|---|---|---|
| 0 | kitchen sink leak sensor, new batteries | the cell put in on 12-20 is already at 30 %; when it dies that sensor is blind |
| 1 | #329 + #359, the two listen tests | nobody has heard the living-room Dot speak the smoke/CO alarm, or the clock speak a leak |
| 2 | iCloud | off-site HA backups stuck at 12-04 |
| 3 | OneDrive off-site + "remove" | the only working off-site route; a live WiFi password sits in OneDrive |
| 4 | Second-disk copy | keys + transcripts on one disk |
| 5 | #234 `.Trash` purge | permanent delete, his call |
| 6 | weather station outside: free the wind cups | it reads 0 mph in any wind until they turn again |
| 7+ | the rest, by where he stands (below) | convenience, no safety or data at stake |

---

## ⚡ THE ONES THAT ARE COSTING HIM SOMETHING RIGHT NOW

| # | 30 seconds of his hands | measured | what it buys back |
|---|---|---|---|
| **Wind cups** | **On the weather station outside: spin the three wind cups by hand. If they drag, clean the dirt, web or ice off the axle; then watch the arrow turn freely too.** $0. | 12-23 11:31 PM (HA history against the four nearest airports, every hour since October 1): under 1.5 mph since about 5 AM with 10 to 22 mph around us, gusts to 39. The same on Nov 27-29 and Dec 4-7, each time it freed itself; from the same directions it reads 6 to 14 mph on a good day. The arrow kept moving. Temperature, rain, humidity and pressure are fine. Read from the numbers only, the unit itself is unchecked. | The wind and gust numbers, and a burn card that can say "calm" again. Until then the app says "Stuck" (`hcc-v184`). |
| **#358 sink** | **Put fresh, unused batteries in the KITCHEN SINK leak sensor (number 32 on the house plan).** Read the size off the old ones: the 08-17 install note says this batch takes AAA, and no maker page states it. | 12-23 11:02 AM (HA history): 80 after the 12-20 change, 75, 80, 75, then **50 at 1:06 AM and 30 at 10:04 AM**. The guest bath's new cell read 100 right after its change and is still 90, so the sink's was probably not a full one, or it sits badly in the holder. The sensor itself still reports, every 3 hours; the refrigerator leak sensor in the same kitchen reads 80. HA's own low-battery alert went out at 10:04 AM. | The leak alarm keeps working at the sink. The app's "battery dying" line clears when CLAUDE resets the low-reading window after the change. |
| **iCloud** | **On the Beast: open iCloud for Windows and sign in (Apple password + the code on your phone).** | Signed out since 12-16 2:49 AM (audit, 12-22 6:0x PM). ✅ **The house backup no longer depends on this:** since 12-22 the daily backup also goes to the Home Assistant cloud, first copy there 5:58 PM. | The photos, the project archive and this PC's copy of the backups upload again. |
| **OneDrive off-site** | **Say "yes" or "no": copy the HCC scripts, the master record, the Homebox backups and the mower swap guide to OneDrive every morning?** Separately, say **"remove"** and CLAUDE deletes the old password copies already sitting there. | 12-22 5:1x PM: no such job exists; OneDrive wrote its log at 4:50 PM; the 2 `secrets.h` copies are still there. About 1.2 GB. Passwords, house backups and session transcripts would stay home. | The project survives losing the Beast. Also in OneDrive (12-12): an old browser profile and a 2021 "Passwords" Word file. |
| **Second-disk copy** | **Decide it in the CLAUDE session on the Beast: allow the nightly copy to the Beast's second disk to take the keys folder and the Claude session history.** | The change is written and waiting (`HCC-Scripts\second-disk-locked.patch`). Claude Code's own permission check refused it twice on 12-22, at 4:55 PM ("Sensitive Information Leakage") and 5:56 PM ("Undermining Oversight"). It was not worked around. Nothing was copied and `D:\HCC-Mirror-Locked` does not exist. Keys 769 MB, history 787 MB, 726 GB free. | A dead C: drive would not take the keys and the history. Same PC, so it does not cover fire or theft. |
| **#306** | **Take the engine to Dickens in Hendersonville once they are open after the holidays.** Bring the engine, the printed sheet and the 48-second video. | 12-22: Arlington confirmed by email that Dickens expects it and that it goes through the Briggs warranty; thank-you reply sent 6:38 PM. The sheet, with the address and what to ask before leaving, is `Documents\HCC-Mower-Swap\Dealer-Service-Sheet.pdf` on the Beast. | A replacement engine under warranty, and the mower back before spring. |
| **#300** | **Autologon: on the Acer, open `Autologon64` on the Desktop, type your password, click Enable.** | 12-22: not measurable today, Acer offline (ping `.159` = host unreachable, ssh timeout, 16:48). Last reading 12-12: `AutoAdminLogon` = 0. | After any reboot the studio + Homebox come up with nobody at the keyboard. Then CLAUDE announces one reboot and proves it. |
| **#329** | **(1) Sound test: HA → Developer tools → Actions → `notify.alexa_media_living_room_echo_dot`, message "test", data `type: announce`. (2) Alexa phone app: rename 90F0 → Garage Echo, G6G1 → Bedroom Echo Dot, GRA22 → its room.** | 12-22 (HA config API + `/api/states`): smoke/CO and panic both call the living-room Dot; no sound test on record. Names still `All devices…`. | You know that Dot speaks in a fire, and no Echo is called "All devices". Ticking all 4 in Everywhere is optional. |

---

## 🔧 WHILE HE IS IN THE GARAGE / AT THE BENCH

| # | the one thing | measured | then CLAUDE |
|---|---|---|---|
| **#300 / #299(d)** | **Aim the Kiyo down at the bench.** | 12-22: not measurable today, Acer offline (ping `.159` = host unreachable, ssh timeout, 16:48). Last board reading 12-21 14:05 (`sensor.hcc_studio_lab_ready` history): row 6b WAIT, light 35 %, 12 of 15 pass. | Re-measure, then size the light grid against a real number. 🛑 Do NOT hang the scope off a long boom: it rings at 300X. |
| **#300** | **Swap the Kiyo Pro's USB cable for a USB 3 one. May already be done: do nothing until CLAUDE re-checks.** | 12-22: not measurable today, Acer offline (ping `.159` = host unreachable, ssh timeout, 16:48). Board history: row 6 was WAIT (`ACPI(HS01)`, USB 2 speed) until 12-16 14:49, then off the waiting and failing lists from 12-17 08:24 to the last reading 12-21 14:05. No note says why. | Run `Test-LabGoLive.ps1` when the Acer is back; if row 6 passes, strike this row. Not an outage: 1080p30 works. |
| **#288** | **Plug a mic into the Lenovo's pink jack, then run `hcc-mic-on`.** ❓ Also needs a YES: cleaning 6 dead `[StreamOutputs]` plugins changes how his speaker sounds. | 12-22 16:49 (ssh Lenovo, `pactl list sources`): pink jack `analog-input-mic` = not available; active port is still `analog-input-internal-mic`. | Re-run the `volumedetect` differential on real signal. 🔴 I will not say it sounds good until a mic is in. |
| **#282** | **3 plugs + one DMM reading, then at the Acer's own keyboard: `Studio-Voice-Check.ps1`, then `claude` → `/voice`.** | 12-22: not measurable today, Acer offline (ping `.159` = host unreachable, ssh timeout, 16:48). Even online, the binary hides `/voice` over SSH, so only his keyboard can show it. Mic level settled at 55 % (11-12). | Nothing until he has looked. |
| **#295** | **Same trip as #282: does `/voice` appear at all?** | 12-22: not measurable today, Acer offline (ping `.159` = host unreachable, ssh timeout, 16:48). It is also gated by a server-side account flag (`allow_voice_mode`) that nothing local can turn on. | If it is off, the fallback is the claude.ai tab in Edge, already installed and permitted. Do NOT debug the Acer for this. |
| **#307 labels** | **Load label paper (5160 size) and print `Sheet-2026-12-19-1021.pdf` and `Sheet-2026-12-19-1022.pdf`** from `Documents\HCC-Garage-Labels` on the Beast. | 12-23: both files are there; 49 labels, every code checked against its bin on 12-19. | Nothing, they are ready to stick on. |
| **#307 Bin 11** | **Open the PPE tote (Bin 11) and send one photo of the inside.** | 12-23, database copy: Bin 11 has 0 items. | Enter every item with its own photo and tags. |
| **#207** | **Plug in the 500 GB DEKYDA USB drive** (if he still wants a use for it). | 12-22 16:48 (Beast `Get-Disk`): ST2000DM006 1863 GB + ADATA SU650 224 GB, nothing else. | I size it and propose the use, $0. |

---

## 💬 ONE WORD FROM HIM — NO HANDS AT ALL

| # | the question | why it is his and not mine |
|---|---|---|
| **map** | **One question left: which room is the Echo Dot GRA22 in?** | 12-22 (`git show 818568e`, `plan-data.js`): he answered the rest 12-15. The full-size Echo is in the lab/workshop (#97), the House Alarm plug is in the hallway (#98), Dot G6G1 is in the master bedroom (#55). The exact spots of #97 and #98 are provisional. He did not hear GRA22 in the 12-15 tone test (volume was likely low). Telling `.82` from `.161` needs one Dot unplugged for a minute. |
| **#283** | **Driver Verifier: say "reset" (one admin prompt: `verifier /reset`, then a reboot), or "leave it armed".** | 12-22 (`verifier /querysettings`): flags `0x001209bb` still armed. 0 crash events (System 41/1001/6008) since 11-10, 43 days since the last crash. The clip job it waited on (#308) closed 12-17, so nothing blocks the reboot now. He armed it on purpose 11-04, and a reboot takes the house AI down until it is back up. Then CLAUDE proves the reset and watches 19 clean days (plan: OPEN_ITEMS_DETAIL §12-10). |
| **#234** | **Purge the old HA backups sitting in iCloud `.Trash`?** | 12-22 (folder listing): 173 files, 31.58 GB; 46 are complete HA backups = 29.14 GB, dated 10-18 to 12-04. `$PurgeTrashCopies` is still `$false` (`Sync-HABackup.ps1` line 25). The leak that filled it is fixed. A yes **permanently deletes completed backups older than 14 days and cannot be undone**. Do the iCloud row first. |
| **#275** | **Auto re-arm Blink after a mow: yes or no?** | 12-22: not measurable, it sits inside the camera freeze, so nothing was read. No answer from him in the master record since 12-12. It once sat disarmed for two weeks (10-22 → 11-05) after a mow. The audit now names a disarm after 2 h. **The camera stack is his call, always.** |
| **#296** | **Say "go" for one real popup on his TV, in daylight.** | 12-22 (TCP connect): `.215:7979` OPEN, ping 3–4 ms, so the receiver is up and no hands are needed. Only a real popup on the TV proves the feature, and that is inside the camera freeze. |
| **#300b** | **Should the thermostat match the MASTER BEDROOM or the LIVING ROOM?** | 12-22 (HA `/api/states`): the calibration automation is on, last ran 16:00 CT; no answer from him in the master record since 12-12. The weather station it follows is in the master bedroom, so it calibrates to the bedroom. Matching the living room needs a sensor IN the living room, not a change to the automation. **Nothing is broken either way.** |
| **#359 leak alarm** | **One listen test together: CLAUDE plays the leak alarm on the clock, you say if you hear it.** And one yes/no answer: should the Echos speak them? | 12-22: the sound leaves the PC (output meter 0.224 at the 5 PM strike), but nothing here can hear the room. On 12-18 you heard only a small beep. The alarm now repeats every 5 min until dry or silenced. ✅ Since 12-22 5:55 PM the leak push goes to your phone and Angela's (config read back; not fired, no test sent to Angela). |
| **#357 app** | **Four small answers, any time:** "order at" levels for supplies; what `.201`, `.109` and `.119` (a Dell PC) are; whether the A/C card stays. | 12-22: all three phases are live; the "To order" list stays empty until items have a level. |
| **#359 drive time** | **Yes or no: may Home Assistant ask Waze for your drive time home?** It would send your location to Waze. | HA has no drive-time source today; it reads only straight-line distance. |
| **#233** | **Gmail → Drafts → the reply to Candy → Send.** It asks for a corrected invoice 6263: static 0.452 (it says .42) plus the CFM figure. And say "delete" or "keep" for the retired A/C relay's automations. | 12-22 (Gmail search): nothing newer from Candy than 10-26, so the draft is written and NOT sent. HA `/api/states`: both relay automations are off and `switch.ac_relay` is gone, so they can do nothing. The relay is a convenience, never a control path: **THERMOSTAT MODE IS JEFF'S.** |

---

## 🔑 ONE SIGN-IN — I MAY NOT TYPE A PASSWORD, EVER

| # | the one sign-in | what unblocks the moment it lands |
|---|---|---|
| **Acer Bitwarden** | **At the Acer, vault unlocked: Settings → under the PIN, uncheck "Lock with master password on restart", and tick "Allow browser integration".** | 12-22: not measurable today, Acer offline (ping `.159` = host unreachable, ssh timeout, 16:48). Last reading 12-12: `%APPDATA%\Bitwarden\browsers\edge.json` absent = browser integration off. An unlock cannot travel between machines, so a PIN per machine is the real version of his ask (`ACCESS_MAP.md` §7b #1). |
| **#285** | **One Sling sign-in on the garage Lenovo** (the icon opens Edge). | 12-22 (ssh Lenovo): `Sling TV.desktop` still runs `microsoft-edge … --app=https://watch.sling.com`, so my half holds. Whether he is signed in is not measurable from here. The old fault was snap Firefox, which cannot play protected video. Different machine and error from #281: do not merge them. |
| **#208** | **App login + a touch/sound test on the kitchen panel.** | 12-22: not measurable, KitchenPC offline since 12-22 07:51 (`binary_sensor.hcc_machines_kitchenpc_online` off; ping and ssh `.192` fail). My half was proven earlier: the app's own ✕ closes the Edge kiosk window. ⚠️ Sound is deliberately NOT self-tested: that plays audio in his kitchen unannounced. |
| **#259** | **The kitchen logins (app, Sling, Bitwarden) when he is at the panel.** | 12-22: not measurable, KitchenPC offline (same reading as #208). The touch fault itself is **mine** and already on my list. |
| **#255** | **One look at PayPal → Activity** for the ShopJimmy leg (Pay in 4, code `HRD74AXL`). | 12-22: not measurable, PayPal needs his sign-in. All four eBay returns are refunded (read 11-15); $28.29 was not recovered, and eBay does not itemise $4.82 of it, **so do not quote a reason for it**. Then CLAUDE: the replacement-TV price recheck is already on my list. |

---

## 🏗️ HIS BUILDS — his pace, nothing owed back to me

| # | what | my half, already delivered |
|---|---|---|
| **#206** | **Recess the KitchenPC flush into the wall** (one stud cut, header/footer above the switch box, rear exhaust into the laundry). 12-22: not measurable, a wall build. | Frame: inner opening 22″ W × 14½″ H, outer 25″ × 19½″. **Cuts: 1×3 × 25″ (2), 1×2 × 14½″ (2), butt joints, no miters.** $0 if there is 79″ of scrap 1×3. ⚠️ His call: the 1½″ sides cover only ¾″ of cut drywall, not 1″. Rip them 1¾″, or hold the opening to ⅛″ clearance (→ ⅞″). |
| **#289** | **Print the family runbook and put paper in the safe.** 12-22: the Beast's last logged print job was 12-03, before this version existed (`Get-WinEvent` 307). Another PC may have printed it. | Ready: `docs/projects/FAMILY_RUNBOOK_PRINT.html`, all 119 runbook lines present, 0 missing. Also his call: the 2 stale duplicate copies, both still there. 🔴🔴 **No "say these words" phrase will ever be planted**: a sentence in a file is forgeable; the paper envelope in the safe is not. |
| **#301** | **One 30-second AirTV rescan, looking for NBC / `4.10`.** 12-22: not measurable, it is at his TV. | His antenna has no VHF-high element and WSMV's NBC is VHF 10, so it had no margin. The same NBC is also on UHF as `4.10`, which his antenna does cover. $0, **scan first**. Only if `4.10` is absent: move the protector to the amp OUTPUT and rescan, bypass the amp, check the F-81 barrel, then the gain knob. |
| **#121 / #122** | **Zone-4 valve before SPRING opening.** 12-22 (HA `/api/states`): `automation.hcc_spring_valve_reminder` = on, never fired yet; it is set for Apr 1, 9 AM. Winterized 12-09. | Part: Orbit **57280** (casting `57280-52`), the standard valve in Orbit pre-assembled manifolds; the lid is cracked, confirmed by photo. ⚠️ **Do NOT energise zone 4 until it is repaired.** |
