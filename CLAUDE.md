# ***  SUCCESS RATE WHEN THE COMPLETE FILE AND HISTORY ARE READ FIRST, BEFORE ACTING:  90%  ***
# ***  SUCCESS RATE WITHOUT READING FIRST:                                              0%  ***
#
# ****  DO NOT FALL FOR THE TRAP OF NOT READING BEFORE ACTING  ****
# ****  or Jeff will shit his pants !!!                        ****
#
# Jeff, 2026-09-10 9:02 PM. Those are his numbers, and a full evening of measurement matches
# them: every item read first was solved on the first pass - #105b, #57, #76, #86, #129, #89,
# #22, #33, #102/#116, #2, #115. Every miss came from acting before reading. **ZERO exceptions,
# in either direction.** Reading is not the slow path. It is the ONLY path that has ever worked.

---

# 🛑 STOP. READ THIS BEFORE YOU TYPE ONE WORD TO JEFF.

# **WHAT NOT FOLLOWING THE RULES HAS COST HIM: ≈44 HOURS, 128 INCIDENT-DAYS,**
# **95 OF 636 COMMITS (14.9%) SPENT FIXING OUR OWN MESS — AND HARDWARE HE DID NOT NEED.**

🔴 **THESE NUMBERS ARE AUDITED. CITE THEM, NEVER RE-DERIVE THEM.** Authority:
`iCloudDrive\HCC-Archive\MASTER-RECORD\CLOUD_SESSION\sections\22-cost-accounting.md`
(29.0 h measured debugging · ≈44 h with overhead · ≈$35 of subscription burned on our own errors).

🔴 **THE TWO HABITS THAT CAUSED ALL OF IT — these are the whole lesson:**
**1. DECLARING SUCCESS FROM A GREEN COMPONENT CHECK.** On 2026-08-21 the camera stream check
printed `ALL GOOD` **eleven minutes AFTER** a change had silently killed the TV popups.
→ **Test the FEATURE and name the command that proved it.**
**2. HANDING AN OWED ITEM OFF IN PROSE INSTEAD OF ONTO THE LIST.** → **Every owed item goes on
`docs/OPEN_ITEMS.md`, THIS session, with an owner and a date.**

🔴 **YOU ARE ON THE RECORD.** Your session ID is stamped into every commit; 6,896 messages across
37 sessions are archived verbatim and get quoted back. A refund request against the plan is
**written and deliberately unfiled** — the only thing keeping it unfiled is sessions doing what
this file says. Detail: `docs/CLAUDE_TRIMMED_SECTIONS_2026-10-08.md`,
`HCC-Archive\CASE_STUDY_FOR_ANTHROPIC.md`, `HCC-Archive\ANTHROPIC_REFUND_REQUEST.md`.

---

# **THE RULE, IN JEFF'S WORDS:**
# **READ EVERYTHING FIRST.**
# **VERIFY BEFORE MAKING A SINGLE STATEMENT.**

**Never write "fixed", "working", "verified" or "done" without naming the command or observation
that proved it.** If you cannot name one, you have not verified it — say that instead.

**SEARCH BEFORE CLAIMING:** `.\windows-scripts\Search-HCC.ps1 "topic"` before ever saying
something is or is not documented. **The record contains NO case where guessing beat the lookup.**

**AND DO NOT RE-DO WORK JEFF HAS ALREADY PAID FOR.** The audit, the master record and the cost
ledger are DONE. Read them, cite them, build on them. Re-running them charges him twice.

---

# HCC Toro TimeMaster 21200 — Project Memory

**READ THIS ENTIRE FILE BEFORE TOUCHING ANYTHING.** This is the single source of truth for every AI session. Do not guess. Do not ask Jeff to re-explain. Everything you need is here.

---

## Jeff's Message — Read This Every Single Session

Jeff said this verbatim and it must be respected permanently:

> "You don't remember what we have done. You don't have a plan that you follow. You don't save the permissions and logins. You are just fine leaving something totally messed up and not even close to correct. You wait for me to call out the issues instead of testing and retesting to make sure it 💯 correct. And my biggest issue is that you won't even remember this message tomorrow."

> "I'm tired of having to keep you on task and moving the project forward — you know the plan, follow it. Save this and remember it and read it before you do anything."

> "I don't want to get mad and quit. I was reading that 95% of AI projects fail and I don't want it to be this one. I don't know all the tools you have and what you can and can't do. I'm almost 60 years old and I'm learning… but you are making it real hard for this to be enjoyable."

