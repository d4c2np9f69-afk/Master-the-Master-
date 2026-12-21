# The Acer travels — leaving and coming back is silent (2026-12-21)

**Jeff, 12-21 12:33 / 12:42:** *"I will be taking the Acer my laptop with me so make sure it doesn't throw
a bunch of errors when I shut the garage lab down"* · *"it will be docked most of the time but there are
times I will be taking it out of town so whatever needs to be set up so that when that happens it is
seamless and there are no issues."*

**Design: nothing to switch on or off for a trip.** Every piece decides on each run from a measurement.

| Where | What it did away from home | Now | Proof (12-21) |
|---|---|---|---|
| Beast `HCC-Scripts\HCC-Audit.py` `check_entities()` | FAILed every `hcc_studio_*` entity (published BY the Acer, `expire_after`) → clock says "we have an error" + held finding | Not counted while `binary_sensor.hcc_machines_acer_laptop_online` = `off`, **and for 20 min after it comes back `on`** (Lab Board refreshes every 15). INFO line instead. Publisher dead (`unavailable`) = no exemption | Fake-states test: away → INFO only; back 5 min → INFO; back 25 min → FAIL; publisher dead → no exemption; non-studio entity FAILs in every case. `--selftest` 31/31 |
| HA `hcc_lab_board_alert` (silent trigger + condition) | On return, a days-old board + Acer online → "board silent" after 5 min, before the first 15-min refresh | Also requires the Acer online **> 1200 s** | Config readback: grace in 2 places; template = False now; automation `on`. Repo copy `beehive-config/automations.yaml` refreshed from live (webhook id re-redacted) |
| Acer task `HCC-MapBeastAtLogon` → `C:\HCC-SETUP\map-beast.cmd` | Visible `cmd` window pinging the Beast for 3 min, every 10 min | Checks the home gateway first (192.168.1.254 must carry the MAC stored in `C:\HCC-SETUP\home-gateway-mac.txt` on the Acer — **local only, never in this public repo: a router MAC can locate the house**; file missing = old behaviour; 30 s grace at logon); not home → logs "skipped", exits 0. Task now runs through `Run-Hidden.vbs` | Through the real task: home → "Beast reachable after 0 tries", rc 0; wrong MAC in the file → "Not on the home network … skipped", rc 0. CRLF kept. Acer copy = repo copy (sha256 30247993…) |
| Acer task `HCC Cast To onn TV` → `Connect-OnnTV.ps1` (logon) | **Restarted the Wi-Fi adapter (his only network on a trip) and pressed Win+K / Tab / Enter on his screen** | Same home-gateway check; away → logs "not on the home network - skipped", exits 0 | `Test-AtHome` = True with the real file, False with a wrong MAC; an away run logged skipped, exit 0, no keys sent. Acer copy = repo copy (sha256 caf9f294…) |

Already safe, read 12-21: Studio Driver / Lab Board / Studio Watcher / Speaker Keepalive / HandoffWatcher all run
hidden and only fail quietly; no MessageBox or toast in the Acer scripts. House plan device 81 Acer is `offOk`.

Backups on the Acer: `map-beast.cmd.bak-20261221`, `Connect-OnnTV.ps1.bak-20261221`. Beast:
`HCC-Audit.py.bak-20261221-acer-away`.

⚠️ The repo `acer-map-beast.cmd` had DRIFTED (it was the 09-23 version; the Acer ran the 10-24 one). The live
Acer copy was the base; the repo now matches it.

**Not proven until the first real trip:** behaviour on an actual outside network (tested with a wrong MAC, not a real foreign network).

🔴 **Privacy rule learned here:** never write travel dates ("the house is empty from X to Y") or the router MAC into this public repo, an HA description, or a commit message.
