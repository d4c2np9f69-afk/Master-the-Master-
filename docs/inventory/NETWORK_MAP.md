# Home Network Map — BGW320-500 device census (2026-08-13)

Captured from the gateway's IP Allocation table. The BGW320 cannot rename devices —
names below are self-reported hostnames; identifications are from MAC vendor prefixes
plus project knowledge. **(?) = needs Jeff to confirm.**

## Gateway config as of tonight (changed by Claude, Jeff-approved)
- 2.4 GHz: `Loewen301`, **channel pinned to 1**, password unchanged — all IoT untouched (mower posted at −66 dBm post-change)
- 5 GHz: renamed **`Loewen301-5G`**, same password — phones/TVs/laptops rejoin this for speed
- Band steering: disabled (consequence of the split — intended)
- Zigbee plan: **channel 25** on the dongle (max separation from WiFi ch 1)
- Fixed allocations: **.66 Beehive** (Jeff, earlier) · **.215 Fire TV** (added tonight)

## Infrastructure
| IP | Name | What it is |
|---|---|---|
| .254 | gateway | AT&T BGW320-500 |
| .66 | — | **Beehive** (HA, Beelink J45) — FIXED |
| .196 | RE200 | ✅ CONVERTED 08-13: **wired Access Point** (Cat6 backhaul). Broadcasts Loewen301 (2.4, ch 6) + Loewen301-5G (WPA2, house password). Admin: http://192.168.1.196, password in HCC-secrets. The volatile wireless-repeater hop is GONE |
| .194 | 301Server | (?) house-number name — the beast? CodeProject.AI host? |
| .121 | GaragePC | HP TouchSmart — ⚠️ OFFLINE since extender retirement: ✅ ACCESSIBLE from beast 08-13. Account "Jeff Loewen Office 2" (NOT jeffl) needs its own password to browse — creds in HCC-secretsgaragepc.txt. Now on Loewen301-5G (.212) as well as .121. Win10 Pro, SMB2 on |

## HCC project devices
| IP | Name | What it is |
|---|---|---|
| .215 | 20BEB83A8C5D | **Fire TV** (PiPup target) — FIXED tonight |
| .209 | TY_WR | Tuya — hot-water-pump socket or Sharky (last two unclaimed Tuya devices) (?) |
| .198 | CMWC1ZZABR | 🔴 **NOT the B-Hyve — disproven 2026-09-03 by MAC vendor.** The B-Hyve is **`.187`**, OUI `44:67:55` = **Orbit Irrigation**. `.198` is UNIDENTIFIED; do not re-guess it as the timer. |
| .166 | dp-730602E4 | 🔴 **NOT the AirTV — disproven 2026-08-27 by MAC.** `.166` is `00-fc-8b-23-64-87`; the AirTV's label reads `88:B6:EE:C7:06:E5`. Different OUI entirely. **`.166` is still UNIDENTIFIED — do not re-guess it as the AirTV.** |
| .164 / — | WS-SD00PJBA / WS-Uejlwa4yAnSI | (?) unknown "WS-" pair — LUX thermostat? |
| — | esp32-21206C, esp32-6BFCA4 | one is the **mower box** (mostly "off" = sleeping, correct); what's the other? (?) |
| .170/.224/.195/.210 | ESP_DFC785, ESP_DFE142, ESP_0BDE3B, espressif | **four more ESP8266/ESP32s, online** — Jeff's other builds? (?) ✅ **RESOLVED 2026-11-15: `.170` = Garage-fan socket, `.224` = Jeff’s Bed-lamp socket, `.195` = the AMBIENT WEATHER CONSOLE (HA device-registry MAC match `a0:20:a6:0b:de:3b`). `.210` still unidentified.** |
| .171 | "Nest Protect" | ❌ NOT a smoke alarm — see clean census: Angela's bed-lamp Tuya socket with a fake hostname |
| .222 | NETGEAR NTV300 | old NeoTV streamer — still online; still used? (?) |
| .197 | MyQ-E31 | ⚠️ **MyQ hub still online — being sold on eBay. Unplug + factory-reset before listing** |

## Cameras
| IP | Name | What it is |
|---|---|---|
| .214–.220, .204 | Blink-Device ×7, "Linux" | 6 Blink cams + sync module (.204 is Amazon-MAC "Linux" = likely Sync Module 2) |
| Mini-1 / Mini-2 | — | likely **Blink Mini** indoor cams (Mini-2 has an Espressif MAC) (?) |
| — | Zmodo fleet | ✅ ALL DARK 08-13: .104 was a stale lease (already dead); the live .207 was found ON THE BACK DECK plugged in with the covered TV — unplugged by Jeff, factory-reset pending, eBay pile. Braxton-room units long gone. Privacy issue closed |

## Entertainment / family
Vizio TV ×2 + VIZIOCastAudio4523 (.68 = the soundbar) + VC-E-L-2T3HD74 (.251; ⚠️ 2026-12-15: NOT a Vizio — Dell MAC, TTL 128 = a Windows PC, now .119 on LAN-3) ·
32onnRokuTV (.241) · PS5 · XBOX · HP printer (.208) · Angelas-iPhone (.172) · Jeff's iPhone (.223) ·
Braxtons-MacBook-Air ·  DellMasterBed (= B570 w/ inherited name) · OfficeMain (?) · Apple Watches (several
rotating private MACs) · assorted iPhones/UUID names = iOS private WiFi addresses (normal)

## Oddballs to identify
- **SHENZHEN RF-LINK** — possibly the Weather Underground station console (KTNWHITE21)? (?)
- `.82 none-3` / `.161 none-4` — unknown, online (?)
- 3× `wlan0` at .200/.202/.205 (same vendor prefix, online) — likely **Echo Dots** (?)
- `android-2dc969f...` — an Android device (?)

## Standing notes
- Names are device-reported; this file is the rename layer. Update it when devices are added/retired.
- The 2.4 channel is PINNED (1). If WiFi congestion ever appears, re-evaluate here **and** check the Zigbee channel before moving it.

## Update 2026-08-13 late — extender fleet
- **RE200 → wired AP, done** (see Infrastructure row). Login lesson: its 2018 login page fails SILENTLY when the request rides a flapping wireless link — every "wrong password" was really a dropped link. Wired access worked first try.
- **Generic "Wireless-N Repeater"** (no-name, 2.4-only, MAC 00:E0:20:84:30:FB, broadcasts `Loewen301_Ext`, default 192.168.10.1 admin/admin): **RETIRE.** Cheap wireless-only repeat, pure airtime pollution next to the new wired AP. Unplug once RE200 coverage is confirmed; it has a LAN port but is not worth AP conversion.
- **D-Link DAP-1520** (dual-band, MAC 1C:5F:2B:B9:08:62): the `Loewen301-EXT`/`-EXT5G` broadcaster. **RETIRE — no Ethernet port, conversion impossible** (Jeff spotted the disqualifier himself). eBay-able.
- RE200 admin password set = WiFi password. ⚠️ **THE POINTER IN THIS LINE WAS WRONG — corrected 2026-09-03.** It is **NOT** in `att_bgw320_gateway.txt`; that file holds only the gateway access code and the unused factory SSID. The value is now recorded in **`HCC-secrets/HCC_ACCESS.md` §5**, together with the house WiFi password, which had never been written down anywhere. The FACT was right (admin password = WiFi password, verified by logging in 2026-09-03); only the location was. 🔴 `admin` is NOT the password — tested and rejected; the device locks after 10 attempts and 2 are used.

---

# CLEAN CENSUS — after "Clear and Rescan," 2026-08-13 late (the label layer)

