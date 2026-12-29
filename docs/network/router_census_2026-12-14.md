# Router census vs the house map — 2026-12-14 12:0x CT

**Read-only.** The only write was saving the page to disk. Source: one `GET http://192.168.1.254/cgi-bin/devices.ha` (BGW320, no login; 92,416 bytes), parsed into 87 device records. No router setting was changed and no AT&T notice was touched. Cameras/CodeProject were not touched: Blink rows are listed from the router page only.
**Compared against** the `IP` table in `docs/house-plan/plan-data.js` (the "ADDRESSES, added 1 Oct 2026" block; 33 map devices).
Identities below are **cited** from `docs/inventory/NETWORK_MAP.md` (mainly its 12-12 "six unknown devices, identified" table), not re-derived.
Extra checks this session: `ping` of every map address the router did not show as on, and `arp -a` on the Beast.

**Router totals:** 87 entries; **38 `on`**; 42 carry an IPv4.

## A. On the router NOW, but NOT in the map's IP table (11)

| IP | MAC | router name | link | identity (source) |
|---|---|---|---|---|
| .82 | 34:af:b3:e1:e0:c0 | Linux | Wi-Fi 2.4 | **Echo Dot** (G6G1 or GRA22). NETWORK_MAP 12-12, `getInfo` → `Echo_Dot`; which-is-which unproven |
| .161 | 8c:19:52:9d:ca:1c | Linux | Wi-Fi 2.4 | **Echo Dot**, the other of G6G1 / GRA22. NETWORK_MAP 12-12 |
| .166 | 00:fc:8b:23:64:87 | Linux (was dp-730602E4) | Wi-Fi 2.4 | **full-size Amazon Echo** "Echo-2E4". NETWORK_MAP 12-12; its garage spot is unproven |
| .133 | d8:fc:92:4d:a4:fc | lwip0 | Wi-Fi 2.4 | **House Alarm Tuya plug** (#228), by elimination. NETWORK_MAP 12-12; where it is plugged in is not in the record |
| .201 | 00:6b:9e:ce:51:ae | Sony BDP | Wi-Fi 2.4 | older **Vizio TV**, *probably* the Beast's E600i-B3 (map #52). NETWORK_MAP 12-12: probable only |
| .119 | ac:b4:80:9b:0e:b8 | VC-E-L-2T3HD74 | **Ethernet LAN-3** | ~~Vizio E-series TV~~ ⚠️ **Corrected 12-15: a Dell Windows PC.** MAC `ac:b4:80` = Dell (Wireshark OUI registry), ping TTL 128, gigabit on LAN-3; the "Vizio" label came from NETWORK_MAP's name match and was never checked against the MAC. Owner not checked |
| .204 | 48:5f:2d:55:9f:9d | Linux | Wi-Fi 2.4 | **likely the Blink Sync Module** (NETWORK_MAP: not probed, cameras frozen). Not probed today either |
| .214 | 40:89:c6:19:55:b7 | Blink-Device | Wi-Fi 2.4 | one of the 6 Blink cameras (NETWORK_MAP). Camera dots are read-only; listed, not touched |
| .123 | ee:67:dd:2d:0a:90 | iPhone | Wi-Fi 5 | a phone; private (randomised) MAC. Not a map device |
| .157 | ca:cc:02:e7:fb:e8 | iPhone | Wi-Fi 5 | a phone; private MAC. Not a map device |
| .109 | 10:d0:7a:8f:1f:f7 | android-2dc969f4132d9ca | **Wi-Fi 2.4, GUEST network** | **UNIDENTIFIED.** NETWORK_MAP only says "an Android device (?)". On the guest SSID, so it is isolated from the LAN |

Also `on` with **no IPv4**: `c0:95:6d:80:18:aa` "Main-Bedroom-2", Wi-Fi 2.4. That is the Apple TV's Wi-Fi radio; the same name is wired at .104 with c0:95:6d:82:d9:f5.

**For Jeff to place (Section A):**
- Which Echo Dot is .82 and which is .161.
- Where the .166 Echo sits.
- Where the House Alarm plug (.133) is plugged in.
- Whether .201 is the Beast's Vizio.
- What the guest-network Android (.109) is.

Everything else in Section A is a phone or a camera.

## B. On the map, but NOT `on` at the router (6 rows)

| map # | device | map says | router | ping 12:0x | reading |
|---|---|---|---|---|---|
| 1 | AT&T gateway | .254 | (not in its own client list) | — | normal: the gateway does not list itself |
| 7 | Garage PC (HP TouchSmart) | .121 / .212 · offline | absent | .121 and .212 time out | matches the map's own "offline since the extender retirement" |
| 56 | Vizio sound bar | .68 (VIZIOCastAudio4523) | **no .68, and no "4523" anywhere** | .68 times out | ⚠️ the router does have `VIZIOCastAudio9927` (a0:6a:44:52:d4:26, Ethernet LAN-1), off since 10-26 08:51. Whether 9927 is the same soundbar re-named is **not proven**. Ask Jeff whether the soundbar is still in use |
| 42 | B-hyve Water Hog | .187 | MAC 44:67:55:43:3e:52 present, **off, last 12-09 16:21** | times out | matches the irrigation system **WINTERIZED 12-09** (memory `project_hcc_irrigation_leak_valve`). Off on purpose, not a fault |
| 82 | Lenovo (GarageLaptop) | .158 wired | its MAC f0:de:f1:f2:77:52 is listed as `unknownf0def1f27752`, **off, allocation "pending", last 10-24** | **.158 REPLIES** (TTL 64), and `arp -a` maps .158 → f0-de-f1-f2-77-52 | ⚠️ **the router's list is wrong about this box**: it is up, on the same MAC. Cause NOT checked: ssh to .158 refused the key (password-only). A static address set on the Lenovo would explain it, but that is unproven |
| 62 / 80 | Sharky / mower ESP32 | .231 / .232 | both present, **off**: Sharky last 12-13 19:11, mower box last **today 11:20** | — | sleeping/idle devices. Mower: hands off, by standing rule; recorded only |

All the other map addresses (26 of them) are `on` at the router **with the name the map expects**: .66, .104, .122, .134, .159, .170, .171, .178–.181, .183, .184, .186, .192, .194, .195, .196, .200/.202/.205, .208, .209, .215, .224, .241.
(.194 is #2, the Beast. #79, the clock, only *mentions* .194, because it is Bluetooth through the Beast.)

## C. Router entries that are `off` (49) — not map devices, recorded for completeness

- **Personal, transient:**
  - 8 × "Watch"
  - 6 × iPhone / "Angelas-iPhone" (private MACs)
  - 5 × GUID-named entries
  - 4 × `unknown…`
- **Old or replaced hardware:**
  - `75onnRokuTV` (the dead 75", returned), `onn-RokuTV-937`, `RokuPremiere`
  - `NETGEAR NTV300` (last 10-23)
  - `MyQ-E31` (last 10-23; myQ stays on the never-re-propose list)
  - `ubuntu`
  - `JeffsLapTop` 00:f4:8d (.176, the Acer's Wi-Fi; matches the map note "Wi-Fi link-local only, .176 unassigned")
  - `JeffsLapTop` f8:e4:3b (an old USB-Ethernet, 11-12)
  - `GarageLaptop` 44:6d:57 (the Lenovo's Wi-Fi, 11-29)
- **Blink:** .216 + 4 × `Blink-Device` (48:5f:2d, all last seen 12-12 08:24). Battery Blink cameras sleep between events. **Read-only; not a finding, and not investigated (cameras frozen).**
- **Angela's work machine:** `WS-SD00PJBA` at .164, Ethernet LAN-3, last today 05:37; its Wi-Fi twin 34:fd:70 last 11-17. NETWORK_MAP: Angela's work computer.
- **Unidentified, all off:**
  - `dlinkap` 1e:5f:2b:b8:08:62 (last **12-11 14:07**)
  - `wlan0` 70:89:76:a4:6a:10 (last 11-02)
  - `espressif` a4:f0:0f:f3:46:18 (last 10-21)
  - `CMWC1ZZABR` d0:17:69 (last 10-26; NETWORK_MAP: ".198 unidentified, do not re-guess")
  - `Vizio, Inc` 00:19:9d:c3:cd:7d (last 11-17)

  Not guessed here. `dlinkap` is the most recent, and it is a D-Link access-point name. Was something plugged in on 12-11? That is a question for Jeff.

## What this did NOT cover

- It did not probe any device in A or C; the identities come from NETWORK_MAP.
- It did not check room placement of the map dots. That belongs to the plan-data owner, and `plan-data.js` was **not edited**.
- It did not check the Zigbee or Bluetooth devices; they have no router entry by design.
- It did not log in to the gateway. `devices.ha` is the no-login page, and the router's "pending" state for the Lenovo is reported as-is.

## D. Zigbee + Bluetooth map devices vs HA / Z2M — 2026-12-15 11:5x CT (read-only)

**Sources, all read-only:** HA device + entity + area registries (WebSocket `config/*_registry/list`); Z2M's retained MQTT topics read through HA's WebSocket `mqtt/subscribe` (nothing published); `Get-PnpDevice -Class Bluetooth` on the Beast. No device was poked, no HA or add-on restart, cameras and the mower box not touched.
**Liveness method:** Z2M **availability**, the only real liveness signal (`docs/zigbee/zigbee_mesh_routers_2026-08-27.md`; a change-driven value is not a heartbeat). Z2M 2.14.4 has availability **enabled**: battery devices go `offline` after 1,500 min silent, routers are pinged with a 10 min timeout. `advanced.last_seen` is **disabled**, so there is no last-seen timestamp to read.

| map # | map name | Z2M device | Z2M type · model (Z2M's own definition) | availability | HA area |
|---|---|---|---|---|---|
| 8 | Zigbee coordinator + antenna | Coordinator | Coordinator | bridge `online` | — |
| 25 | Front door contact | Front Door | EndDevice · zbeacon DS01 | online | **none set** |
| 26 | Back deck door contact | Back Deck Door | EndDevice · zbeacon DS01 | online | none set |
| 27 | Garage man door contact | Garage Man Door | EndDevice · zbeacon DS01 | online | none set |
| 28 | Garage door down contact | Garage Door Down | EndDevice · zbeacon DS01 | online | none set |
| 29 | Mailbox contact | **not in Z2M's device list** | — | parked by Jeff — re-pair planned (see 2) | — |
| 30 | Spare contact 1 | Spare Contact 1 | EndDevice · zbeacon DS01 | online | none set |
| 31 | Guest bath leak sensor | Guest Bath Leak | EndDevice · HOBEIAN ZG-222Z | online | none set |
| 32 | Kitchen sink leak sensor | Kitchen Sink Leak | EndDevice · HOBEIAN ZG-222Z | online | none set |
| 33 | Kitchen refrigerator leak sensor | Kitchen Refrigerator Leak | EndDevice · HOBEIAN ZG-222Z | online | none set |
| 34 | Garage repeater plug | Garage Repeater | Router · ECODO ECD-ZB-REPEATER | online | none set |
| 35 | Floating repeater plug | Floating Repeater | Router · ECODO ECD-ZB-REPEATER | online | none set |
| 36 | 301 alarm siren | 301 Alarm | Router · Tuya TS0224 | online | none set |

All 11 live devices: interview SUCCESSFUL, `leave_count` 0, `network_address_changes` 0 (Z2M `bridge/health`). Names match the map one-for-one.

**Bluetooth (HA has no Bluetooth entities, so HA can prove nothing here):** the Beast has exactly **one** Bluetooth adapter ("Generic Bluetooth Adapter") and **QFX PBX-BF120** is paired to it (PnP status OK = paired/driver present, not proof of a live connection). That matches map #79 + #86. Map #9 (a second "Bluetooth dongle", garage area) and #74 (garage Bluetooth speaker) are not visible from HA or the Beast — not checked.

**Map text changed: none.** Nothing in HA contradicts a map name, and with no HA areas set there is nothing to prove a room with. No x/y touched.

**Mismatches / questions for Jeff:**
1. **No HA area is set on any of the 11 Zigbee devices**, so the map's rooms can't be cross-checked against HA. Assigning areas in HA is Jeff's call; nothing was written.
2. ~~Mailbox (#29)~~ — **not a finding: PARKED BY JEFF** (OPEN_ITEMS ⏸️ #262/#196, *"when I get the mesh extender we can redo the mailbox"*). Checked 12-15 12:0x: `automation.hcc_mail_arrived_mailbox_door_opened` is already **`off`** (since 2026-12-13 15:04 UTC). The retained `zigbee2mqtt/Mailbox/availability` topic is deliberately **left alone** because a re-pair is planned. Nothing was written to HA or MQTT.
3. **Hardware names differ from the 08-27 doc:** Z2M 2.14.4 now matches the contacts to **zbeacon DS01** (08-27 doc: SONOFF SNZB-04) and the repeaters to **ECODO ECD-ZB-REPEATER** (08-27: Tuya TS0501B). This is Z2M's definition match, which can change between Z2M versions; the physical parts were not re-examined. Map text does not name these models, so nothing on the map is wrong.
4. **#9 second Bluetooth dongle** — does it still exist, and what is it paired to? The Beast has only one adapter.
