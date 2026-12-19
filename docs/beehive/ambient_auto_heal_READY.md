# ✅ APPLIED — Ambient Weather auto-heal (live on Beehive since 2026-11-16 09:2x CST)

**Applied 2026-11-16 without waiting, on Jeff’s standing instruction** (*“I told you do not wait on me for anything work around it”*). It was parked on a yes it never needed: its only action is a config-entry reload, and it cannot fire at all while the station is dark.

**Entity:** `automation.hcc_ambient_weather_auto_heal_station_is_back_but_the_integration_is_still_frozen` — **`on`**, `last_triggered: None`.

🔴 **A DEFECT IN IT WAS FOUND AND FIXED THE SAME HOUR, and it is the lesson worth keeping:** HA builds an automation’s `entity_id` from the **ALIAS, not the id** (the same trap as #300’s *“HA ignores `object_id`”*). So the cooldown leg I wrote, `state_attr('automation.hcc_ambient_stale_auto_heal','last_triggered')`, pointed at an entity that **does not exist** — and `state_attr` on a missing entity returns `None`, which made `cool` permanently `True` and left the **1-hour loop guard dead**. The write had returned `201`, automations went 81→82 and `check_config` said `valid` the whole time. **Only reading the entity back caught it.** Component green, feature broken — exactly the 08-21 camera trap.

**Verified on the live box after the fix, all three legs measured:**

```
entity state                 : on          last_triggered: None
stored condition == intended : True
cooldown entity resolves     : on          <- state_attr works now (was "unknown")
stale leg (>30 min)          : True        <- entities 948 min stale
WU leg (must be a NUMBER)    : unknown     <- station still dark
FULL CONDITION               : False       <- calls NOTHING while dark
station-back SIMULATION      : True        <- arms itself the moment he powers it up
hcc_integration_auto_heal    : on          <- untouched
automation count             : 92
```

`automations.yaml` was backed up on the box first and byte-compared (`automations.yaml.bak-20261116-091334-pre-ambient-heal`), 244,950 → 248,493 B, every pre-existing id intact.

---

## The original spec, kept for the reasoning

**Written 2026-11-15. Fully specified and dry-run-validated against the live box; NOT applied,
because creating a new automation on the live house needs Jeff’s approval.**

## The problem it closes

**#225 (10-10) proved the Ambient integration does NOT self-heal.** The station came back on the
LAN and the entities sat frozen at 14:12 anyway — it took a config-entry reload. Tonight the
console went dark again (gateway last activity **17:22:37**), so the same trap is waiting for
whenever the console gets power-cycled: the station starts uploading, and HA keeps showing the
frozen numbers until somebody reloads the entry.

**`hcc_integration_auto_heal` already does this job for `tplink` and `androidtv`, and it cannot
cover this one.** It reloads entries whose entities read `unavailable`/`unknown`, and this
integration does not fail that way — it **freezes at a plausible value**. Measured tonight:
`sensor.my_weather_station_inside_temperature` = **64.6**, `last_reported` **137.5 min** stale,
all 21 `ambient_station` entities equally stale. An availability test is blind to that by
construction. **Staleness is the only detector that works.**

## The safety that makes it safe, and it is deliberate

It fires **only when `sensor.backyard_temperature` reads a number again.** That sensor is a
**second, independent cloud path off the same console** (Weather Underground, not
ambientweather.net), so a number there means the station is uploading again — i.e. reload only
when a reload can actually help. **While the station is genuinely dark the condition is `False`
and nothing is called.** That is on purpose, and it comes straight out of the camera record:
aggressive polling of a vendor cloud for liveness is what caused the **2026-08-19 lockout**
(307 “System is busy”, forced re-auth), which is why `Blink Fast Motion Poll` is off and
stays off. There is also a **1-hour self-cooldown** off its own `last_triggered`, so a reload
that does not fix it cannot become a loop.
**Do not “improve” this by dropping the WU gate or reloading on staleness alone.**

## Proof it behaves, taken before it was written

```
ambient_station entity count : 21
config_entry_id resolves     : sensor.my_weather_station_absolute_pressure -> True
FULL CONDITION dry-run       : False   <- station dark: it would NOT call anything
station-back simulation      : True    <- WU numeric + entities stale = the #225 signature
```

## Apply it

`POST /api/config/automation/config/hcc_ambient_stale_auto_heal`, then verify: automation count
81 -> 82 with every existing id unchanged, `check_config` valid, and the condition still
evaluating `False` at the moment of the write (so it heals nothing spuriously). Back up
`automations.yaml` **on the box** first and byte-compare it — that file can carry webhook ids
and must never land in the PUBLIC repo.

**Condition template (validated verbatim):**

```jinja
{% set stale = namespace(hit=false) %}
{% for e in integration_entities('ambient_station') %}
{% if states[e] and ((as_timestamp(now()) - as_timestamp(states[e].last_reported))/60) > 30 %}
{% set stale.hit = true %}{% endif %}{% endfor %}
{% set wu = states('sensor.backyard_temperature') %}
{% set lt = state_attr('automation.hcc_ambient_stale_auto_heal','last_triggered') %}
{% set cool = lt is none or (as_timestamp(now()) - as_timestamp(lt)) > 3600 %}
{{ is_number(wu) and stale.hit and cool }}
```

**Trigger:** `time_pattern` every 15 min (same cadence as the existing auto-heal).
**Actions:** `homeassistant.reload_config_entry` with
`entry_id: {{ config_entry_id(integration_entities('ambient_station') | first) }}`, a 20 s delay,
then ONE `persistent_notification.create` with a fixed `notification_id` so it replaces itself
instead of piling up. **No push — healing the house should not wake anybody**, and quiet hours
are 22:00–06:00.

**Until it is applied, the manual equivalent is one call** once the console is back and the
entities are still stale: reload the `ambient_station` config entry. The full write-and-verify
script is kept at `scratchpad/ambient_heal.py` for the session that gets the yes.