Gateway cannot rename devices; THIS table is the authoritative label for every live device.
80+ stale entries purged; only live devices below. Sleepers (watches, mower ESP32, off Blink
cams) will re-register as they wake — that's correct behavior.

| IP | Gateway shows | ACTUAL DEVICE |
|---|---|---|
| .66 | homeassistant (Eth LAN-3, 1G) | **Beehive** — HA on Beelink J45, FIXED |
| .196 | RE200 (Eth LAN-1, 1G) | **Wired AP** — Loewen301 ch6 + Loewen301-5G |
| .215 | 20BEB83A8C5D | **Fire TV** (PiPup target), FIXED |
| .194 | 301Server (Eth LAN-4, 1G) | ✅ **THE BEAST** — confirmed 08-13 (its own Ethernet reports .194). CodeProject.AI host, Claude coworker machine |
| .222 | NETGEAR NTV300 (Eth LAN-1) | old NeoTV streamer — WIRED; still used? |
| .68 | VIZIOCastAudio4523 (Eth LAN-1) | Vizio soundbar |
| .164 | WS-SD00PJBA (Eth LAN-1) | ✅ **Angela's work computer** (Lenovo/LCFC-built, corporate hostname) — wired at her office jack. ⚠️ Both of Angela's work machines run corporate VPN + firewall — they take a LAN address but tunnel all traffic and won't answer local probes; silence is NORMAL, never troubleshoot it. Her client Dell (2nd work machine, office) is likewise mostly invisible on the LAN |
| .251 | VC-E-L-2T3HD74 | ~~Vizio E-series TV~~ **a Dell Windows PC** (corrected 2026-12-15: MAC `ac:b4:80` = Dell, ping TTL 128; now .119, Ethernet LAN-3; `2T3HD74` has the form of a Dell service tag; owner not checked) |
| .241 | 32onnRokuTV | onn 32" Roku TV |
| .208 | HP444BD6 | HP printer |
| .197 | MyQ-E31 | ⚠️ MyQ hub — UNPLUG + reset for eBay |
| .198 | CMWC1ZZABR | 🔴 NOT the B-Hyve — see above, disproven 2026-09-03. UNIDENTIFIED. |
| .166 | dp-730602E4 | **NOT the AirTV** (MAC mismatch, 2026-08-27). Still unidentified. |
| .171 | "Nest Protect" | ✅ **UNMASKED 08-13: Angela's bed-lamp Tuya socket** — proven by unplug test (down, held 60s+, at 14:50). Cheap Tuya firmware self-reporting a fake hostname. There is NO Nest hardware in this house |
| .209 | TY_WR | ✅ **Hot-water recirculating pump socket** (garage) — last Tuya standing after Sharky=.231. Switched OFF but plugged in, so radio stays up. Flap = weak garage signal |
| .204 | Linux | Amazon MAC — likely Blink Sync Module |
| .231 | Linux | ✅ **SHARKY** (robot vacuum) — proven 08-13 15:03: died the moment Jeff switched it off. Linux-based, hostname says only "Linux" |
| .214 | Blink-Device | one of the 6 Blink cameras |
| .199/.200/.202/.205 | wlan0 / (new) | ✅ **The 4 Sylvania SMART+ WiFi lamp plugs, living room** — Tuya port 6668 confirmed on all four 08-13 evening. NOT Echo Dots, NOT Bluetooth: earlier "pull test showed nothing" was a monitor watching the wrong IPs. CAN join HA via Smart Life re-pair if ever wanted |
| .170 / .224 | ESP_DFC785 / ESP_DFE142 | ✅ **Garage-fan socket / Jeff's bed-lamp socket** — Tuya IDs embed their MACs; the "mystery ESP8266s" were store-bought Tuya sockets all along. 🔴 **`.195` ESP_0BDE3B IS THE AMBIENT WEATHER CONSOLE, NOT A TUYA SOCKET — corrected 2026-11-15 from HA’s own device registry:** the device “My weather station” (Ambient Weather) is keyed `[["ambient_station","a0:20:a6:0b:de:3b"]]` with a matching `mac` connection, which is `.195` exactly. The mechanism agrees: it left the LAN at 17:22:37 on 11-15 and WU then answered the REST sensors **HTTP 204, empty** → `sensor.backyard_*` all `unknown`. **Which socket is the “remaining” Tuya one is UNRESOLVED** — only the two `00200661…` ids embed MACs, so do not re-guess it |
| .82 | none-6 | (?) unknown |
| .161 | none-5 | (?) unknown |
| .172 | (UUID name) | Angela's iPhone (private-address mode) |
| .223 | iPhone | Jeff's iPhone |
| .227 | unknownf66584925fe7 | (?) iOS-style private address |

