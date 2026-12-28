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

# 🟢 2026-12-23 WEDNESDAY MORNING — CURRENT STATE (newest block, START HERE)

**Written by session 5b8f82ba (claude.ai/code/session_01SN9ojanrCgdoAYmYk4VVuj). Full text and proof: `OPEN_ITEMS_CLOSED.md`, the 2026-12-22 and 12-23 sections. Jeff's own list: `JEFF_HANDS.md`.**

## JOB 1 — ~~Morning check~~ DONE 12-23 9:08 AM
The 5:23 AM backup is in `hassio.local` and `cloud.cloud`, 716,032,000 bytes each, no failed copy (`backup/info`); `backup_sync.log` 6:33 AM: downloaded. Gas: with the hot water pump off, hours with zero gas came back, so the pump was the cause (`UTILITIES_REFERENCE.md`).

## JOB 2 — #358, on 12-28
The Windows task `HCC Leak Battery Window 7d (once 12-28)` sets both statistics helpers back to 7 days at 10:00 AM. Read its log, read both `_min_7d` sensors, close the row.

## Released 12-22 to 12-24
Every release, with its proof, is one line in `CHANGELOG_ARCHIVE.md` (`hcc-v171` to `hcc-v211`); closed rows are in `OPEN_ITEMS_CLOSED.md`. What a new session trips over:
- `hcc-v186`: one 4-digit family PIN on every device (how: top of `functions/api/_login.js`; private steps: `HCC-secrets\private-docs\START_HERE.md`).
- `hcc-v187`: the house map opens on a 3D model of the house (`docs/house-plan/plan-3d.js`).
- `hcc-v188`: the new front page, storm mode, the day and the year at 301, and numbers that open their history (`FS`, `FS_CELLS` in `index.html`). Plan and status: `HCC-secrets\private-docs\NEW_LOOK_PLAN.md`.
- `hcc-v189`: the 3D house moves, and "Play the day" replays a past day from Home Assistant's history (section 9 of `plan-3d.js`; `hccLive.ask` only reads).
- `hcc-v205`: touch the 3D house, its cards and marks (`docs/house-plan/plan-touch.js`), and the show (`js/show.js`); the whole lot with the Yard view and the last mow (section 4d of `plan-3d.js`; the paths come from `/api/hours` for a family login only).

## Waiting, and on what
Every open row's own line is at the top of MY LIST in `OPEN_ITEMS.md`.
- **Homebox backup:** when the Acer is on the network, check that the first nightly pull says OK with the corrected test.
- **#302 panic v2:** built and rehearsed on a local branch, NOT pushed. Goes live in daylight, Jeff pressing it himself. Order: `docs/beehive/PANIC_302_DEPLOY.md` on that branch.
- **Keys + history to the second disk:** refused twice by Claude Code's permission check. Jeff's to allow.
- **HA core 2026.12.3:** Jeff decides when. **#283:** the Verifier reset waits on his word. **#306:** the dealer. **#300:** the Acer.

---

**Older handoffs (08-24 to 12-17):** `iCloudDrive\HCC-Archive\NEXT_SESSION_FULL_2026-12-24.md`, also in git history. `Search-HCC.ps1` finds finished history. Do not add dated stories here: replace the block above.
