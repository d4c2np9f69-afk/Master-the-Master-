# #357 phase 2 prep: what HOME and GUARDIAN both show

**Written 2026-12-15 10:27 CT. Read-only survey; nothing in the app was changed.**

Source: `index.html` at 818568e:
- `#section-home`, lines 2373–2821
- `#section-guardian`, lines 3700–4112
- the Guardian hero `#hero-guardian`, lines 2280–2301
- `loadHomeStatus()`, line 12323

**These are proposals for Jeff to decide on. None of them is a decision.**

Merging the two tabs means one tab holds both lists below. So each overlap is listed once, with what each copy shows, where its data comes from, and a proposal:
- **KEEP** one copy
- **MERGE** the two
- **DROP** one

## What each tab holds today (top to bottom)

**HOME** (`#section-home`):
1. White House Dispatch card. This holds the call hotspots and the **911 EMERGENCY** hotspot (`hccPanic()`).
2. NWS alert strip (`#homeAlertStrip`).
3. Security • Cameras.
   - The `#haTokenPrompt` token prompt.
   - The camera grid `#blinkCamerasGrid`, with the `#blinkPlaceholder`.
4. House Plan card (`#housePlanCard`). Its button opens the HMAP tab.
5. Thermostat — Tempstar (`#tstatCard`, `climate.hcc_thermostat`).
6. A/C — Master Bedroom (`#acCard`, `input_boolean.air_conditioner` + the relay automation).
7. LUX Thermostat + LUX Account (`#luxCard`, `#luxSetupCard`). Both are hidden and only unhide if `/api/climate` answers.
8. Utilities: the Water, Gas and Electric cards.
9. Connected Accounts (`#connAcctCard`). It is hidden here and rendered into the Guardian modal by the ACCOUNTS chip.
10. Beehive connection card (`#beehiveCard`). It holds the inline token, OPEN BEEHIVE and the setup instructions.

**GUARDIAN** (hero + `#section-guardian`):
- Hero: 9 checks — People, Water, Electric, Gas, HVAC, Garage, Doors, Devices, Smoke & CO.
- Home Guardian card: banner, plus the NIGHT CHECK / AWAY MODE / SYSTEM DETAILS / TEST ALERTS buttons, the HOUSE MAP link and Refresh.
- Smoke & CO.
- Doors & Contacts.
- Quick Actions (14 chips).
- Home Status.
- Lights & Plugs.
- Garage Door.
- Mailbox.
- Robot Vacuum.
- Grandfather Clock.
- Safety • Emergency (a note plus the "Safety modules" list).
- Connect Beehive setup hint.

## Overlaps: the same thing shown or controlled in two places