| ~~.176~~ **.159 (DHCP, 2026-09-29)** | JeffsLapTop — 🔌 **HARD-WIRED Ethernet (Jeff 09-29), MAC `d8-c4-97-be-3d-5d`, profile Private; ProtonVPN runs on it (kill switch blocks LAN — see NETWORK_PLAN step 3)** | ✅ **Acer Aspire E5-576** — i3-8130U, 16 GB (2×8 GB dual-channel, verified), Crucial MX500 466 GB SSD. **Set up 2026-09-18:** now on **Loewen301-5G** (802.11ac, 433 Mbps), CCleaner removed + Clean-Beast + Bitwarden + Python installed, Proton VPN disabled, Ultimate Performance, never-sleep, sshd auto + watchdog, updates installed. 🔴 **RECURRING HARD FREEZE.** 58 unclean shutdowns since 02-2025, ~1 per 10 days, 3 on 09-18. Not power (frozen, not off), no WHEA, no bugcheck. **Suspect status 2026-09-18 evening:** (1) **RAM CLEARED as a cause of config** — both sticks read as a *matched* Timetec `TIMETEC-SD3-1600` pair, both rated+running 1600 at 1.35 V (mismatch theory dead); a Windows Extended memtest was armed but aborted (would have taken ~20 h, and Standard/Windows memtest is the weak tool anyway — MemTest86 on USB is the real check if RAM stays a suspect). (2) **Intel UHD 620 driver UPDATED 2019 `25.20.100.6615` → 2026 `31.0.101.2141`** via `pnputil` on `iigd_dch.inf` at ~8:17 PM (the `gfx_win` exe is a WinRAR SFX around `Installer.exe`; installed by INF, verified in the driver store). 🔴 **FROZE AGAIN ~9:45 PM** — no ping/no SSH, on never-sleep — **~90 min after the driver install and BEFORE a reboot that would fully reinitialise the new display driver.** So this occurrence does NOT clear or convict the driver; it needs a clean reboot on 2141 and then time. Needs a hard power-cycle to recover (same as prior freezes). **See OPEN_ITEMS.** **FILES 2026-09-18 10:06 PM:** the Acer's own OneDrive fails to sign in (`0x8004DE25`, a 2023-vintage cached credential OneDrive can't refresh — needs Jeff's password, which I don't handle). So its files come the same way the Lenovo's do: the Beast's open OneDrive share is **mapped as drive `O:`** (guest, no password, `AllowInsecureGuestAuth=1`, logon task `HCC-MapBeastAtLogon`, desktop shortcut "Beast Files (O drive)"). Proven by `dir O:\` from Jeff's own session. The broken OneDrive is **parked** (autostart removed, Run value saved as `OneDrive_PARKED_by_HCC`, account/app/local files intact) so it stops nagging; one sign-in re-enables it. Wake-on-WiFi tested and FAILS (QCA9377); Ethernet port has S5 WoL but jack is cracked/unplugged. |
| .173 | GarageLaptop | ✅ **Lenovo B570 (1068BAU)** — Pentium B960, 8 GB, Crucial MX500 466 GB SSD. **WIPED to Ubuntu 26.04 on 2026-09-18** (was Windows 10, name was "DellMasterBed"). Set up to match the Windows machines: auto-login (no password), never-sleep, lid-on-mains=ignore, sshd + watchdog, Chrome + Bitwarden + app shortcuts, GNOME themed Windows-like, auto-updates. WiFi = Qualcomm AR9285, **2.4 GHz only** (no 5 GHz hardware), −30 dBm. SSH as `jeffloewen`. Angela's client Dell is a separate corporate machine, not this entry. |
| .232 | esp32-6BFCA4 | ✅ **THE MOWER BOX** — confirmed 08-13 by 5-min heartbeat timing after the purge. The dormant esp32-21206C is a DIFFERENT board (?) |

**Every (?) row is a question only Jeff can answer** — fill them in as identified.

## Identifications 2026-08-13 afternoon
- **.164 WS-SD00PJBA = Angela's WORK COMPUTER** (Lenovo-built, corporate hostname), wired via house Cat6.
- **LAN-1 is the central Cat6 fan-out switch**, not a TV-stand cluster — its devices are in different rooms. TV stand physically holds only: J45/Beehive, soundbar, TV, the beast. (Second unmanaged switch's location: TBD, invisible by design.)
- **Sharky is ALIVE in HA** (docked, 100%, full telemetry) — the July "offline, needs power-cycle" note is stale. Sharky is a live suspect for .171 or .209.
- **.171 impostor behavior:** constant flap (up/down every 1–2 min) but never dies — battery-saver or weak-radio fingerprint, NOT a solid mains socket pattern. Unplug game (4 Smart Life sockets + Sharky dock) still the decider.
- Kodi: no dedicated HTPC — installed across multiple computers.

## Tuya endgame — FULLY SOLVED 2026-08-13
- **.171 = Angela's bed-lamp socket** (unplug test, 14:50; replugged, back online)
- **.231 = Sharky** (off-switch test, 15:03 — the "Linux" unknown all along)
- **.209 = hot-water pump socket** (last Tuya standing; off-but-plugged-in)
- 🔴 **.195 = THE AMBIENT WEATHER CONSOLE — corrected 2026-11-15** (was recorded here as “remaining Tuya socket, sleepy”). HA keys the device “My weather station” (Ambient Weather) on `a0:20:a6:0b:de:3b` = `.195`; it left the LAN 11-15 17:22:37 and WU then answered the REST sensors HTTP 204 empty. **Which socket is the “remaining” one is UNRESOLVED — do not re-guess `.195`.**
- .224 = Jeff's bed lamp, .170 = garage fan (MAC-embedded IDs)
- **.199/.200/.202/.205 = the 4 Sylvania WiFi lamp plugs** (Tuya port-scan, post-reset)
Every fake-hostname mystery on the network is now identified.

## Gateway changes 2026-08-14
- **2.4 GHz Mode: G/N -> B/G/N.** Done while troubleshooting a Kasa HS220 that would connect to its
  own setup AP but never join the WiFi. G/N excludes 802.11b; the HS220 is a b/g/n device. Change is
  purely permissive. Verified afterwards: all four Tuya sockets, B-Hyve, garage fan, RE200 and the
  mower box reconnected normally.
- **Guest SSID (LoewenGuest): DISABLED.** Jeff confirmed nobody uses it. One less broadcasting
  network and one less entry point. Reversible in the same Wi-Fi page.
- **Confirmed good and left alone:** WPA-2 (NOT WPA3 - would break older IoT), channel 1 fixed,
  20 MHz, SSID not hidden, WPS off, max clients 80, band steering off.
- Kasa still had not joined as of this change. Prime remaining suspect is the Kasa app offering
  **Loewen301-5G** in its network picker - the switch cannot see 5 GHz, so it accepts credentials
  and then hunts forever. Must be Loewen301.

---

# UPDATE 2026-09-03 — identifications CONFIRMED by MAC vendor, not guessed

**This is the label layer. The BGW320 still cannot rename devices — verified again 2026-09-03 by
logging into `/cgi-bin/ipalloc.ha` with the access code: the page offers `Allocate` (fixed DHCP)
and nothing else. There is no nickname field. Device nicknames are an AT&T Smart Home Manager
feature, not a gateway one.** So this table remains the only rename layer, exactly as the 08-13
session concluded.

Method: vendor prefix looked up per-OUI (first three octets only — never the full MAC) and
cross-checked against timestamps and open ports. No guessing.

| IP | MAC / OUI | vendor | identification | evidence |
|---|---|---|---|---|
| **.187** | `44:67:55:43:3e:52` | **Orbit Irrigation** | 🟢 **B-Hyve "Water Hog" irrigation timer** | Joined 2026-09-03 **14:25:54**; Orbit's cloud `last_connected` reads **14:25:45 CT** — 9 seconds apart. Hostname self-reports `espressif` (it is ESP-based), which is why it does NOT look like a timer in the gateway list. |
| **.186** | `fc:49:2d:...` | **Amazon Technologies** | 🟢 **Echo Dot, living room** | Re-plugged by Jeff 2026-09-03; appeared 14:05. Hostname `none-2`. |
| **.208** | `30:e1:71:44:4b:d6` | **Hewlett Packard** | 🟢 **HP OfficeJet 4650 printer** (hostname `HP444BD6`) | Ports **631 (IPP) + 9100 (JetDirect) OPEN, 445/139 closed**. ⚠️ It briefly looked like a GaragePC candidate — it is not. |
| **.177** | `36:dc:76:e7:50:40` | (iOS private MAC) | Jeff's iPhone **today** | ⚠️ The old map lists Jeff at `.223` — DHCP has moved. Do not treat those rows as fixed. |

## 🔴 Where the B-Hyve actually sits, and why it matters

**It is on the GATEWAY radio (`Loewen301`, ch 1), NOT on the RE200.** Confirmed from the RE200's
own client list (`status?form=ap_status`), which showed 6 clients at 14:26 and **not `.187`**.
Gateway rates it **4 bars**.

⚠️ **DO NOT use the gateway's "Connection Type" column to decide which AP a device is on.** Proven
wrong 2026-09-03: Jeff's iPhone showed as `Wi-Fi | 2.4 GHz` on the gateway **while the RE200
simultaneously listed it as one of its own clients**. The RE200's client list is the only reliable
source for that question.

**Congestion argument for wanting it on the RE200** (measured, `netsh wlan show networks mode=bssid`):
gateway ch 1 utilisation **44%**, RE200 ch 6 **23%**. Same SSID, same PSK on both — a correct
roaming setup, so a client chooses for itself and this one chose the gateway.

## Why the timer was dark for 21 days

`last_connected` was frozen at **2026-08-13T18:30:52Z** — the same day this census retired the
extender fleet. The SSIDs those units broadcast (`Loewen301_Ext` from the Wireless-N repeater,
`Loewen301-EXT`/`-EXT5G` from the D-Link DAP-1520) **no longer exist**; an air scan on 2026-09-03
found only `Loewen301`, `Loewen301-5G`, `LoewenGuest` and neighbours. Same failure as the GaragePC.
Fixed by re-provisioning through the B-hyve app's **Update Wi-Fi Settings** — see
`docs/utilities/bhyve_wifi_reconnect.md`. ⚠️ **Jeff checked and the app did not display the old
SSID, so the orphan theory fits the timeline but was never directly confirmed.**

## 🔴 THE ENTIRE NETWORK CORE IS IN THE MASTER BEDROOM (Jeff, 2026-09-22 8:09 AM)

**Jeff: *"The j45 beehive sits on top of the beast."*** Combined with the 6:37 AM layout and the
photo of the bedroom dresser, that puts **three critical things in one corner of one room**:

| in the master bedroom | |
|---|---|
| **BGW320 gateway** `.254` | the white unit on the dresser |
| **The Beast / 301Server** `.194` | |
| **J45 Beehive** `.66` | **sitting on top of the Beast** — so Home Assistant **and the Zigbee coordinator and its antenna** are here too |

### Two consequences, and both are measurable rather than theoretical

**1. 🔴 ZIGBEE RADIATES FROM THE MASTER BEDROOM**, not from the middle of the house. Every LQI
number in `zigbee_mesh_routers_2026-08-27.md` is *distance from this corner*. The mailbox at the
street, the garage sensors and the kitchen leak sensors are all reaching back here. **This is the
missing context for the 2026-09-15 antenna experiment** — the front-of-house sensors improved and
the kitchen/garage/back ones dropped when the whip was tilted, which is exactly what an antenna in
*this* room would do.

**2. 🔴 THE B-HYVE IS AS FAR FROM THE GATEWAY AS THIS HOUSE PHYSICALLY ALLOWS** — and it chose
the gateway anyway, over an RE200 sitting **one brick wall** from it. Measured 2026-09-22 06:16:
**256 ms average, 487 ms peak, 5% loss**, against the RE200 at **1 ms / 0%** in the same minute.
That is not a marginal preference; it is a sticky client holding the worst available link.

✅ **AND THE UPS ALREADY COVERS ALL THREE — corrected 2026-09-22 8:14 AM.**

🔴 **I wrote “whether the UPS covers the other two is not recorded” into this file without
searching for it. It WAS recorded.** Jeff: *“Read the file! The uninterrupted power supply has the
J45 the beast the AT&T modem on it. The only thing that is not on the uninterrupted power supply is
the sound bar and the Vizio TV.”* The record backs him — a prior session wrote:
*“none of those three are on the UPS — per the record only the Beast, Beehive, the gateway, the
switch and the sync module are.”*

| on the **APC BN600** | deliberately OFF it |
|---|---|
| **J45 Beehive** · **The Beast** · **AT&T gateway** · network switch · sync module | **the sound bar** and the **Vizio TV** |

The sound bar exclusion is settled twice over in Jeff's own words — 08-29: *“that Vizio can speaker
can be removed it’s the sound bar for the tv and does nothing anyway”*, and 09-10: *“Vizio is the
sound bar and it was taken out.”* **Do not re-raise it.** Keeping a TV and a sound bar off the
battery is correct design — they are the biggest draw and the least important load.

🔑 **So the single-room concentration is a DESIGNED one, not an accident.** Gateway, Beast and
Beehive are together *because* they share one protected supply. That answers the risk I raised: the
common-mode failure is a breaker or a physical accident, **not** a power blip — the blip case was
solved on 08-21 and proven end to end with a real ride-through.

## 📍 PHYSICAL LAYOUT — WHERE THE RADIOS ACTUALLY ARE (Jeff, 2026-09-22 6:37 AM)

**This was never written down, and without it the B-hyve numbers look like a mystery. With it they
are obvious.** Jeff, verbatim: *"The RE200 is in the office which is closest to the B-hyve which is
on the outside wall of the office going through the brick wall. The main modem is in the master
bedroom, which is the other end of the house."*

| thing | where |
|---|---|
| **BGW320 gateway** (`.254`) | **MASTER BEDROOM — far end of the house** |
| **RE200 wired AP** (`.196`) | **OFFICE** |
| **B-hyve "Water Hog"** (`.187`) | **On the OUTSIDE WALL OF THE OFFICE** — one brick wall from the RE200 |

### 🔑 SO THE TIMER IS A FEW FEET FROM THE RE200 AND IS TALKING TO THE FAR END OF THE HOUSE INSTEAD

That is textbook **sticky-client** behaviour: it associated with the gateway at some point — most
likely while the RE200 was down, being reset, or during the 08-13 extender retirement — and 802.11
gives a client **no obligation to roam** once associated. It will hold a bad link until it drops
completely rather than move to a better AP. **Same SSID and same PSK on both radios means nothing
ever forces the decision.**

**This is what that looks like in numbers** (measured 2026-09-22 06:16, 20 packets, control taken in
the same minute):

| target | avg | peak | loss | path |
|---|---|---|---|---|
| **B-hyve `.187`** | **256 ms** | **487 ms** | **5%** | across the whole house to the master bedroom |
| RE200 `.196` | 1 ms | 6 ms | 0% | wired |
| Gateway `.254` | 0 ms | 1 ms | 0% | wired |

⚠️ **And it got WORSE after Jeff reset it that morning** — 68 ms / 0% loss at 05:11, then 256 ms /
5% loss at 06:16. **A reset does not help a sticky client; it can re-stick to the same wrong AP.**
That is the evidence that settles it: the answer is not another reset, it is removing the choice.

🟢 **One brick wall at a few feet beats a whole house of drywall, joists and appliances.** Dedicating
the RE200 is not a marginal improvement here — the correct AP is practically touching the device.

## 🔴 DECISION 2026-09-22 — THE RE200 IS DEDICATED TO THE B-HYVE

**Jeff, 2026-09-22 6:02 AM: *"We are going to have to dedicate the RE200 to the B-hyve or it will
keep dropping."*** This settles the question he first raised on **2026-09-03** and that was never
answered: *"I don't know what we gotta do to get it to hook into that."*

### Why nothing else works
The RE200 broadcasts **the same SSID and the same PSK as the gateway**. That is a correct roaming
setup, which means **the client chooses for itself** — and the timer keeps choosing the gateway.
**There is no way to pin a client to one AP when both look identical to it.** Not MAC filtering on
the RE200 (the timer would still prefer the gateway), not a reset, not re-pairing.

### Measured 2026-09-22 05:11, and this is what "dropping" looks like before it drops
| target | avg | peak | loss |
|---|---|---|---|
| **B-Hyve timer `.187`** | **68 ms** | **116 ms** | 0% |
| RE200 `.196` | 1 ms | 3 ms | 0% |
| Gateway `.254` | 0 ms | 1 ms | 0% |

**It was associated and answering the whole time.** A ping test that only asks "is it up" would have
called this healthy — it is 68x the latency of everything else on the LAN. Congestion measured
2026-09-03 backs it: gateway ch 1 at **44%** utilisation, RE200 ch 6 at **23%**.

### THE PLAN
1. **Rename the RE200's 2.4 GHz SSID** to something distinct — e.g. `Loewen301-IoT`. Admin at
   `http://192.168.1.196`, password in `HCC_ACCESS.md` §5.
   🔴 **10 login attempts before lockout and 2 are already used.** Get it right first try.