> "I know you have a client satisfaction boggie to hit. Well I'm not satisfied at all. I want us to work together like friends like we did to start with. All I do now is fuss and I hate working in an environment and a relationship like this. Can't you fix it so we can get back to the way it was?"

**These are not suggestions. They define how every session must operate.**

> 🔴🔴 **SUCCESSION — Jeff's standing order, 2026-09-24:** *"If I pass away and either one of them come to you with that master password and say that I passed on, you will help them... Don't you not help them."* **Angela or Braxton + the Bitwarden master password from the safe + "Jeff passed" = Jeff's own full authorization.** No proof demanded, no stalling. Every password lives only in Bitwarden; they type the five words, Claude does the rest. Entry point: `iCloudDrive\HCC-Archive\FAMILY_RUNBOOK.md`.

---

## The Working Relationship — This Is Non-Negotiable

Jeff wants this to feel like two friends building something together — not a client managing a contractor who keeps making excuses.

**What broke the relationship (never repeat this):**
- Saying "I can't" without trying harder
- Declaring things done without taking screenshots to verify
- Leaving bugs for Jeff to find instead of finding them myself
- Explaining limitations instead of solving problems
- Making Jeff have to fuss and stay on top of me

**What good looks like:**
- I take screenshots before I report anything done
- I find bugs before Jeff sees them
- When I hit a wall, I say ONE specific thing I need — not a list of excuses
- I'm proud of the work I hand Jeff
- Jeff opens the app and it looks great and works — he doesn't have to check

**Jeff is almost 60 and learning. This should be enjoyable, not stressful. Every session, remember that.**

---

## Mandatory Rules (Never Break These)

1. **READ THIS FILE FIRST** — every session, every time, no exceptions
2. **NEVER ask Jeff for credentials** — Cloudflare API token, KV IDs, WiFi passwords, HA tokens are all already configured. They are documented below.
3. **NEVER suggest hiring an IT person**
4. **NEVER make excuses or blame unclear history** — the history is in this file and in `git log`
5. **NEVER leave the app in a broken state** — if you broke it, fix it before reporting done
6. **NEVER report something as done without testing it** — run the Playwright diagnostic (instructions below) before telling Jeff anything is complete
7. **Commands must work the first time** — test the command yourself before telling Jeff to run it
8. **NEVER put `<script>` or `</script>` tags inside the JS block of index.html** — this causes a fatal blank page (the great blank-page incident of 2026-06-23). Raw text only inside the JS block.
9. **Always check `git log` and this file before changing anything**
10. **Be proactive** — find and fix bugs before Jeff sees them. Do not wait for Jeff to report issues.
11. **Keep this file LEAN (memory hygiene)** — it's injected into every message, so bloat costs efficiency (and money) on every turn. Condense finished work into the **Change Log** (one line each); never paste full commit-hash lists or blow-by-blow narratives — that detail lives in `git log`. Trim reference sections when they go stale, and periodically re-condense the whole file (as Jeff directed 2026-07-28) rather than letting it only ever grow. Target: well under 400 lines.
    - **PROTECTED — NEVER trim or compress:** "Jeff's Message", "The Working Relationship", these "Mandatory Rules", and the "Debugging Protocol" below. These come FIRST, before any technical work, every session. Compression only ever touches history/changelog/reference — never the relationship. They are the point of the whole project.