| # | Item | Copy on HOME | Copy on GUARDIAN | Entity / source | Proposal |
|---|---|---|---|---|---|
| 1 | **House map** | `#housePlanCard` "Open the House Map & Inventory" → switches to the **HMAP tab** (in-app) | Guardian card link "HOUSE MAP · LIVE DEVICE STATUS" → `/docs/house-plan/` as a **full page, leaving the app** | `docs/house-plan/` (the same page in both cases) | **KEEP ONE: the HMAP-tab button.** DROP the Guardian full-page link. HMAP is now tab 2, so a second route that leaves the PWA (it needs the plan's "← HCC app" button to get back) is redundant. Also: the HOME card text still says "78 devices", which is stale. |
| 2 | **Open Beehive** | `#beehiveCard` button "OPEN BEEHIVE ↗" (`openBeehive()`), with the status dot `#beehiveDot` | Quick Actions has **two** chips doing the same thing: `HIVE` (`#hiveBeehive`, `#hiveDot`) and `OPEN BEEHIVE` (`#hiveBeehiveBtn`, `#hiveDot2`). Both call `openBeehive()` | HA reachability (`checkBeehive()`) | **MERGE into one Beehive control.** Keep one chip with one status dot, and DROP the other chip. The three status dots all show the same thing. |
| 3 | **Beehive token / connect** | `#haTokenPrompt` (cameras), `#beehiveTokenInline` (Beehive card), plus the Beehive setup instructions | `#guardianSetupCard` says *"Go to the HOME tab and connect your Beehive token"*. The ACCOUNTS chip opens `#connAcctCard` (lives in HOME) with a third HA token field | `localStorage.ha_token` | **MERGE into ONE connect card.** Three token-entry boxes save the same key. On one tab, the Guardian hint's "go to HOME" no longer makes sense; DROP it. |
| 4 | **Thermostat / HVAC** | `#tstatCard`: full control (setpoint, mode, fan, humidity, trim, signal, filter) | Hero cell **HVAC** (`#grd-hvac`), plus a **Thermostat** row in Home Status (`climate[0]` current temp only) | `climate.hcc_thermostat` | **KEEP** the tstatCard as the control and the hero cell as the one-word summary. **DROP the Home Status thermostat row**: it shows the same number with less context, and takes `climate[0]` (whichever climate entity comes first) rather than naming the thermostat. |
| 5 | **Utilities** (water / gas / electric) | Three utility cards: reading, cycle, flow, cost, call buttons | Hero cells **Water**, **Gas**, **Electric** (`#grd-water/gas/electric`) | The meter entities (`sensor.water_*`, `sensor.gas_ccf`, energy monitor) | **KEEP BOTH as they are:** the summary sits in the hero and the detail in the cards. No logic change. Meters are on the hands-off list. |
| 6 | **Panic / emergency** | Dispatch card **911 EMERGENCY** hotspot → `hccPanic()` (asks to confirm) | "Safety • Emergency" note: *"tap the red 911 EMERGENCY hotspot on the White House Dispatch card (HOME)…"* | `hccPanic()` → the panic chain | **KEEP the hotspot.** Once both are on one tab, the note becomes a pointer to something on the same page. Shorten it to one line next to the Dispatch card, or DROP it. The panic chain itself is NOT touched. |
| 7 | **Refresh** | Beehive card ⟳ (`checkBeehive(true)`) | Guardian card, Smoke & CO and Doors & Contacts each have a Refresh button calling the **same** `loadGuardian()`. Home Status Refresh → `loadHomeStatus()` | the `/api/states` read | **MERGE:** one Refresh for everything `loadGuardian()` feeds. The tab already auto-refreshes every minute ("auto-refreshes every minute"). The per-card refreshes for other loaders (lights, garage, mail, vacuum, clock) can stay. |
| 8 | **Connected accounts** | `#connAcctCard` markup lives in HOME (hidden): HA token, **LUX**, B-Hyve | Opened only by the Guardian **ACCOUNTS** chip (`hiveShowAccounts()` → `grdModal`) | `localStorage` credentials | **KEEP the chip, and MOVE the markup next to it** so the card and its only opener sit together. The LUX row belongs to a retired device (see "Not overlaps" below). |
| 9 | **Cameras** | `#blinkCamerasGrid` + `#blinkPlaceholder` | — | Blink via HA (`loadCameras()`) | **Moves as-is.** Cameras are frozen: no change to markup, loader, order or entity. |

### Duplicates inside GUARDIAN itself (they matter once both tabs are one page)

| # | Item | Copies | Proposal |
|---|---|---|---|
| 10 | **Doors** | Hero cell **Doors** (`#grd-doors`) + **Doors & Contacts** card + Home Status **Doors/Covers** row. All three use `hccDoorSensors()`; the row also adds `cover.*` | KEEP the hero cell and the Doors card. DROP the Home Status row. The garage `cover` already has its own hero cell and card. |
| 11 | **Lights** | **Lights & Plugs** card + Home Status **Lights** row (`hccRealLights()`, "N on") | KEEP the card (it is the control). DROP the row. |
| 12 | **Locks** | Home Status **Locks** row only. It excludes `lock.gle_350*`, and that is the only lock in HA, so it always reads "No door locks monitored" | DROP the row. Without rows 4, 10, 11 and 12, **Home Status is empty, so drop the card.** |
| 13 | **Garage** | Hero cell **Garage** + **Garage Door** card + the "Safety modules" row `#garageModulePlanned` (hidden) | KEEP the hero cell and the card. The planned-module row is for setup that is done; it can go. |

## Not overlaps, but found during the read, so the merge does not carry them along blindly

- **A/C — Master Bedroom card (`#acCard`).** It describes `switch.ac_relay` and the SONOFF relay. Per the BEEHIVE_REFERENCE 12-12 sweep, `switch.ac_relay` was **disabled by Jeff when the SONOFF was retired 10-26**, and its three A/C automations are OFF. Its "Sensor" row reads the master-bedroom Dot temperature. Whether this card stays at all is **Jeff's call**. It is not a merge decision.
- **LUX card and LUX Account card.** Both are hidden on purpose, and `/api/climate` has returned 503 since 10-15. They are kept so `creds-gate-test.js` covers them, which is why they were not proposed for removal here.
- **"SAFETY MODULES" list: "DIY Zigbee Alarm & Safety Layer — PLANNED".** The siren, smoke/CO, leak and door sensors are all live now, so the PLANNED badge is stale. Refresh the text when the tab is merged.
- **HOME's `#blinkPlaceholder` says "Blink Cameras (3) — Front Door • Back Yard • Garage".** There are 6 cameras. This is camera markup, so **frozen: listed, not proposed.**

## Proposed order on the merged tab (a sketch for Jeff, not a decision)

1. Guardian hero (9 checks)
2. Dispatch card (911 hotspot)
3. NWS strip
4. Home Guardian card (Night Check / Away / Details / Test)
5. Smoke & CO
6. Doors & Contacts
7. Cameras (as-is)
8. Thermostat
9. Utilities
10. Lights & Plugs
11. Garage Door
12. Mailbox
13. Vacuum
14. Grandfather Clock
15. Quick Actions
16. House Plan
17. One Beehive / Accounts card

Life-safety and security come first, because Jeff's rule puts life-safety above intrusion.