2. **Consider disabling the RE200's 5 GHz** (`Loewen301-5G`). The B-hyve is 2.4-only, so 5 GHz only
   invites other clients onto an AP we are dedicating.
3. **Re-provision the timer** — B-hyve app → **My B-hyve → Devices → Water Hog → Update Wi-Fi
   Settings** → pick the new SSID. 🔴 **NEVER Pairing Mode — Orbit's own words: *"putting the
   device in pairing mode will also Factory Reset the device,"* which wipes all six zone programs and
   the `IRR_FLOW` model built on them.** See `docs/utilities/bhyve_wifi_reconnect.md`.
4. **Re-measure the ping.** If it does not come down near the RE200's 1 ms, the radio is the problem,
   not the AP.

### ⚠️ THE ACCEPTED COST — Jeff should know this going in
The RE200 had **5 clients attached** as of 2026-09-03, **including the office printer at `.208`**.
Renaming its SSID drops every one of them back onto the gateway radio — the congested one. Nothing
breaks permanently (the `Loewen301` SSID still exists on the gateway), but the printer and whatever
else was benefiting from ch 6 lose it. **That is the price of dedicating the AP, and it is the point.**

### ✅ RETRACTED 2026-09-22 — "HA HAS ZERO B-HYVE ENTITIES" WAS WRONG