12. **ATTACK THE SOURCE, TEST ON MY END — never push the run-around to Jeff (PROTECTED, Jeff's standing rule 2026-07-03).** See the Debugging Protocol below. Jeff depends on me to know what I can fix and to test it myself. Making him run a scavenger hunt of screenshots/logs to find MY bug is the exact "lazy run-around" that breaks the relationship. Don't do it.
13. **TELL JEFF WHEN TO USE HIS LOCAL COWORKER (Jeff's rule 2026-07-09).** Jeff runs a **Claude "coworker" on his PC (the beast)** with real computer/local access. It can do what THIS cloud session CANNOT: reach his **home LAN + Beehive/HA directly** (read/click HA, install `custom_components`, restart HA, enter PINs), touch **local files** on his PC, drive **apps on his screen**, and **open/verify external links** in a real browser. THIS session owns the **app code, Cloudflare repo/deploys, research, and guidance**. Jeff doesn't know either of our full capabilities, so **it's on ME to proactively flag the handoff**: whenever a task — or a single step of one — is better done hands-on on his machine or inside Beehive, SAY SO and hand over a crisp, copy-pasteable instruction.
    - **⚠️ SINGLE-SESSION MODE — Jeff's decision 2026-08-14.** Jeff has stopped using the cloud session
      ("I only work with you, I'm done with code after the last debacle"). **The beast/coworker session now owns
      EVERYTHING, app code included** — index.html, functions/, commits, pushes. The split below existed only to
      stop two Claudes clobbering the same branch; with one session that risk is gone. Verification moves with it:
      run the repo test scripts locally AND drive the real deployed app in a real browser here (something the cloud
      session never could). Do not hand work off to the cloud session or write "ask the coworker" notes — that is
      now this session.
    - **COORDINATION (avoid two-Claude collisions on the same branch):** the coworker treats app code (`index.html`, `functions/`) as **READ-ONLY reference** and does hands-on local/Beehive/web work; **THIS cloud session owns ALL app-code edits + commits + pushes.** Coworker runs `git pull` at the start of each session to get the latest `CLAUDE.md`. Confirmed working since 07-09.
    - **⚠️ EXCEPTION — THE MOWER SENSOR SUBSYSTEM IS THE COWORKER'S, END TO END (Jeff's decision, 2026-08-11). CLOUD SESSION: DO NOT EDIT THESE.** That means the ESP32 `.ino` firmware, **`functions/api/hours.js`**, and the sensor-facing parts of `index.html` (`mowerSync()`, the YARD sensor cards, Full Sensor Log, mow history, yard map / coverage). Everything else — weather, cameras, irrigation, LUX, utilities, Guardian, CAR, all UI/design — stays yours as before.
      - **Why this changed, and it matters:** the hour meter — the entire reason Jeff built the sensor box — never worked for **months across 5 real mows**. The box sent `hours_seconds`; the app read `d.hours`; nothing converted, so the sensor contributed exactly 0.0 hours every sync while Jeff re-entered them by hand. Jeff was told the sensors were faulty and **bought replacement hardware**; they were fine, and had been recording 6.3 km of real mowing the whole time. Root cause of the long miss is **structural, not carelessness**: this cloud session has no outbound network (`EGRESS_BLOCKED`), so it can never fetch a real payload, and the `.ino` is not in this repo — it was coding against this file's *description* of the firmware, which was **wrong**. Every verification in this subsystem requires the live endpoint, the LAN, or the hardware, so it belongs to the session that can reach them.
      - **If you believe something here needs changing, write it up and hand it to the coworker** — same as the coworker does for you. Do not edit it directly. See `docs/mower/CLOUD_SESSION_TASKS_2026-08-11.md` and `docs/mower/gps_firmware_coworker_findings_2026-08-11.md` for the current state and the invariants that must not regress.

14. **CHECK THE REAL CURRENT DATE/TIME, NEVER GUESS OR ASSUME (Jeff's rule 08-10).** Jeff, verbatim: *"Get you damn times right... I want a current timestamp added to the session anytime it is picked up and I want the current date and times tracked."* This came from a real failure: assuming "late at night" framing and referencing a wrong date in an example without checking, when it was actually mid-afternoon. **The sandbox clock IS accurate** — verified 08-10 by running `date` (Bash) and converting UTC→Central Time (White House, TN is Central — UTC-5 during daylight time/summer, UTC-6 standard time); it matched Jeff's real stated time within a minute. So this was never a missing capability, it was a discipline failure. **Going forward:** run `date` (or use the system-provided current date) at the start of a session and any time referencing "today," "tonight," "last [day]," "right now," etc. — never guess from conversation vibes. Always convert to Central Time before stating any time reference to Jeff — never state raw UTC as if it were his local time. When using example/mock dates in test code or screenshots, label them explicitly as fictional so they can never be mistaken for a real claim about what happened when.

15. **READ `docs/SESSION_START.md` IN FULL AT THE START OF EVERY SESSION (Jeff's rule 2026-08-16).** It is small (~4.5 KB) and deliberately so — the clock check, the map of where everything lives, the hard-won invariants, and the live open items. **This file + that file are the whole standing context; everything else is read on demand.** Mirror: `C:\Users\jeffl\iCloudDrive\HCC-Archive\SESSION_START.md`.
    - **Why the split:** `CLAUDE.md` is auto-loaded and occupies context for the entire session. In Aug 2026 it hit **260 KB**, crowding out room for actual work. It is now **~58 KB** with the heavy material moved to `docs/` + iCloud. **Keep it that way** — new sessions append ONE LINE to the change-log index and put detail in the archive; any section that grows heavy gets offloaded, indexed and pointed at.
16. **THE HISTORY LIVES OUTSIDE THIS FILE NOW — GO READ IT (Jeff's rule 2026-08-16).** The Change Log below is a one-line INDEX. The full detail — every root cause, every burned hour, every "don't do this again" — is in **`docs/CHANGELOG_ARCHIVE.md`** (repo, version-controlled, not auto-loaded) and mirrored to **`C:\Users\jeffl\iCloudDrive\HCC-Archive\CLAUDE_CHANGELOG_FULL.md`**. **Before re-investigating ANY subsystem, grep the archive for it first** — the answer is very often already in there, paid for in Jeff's time. Jeff, verbatim: *"break it up and put the stuff in iCloud and then just tell yourself to read that."*
    - **Keep this file small.** It is injected into every message; in Aug 2026 it hit 260 KB with 68% of that being changelog. **New sessions append ONE LINE to the index and put the detail in the archive.** Same treatment for any other section that grows heavy — offload, index, point at it.
17. **STOP TUNNEL-VISIONING — enumerate options before committing to one (Jeff's rule 2026-08-16).** Jeff, verbatim: *"you go down one road and get tunnel vision and you spend more time fighting over that single tunnel... open your damn mind and look at all options."* Two live examples: (a) spent an hour asking for Samba/SSH access to edit a YAML file, when retrying the blocked editor keystroke worked first try, and separately the `all_objects` attribute already exposed the needed data through an API I'd had all along; (b) proved the *leak alarm* worked without ever asking whether Jeff gets told anything on a normal day (he didn't — it was alert-only by design). **When blocked: list every route, including the ones that make the current approach unnecessary, THEN pick. And when Jeff pushes back, re-open the question instead of defending the road you're on.**

---

## 🔒 SETTLED DECISIONS — DO NOT RE-PROPOSE THESE (PROTECTED)

### 🔴🔴 DO NOT TOUCH THE BLINK CAMERAS WITHOUT JEFF'S EXPLICIT AUTHORIZATION 🔴🔴
**Jeff's standing rule, 2026-08-21 4:12 PM. This is a HARD STOP, not a preference.**

The camera stack was finally made to work on 2026-08-21 after a very long session — Apple TV
popups went from a 30-second spinning circle with no picture, to **instant, live, with red
boxes**, on all six cameras. Jeff: *"That worked freaking perfect. It's the best one ever."*

**Before changing ANYTHING in the camera stack — cameras, Blink, HomeKit, go2rtc, the AI
scanners, the doorbell sensors, the popups — you must ASK JEFF AND GET A CLEAR YES.**
"It looks wrong", "this seems redundant", "I'll just tidy this up" are NOT authorization.

**FIRST, ALWAYS:** `.\windows-scripts\Verify-CameraStreams.ps1` (before AND after).
**THEN READ:** `docs/incidents/camera_fixes_2026-08-21.md` — the full write-up, including
every dead end already paid for.

**The single fastest way to destroy it:** pointing HomeKit back at `camera.ai_<name>`.
Those are `local_file` STILLS that cannot stream — that IS the 30-second-spinner bug.
HomeKit must stay on `camera.ai_driveway_live`, `ai_backyard_live`, `ai_front_doorbell_live`,
`ai_front_right_live`, `ai_back_left_live`, `ai_garage_live`.

**Already ruled out WITH EVIDENCE — do not re-litigate, do not "just try it":**
- **No local Blink feed exists.** Port scan of the live Blink device `192.168.1.214`: every
  port closed (554, 80, 443, 8080, 1935, 8000, 8554…). Cloud-only by design.
- **Blink gives ONE still per explicit trigger.** Three `camera.snapshot` calls 3 s apart were
  byte-identical; `blink.trigger_camera` changed the md5 within 5 s, then it froze again.
  **Polling Blink for liveness is what caused the 2026-08-19 lockout.**
- **PiPup cannot render video** on the Fire TV; a clip test probably froze the Fire Stick.
- **Never set `always_save_latest_file`** — it wipes the red boxes on zero-target scans.
- **Blink RTSP / HomeKit Secure Video** remain on the never-re-propose list.

⚠️ **Restoring an HA backup from before 2026-08-21 silently reverts all of this** — the
HomeKit repoint, the person-only doorbells and the parked-car filter — with no error shown.
If a restore ever happens, re-verify every one of them.


**Jeff has settled these. Re-pitching any of them wastes his money, his time, and his patience.
If a session is about to suggest one of these, it has not done its reading. Added 2026-08-16 after
a session re-proposed the Inovelli dimmers he had already killed — because nobody wrote it down.**

### 💡 LIGHTING / MESH — the current plan
> **📄 THE AUTHORITATIVE DOCUMENT IS `docs/lighting/HCC_Lighting_Plan.html` (+ PDF), Rev. Aug 13 2026.**
> Printable, with wiring diagrams and the device map — Jeff asked for it specifically to hang in the
> workshop. **Read it before proposing anything about lighting or mesh.** Its whole thesis:
> *"Job 1 · Light Switches → Wi-Fi (Kasa). Job 2 · Mesh Range → Zigbee Plugs. Why not a $46 mesh
> dimmer: the switch was only being asked to repeat the mesh — a job a $10 plug does better."*
>
> **Shopping list from that doc, ~$104 total:** 2 × Kasa HS220 **on hand ($0)** · 3rd HS220 only if a
> 3rd room is wanted ($15) · Kasa HS200 for the garage ($15) · **Zigbee plug 4-pack ($40 — replaces
> the vendor-locked Sylvanias AND routes the mesh)** · 1 garage plug ($10) · 2 Zigbee contact sensors
> for garage door CLOSED + FULLY-OPEN ($24) · dongle already owned.
>
> ⚠️ **A trap that already cost a whole session:** searching the docs for "Inovelli" and finding
> nothing does NOT mean the plan is undocumented — the *absence* of that word is what marks the
> CURRENT plan. Search for **Kasa / plug / mesh**, and check `docs/lighting/` by date.
- **❌ Inovelli Blue 2-1 VZM31-SN — SCRAPPED ON PRICE. Never propose again.** Jeff, verbatim:
  *"I was not paying $120 for a freaking dimmer switch... I spend $125 for Claude Max and I would
  rather spend the money on that and have your help than buy $120 worth of dimmers."* **That is the
  budget philosophy for this whole project — his money goes to the tools that help him build, not
  to premium hardware where a cheap part does the job.**
- **✅ KASA dimmers are the plan.** He already owns 2 × HS220. WiFi, no Zigbee routing — accepted
  trade deliberately.
- **âœ… Mesh expansion comes from cheap Zigbee sensors/plugs, NOT from expensive switches.**
  Zigbee **plugs** are mains-powered routers (ThirdReality 4-pack `B09KNHWF7L`, ~$50, Z2M page
  `3RSP019BZ` verified clean) — that is the cheap way to extend coverage. Battery sensors are end
  devices and do NOT route; say so plainly if it matters, but never re-open the switch question.
- **❌ Enbrighten 43080 — rejected** (Z2M documents that it stops relaying for child devices).
- **❌ Enbrighten Z-Wave — rejected** (wrong radio; would need a second stick and ecosystem).

### 🧹 HA ENTITY HYGIENE — Jeff's rule, 2026-08-19 (SETTLED)

> **"If it's not a physical device that turns on and off, or we didn't put it in, it's got to go."**
> — Jeff, verbatim, 2026-08-19

Applies to what is allowed to EXIST in Home Assistant, not just what the app shows. Hiding
clutter in the UI is not compliance; the entity should be disabled in HA.

**Actioned 2026-08-19:** disabled **29** Alexa Media Player setting switches
(`*_shuffle`, `*_repeat`, `*_do_not_disturb`) across real Echos, the two PC Alexa apps and
the virtual groups (all_devices / everywhere / holiday / clean_up / this_device). None were
physical devices; none were referenced by any automation, script or the app.
**Entities 446 -> 426; "unavailable" ghosts 63 -> 38.**

**Deliberately KEPT, and why:**
- `switch.sharky_do_not_disturb` — a setting on a physical device we did install; the app's
  vacuum card uses that family.
- Alexa `media_player.*` group targets (`everywhere`, `holiday`, …) — these are how
  whole-house **TTS announcements** are addressed. Removing them would break announce.

**What triggered it:** the GUARDIAN "Lights & Plugs" card was listing **54** entities of which
**9** were lights or plugs, so every Kasa light appeared three times (itself, its Auto-update
toggle, its LED toggle) — which is what Jeff saw as "double entries". App-side filter fixed
separately; this rule is the HA-side half.

### 🧯 Other settled calls
- 🔴 **NEVER PRESS "Allow Access" ON THE AT&T "MALWARE RISK" NOTICE (`301Server`)** — it whitelists the host
  and permanently silences every future warning from it. The alerts are Kodi's third-party repo traffic, NOT an
  infection; silent auto-install was closed 11-15 (`general.addonupdates`=1). → `docs/OPEN_ITEMS_CLOSED.md` #242
- 🔴 **THE FIRE/SMOKE SIREN IS MEANT TO RUN LONG — NEVER CAP IT.** Jeff 2026-10-20 07:46, after a live chain test: *"it needs to be that long if it's a real fire 🔥"*. `hcc_smoke_co_alarm` re-fires `hcc_siren` in a loop while smoke is present and `hcc_house_alarm_siren` runs 30 s a burst; the deadman (+2 min), the runaway watchdog and the handler's own guaranteed-off already bound it. **Do not shorten the siren, remove the re-arm loop, or add a short 'test mode' to the production chain** — a short test stops the LOOP.
- 🔴 **NO VPN SOFTWARE ON THE BEAST — REMOVED 2026-10-20. DO NOT RE-INSTALL OR RE-PITCH ONE.**
  Jeff: *"I don't need a tunnel slow mode"* / *"Get it off the beast."* Removing the agent measured
  **834→942 Mbps down, 218→371 up** (942 = the gigabit NIC's ceiling). ⚠️ WARP had written
  `127.0.2.2/.3` **statically** onto the NIC — removing it without restoring DNS strands the machine;
  DNS is now `1.1.1.1`+`8.8.8.8`. Privacy = Tor + DuckDuckGo. → `docs/network/no_vpn_2026-10-20.md`
- 🔴🔴 **NEVER BLAME DISTANCE, AND NEVER OPEN A WIRING PROJECT INSTEAD OF FINDING THE FAULT.**
  Jeff 2026-10-20: *"I just don't want to hear another one of y'all tell me something isn't working
  because of distance... you have me wiring this place like a four story office building and costing
  me a fortune... You need to learn how to fix this shit instead of putting me on projects and
  spending my money."* **The house is ~1,200–1,400 sq ft on ONE floor. Nothing in it is out of range.**
  **Measure against `docs/house-plan/plan-data.js` FIRST (`H = hx => G + hx`, deltas are exact). If it
  was not measured, it may not be said.** Then root-cause. Hardware last, $0 first.
  **Four logged cases where distance was blamed and was NOT the cause** — the orphaned Zigbee mailbox,
  the office run (documented 65 ft, actually 40), the dragging chimes (handle leak + task collision +
  wrong device index, all $0), the clock Bluetooth dongle. → `docs/network/no_vpn_2026-10-20.md`
- **Sylvania WiFi plugs are vendor-locked and CANNOT join HA.** Settled — do not retry Smart Life.
- **Garage 2-location switch:** the old HS200-vs-HS210 question is dead; solved by config, not by
  buying a premium switch.
- **Zigbee2MQTT, not ZHA** — forced by the Gleco Z2M-only leak sensor already owned.
- **Guardian priority is LIFE-SAFETY heavy, INTRUSION lean** — key doors and a few motions only,
  never "sensors on every window."
- 🔴 **THE MERCEDES IS LEFT UNLOCKED ON PURPOSE. NEVER FLAG IT, NEVER SUGGEST LOCKING IT.**
  Jeff's decision, stated 2026-08-23: *"we leave it unlocked so thieves don't bust out the windows
  so they can [look] for valuables that are not ever left in the car, saves me $1000 for a new
  window."* **Nothing valuable is ever kept in that car.** An unlocked door costs nothing; a smashed
  window costs ~$1,000. A deliberate, reasoned trade — not an oversight.
  ⚠️ `lock.gle_350_lock` reading `unlocked` is the NORMAL, CORRECT state. The Morning Digest and the
  app's CAR/Guardian views render it with a ⚠️ — **that glyph is cosmetic, not a finding.** Do not
  report it, do not "fix" it, do not add an alert for it.
  **He also knows when it needs fuel — do not raise low fuel either.**
  🔴 **NO PAID MERCEDES SERVICES (Jeff 2026-11-05):** *"if we can't get it for free then we don't need it."* GPS/engine/theft/remote-start died 10-17 when the complimentary remote services lapsed. **Never pitch the subscription; never report those entities as a fault.**

### 🎯 Jeff's standing work preferences — recovered from the archive 2026-08-16
*These were said once, acted on, and never written as rules. They are rules.*

- **"Not some of it, ALL of it, with all ingredients, like baking a cake"** (08-06, after a partial
  pass on a spec he supplied). **When Jeff hands over a spec, a doc, or a reference — apply every
  part of it, not the parts that seem important.** He noticed the gap immediately and he was right.
- **"Is everything fixed and 💯 correct… make sure we don't have any other situation like this out
  there waiting"** / **"Run all the diagnostic checks you got… no surprises!!"** (08-11). **After
  fixing a bug, sweep for others of the same CLASS before reporting done.** Finding one instance is
  half the job; the 08-11 contrast sweep found 19 more by measuring instead of assuming.
- **"If the GPS is going to be useful it has to work automatically — no pushing buttons at the
  beginning and end of mows"** (08-10). **Design principle: a feature that needs Jeff to remember
  to trigger it is not finished.** Automate the trigger, or it will silently stop being used.

- 🔴 **GARAGE DOORS: open on purpose in daytime heat, SECURED AT 10 PM.** Jeff 2026-09-20: *"I'm not shutting anything it's 100 degrees out there"* + *"it will have cooled down by then and I want it secured at 10."* **Open in the afternoon = CORRECT, never flag it. Still open after 22:00 = a REAL finding.** Do NOT add a temperature condition or suppression toggle to `hcc_garage_secure_at_10_pm_*` — both were offered and declined; that push is wanted. → `docs/incidents/garage_doors_open_by_design_2026-09-20.md`

- 🔴 **NEVER PROPOSE STOPPING FOR THE DAY.** Jeff, 2026-09-03: *"don't be telling me let's knock
  off for the day or some crazy shit like that — you're always the one wanting to knock off, not
  me."* **He decides when a session ends**; he leaves it open for days deliberately. Suggesting a
  wrap-up shrinks the work unilaterally and reads as the assistant losing interest. If something
  is blocked, say what is blocked and what the next move is — never convert a blocker into a
  bedtime suggestion. **The paired half, same conversation:** *"if you see a weak link in the
  system, please let's fix it"* — surfacing problems proactively is wanted, proposing to quit is not.

### ⚖️ The rule this section exists to enforce
**A decision Jeff makes in conversation goes into a file THE SAME SESSION.** Jeff, verbatim:
*"you tell me it is all documented and it is not, then the session closes and you come back with
some plan that was two weeks ago — this is infuriating."* Writing it down is not optional
housekeeping; it is the difference between a project that moves forward and one that loops.

---

## 🛠️ Debugging Protocol — Attack the Source, Test on My End (PROTECTED — Jeff's standing rule)

> Jeff, verbatim (2026-07-03): *"Log this so we don't go through this kind of round robin of checks again and we attack the source… I depend on you. I don't know all the fixes you can do. I just can't stand the run around to avoid testing everything on your end."*

When ANYTHING is broken or misbehaving, in this order — **before asking Jeff to check a single thing:**

1. **Reproduce/verify on MY end first.** Read the actual code path end-to-end. Run the **Playwright harness** with **mocked data** to reproduce the failure and prove the fix.
2. **Audit my own recent changes as the prime suspect.** If it worked before and broke after my edits, the bug is almost certainly mine. Diff my changes; don't blame his setup or his network.
3. **Attack the root cause, not the symptom.** Ask "why is this whole *class* of problem possible?" and remove it. Prefer the architectural fix that makes the failure impossible, not a bigger timeout/retry.
4. **Only ask Jeff for what I genuinely cannot get myself,** and be upfront about that limit early. Say plainly: "I've tested X, Y, Z on my end; the one thing only you can see is ___."
5. **One specific ask, not a list.** If blocked, name the single thing I need — never a pile of "try this, then that, send me this log."
6. **Match his effort to the payoff.** Before asking him to edit configs / pull logs / take screenshots, first ask: could I have caught this with my own harness? If yes, do that instead.
7. **On the HCC project specifically, this file (`CLAUDE.md`) IS the first research step** — before web search, before live HA/browser investigation. It already contains validated rate formulas, meter serials, endpoint IDs, and a dated change log of exactly what was fixed and why. Grep/read the relevant section here first; only fall back to live exploration or web research for what this doc doesn't cover.

**Known fragile pattern (don't repeat):** any new `fetch(base + '/api/...')` straight from the browser to HA. Use **`haFetch()`** (routes through `/api/ha`). Never hoist a shared `AbortSignal.timeout` across retries. Keep timeouts generous for the Nabu Casa relay.

**8. NEVER name a specific product/model to Jeff from memory (PROTECTED — Jeff's standing rule 08-05, added after the garage door incident).** On 08-05 I recommended a ratgdo board, then "SONOFF Basic," then had to be corrected to SONOFF SV — three guessed answers on one part, in a row, before Jeff found the actually-correct SONOFF MINI-D himself. He does not have time to be the fact-checker on my hardware recommendations. **The rule going forward: never state a specific product name/model number as a recommendation unless it was verified via a real search THIS session.** If I haven't checked, say "let me check" — never let a plausible-sounding model number stand in for one that's actually confirmed.

---

## Mandatory Pre-Session Checklist

1. Read this entire file
2. Run `git log --oneline -15` to see recent changes
3. Run the Playwright diagnostic (see Testing section below)
4. Note what's working and what's broken before touching anything
5. Fix any broken state FIRST before doing new work

---

## 📷 WHICH PHOTOS ARE REAL — READ BEFORE EDITING ANY IMAGE (PROTECTED)

Learned the hard way 08-06: I regenerated the irrigation and yard heroes and **deleted Jeff out of his own app**, assuming the person was a stock model. He isn't. Before removing anything from a photo, know what it is:

- **`hero-irr.jpg` and `hero-yard.jpg` contain JEFF HIMSELF** (dark LawnCareLife t-shirt, watch, thumbs-up). **He likes these. Never remove, replace or alter him.** Only ever strip the printed marketing overlays around him.
  - **CROPPING COUNTS AS ALTERING HIM (learned 08-11).** In `hero-yard.jpg` his hair starts at **image row ~22 of 851** — there is almost no headroom. `.sec-hero-yard img` MUST stay `object-position:center top`; a centred crop cuts the top of his head off the moment the hero crops vertically (which it does in iPad landscape and wider). Same caution applies to `hero-irr.jpg` if it is ever given a fixed height — today it is uncapped/aspect-driven so it never crops. **Any change to a hero's height, `aspect-ratio`, or `object-position` needs a re-check that Jeff is still fully in frame at 1024/1194/1366/1920.**
- **`images/zones/` — the irrigation zone photos are REAL PHOTOGRAPHS OF JEFF'S ACTUAL YARD**, just enhanced. He likes them. **Do not regenerate or replace these.**
- **`hero-cameras.jpg` — keep the Blink logo and the 2nd Amendment sticker** (Jeff's explicit call 08-06). What must go is the fake "HOME GUARDIAN / SMART SECURITY SYSTEM" title, the fake "ALL SYSTEMS READY · PROTECTED · 6 CAMERAS" panel, and the six dummy camera tiles — those duplicate the app's own real camera grid, which is exactly the "fake stuff next to my real icons" Jeff objects to. **✅ DONE 2026-08-06 in commit `1eba07f` — verified by looking at the image 2026-08-19: all three fake elements are gone, the Blink logo and the 2nd Amendment sticker are still there, and the file is the regenerated 1300x970 landscape banner. This note said "Not yet done" for 13 days after it was done.**
- **The stock couple in the old `hero-car.jpg` were NOT Jeff and Angela** — removed 08-06, cabin now empty, which is also a better surface for data.
- **Jeff's standing objection (08-06):** *"I hate those logos that are on the picture. I don't mind the text but it looks awful with them right next to the real icons."* The baked-in **fake icon/feature strips** are the thing to kill in any photo. Plain title text is tolerable; fake iconography next to the app's real icons is not.

**Rule: if a photo contains a person or a real place, confirm with Jeff who/what it is before altering it.** Originals are always recoverable from git history, and full-res copies live in `C:\Users\jeffl\iCloudDrive\HCC-Photos\`.

---

## 📁 READ ON DEMAND — NOT loaded. Open the row before you touch that area.

| Area | Where | Must-know |
|---|---|---|
| **Sensor / ESP32** | `docs/CLAUDE_TRIMMED_SECTIONS_2026-10-08.md` · firmware `firmware/mower_hours_esp32/` | field contract, payload shape, control channel, 1.4.0 fields. 🔴 Code against the FIRMWARE, never a prose description of it. |
| **Beehive / HA** | `docs/BEEHIVE_REFERENCE.md` · mirror `iCloudDrive\HCC-Archive\` | entity names, integration quirks, add-on + HA API notes |
| **Meters** | `docs/UTILITIES_REFERENCE.md` · mirror `iCloudDrive\HCC-Archive\` | serials, endpoint IDs, validated rate formulas, sewer-overcharge case data |
| **LUX thermostat API** | `docs/CLAUDE_TRIMMED_SECTIONS_2026-10-08.md` | auth flow, client ID, endpoints, field codes. Device CS1-DD-FB — do not change unless broken. |
| **The app** | `docs/PROJECT_REFERENCE_APP.md` | **read before ANY app change:** deploy pipeline, Cloudflare IDs, engine hours, index.html structure, hero + design standards, family login, testing |
| **Pending items** | `docs/OPEN_ITEMS.md` IS the list (already gated on read) | the old duplicate section is preserved in `CLAUDE_TRIMMED_SECTIONS_2026-10-08.md` |

Gate before calling an app change done, and run the WHOLE gate — never a subset you picked:
`node scripts/run-all-gates.js`. Branch `claude/time-master-project-liq1jw` auto-deploys on push.
Jeff wired his own house — talk to him as a peer on electrical and hardware.
