# Mower engine replacement — verified options

**Written 2026-12-02, 3:39 PM Central**, by the local session on **301Server** (hostname measured).
Placed in iCloudDrive so it reaches Jeff's phone and survives whichever session finishes the job.
**Not** written to `docs/OPEN_ITEMS.md` on purpose — session `jeffl-04` said it was logging there,
and `PROJECT_REFERENCE.md:231` has a rule about two Claudes writing the same files.

> 📌 **ANNOTATED 2026-12-12 2:5x PM CT. The 12-02 text below is unchanged; every `📌` block is
> added.** Until today this file lived only in `iCloudDrive\HCC-PROJECT\docs\`, outside git. Commit
> `1d58a71` holds it byte-for-byte as written. Each claim was re-checked against the record
> (`docs/OPEN_ITEMS.md` and `OPEN_ITEMS_DETAIL.md` #306/#273, commit `fa8a7e3`) and against live
> `GET /api/hours` and `?log=1` (5,000 rows) at 2:4x PM today.
> **Where this stands now:** the engine is **ORDERED and RECEIVED.** The recoil
> **14D932-0110-F1** came from Arlington: ordered 12-02 5:06 PM, $265.71 total, received 12-11.
> Jeff is installing it. **#306 IS on `docs/OPEN_ITEMS.md` now** and links here.
> Its install guide is `Documents\HCC-Mower-Swap\TimeMaster-Engine-Swap-Guide.pdf`.
>
> 📌 **12-15 4:3x PM CT, THE NEW ENGINE'S LABEL (Jeff's photo, 4:28 PM, read in-session):**
> Briggs & Stratton **M/N 14D9320110F1** (= 14D932-0110-F1) · **S/N 2610087044219** · model year 2026 ·
> DOM October 2026 · 223 cc · 80142900 · Exh family TBSXS.2231VA · Evp family TBSXPNHEQNV7 · ECS EM, CN ·
> EPA emission compliance period 250 hrs. The app's TimeMaster record now names it (spec strip, Engine
> card with S/N + build date, both parts-diagram cards); the 14D935-0111-F1 stays on the Engine card as
> "Previous Engine, replaced 12-2026". New links opened live first: PartsTree `14d932-0110-f1` (real
> browser, HTTP 200, page headed 14D932-0110-F1) and Jack's `.../14d932-0110-f1` (HTTP 200, names the
> model). Proof: `scripts/mower-engine-record-test.js`, red 5 on the old page, green on the new.
> **Not shown by the label:** that it has run. `MOWER_OUT_OF_SERVICE` stays until the first run.
> 📌 **12-15 ~5 PM, PARTS LIST CHECKED** against all 12 PartsTree diagram pages for 14D932-0110-F1 (real Edge).
> The two engines share every serviceable part; they differ only in flywheel guard + blower housing.
> Kept (same number): fuel filter 691035, carburetor 590944 (PartsTree: superseded to 84006242), rewind
> starter 796497. Replaced: 593260/139-0720/RJ19LM/590750/691859/690970/692236 were on NEITHER engine's list
> -> air filter **795066** (+ pre-cleaner 796254), armature **595959**, plug **692051** (now Champion RC12YC;
> PartsTree names BR8ES), starter rope **697316**, governor spring **796926**, rocker cover gasket **796480**,
> head gasket **799275**. Unverifiable cross-refs dropped (Oregon 30-094, Stens 165-064, Rotary 13921/6831).
> New Amazon/eBay/Home Depot links opened live; Walmart shows a bot wall to automation, so it is unverified (old links too).

---

## The machine

From the app's own maintenance record, `index.html:3216-3218` — **not** read off the engine:

```
Model   21200
Serial  401338948
Engine  B&S 14D935
```

Engine is scrap: connecting rod let go and tore a hole **outward** through the crankcase wall.
Fracture lips were bright and unoxidized in the photos. Not repairable.

> 📌 12-12: the values still match, but the line numbers moved. Model / Serial / Engine are now at
> `index.html:3215-3217`.

---

## Verified prices — read off live pages 2026-12-02, not from memory

Source for all three: brandnewengines.com, read in-session via the browser pane.

| Engine | Price | Stock | Verdict |
|---|---|---|---|
| **14D935-0111-F1** — exact match, electric start | **$599.00** (reg $699) — 1 left<br>**$699.00** — 2 left | 3 units across 2 listings | **Drop-in.** Page says "Replaces Toro Timemaster mowers" |
| **14D932-0110-F1** — same engine, recoil only | **$399.95** (reg $479) | **In stock, 27 units** | Fits, but **no electric start** |
| 14D932-0103-F1 | $299.95 | 191 units | **RULED OUT** — see below |

### Why 14D932-0103 is out — three independent reasons, all from its own page

1. Shaft tapped **3/8-24 with 1/4" keyway**. The TimeMaster needs **tapped 7/16"**.
2. **2600 rpm** top speed setting. The telemetry log shows this mower running **3650–3800 rpm**
   peak across every recorded mow. Far too slow for a 30" deck.
3. The page's own warning: *"the oil drain plug on the mounting surface. May interfere with
   mounting surface."*

### The fitment spec that matters

Both viable engines list: **25 mm × 3-5/32" shaft, tapped 7/16" with keyway.**

The difference is the flywheel:

- 14D935-0111 → `FLYWHEEL, HVY, CAST IRON, ELECTRIC START`
- 14D932-0110 → `FLYWHEEL, HVY, CAST IRON, REW ONLY`

**This is the open question.** Whether Jeff's existing starter motor, ring-gear flywheel and
harness can move onto the recoil engine decides whether the $399.95 option keeps electric start
or loses it permanently. **Not yet verified. Do not assume either way.**

> 📌 **SUPERSEDED 12-02, the same evening.**
> - **Decided by Jeff, 3:43 PM:** he will move the flywheel onto the replacement.
> - **Bought:** the RECOIL engine, 14D932-0110-F1, from Arlington. It was $289.68 listed, $265.71
>   total after a $50 offer, ordered 5:06 PM. That price is below every option in the table above.
> - **What the record says about fit:** PartsTree lists the same flywheel 591399 and starter 799241
>   for both 14D932-0110 and 14D935-0111.
> - **What is still not proven:** those lists are model-wide, so this is inferred, not proof. The
>   new block's starter holes are on the guide's open bench list (#306 detail).

---

## Jeff's planned-obsolescence point is literally in the spec sheet

Briggs lists **`Bore Type: Koolbore`** — aluminum bore, no iron sleeve. His dad's engines had
cast-iron bores. That is a real spec difference, not nostalgia. The only cast iron on this engine
is the flywheel.

No cast-iron-bore vertical-shaft engine with the 25 mm × 3-5/32" / tapped-7/16" spec has been
located yet. **Unresolved.**

> 📌 12-12: still unresolved. Nothing in the record shows this was pursued, and it became moot once
> the engine was bought. The swap-forum search on 12-02 named the **Kohler CV224-3002** as the
> usual TimeMaster swap ($679, recoil only). It was not bought.

---

## The case for an engine over a new mower

From the restoration record at `index.html:5026`, Jeff has already replaced everything *but* the
engine in the last two years:

| Part | Cost |
|---|---|
| Transmission assembly | $162 |
| Blade spindles ×2 | $134 |
| Wheels | $60 |
| Cables | $38 |
| Pulleys ×2 | $40 |
| Fuel shut-off valve | $16 |
| **Total** | **$450** |

Plus carburetor (HUFEWU 590944, 2025-05-27) and full-synthetic oil service.

A $399.95 engine onto a freshly rebuilt deck is effectively a new machine.

**Toro shows no MSRP for a new 21200** — the product page is dealer-only, no price, and names no
successor model. So the repair-vs-replace dollar comparison is **not yet possible**; it needs a
dealer or retailer quote.

> 📌 12-12: the six parts above re-add to exactly $450. Each is in `var RESTORATION` at
> `index.html:5031` (it was line 5026 on 12-02). No dealer quote is in the record. That stopped
> mattering once the engine was bought.

---

## Also found, unrelated to the engine — the mower battery is finished

From 5,000 telemetry rows:

- **2026-11-25 ~11:50 AM CT** — charger event, 14.25 V, `reset_reason` flips 8→1 (the only time
  in all 5,000 rows)
- **Flat again in 5 days**, on nothing but the sensor box load
- **2026-12-01 8:14 AM CT** — box dies at 5.11 V, telemetry ends

A full charge that collapses in 5 days under a milliamp load is a dead battery. Needs replacing
regardless of what happens with the engine.

> 📌 **12-12, OVERTAKEN BY LIVE DATA. Treat "dead battery" above as an inference, not a finding.**
> #306 records it as *"flat twice (7.13 V 11-25, 5.11 V 12-01); drain or battery not
> determined."*
>
> **The 12-02 numbers re-measure exactly** (from `?log=1`): 14.25 V with `reset_reason` 1 at
> 11-25 17:50Z, and 5.11 V at 12-01 14:14Z (8:14 AM CT).
>
> **But the box came back:**
> - One row at 12-02 23:28Z, reading 10.87 V.
> - Silence for 190 h.
> - Since **12-10 22:04Z (4:04 PM CT)**: 13.46 V, `boot_count` 48, then 49.
> - 189 rows since 12-02, all between 10.87 and 14.4 V. They arrive about every 15 min, all
>   `heartbeat`, and `engine_running` is true in 0 of them.
> - **Latest: 13.53 V at 12-12 20:19Z (2:19 PM CT).**
>
> **Not observed:** what restored the power (a charge, a new battery, or a reconnect during the
> engine prep). Ask before replacing anything.

**Important for the forensics:** the flight recorder was already dead when the engine let go.
`hours` still reading 7.7583 is **not** evidence the engine never ran — the box does not count
runtime while unpowered. The blind window opens 2026-12-01 8:14 AM CT.

🔴 **Do not use 7.76 h as engine hours.** Credit to session `jeffl-04` for this: the physical
meter read **15.5 h on 2026-11-05**, and the box under-counts per-start — that is open item
**#273**, still unfixed. **15.5 h is the figure to use**, measured from the restoration-start
oil change of 2026-05-09 ("Hour meter at 0.0 hrs", `index.html:5026`).

> 📌 **12-12, CONFIRMED, and this is the first-mow path.**
>
> **What the live record says:**
> - Live `/api/hours` holds the calibration
>   `meter_cal {meter: 15.5, box: 7.7583, at: 2026-11-05T20:49Z, by: jeff_message}` and
>   `meter_hours 15.5`.
> - The box's `hours` still reads **7.7583**. It hasn't moved, because the engine has not run.
> - Commit `fa8a7e3` proved the hour meter is fed by `/api/hours` **alone**. Its history holds all
>   5 recorded mows, through 7.7583 h. The HA webhook automation `hcc_mower_sensor_sync` has never
>   fired, because `HA_WEBHOOK_BASE` is unset. That is not a fault, and it must stay unset; it is
>   not a path to the hours.
>
> **What happens next:**
> - The box runs firmware `fw 1.4.0` live, which still has the #273 per-start under-count.
>   Firmware 1.5.0 is built, and its OTA waits on a running mower (#273). That is not touched here.
> - Swap guide step 16 says: keep the mower total, and count new-engine hours from 0.
> - #306 closes with: the sensor-box re-mount check, the first-run hours check, then
>   `MOWER_OUT_OF_SERVICE = ''` (`index.html:5050`, live text: *"…replacement engine received
>   12-11, being prepped for install"*).

---

## Ruled out by the data, so nobody re-derives it

- **Zero `shock_events` in all 5,000 rows.** No blade strike, ever. (Measured: max 0, zero
  nonzero rows. Session `jeffl-04` independently agrees.)
- **Tilt — corrected 2026-12-02 3:42 PM.** An earlier figure of "4.7°" in this session was
  **wrong**; it matches no field in the log. Measured on all 5,000 rows:
  **max |pitch| 3.3°, max |roll| 3.9°, max combined `hypot(pitch,roll)` 5.11°.** There is no
  `tilt` field at all. `jeffl-04`'s 3.9° (max roll) was the correct single-axis figure.
  Either way: no slope-related oil starvation — that needs roughly 15–20°.

  > 📌 **12-12: THE "CORRECTION" ABOVE WAS ITSELF WRONG. The original 4.7° was right.**
  > - **The field exists.** The firmware's own `tilt_deg` is present in **4,808 of the 4,810**
  >   `?log=1` rows from before this doc was written, and its maximum there is **4.7°**.
  > - **The other figures stand:** max |pitch| 3.3° and max |roll| 3.9° re-measure exactly.
  > - **The conclusion is unchanged:** under 5° is nowhere near oil-starvation angles.
  >
  > Shock events = 0 and rpm_peak max = 3800 also re-measure exactly.
- **RPM consistent at 3650–3800 peak across every mow.** No over-speed.
- **Oil starvation ruled out by Jeff**, who checked the level before starting and has run full
  synthetic and ethanol-free gas for nine years.

Leading hypothesis remains the aftermarket carburetor float needle leaking across four weeks
parked → hydrolock on start, or gasoline-diluted oil. **Two cheap tests, neither done yet:**

1. **Smell the oil.** Gasoline = fuel migration confirmed.
2. **Recover the rod.** Buckled = hydrolock. Hammered, blued or galled = bearing failure.

---

## Still open

- [ ] Can the ES flywheel + starter move onto the recoil engine? (decides $599 vs $400)
- [ ] Any cast-iron-bore engine in this shaft spec?
- [ ] New-mower price from a dealer, for the comparison
- [ ] Oil smell test + rod recovery
- [ ] Mower battery replacement
- [ ] Leaves still need mulching — inventory confirms **no second mower and no leaf blower**

> 📌 **Status of the list above, 12-12:**
>
> | Item | Status |
> |---|---|
> | Flywheel | Decided by Jeff 12-02: he moves the flywheel; the recoil engine was bought. |
> | Cast-iron bore | Not pursued. |
> | Dealer price | Not in the record; moot. |
> | Oil smell / rod recovery | No result in the record. |
> | Battery | The box has been back on 13.1–14.4 V since 12-10. The cause is not observed (see the battery 📌 above). |
> | Leaves | Not tracked in #306. |
>
> **12-22 update:** the replacement went on 12-19, is defective and never ran. Arlington sent the claim to
> Briggs's warranty process through Dickens in Hendersonville (12-21). Details: #306.
>
> **The live item is #306.** Once an engine runs, Claude does the sensor-box re-mount check and the
> first-run hours check.