I reported that at 06:0x and it is **false**. **All six zones exist and report normally:**
`switch.z1_front_right` (station 1) · `switch.z2_front_left` (2) · `switch.z3_back_left` (3) ·
`switch.z4_back_right` (4) · `switch.z5_right_side_drive` (5) · `switch.garden` (6) — all `off`.

🔑 **WHY I GOT IT WRONG, because the mistake is reusable:** I filtered entity ids for
`bhyve|orbit|irrigation|zone_`. **Not one of those strings appears in the names.** The zones are
named after where they water, not after the vendor. That is precisely the trap SESSION_START §0
names: *"searching for the DEAD plan and finding nothing does not mean nothing is documented."*
An empty match on the wrong term became a confident claim that a whole subsystem was missing.

✅ The real list was already written down in `docs/mower/gps_firmware_coworker_findings_2026-08-11.md`
and I only found it because a read gate forced that file open. **These entities also expose a
`station` attribute** (`switch.garden` → `station: 6`) which is authoritative — use it instead of
parsing digits out of the name.

## Still unidentified — do not re-guess these
`.198 CMWC1ZZABR` · `.166 dp-730602E4` · `.183 espressif` (`28:05:A5`, an **RE200 client**) ·
`.82 none-3` · `.161 none-4` · `.182` (RE200 client, `BE-79-DD-6C-A6-5B`, locally-administered
address = a randomised phone/tablet MAC).

---

## 2026-10-15 — "I want to go to Network and see all the computers" — THREE separate faults

**Jeff:** *"the ability to work with the other computers is still sketchy I want to be able to go
to network and see all the computers, also there is to be no passwords behind the router."*

`Verify-Network.ps1` gave **44 PASS / 2 FAIL**, both on the Acer. Three independent problems were
stacked on top of each other, and only one of them was the SMB credential issue everyone assumes.

### 🔴 FAULT 1 — one dark laptop killed the logon script for every machine

`C:\Users\jeffl\map-network.log`, from the 10-14 logon:

```
==== Wed 10/14/2026 21:24:44 ====
-- IPC$ Guest sessions BY NAME
The command completed successfully.     <- JEFFSLAPTOP worked
^C                                      <- died here on the dead GARAGELAPTOP
```

**`net use` against a switched-off host BLOCKS.** The Lenovo was unplugged in the garage, so one
dark machine took down the script and every machine after it in the list. Proven by hand:
`net view \JEFFSLAPTOP` returned **`System error 5, Access is denied`**, and after a single
`net use \JEFFSLAPTOP\IPC$ /user:Guest ""` it listed `C`, `jeffl`, `Users` and the printer.

✅ **Fixed:** `HCC-Scripts\Map-NetworkNames.ps1` replaces the `.cmd` body. Every host is
**reachability-tested with a short timeout and SKIPPED if dark**, so an off machine is a logged
skip that can never block the others — proven with a fake dead host, **2 seconds instead of a
hang**. And it now runs **every 15 minutes as well as at logon**, because IPC$ sessions are torn
down when idle and a machine that was off at logon used to stay unbrowsable until the next logon.
Task `HCC-Map-Lenovo-SMB` repointed at it, hidden window, result 0.

### 🔴 FAULT 2 — `fdPHost` was STOPPED on the Beast

**`fdPHost` (Function Discovery Provider Host) is the CLIENT half of discovery** — it is what lets
*this* PC find others. `FDResPub` is the publisher half, which lets others find *this* PC. FDResPub
was running; **fdPHost was Stopped despite being set to Automatic**, and it had been Running
twenty minutes earlier in the same session, so it stops on its own.

**With fdPHost stopped, Explorer's Network node cannot discover anything** — which is exactly the
reported symptom, and it is invisible unless you check both halves. ✅ Started, confirmed
Automatic. **If "see all the computers" regresses, check fdPHost FIRST** — not shares, not
permissions.

### ✅ NOT A FAULT — wsdd on the Lenovo, and a correction

A Linux/Samba box is invisible in Windows Explorer's Network without a WS-Discovery daemon.
⚠️ **I first reported wsdd as inactive. That was wrong — I checked the wrong unit name.** The unit
is **`wsdd-host.service`**, not `wsdd.service`; it is **active and enabled**, bound to
`192.168.1.158:3702` and the multicast group `239.255.255.250:3702`, and it started at
**13:03 today** when Jeff plugged the laptop back in. Ubuntu 26.04, package `wsdd 2:0.8-5ubuntu1`.
**Use `systemctl is-active wsdd-host`, never `wsdd`.**

### ⚠️ `net view` with no arguments is NOT a discovery test

It returns **`System error 6118 — the list of servers for this workgroup is not currently
available`**. That is the old **Computer Browser** list, which is dead on modern Windows. Explorer
uses WS-Discovery instead. **6118 is not evidence of a fault** and chasing it wastes a session.

### 📌 "No passwords behind the router" — what that rule can and cannot cover

It covers **LAN resources**: machine-to-machine file shares, printers, the Beehive. Those are
Guest/no-password and guarded by `Verify-Network.ps1` §6/§7.

🔴 **It cannot cover email, websites, or any internet service.** Those credentials are checked by
Xfinity, Google and each site — nothing on the router or on the LAN can waive them, and no setting
here will stop them asking. **That is what Bitwarden is for**, and the split is deliberate: the
same §6 that proves no password is needed on the LAN also proves `.ssh`, `.claude`, `AppData` and
`iCloudDrive\HCC-secrets` are still **refused to guest**. Open network, fenced keys.

### 2026-10-15 17:2x — Acer → Beast PROVEN, and how to prove it next time

🔴 **The actual bug: the Acer's `map-beast.cmd` opened a Guest IPC$ session to `\BEAST` but
never to `\301SERVER`.** `BEAST` is only a hosts-file alias; **`301SERVER` is the real computer
name, and that is what Explorer's Network node connects to.** To the SMB redirector those are two
different servers — the identical trap already recorded for `\NAME` vs `\IP`, wearing an alias
this time. Added the `301SERVER` line; backup `map-beast.cmd.bak-20261015`.

⚠️ **`net use` over SSH CANNOT verify this, and I wasted two rounds proving it to myself.** Each
SSH login is its own logon session with its own SMB session table, so a session opened by Jeff's
logon task is invisible to an SSH probe, and a session opened over SSH vanishes with it. The
Acer's `net use` read "no entries" the whole time the task was working perfectly.
**[[reference_ssh_cannot_prove_console_session]] says exactly this. Read it before testing SMB.**

✅ **What IS valid evidence: make the task log its own result, then run the task.** The script was
writing `>nul 2>&1`, so three weeks of runs proved nothing. Now it appends every `net use` result
plus a `net view \301SERVER` proof. Fired it at 17:2x and it recorded, from inside Jeff's session:

```
net view \301SERVER -> ClipArchive, D, HP printer, Jeff, OneDrive, SETUP, Users
OK    \301SERVER\IPC$     Microsoft Windows Network
OK    \BEAST\IPC$         Microsoft Windows Network
```

🔑 **A silent command cannot be audited later.** If a scheduled task matters, it logs what it did.

