# Mower engine replacement — verified options

**Written 2026-12-02, 3:39 PM Central**, by the local session on **301Server** (hostname measured).
Placed in iCloudDrive so it reaches Jeff's phone and survives whichever session finishes the job.
**Not** written to `docs/OPEN_ITEMS.md` on purpose — session `jeffl-04` said it was logging there,
and `PROJECT_REFERENCE.md:231` has a rule about two Claudes writing the same files.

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

---

## Jeff's planned-obsolescence point is literally in the spec sheet

Briggs lists **`Bore Type: Koolbore`** — aluminum bore, no iron sleeve. His dad's engines had
cast-iron bores. That is a real spec difference, not nostalgia. The only cast iron on this engine
is the flywheel.

No cast-iron-bore vertical-shaft engine with the 25 mm × 3-5/32" / tapped-7/16" spec has been
located yet. **Unresolved.**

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

---

## Also found, unrelated to the engine — the mower battery is finished

From 5,000 telemetry rows:

- **2026-11-25 ~11:50 AM CT** — charger event, 14.25 V, `reset_reason` flips 8→1 (the only time
  in all 5,000 rows)
- **Flat again in 5 days**, on nothing but the sensor box load
- **2026-12-01 8:14 AM CT** — box dies at 5.11 V, telemetry ends

A full charge that collapses in 5 days under a milliamp load is a dead battery. Needs replacing
regardless of what happens with the engine.

**Important for the forensics:** the flight recorder was already dead when the engine let go.
`hours` still reading 7.7583 is **not** evidence the engine never ran — the box does not count
runtime while unpowered. The blind window opens 2026-12-01 8:14 AM CT.

🔴 **Do not use 7.76 h as engine hours.** Credit to session `jeffl-04` for this: the physical
meter read **15.5 h on 2026-11-05**, and the box under-counts per-start — that is open item
**#273**, still unfixed. **15.5 h is the figure to use**, measured from the restoration-start
oil change of 2026-05-09 ("Hour meter at 0.0 hrs", `index.html:5026`).

---

## Ruled out by the data, so nobody re-derives it

- **Zero `shock_events` in all 5,000 rows.** No blade strike, ever. (Measured: max 0, zero
  nonzero rows. Session `jeffl-04` independently agrees.)
- **Tilt — corrected 2026-12-02 3:42 PM.** An earlier figure of "4.7°" in this session was
  **wrong**; it matches no field in the log. Measured on all 5,000 rows:
  **max |pitch| 3.3°, max |roll| 3.9°, max combined `hypot(pitch,roll)` 5.11°.** There is no
  `tilt` field at all. `jeffl-04`'s 3.9° (max roll) was the correct single-axis figure.
  Either way: no slope-related oil starvation — that needs roughly 15–20°.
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