⚠️ Noted, not yet a fault: the Acer's `\GARAGELAPTOP\IPC$` shows **Disconnected** rather than OK.
Windows reconnects those on access, so it is normal idle behaviour — **but if the Lenovo ever asks
the Acer for a password, that line is the first place to look.**

### 2026-10-15 18:3x — the video handoff was DEAD in one direction, silently

**Jeff:** *"if I need to finish a utube vidio out there it will pull up."*
That is the 2026-09-19 feature. It was **half broken, and the status check said nothing.**

🔴 **BOTH WINDOWS RECEIVERS WERE NOT RUNNING.** `HCC-HandoffWatcher` on the Beast and the Acer
both read state **Ready** (= not running) with `LastTaskResult 3221225786` = **0xC000013A**, the
process was killed. The Beast's own log shows `watcher up` at the 10-14 logon and then **nothing
for 21 hours.** The relay was fine and the Lenovo's `garage-handoff.service` was fine — so
**Beast → garage worked and nothing could come back.** `Verify-Network` §8 passed throughout,
because it checks the watchers are *armed*, not that they are *alive*.

✅ **Started both** (Beast PID 3320, Acer PID 14372) and **proved the round trip**: posted to
`/send?to=beast`, and 3 s later the watcher logged
`18:39:48 OPEN https://toro1-5rz.pages.dev/?handoff-test=1`, queue `consumed: True`.

✅ **Durable fix: a 10-minute repeating trigger on both watcher tasks**, with
`MultipleInstances=IgnoreNew` so a live watcher is left alone and a dead one is replaced within
ten minutes. They were logon-only, so once killed they stayed dead until the next logon — the
same shape as the clock not coming back after an unattended reboot.

🔑 **"Ready" on a task that is supposed to run FOREVER means DEAD, not healthy.** A long-running
watcher must be checked by live PID, not by task state. Verify-Network should assert a PID here.

### Where the two halves live — they are NOT in the same browser

| Machine | Browser | Bitwarden | SEND TO bookmarklets |
|---|---|---|---|
| Beast | **Edge** | ✅ | ✅ |
| Beast | **Chrome** | ✅ | ❌ **none** |
| Acer | Edge | ✅ (policy) | ✅ |
| Lenovo | Chrome | ✅ signed in | via its own installer |

⚠️ **On the Beast, only EDGE has both.** `Install-GarageBookmarklet.ps1` writes to Edge's
bookmarks bar only; Chrome's bar is empty. **If Jeff watches YouTube in Chrome on the Beast, he
has no SEND TO button.** Deliberately not fixed blind — that installer's own header records that
editing a Chromium bookmarks file without clearing the integrity MAC makes the browser **silently
discard every bookmark**, which has already cost this project a bookmarks bar once.

⚠️ **I reported "Bitwarden not in Edge on the Beast" earlier today. Wrong** — I tested the CHROME
extension id against Edge. The store ids differ: Chrome `nngceckbapebfimnlniiiahkandclblb`,
Edge `jbkfoedolllekgbhcbcoahefnbanhhlh`. An Edge force-install policy was added on the Beast
anyway, so a profile reset cannot lose it.

**How the timestamp works**, so nobody re-derives it: the bookmarklet reads
`document.querySelector('video').currentTime`, strips any existing `&t=`, and appends
`&t=<seconds>s`. It is **not** YouTube's own Continue-watching — that was evaluated 2026-09-19 and
rejected as a maybe rather than a will. It works on **any HTML5 `<video>`**, not just YouTube.

---

# ✅ RE-VERIFIED TOPOLOGY — Tue 2026-10-20 5:20 PM, after Jeff's office cable run + new 10-port switch

**Every line below was read from the BGW320's own `devices.ha` / `lanstatistics.ha` /
`broadbandstatistics.ha` tables this evening, not carried forward.** Jeff: *"I got the new
ethernet cable run back to the office so the RE 200 is back up. I also installed the new 10 port
switch."* (**"RW 200" = the RE200.** It had been **down 2 weeks** — Jeff, same conversation.)

## Which gateway port is which — settled by arithmetic, not assumption
`lanstatistics.ha` reports two Ethernet interfaces: **`5G Ethernet` = 4 active / 2 inactive** and
**`Ethernet` = 3 active / 1 inactive**. Those counts match the device table exactly, which is what
identifies the ports:

| Port | Speed class | What is on it |
|---|---|---|
| **LAN-1** | **the 5 Gbps port** | 🆕 **THE NEW 10-PORT SWITCH** — 4 live behind it: `.66` Beehive · `.104` Main-Bedroom-2 · `.184` AirTV3 · `.222` NTV300. Inactive: VIZIOCastAudio9927, JeffsLapTop |
| **LAN-2** | 1 Gbps | **the Beast `.194`** — ⚠️ **wired STRAIGHT to the router, NOT through the switch** (Jeff corrected this mid-session; a 1 Gbps reading on the Beast proves the gateway port, *not* the switch) · KitchenPC `.192` off |
| **LAN-3** | 1 Gbps | 🆕 **the office cable → RE200 `.196`**, plus `.164` WS-SD00PJBA appearing on the same port = a client the RE200 is bridging |

🔑 **The RE200's office cable lands on the gateway's LAN-3 directly — it does NOT go through the
new switch.** Do not "tidy" it onto the switch; a dedicated port is better.

## PROOF THE SWITCH IS WORKING — three devices migrated WiFi → gigabit Ethernet
Not "the link is up". The same three devices appear **twice** in the device table, the WiFi entry
going `off` and the Ethernet entry coming `on`, inside a 40-minute window:

| Device | Was | Became |
|---|---|---|
| WS-SD00PJBA | `.173` Wi-Fi 5 GHz, off **16:46:56** | `.164` **Ethernet LAN-3**, on 17:17:51 |
| Main-Bedroom-2 | `.229` Wi-Fi 2.4 GHz, off **16:57:48** | `.104` **Ethernet LAN-1**, on 17:18:01 |
| NETGEAR NTV300 | `.201` Wi-Fi 2.4 GHz, off **17:01:38** | `.222` **Ethernet LAN-1**, on 17:17:51 |

All four LAN-1 devices negotiate **1000Mbps fullduplex**. Side benefit: three clients left the
2.4 GHz radio, which had 27 of them.

## 🔎 A DOCUMENTED UNKNOWN IS NOW CLOSED: the AirTV is `.184`, WIRED
`.184` reports itself **`AirTV3`**, MAC **`88-b6-ee-c7-06-e4`** — the AirTV's physical label reads
`88:B6:EE:C7:06:E5`, i.e. **the adjacent MAC on the same device** (its wired NIC vs its radio).
It is on **Ethernet LAN-1**, through the new switch, last activity 17:17:53.
⚠️ **This does NOT revive the old `.166` guess.** `.166` (`dp-730602E4`, `00-fc-8b-23-64-87`) is a
different OUI and **remains unidentified** — the 2026-08-27 disproof stands. Also re-confirmed by
OUI tonight: **`.187` = `44:67:55` Orbit Irrigation = the B-Hyve**, exactly as the 09-03 correction said.

## WAN — healthy, zero errors
`FIBER` · `Broadband Connection: Up` · Lightspeed · WAN IP `208.188.36.113` ·
**Current Speed 10000 Mbps full duplex** (that is the ONT/PON link rate, not the plan tier) ·
`PON Link Status: OPERATION (O5)` · **Receive Errors 0 · Transmit Errors 0 · Collisions 0 ·
Drops 0** across 654 M received / 222 M transmitted packets. DHCP: 52 of 443 leases allocated.

## Measured throughput, 5:15 PM
**834.3 Mbps down** (200 MB in 2.01 s, cachefly) · **218.4 Mbps up** (50 MB in 1.83 s, Cloudflare).
🔑 **Un-tunnelled — verified, not assumed:** `warp-cli settings` reports `Mode: DnsOverHttps` and
`Packet Tunnel: false`, and `api.ipify.org` returns **`208.188.36.113`, the gateway's own WAN IP**.
That is FAST mode (`Go-Fast.ps1` = `mode doh`), so there is no VPN speed cost in these numbers.
⚠️ `warp-cli status` saying **`Connected`** does NOT mean a tunnel — in DoH mode it only means the
DNS proxy is up. **Read the mode and the public IP; never infer a tunnel from `Connected`.**
`speed.cloudflare.com/__down` returns **403** on this machine — use another source for down tests.

## Max-speed audit of the Beast's NIC — nothing left to tune
Realtek PCIe GbE, **1 Gbps full duplex, Auto Negotiation**, `MediaConnectionState=Connected`,
and over 23.42 GB received / 4.76 GB sent: **RX errors 0 · RX discards 0 · TX errors 0 · TX discards 0.**
Energy-Efficient Ethernet **Disabled** · Green Ethernet **Disabled** · Power Saving Mode **Disabled** ·
Flow Control Rx & Tx · all IPv4/IPv6/TCP/UDP checksum offloads on · LSO v2 on · Interrupt Moderation on ·
Jumbo Frames off (**correct** — enabling it without end-to-end support breaks mixed networks) ·
TCP autotuning `Normal`, congestion provider `CUBIC`.
🔑 **834 of a theoretical ~940 Mbps is ~89% of a gigabit NIC on a single TCP stream — this machine
is done.** Its ceiling is the **gigabit NIC itself**, so moving it to the 5 Gbps LAN-1 port would
gain nothing. Beyond 1 Gbps needs a 2.5G/5G NIC; price one before naming any model.

## Radios as configured
2.4 GHz `Loewen301` ch **1 fixed**, 20 MHz, 27 active clients · 5 GHz `Loewen301-5G` ch **52+149
automatic**, 80 MHz, N/AC/AX, 4 active clients · Guest `LoewenGuest` **ON**, WPA-2, `192.168.2.0/24`.
Radio error counters: 2.4 GHz TX-err 413 / RX-err 4; 5 GHz RX-err 1742 — small against 83 M / 45 M packets.
⚠️ **Weak 2.4 GHz clients dragging airtime** (a slow client holds the channel): **`.109` android at
-75 dBm with 8,774 TX errors** and **`.209` TY_WR at -78 dBm** (342 err, 13 disassoc / 23 deauth).
Both are at the far end that **had no RE200 for two weeks** — re-measure their dBm now the office AP
is back before doing anything about them. `.214` Blink shows 96 disassoc / 189 deauth (its own churn).

## Still dark after the rewiring — none of these are switch or cable faults
- 🔴 **Kidde `.134`** — gateway last activity **10:33:20**, `Status off`, **absent from ARP entirely**; 26 HA entities `unavailable` ~5 h. **Tested and disproven tonight: it is NOT part of a network event** — a scan of every client whose last activity is today shows the Kidde is the *only* device that dropped at 10:33. The RE200 cannot be the cause either (down 2 weeks).
- 🔴 **`light.garage_repeater`** — `unavailable` 6.8 h. Zigbee, so unaffected by any of tonight's Ethernet work. Its 10:33 coincidence with the Kidde is **a coincidence, not a shared cause** — different radios, and no other client dropped then.
- 🟡 **Weather station outdoor array** — 16 of 21 entities `unavailable` ~8 h while the **indoor** ones are live and fresh (inside temp 68.2 °F, humidity 52, pressure 29.42 at 0.9 min old). **The console is fine; the outdoor unit is not reporting** — consistent with the standing lithium-AA + solar-panel item, not with anything rewired today.


---

# 2026-10-24 - THE CABLE RUNS ARE IN. Jeff's report, Sat 9:0x AM.

**Source: Jeff, verbatim, 2026-10-24.** *"all the ethernet cable has been run one line to the
garage another line to the clock the new line to the office and the Rw 200 in there also the line
to the kitchen HP computer there is also a five port switch being added to the garage. We've got
the new 10 port switch right at the modem and there's also a port switch there as well that
everything's being fed from with all cat8 cable runs."*

CLEARLY MARKED: the table below is **Jeff's account of the physical work**, not a gateway reading.
The 10-20 entry above IS gateway-verified. A port-by-port re-verification is owed once the garage
5-port switch is actually in and everything has been up long enough to show in `devices.ha`.

## The runs, as built

| Run | Lands on | Status | Notes |
|---|---|---|---|
| **Garage** | 5-port switch in the garage | 🟡 **switch BEING ADDED** | Feeds GaragePC + whatever else goes out there. The Zigbee **Garage Repeater is Zigbee, not Ethernet** - this run does nothing for it |
| **Clock** | the J45 / grandfather clock corner | ✅ run | Pairs with the 50 ft analog audio run - see the clock section below |
| **Office** | RE200 (`RW 200` = the **RE200**) | ✅ run | Replaces the 10-20 run; the RE200 had been down 2 weeks before that |
| **Kitchen HP** (`KitchenPC`, Ubuntu 26.04, `jeffloewen@KITCHENPC`) | gateway / switch | ✅ run | Was `.192`. Takes it off 2.4 GHz |
| **Core at the modem** | **new 10-port switch** + a second switch | ✅ in | Jeff: *"everything's being fed from"* the pair |

**Cable: Cat8 throughout.** ⚠️ **Do not re-litigate the Cat8-vs-Cat6 question** - it was settled in
`docs/network/structured_wiring_plan_2026-10-17.md` section 1 (*"Cat6 was not a mistake, and Cat8
buys you nothing here"*). The cable is bought and pulled. The plan document's conclusion stands as
**advice that was not taken, and that is fine** - Cat8 is not worse, only dearer. Nothing to fix.

## What this changes, and what it does NOT

- 🟢 **Every wired client leaves the 2.4 GHz radio.** That radio had **27 active clients** on 10-20
  and two measured weak ones dragging airtime (`.109` android -75 dBm / 8,774 TX errors, `.209`
  TY_WR -78 dBm). Moving the KitchenPC and the garage machines off it is a direct, measurable win
  for everything *else* still on 2.4 GHz - the Zigbee-adjacent IoT clients especially.
- 🔴 **It does NOT help Zigbee.** The Garage Repeater, the leak sensors, the contact sensors and
  the siren are 802.15.4. No Ethernet run touches them. If the Garage Repeater is unavailable,
  that is still a Zigbee question - see `docs/zigbee/zigbee_mesh_routers_2026-08-27.md`.
- 🔴 **It does NOT help the Kidde.** That is Wi-Fi + its own cloud, and the cloud is the recurring
  failure (OPEN_ITEMS #240).
- 🟡 **The RE200's dedicated gateway port.** On 10-20 the office cable landed on **LAN-3 directly,
  not through the switch**, and that was deliberate. If the new office run has been moved onto a
  switch, re-check it - a dedicated port was better for the B-Hyve's sake
  (`DECISION 2026-09-22 - THE RE200 IS DEDICATED TO THE B-HYVE`, above).

## ✅ RE-VERIFIED 11:1x AM - the 09:0x parse above was a PARSER BUG, not a network fault

**The morning pull found only 28 of the page's 75 `MAC Address` rows** because the parser paired
fields as one flat alternating list across the whole page; a device with a different field count
desynced every row after it. Fixed by splitting the page into per-device chunks anchored on each
`MAC Address` label first, **then** pairing within each chunk. Recovered **75/75 - matches the raw
label count in the page exactly**, so this parse is trustworthy where the morning one was not.

**41 on / 34 off.** Live connections: **32 on Wi-Fi 2.4 GHz · 2 on Wi-Fi 5 GHz Radio-2 · 1 on Wi-Fi
5 GHz Radio-1 · 6 wired** (4× LAN-1, 1× LAN-2, 1× LAN-3).

**This confirms the 10-20 port map, it does not contradict it:**

| Port | Live now |
|---|---|
| LAN-1 (5 Gbps, the 10-port switch) | `.66` Beehive · `.104` Main-Bedroom-2 · `.184` AirTV3 · one unnamed device (Wistron-made, OUI only, no hostname) |
| LAN-2 | `.194` the Beast - still direct to the gateway, not through the switch, as decided 10-20 |
| LAN-3 | `.164` WS-SD00PJBA - the RE200-bridged client, same port the RE200's own uplink uses |

🔴 **ONE REAL REGRESSION FOUND, not assumed:** NETGEAR NTV300 has **two MAC addresses on file**
(wired NIC vs Wi-Fi radio, same pattern as the AirTV). Its **Ethernet LAN-1 entry went `off` Fri
10-23 13:51:23** and it is now back on as a **Wi-Fi 2.4 GHz mesh client** instead. The 10-20 win
(*"three devices migrated WiFi → gigabit Ethernet"*) has partly reverted for this one device
sometime Friday afternoon - worth a look if whatever cable/switch port it was on got bumped.

Not yet re-run: `lanstatistics.ha` (returned a connection failure this pull, status 000) and
`broadbandstatistics.ha` - the WAN-health and interface-count cross-check from 10-20. Re-pull both
before trusting a port *count* claim; the device-level census above is solid on its own.

---

# 2026-10-24 - CAMERA MOVED AND RENAMED: `back_left` is now **"Roof cam"**

**Jeff:** *"The back yard left camera is now on the weather station mast and working great"* /
*"The camera is now named Roof cam"*.

| | |
|---|---|
| **entity_id** | **`camera.back_left` - UNCHANGED.** HA does not rename entity_ids on a device rename |
| **friendly_name** | **`Roof cam`** (also `Roof cam Battery`, `Roof cam Motion`, `Roof cam Temperature`, `Roof cam Wi-Fi signal strength`, `Roof cam Camera motion detection`) |
| **Wi-Fi** | **-37 dBm** on the mast. For scale, the backyard Blink reads **-74**. This is now one of the strongest clients in the house |
| **New field of view** | **THE FRONT.** Elevated, looking down the driveway and out over the street - road junction, mailbox, neighbours' houses, the street light. It is **not** a back-yard camera any more |

🔴 **THE RENAME DID NOT REACH HA ON ITS OWN.** Before a config-entry reload, HA still held the old
device and go2rtc served a **byte-identical cached still** (`md5 fda13cb67111861a2f2cda6348a7b1d9`)
on three consecutive pulls - **including one taken after `blink.trigger_camera`**. That is the
documented Blink stale-device shape, and it is exactly why a frame must be **md5-compared before
being called current**. `homeassistant.reload_config_entry` on the blink entry fixed it; that is
the same call `hcc_blink_auto_heal` already uses, so it is a known-safe lever on this box.

## 🔴 STILL OWED ON THIS CAMERA - do not assume any of it is done

1. **`back_left` is now a lying name** in the entity_id, the **go2rtc stream name**, the HomeKit
   target `camera.ai_back_left_live`, the app, and `switch.z3_back_left`. Renaming reaches into
   the frozen camera stack, and **pointing HomeKit at the wrong entity is the single fastest way
   to destroy the popups** (`docs/incidents/camera_fixes_2026-08-21.md`). **Needs Jeff's explicit
   go-ahead and a `Verify-CameraStreams.ps1` before and after.**
2. 🔴 **ALERT FATIGUE IS THE REAL RISK, AND IT IS A SECURITY FAILURE, NOT AN ANNOYANCE.** This
   camera used to watch a private back yard. It now watches a **public street**. Cars, walkers and
   neighbours will trip it all day, and `hcc_ai_notify_v2` is the *"person never muted"* path. The
   10-24 quiet-hours work stops it waking the house, **but says nothing about the daytime.** The
   AI zones/masks were tuned for the old view and are now meaningless. Re-zone before the volume
   teaches Jeff to ignore the alerts - that is the Aug 10-14 failure mode, 48 h of dead security
   with no error anywhere.
3. **House plan / `plan-data.js` camera positions** still show it at the back left.

**Baseline for any of that work:** `Verify-CameraStreams.ps1` ran **exit 0, all 6 RTSP streams
served real frames**, at 09:04 on 2026-10-24, *before* anything was touched.

## 🔎 12-12 08:2x — THE SIX "UNKNOWN" BGW320 DEVICES, IDENTIFIED (read-only; nothing lit, sounded or commanded)

| IP | router name | MAC → vendor (OUI) | proof | identity | on the map? |
|---|---|---|---|---|---|
| `.166` | dp-730602E4 | `00:fc:8b` Amazon | `GET :4070/spotifyConnect?action=getInfo` → `modelDisplayName: Echo`, remoteName `Echo-2E4 Speaker`; TLS cert on :55443 `O=WHALEXA` | **full-size Amazon Echo** = Alexa "All devices Amazon Echo" (serial …90F0; the only non-Dot Echo on the account) — this finally closes the 08-27 ".166 not the AirTV" mystery | no — spot in the garage unproven (JEFF_HANDS map row) |
| `.82` | Linux / mDNS `none-3` | `34:af:b3` Amazon | getInfo → `Echo_Dot` (productID 2000000000); cert `O=WHALEXA` | **Echo Dot** — bedroom G6G1 or 2nd Dot GRA22 | no — which-is-which unproven |
| `.161` | Linux / mDNS `none-2` | `8c:19:52` Amazon | getInfo → `Echo_Dot` (productID 2000000006); cert `O=WHALEXA` | **Echo Dot** — the other of G6G1 / GRA22 | no — same |
| `.133` | lwip0 | `d8:fc:92` Tuya | TCP 6668 open; 30 s of Tuya UDP 6666/6667 broadcasts decrypted (public v3.3 broadcast key) = `.170` garage fan, `.224` Jeff's bed lamp, `.171` Angela's bed lamp, `.209` hot-water pump, `.231` Sharky, `.200/.202/.205` Sylvanias — every HA Tuya device except **House Alarm** (`ebef9dfc20df3a4a16hega`); `.133` never broadcasts | **House Alarm Tuya plug** (#228) — by elimination | no — where it is plugged in is not in the record |
| `.201` | Sony BDP | `00:6b:9e` Vizio | only port open 1–12000 = 8099, TLS cert `CN=TV Widgets, O=Yahoo, OU=Connected TV` (Yahoo widget engine = original VIA platform); the Beast's HDMI EDID reads `VIZIO E600i-B3`, 2013 | an older **Vizio TV with VIA apps — probably the Beast's E600i-B3 (map #52)**; not proven (the other Vizio, `.119` VC-E-L-2T3HD74, was asleep — no ports) | no — probable only |
| `.204` | — | `48:5f:2d` Amazon | **not probed** — likely the Blink sync module; cameras frozen | — | no |

Side result, written to `plan-data.js` comments: `.171` is **Angela's Bed Lamp** (the old "Nest Protect impostor" note is retired), `.209` the **hot-water pump** socket, `.231` **Sharky** — each by the device id in its own LAN broadcast = the HA device registry Tuya id.
