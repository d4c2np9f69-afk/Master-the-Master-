/* LIVE STATUS LIGHTS on the house plan (2026-09-25, Jeff: "made the map live and showed all the
   active devices, so you could look at the map and see if anything is down. It could have lights
   that show status").

   Every monitored dot gets a small status light: green = reporting, amber = needs a look (low
   battery, a meter gone quiet), red = DOWN (Home Assistant has lost it) or WATER, grey = switched
   off on purpose. A dot with no light is not wired to Home Assistant, so there is nothing to show.

   Where it works: only when the page is opened from the HCC app (toro1-5rz.pages.dev /
   loewenhome.com). That origin holds the app's HA token and the same-origin /api/ha proxy. The
   claude.ai copy of this plan cannot reach Home Assistant (its sandbox blocks outside calls), so
   there the plan simply shows a note saying where the live view lives.

   Read-only: this only ever GETs /api/states and /api/hours. It never changes a device and never
   asks any camera for anything - it reads the states HA already holds.
   Camera battery flags are deliberately NOT used: front_right + driveway are the unreplaced
   battery experiment and must never be shown as a fault.
   Mower: reads the box's real fields (hours, engine_running, lastSync, battery) - see
   docs/mower/gps_firmware_coworker_findings_2026-08-11.md for the field contract.
   Meters: judged by when each was last HEARD (its last_seen time), with the app's own limits: water and gas are
   quiet after 6 hours and red after 24 (the electric meter has no such time in Home Assistant, so it gets no lamp here). An unknown reading is not a fault
   (a false alarm on 08-01 came from forgetting that), so a meter is never red for merely reading unknown. */
(function () {
  const POLL_MS = 20000;   // 20 s so the house feels live (TVs, lights, doors); still one /api/states call

  // Device number -> what to watch. e = the entities that must be reachable (any unavailable = DOWN).
  // bat = the Zigbee battery-low flag, pct = battery %, leak = the moisture flag, lqi = link quality
  // (shown, never judged - an LQI read mid-door-swing is garbage). fresh = a meter last-seen
  // timestamp. offOk = "off" means switched off on purpose (grey), not broken.
  const CAM = 'Green means Home Assistant still has this camera. It does not prove every motion reaches HA - see docs/CAMERAS_CLOSED_2026-08-22.md.';
  const Z = (id, lqi) => ({ e: ['binary_sensor.' + id + '_contact'], bat: 'binary_sensor.' + id + '_battery_low', pct: 'sensor.' + id + '_battery', lqi: 'sensor.' + lqi + '_linkquality' });
  const LK = (id, lqi) => ({ e: ['binary_sensor.' + id + '_water_leak'], leak: 'binary_sensor.' + id + '_water_leak', bat: 'binary_sensor.' + id + '_battery_low', pct: 'sensor.' + id + '_battery', lqi: 'sensor.' + lqi + '_linkquality' });
  const MO = id => 'binary_sensor.' + id + '_motion';
  const MAP = {
    1: { e: ['binary_sensor.remote_ui'], say: { on: 'Internet up (HA cloud link connected)', off: 'HA cloud link down' }, offBad: true },
    // 2026-12-11: every machine with a Machine Health entity gets a lamp. The Beast never sleeps, so off = RED;
    // the laptops and KitchenPC being off is BLACK (Jeff's law), like the Acer (81).
    2: { e: ['binary_sensor.hcc_machines_beast_online'], offBad: true, say: { on: 'Online (Machine Health, every 5 min)', off: 'NOT ANSWERING' } },
    3: { ha: true },
    8: { e: ['binary_sensor.zigbee2mqtt_bridge_connection_state'], say: { on: 'Zigbee2MQTT connected', off: 'Zigbee2MQTT DISCONNECTED' }, offBad: true },
    10: { e: [MO('301_front_doorbell')], note: CAM },
    11: { e: [MO('301_driveway')], note: CAM },
    12: { e: [MO('front_right')], note: CAM },
    13: { e: [MO('back_left')], note: CAM },
    14: { e: [MO('301_backyard')], note: CAM },
    15: { e: [MO('garage')], note: 'Motion alerts are off by Jeff’s choice - not a fault. ' + CAM },
    16: { e: ['light.bedroom_cans'] },
    17: { e: ['light.kitchen_dining_room_cans'] },
    18: { e: ['light.livingroom_cans'] },
    19: { e: ['switch.masterbath_cans'] },
    21: { e: ['switch.bed_lamp_socket_1'] },
    22: { e: ['switch.smart_socket_2_socket_1'] },
    23: { e: ['switch.mini_smart_socket11_2_socket_1'] },
    24: { e: ['switch.hot_water_heater_socket_1'] },
    25: Z('front_door', '0xa4c13846705c1def'),
    26: Z('back_deck_door', '0xa4c138af3185764f'),
    27: Z('garage_man_door', '0xa4c138a359d762a5'),
    28: Z('garage_door_down', '0xa4c138efcd1e7c3d'),
    29: { none: 'Removed from Home Assistant 24 Sep 2026 - it comes back with the mesh extender.' },
    30: Z('spare_contact_1', '0xa4c13864378427d2'),
    31: LK('guest_bath_leak', '0xa4c13852856fd0ea'),
    32: LK('kitchen_sink_leak', '0xa4c13847742ea8c3'),
    33: LK('kitchen_refrigerator_leak', '0xa4c138203a757f21'),
    34: { e: ['light.garage_repeater'], lqi: 'sensor.0xa4c1386f3deff62d_linkquality' },
    35: { e: ['light.floating_repeater'], lqi: 'sensor.0xa4c138140f3ce43d_linkquality' },
    36: { e: ['siren.301_alarm'], lqi: 'sensor.301_alarm_linkquality' },
    // 2026-11-14: 37 + 40 watched switch.ac_relay, which left HA when the SONOFF was retired on 10-26 (40 now REMOVED from the map, Jeff 11-14) -
    // so both drew RED on a healthy system (a false fault, against Jeff's colour law). HA sees the
    // new A/C only through the Meross thermostat (39): its mode, and whether it is calling.
    37: { none: 'The package unit does not report to Home Assistant itself - the thermostat (39) is what HA sees.' },
    39: { e: ['climate.hcc_thermostat'], offOk: true, info: ['sensor.hcc_thermostat_cooling', 'sensor.hcc_thermostat_heating'] },
    41: { e: ['cover.garage_door', 'switch.garage_garage_door_opener'] },
    42: { e: ['switch.z1_front_right', 'switch.z2_front_left', 'switch.z3_back_left', 'switch.z4_back_right', 'switch.z5_right_side_drive', 'switch.garden'], timer: true, say: { off: 'All zones idle' } },
    43: { e: ['switch.z1_front_right'], timer: true },
    44: { e: ['switch.z2_front_left'], timer: true },
    45: { e: ['switch.z3_back_left'], timer: true },
    46: { e: ['switch.z4_back_right'], timer: true },
    47: { e: ['switch.z5_right_side_drive'], timer: true },
    48: { e: ['switch.garden'], timer: true },
    50: { e: ['media_player.fire_tv_viewing_room'], offOk: true },
    51: { e: ['media_player.bedroom_apple_tv'], sameOff: 'Off and unplugged look the same from here' },
    54: { e: ['media_player.living_room_echo_dot'], same: 'This is Alexa’s last word. On and unplugged look the same from here' },
    62: { e: ['vacuum.sharky'], pct: 'sensor.sharky_battery' },
    64: { fresh: 'sensor.water_meter_last_seen' },
    65: { fresh: 'sensor.gas_meter_last_seen' },
    67: { e: ['sensor.my_weather_station_temperature'], quietMin: 60 },
    79: { e: ['input_boolean.grandfather_clock'], beats: 'input_datetime.grandfather_clock_heartbeat', offOk: true, note: 'HA runs the chimes; the Beast plays them on the W200. The speaker itself does not report to HA.' },
    80: { mower: true },
    82: { e: ['binary_sensor.hcc_machines_garage_laptop_online'], offOk: true, say: { on: 'Online (Machine Health, every 5 min)', off: 'Off / asleep' } },
    83: { e: ['binary_sensor.hcc_machines_kitchenpc_online'], offOk: true, say: { on: 'Online (Machine Health, every 5 min)', off: 'Off / asleep' } },
    // 93: the Kidde smoke/CO detector (hallway, 192.168.1.134). Same rule as the app's Guardian card:
    // alarm on smoke/CO; red when it says offline/lost or every entity is gone; amber past the 26 h
    // check-in backstop or on any fault. last_seen is NOT a heartbeat - gaps of ~19 h are normal.
    93: { smoke: 'smoke_and_co2' },
    // 12-12 live walk: these three said "Not connected to Home Assistant" while HA held live data.
    // unavOff = unavailable means powered off (black, Jeff's law), never red.
    7: { e: ['media_player.garagepc'], offOk: true, unavOff: 'The Garage PC is switched off - not a fault.' },
    95: { e: ['sensor.hp_officejet_4650_series'], unavOff: 'The printer is off or asleep - not a fault.', warnStates: ['stopped'],
          info: ['sensor.hp_officejet_4650_series_black_ink', 'sensor.hp_officejet_4650_series_tri_color_ink'] },
    66: { readOnly: ['sensor.electric_smarthub_energy_monthly_usage_4501007001_electric_smarthub_energy_monthly_usage_4501007001'],
          note: 'The meter itself is not in Home Assistant; this is CEMC SmartHub (cloud), updated when the utility posts it - not a live heartbeat.' },
    // THE LAB (2026-11-14). 81 = the Acer itself: off is BLACK (Jeff's law - a laptop that is off is not broken).
    81: { e: ['binary_sensor.hcc_machines_acer_laptop_online'], offOk: true, say: { on: 'Online (Machine Health, every 5 min)', off: 'Off / asleep' } },
    // 87: the studio driver. Judged on its HEARTBEAT (a timestamp written every run), never on a
    // change-driven value. Gated on the Acer: Acer off -> black, not red.
    87: { host: 'binary_sensor.hcc_machines_acer_laptop_online', hostOff: 'The Acer is off, so the studio driver is not running - not a fault.',
          beat: 'sensor.hcc_studio_studio_driver_heartbeat', beatWarnMin: 12, beatDownMin: 30,
          board: 'sensor.hcc_studio_lab_ready',   // #300 (12-10): the go-live board itself, every 15 min
          info: ['sensor.hcc_studio_bench_meter_status', 'binary_sensor.hcc_studio_obs_control_channel'] },
    // 88: the light meter. Lit = green, dark = BLACK (lights off is not broken). OBS holding the Kiyo
    // = grey with the reason, never red.
    88: { host: 'binary_sensor.hcc_machines_acer_laptop_online', hostOff: 'The Acer is off, so the bench is not being metered.',
          status: 'sensor.hcc_studio_bench_meter_status',
          e: ['sensor.hcc_studio_bench_light_level'], info: ['sensor.hcc_studio_bench_luma_yavg'],
          lit: 'binary_sensor.hcc_studio_bench_lit_for_camera' },
  };
  /* THE COLOUR LAW - Jeff, 2026-10-08: "nothing needs to be lit red unless it's not working[;]
     one it's working it's green[,] if it's off it's black".
       working  -> green      off -> BLACK      broken -> red
     'off' was #9aa3ad grey, which read as a fault at a glance; it is now near-black. Not pure
     #000: on the dash background (#0b0f14) a pure-black lamp vanishes and you cannot tell a
     switched-off device from one that is not on the map at all. #0a0d12 plus the lamp's own
     light ring reads as deliberately dark.
     'warn' stays AMBER, not red - amber is not red, and it is the only way a low battery or a
     stale sensor gets noticed before it becomes a failure. 'unknown' stays grey: no data is not
     the same claim as switched off, and colouring it green or black would be inventing a state. */
  const COLORS = { ok: '#23a55a', warn: '#e39b00', down: '#d7263d', alarm: '#d7263d', off: '#0a0d12', unknown: '#c3c9d0' };
  const WORDS = { ok: 'Reporting', warn: 'Needs a look', down: 'DOWN', alarm: 'ALARM', off: 'Switched off', unknown: 'Unknown' };

  const live = { on: false, states: null, mower: null, when: null, err: '', res: {}, warn: null, needs: null };
  let token = '', base = '';
  try { token = localStorage.getItem('ha_token') || ''; base = localStorage.getItem('ha_base') || ''; } catch (e) {}

  const ago = ms => { const m = Math.round(ms / 60000); return m < 1 ? 'just now' : m < 90 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
  const cap = s => String(s).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
  const fname = (st, id) => ((st.attributes && st.attributes.friendly_name) || id).trim();
  function words(id, st) {
    if (!st) return '';
    const s = st.state, dom = id.split('.')[0];
    if (/_contact$/.test(id)) return s === 'on' ? 'Open' : s === 'off' ? 'Closed' : cap(s);
    if (/_water_leak$/.test(id)) return s === 'on' ? 'WATER DETECTED' : s === 'off' ? 'Dry' : cap(s);
    if (/_motion$/.test(id)) return s === 'on' ? 'Motion now' : 'Connected';
    if (dom === 'light' || dom === 'switch' || dom === 'input_boolean' || dom === 'siren') return s === 'on' ? 'On' : s === 'off' ? 'Off' : cap(s);
    if (dom === 'sensor' && st.attributes && st.attributes.unit_of_measurement) return s + ' ' + st.attributes.unit_of_measurement;
    return cap(s);
  }

  /* A STATE IS ONLY WORTH WHAT CARRIED IT (2026-12-26). Home Assistant keeps the last word of a device whose road is cut: the Zigbee hub,
     the internet link of the cloud plugs, the contact the garage door is worked out from. Then the record is marked quiet, its "closed",
     "dry", "on" becomes unknown, and only an open door or a wet floor stays. Everything on the map reads the result of this. */
  const CLOUD = ['switch.bed_lamp_socket_1', 'switch.smart_socket_2_socket_1', 'switch.mini_smart_socket11_2_socket_1', 'switch.hot_water_heater_socket_1', 'vacuum.sharky'];
  function heardOnly(raw) {
    const S = Object.assign({}, raw), cut = id => !!raw[id] && raw[id].state !== 'on';
    const mute = (id, why) => { const e = raw[id]; if (!e || e.state === 'unavailable' || e.state === 'unknown') return; const keep = e.state === 'on' && /_(contact|water_leak)$/.test(id); S[id] = Object.assign({}, e, { quiet: why, last: e.state, state: keep ? 'on' : 'unknown' }); };
    if (cut('binary_sensor.zigbee2mqtt_bridge_connection_state')) Object.values(MAP).forEach(m => { if (m.lqi) m.e.forEach(id => mute(id, 'the Zigbee hub is not answering')); });
    if (cut('binary_sensor.remote_ui')) CLOUD.forEach(id => mute(id, 'the internet link is down'));
    const g = raw['cover.garage_door'];
    if (g) { const c = window.hccNeeds.garage(Object.values(S)).cover; if (c && c.entity_id === g.entity_id && c.state !== g.state) S[g.entity_id] = c.state === 'unknown' ? Object.assign({}, c, { quiet: 'the sensor on the door is not answering', last: g.state }) : c; }
    return S;
  }

  const RANK = { ok: 0, off: 1, unknown: 2, warn: 3, down: 4, alarm: 5 };
  function judge(n) {
    const m = MAP[n]; if (!m) return null;
    if (m.none) return { lvl: null, lines: [m.none] };
    // readOnly: real values HA holds for a device it cannot judge (a cloud feed that only changes
    // when the number changes is NEVER a heartbeat), so: the values, no lamp.
    if (m.readOnly) { if (!live.states) return { lvl: null, lines: ['Waiting for Home Assistant'] };
      return { lvl: null, lines: m.readOnly.map(id => live.states[id] ? fname(live.states[id], id) + ': ' + words(id, live.states[id]) : id + ' - not found in Home Assistant').concat(m.note ? [m.note] : []) }; }
    if (m.ha) return live.err ? { lvl: 'unknown', lines: ['Could not reach Home Assistant: ' + live.err] } : !live.states ? { lvl: 'unknown', lines: ['Waiting for Home Assistant'] } : { lvl: 'ok', lines: ['Home Assistant answering (' + Object.keys(live.states || {}).length + ' entities)'] };
    if (m.mower) return judgeMower();
    if (!live.states) return { lvl: 'unknown', lines: ['Waiting for Home Assistant'] };
    if (m.smoke) return judgeSmoke(m.smoke);
    const S = live.states, lines = []; let lvl = 'ok';
    if (m.timer) { const q = window.hccNeeds.timer(m.e.map(id => S[id])); if (q) return { lvl: q.why === 'unknown' ? 'unknown' : 'off', lines: [q.say] }; }
    if (m.host) { const h = S[m.host]; if (!h || h.state !== 'on') return { lvl: 'off', lines: [m.hostOff || 'Host machine is off'] }; }
    if (m.status && S[m.status] && S[m.status].state !== 'ok') return { lvl: 'unknown', lines: ['Meter paused: ' + S[m.status].state] };
    const bump = l => { if (RANK[l] > RANK[lvl]) lvl = l; };
    const many = (m.e || []).length > 1;
    (m.e || []).forEach(id => {
      const st = S[id];
      if (!st) { bump('down'); lines.push(id + ' - not found in Home Assistant'); return; }
      if (st.state === 'unavailable' && m.unavOff) { bump('off'); lines.push(fname(st, id) + ' - unavailable. ' + m.unavOff); return; }
      if (st.state === 'unavailable') { bump('down'); lines.push(fname(st, id) + ' - unavailable'); return; }
      if (st.quiet) { bump('unknown'); lines.push((many ? fname(st, id) + ': ' : '') + 'Not known: ' + st.quiet + '. Last known: ' + words(id, { state: st.last })); return; }
      if (st.state === 'unknown') { bump('warn'); lines.push(fname(st, id) + ' - state unknown'); return; }
      if (many && !m.say) lines.push(fname(st, id) + ': ' + words(id, st));
      else if (!many) lines.push(m.say && m.say[st.state] ? m.say[st.state] : words(id, st));
      if (m.same || (m.sameOff && st.state === 'off')) { bump('unknown'); lines.push(m.same || m.sameOff); }
      if (m.offBad && st.state === 'off') bump('down');
      if (m.offOk && st.state === 'off') bump('off');
      if (m.warnStates && m.warnStates.indexOf(st.state) >= 0) bump('warn');
      if (m.quietMin) { const t = Date.parse(st.last_reported || st.last_updated); if (Date.now() - t > m.quietMin * 60000) { bump('warn'); lines.push('No new reading for ' + ago(Date.now() - t).replace(' ago', '')); } }
    });
    if (m.say && many && lvl === 'ok') { const on = m.e.filter(id => S[id] && S[id].state === 'on'); lines.push(on.length ? 'Watering now: ' + on.map(id => fname(S[id], id)).join(', ') : m.say.off); }
    if (m.leak && S[m.leak] && S[m.leak].state === 'on') bump('alarm');
    if (m.bat && [m.bat, m.bat.replace(/_battery_low$/, '_battery_really_low')].some(id => S[id] && S[id].state === 'on')) { bump('warn');   // the sensor's own flag, or our seven-day low
      lines.push('Battery LOW'); }
    if (m.pct && S[m.pct] && S[m.pct].state !== '' && !isNaN(+S[m.pct].state)) { const p = +S[m.pct].state; lines.push('Battery ' + Math.round(p) + '%'); if (p < 15) bump('warn'); }
    if (m.bat && lvl === 'ok') lines.push('A sensor gone silent is marked here within about 25 hours');
    if (m.lqi && S[m.lqi] && !isNaN(+S[m.lqi].state)) lines.push('Zigbee signal (LQI) ' + S[m.lqi].state);
    if (m.master && S[m.master]) { lines.push('A/C master switch: ' + (S[m.master].state === 'on' ? 'ON' : 'OFF')); if (S[m.master].state === 'off' && lvl === 'ok') bump('off'); }
    if (m.fresh) {
      const st = S[m.fresh];
      if (!st || isNaN(Date.parse(st.state))) { bump('unknown'); lines.push('No meter timestamp right now - normal after a restart; it fills in on the next read'); }
      else {
        const age = Date.now() - Date.parse(st.state);
        lines.push('Last meter read ' + ago(age));
        if (age > 24 * 3600000) bump('down'); else if (age > 6 * 3600000) bump('warn');
      }
    }
    if (m.beats && lvl === 'ok') {   // the clock on the Beast says so itself every 5 minutes
      const b = S[m.beats], t = b && b.attributes && b.attributes.timestamp ? b.attributes.timestamp * 1000 : NaN;
      if (isNaN(t)) { bump('warn'); lines.push('No sign of life from the clock'); } else if (Date.now() - t > 15 * 60000) { bump('warn'); lines.push('No new sign of life; last one ' + ago(Date.now() - t)); }
    }
    if (m.beat) {
      const b = S[m.beat], t = b ? Date.parse(b.state) : NaN;
      if (isNaN(t)) { bump('down'); lines.push('No heartbeat from the studio driver'); }
      else { const age = Date.now() - t; lines.push('Last ran ' + ago(age)); if (age > (m.beatDownMin || 30) * 60000) bump('down'); else if (age > (m.beatWarnMin || 12) * 60000) bump('warn'); }
    }
    if (m.board) {
      // Go-live board (Test-LabGoLive.ps1 on the Acer). FAIL = red; WAIT = still on Jeff's list, not a fault.
      // A board older than 45 min is amber: a frozen PASS count must never read as a live one.
      const b = S[m.board], a = (b && b.attributes) || {}, t = Date.parse(a.checked || '');
      if (!b || b.state === 'unavailable' || b.state === 'unknown') { bump('warn'); lines.push('Go-live board: no reading'); }
      else {
        lines.push('Go-live board: ' + b.state + ' pass, ' + (+a.fail || 0) + ' FAIL, ' + (+a.wait || 0) + ' waiting');
        (a.failing || []).forEach(f => lines.push('FAIL: ' + String(f).slice(0, 120)));
        if (+a.fail > 0) bump('down');
        if (isNaN(t)) { bump('warn'); lines.push('Board has no check time'); }
        else if (Date.now() - t > 45 * 60000) { bump('warn'); lines.push('Board last checked ' + ago(Date.now() - t)); }
      }
    }
    if (m.lit && S[m.lit]) { if (S[m.lit].state === 'on') lines.push('Lit enough for the camera'); else if (S[m.lit].state === 'off') { lines.push('Too dark for the camera (lights off or low)'); bump('off'); } }
    (m.info || []).forEach(id => { if (S[id]) lines.push(fname(S[id], id) + ': ' + words(id, S[id])); });
    if (m.note) lines.push(m.note);
    return { lvl, lines };
  }
  function judgeSmoke(p) {
    const S = live.states, lines = []; let lvl = 'ok';
    const bump = l => { if (RANK[l] > RANK[lvl]) lvl = l; };
    const ids = Object.keys(S).filter(id => id.split('.')[1].indexOf(p + '_') === 0);
    const v = suf => { const e = S['binary_sensor.' + p + '_' + suf] || S['sensor.' + p + '_' + suf]; return e ? e.state : null; };   // the exact name: 'lost' once found '..._contact_lost'
    if (!ids.length) return { lvl: 'down', lines: ['The detector is not in Home Assistant'] };
    if (ids.every(id => S[id].state === 'unavailable' || S[id].state === 'unknown')) return { lvl: 'down', lines: ['Every reading from the detector is unavailable'] };
    if (v('smoke_alarm') === 'on') { bump('alarm'); lines.push('SMOKE DETECTED'); }
    if (v('co_alarm') === 'on') { bump('alarm'); lines.push('CARBON MONOXIDE DETECTED'); }
    if (v('online') === 'off' || v('lost') === 'on') { bump('down'); lines.push('Kidde cloud says the detector is offline'); }
    // Clear is a reading, not the absence of an alarm: each of the two must say so itself.
    [['smoke_alarm', 'Smoke'], ['co_alarm', 'CO']].forEach(([k, nm]) => { if (!/^(on|off)$/.test(v(k) || '')) { bump('down'); lines.push('No reading from the ' + nm + ' alarm: unavailable'); } });
    if (lvl === 'ok') lines.push('Smoke clear · CO clear');
    ids.filter(id => /_fault$/.test(id) && S[id].state === 'on').forEach(id => { bump('warn'); lines.push('FAULT: ' + fname(S[id], id)); });
    const co = v('co_ppm'), sl = v('smoke_level'), sig = v('signal_strength'), seen = Date.parse(v('last_seen') || '');
    if (co != null && !isNaN(+co)) lines.push('CO ' + co + ' ppm');
    if (sl != null && !isNaN(+sl)) lines.push('Smoke level ' + sl);
    if (sig != null && !isNaN(+sig)) lines.push('Wi-Fi signal ' + sig + ' dBm');
    if (isNaN(seen)) { bump('warn'); lines.push('No check-in time from the detector'); }
    else { const age = Date.now() - seen; if (age > 26 * 3600000) { bump('warn'); lines.push('No check-in for ' + Math.round(age / 3600000) + ' h (gaps up to ~19 h are normal)'); } else lines.push('Last check-in ' + ago(age)); }
    return { lvl, lines };
  }
  /* WHAT NEEDS YOU (2026-12-25). The lamps say how each device is; this says what a person should know, and it is the app's own
     rule (houseNeeds in index.html). Inside the app the page around the plan is asked, so both always say the same; on its own the
     plan asks its copy, plan-needs.js, and reads the storm warnings itself. scripts/one-truth-test.js holds every lamp that is out of order against that list. */
  const app = () => { try { return window.parent !== window && window.parent.fdAsk ? window.parent : null; } catch (e) { return null; } };
  const idsOf = m => [].concat(m.e || [], m.bat || [], m.leak || [], m.fresh || [], m.beat || [], m.board || []);
  function needs() {
    if (!live.states) return null;
    const L = Object.values(live.raw || live.states), P = app(), w = live.warn || {}, A = P ? P.fdAsk(L) : window.hccNeeds.ask(L, w.alerts, w.ok), all = [].concat(A.red, A.needs, A.look);
    const plan = window.PLAN.devices, on = n => plan.some(d => d.n === n);
    all.forEach(x => { x.n = +Object.keys(MAP).find(n => on(+n) && (idsOf(MAP[n]).some(i => x.ids.indexOf(i) >= 0) || (MAP[n].smoke && x.go === 'smokeCard'))) || 0; });
    A.red.forEach(x => { x.k = 'red'; }); A.needs.forEach(x => { x.k = 'needs'; }); A.look.forEach(x => { x.k = 'look'; });
    return A;
  }
  function judgeMower() {
    if (window.hccNeeds.mowerOut) return { lvl: 'unknown', lines: ['Out of service, so its box is not expected to report'] };
    const h = live.mower;
    if (!h) return { lvl: 'unknown', lines: ['Waiting for the mower box'] };
    if (h.source === 'stub' || !h.lastSync) return { lvl: 'down', lines: ['The mower box has never reported'] };
    const age = Date.now() - Date.parse(h.lastSync), lines = [];
    // Parked, the box posts a full payload every 5 min; while the ENGINE runs it posts nothing, so a
    // gap during a mow is normal - it reports when it parks.
    lines.push(h.engine_running ? 'Mowing - the box reports when it parks' : 'Parked · box last reported ' + ago(age));
    if (h.battery) lines.push('Mower battery ' + (+h.battery).toFixed(2) + ' V');
    if (h.hours != null) lines.push('Sensor hours ' + (+h.hours).toFixed(2));
    if (h.wifi_rssi) lines.push('Wi-Fi ' + h.wifi_rssi + ' dBm' + (h.fw ? ' · firmware ' + h.fw : ''));
    let lvl = 'ok';
    if (!h.engine_running && age > 20 * 60000) lvl = age > 3 * 3600000 ? 'down' : 'warn';
    return { lvl, lines };
  }

  // A connection that hangs would leave the last picture standing as now. After 25 seconds it counts as no answer.
  async function getJson(url, o) {
    const c = typeof AbortController === 'function' ? new AbortController() : null, t = c && setTimeout(() => c.abort(), 25000);
    try { const r = await fetch(url, Object.assign({ cache: 'no-store' }, o, c ? { signal: c.signal } : {})); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { if (t) clearTimeout(t); }
  }
  /* When did it really change? Home Assistant's last_changed moves at every restart, so a door that has not moved for days "closed" at
     the restart (27 Dec 2026). The recorder knows it: walk back from now, over the times nobody answered, to the last different state.
     No change in those ten days, or one that fell while nobody answered: 0, and the page says no time.
     rows: [[ms, state], ...], the oldest first. The first row is only where the reading starts, never an event. */
  const GONE = /^(unavailable|unknown|)$/;
  function changed(rows) {
    let i = rows.length - 1, at = 0, sure = false; const now = i < 0 ? '' : rows[i][1] || ''; if (GONE.test(now)) return 0;
    for (; i >= 0; i--) { const s = rows[i][1] || ''; if (s === now) { at = rows[i][0]; sure = true; } else if (GONE.test(s)) sure = false; else return sure ? at : 0; }
    return 0;
  }
  /* When did a Zigbee sensor last talk? Its signal strength is a number that comes with each message, so where it went from one number to
     another, a message came. Not the first number after a gap: that is only the hub handing out what it had kept. The same number twice is
     not seen, so this may be a little too old, never too new. */
  function talked(rows) { for (let i = rows.length - 1; i > 0; i--) if (!GONE.test(rows[i][1] || '') && !GONE.test(rows[i - 1][1] || '') && rows[i][1] !== rows[i - 1][1]) return rows[i][0]; return 0; }
  const signalOf = (ids) => (Object.values(MAP).find(m => m.lqi && m.e.some(id => ids.indexOf(id) >= 0)) || {}).lqi || '';
  const PAST = 10 * 864e5, pastPath = (ids) => '/api/history/period/' + new Date(Date.now() - PAST).toISOString() + '?end_time=' + encodeURIComponent(new Date().toISOString()) + '&filter_entity_id=' + ids.join(',') + '&minimal_response&no_attributes';
  // The recorder's answer as { entity: rows }. What the house says now closes the list when the recorder has not written it yet.
  function pastRows(j, ids) {
    const out = {}; ids.forEach((id) => { out[id] = []; }); (Array.isArray(j) ? j : []).forEach((l) => { const id = l && l[0] && l[0].entity_id; if (out[id]) out[id] = l.map((q) => [Date.parse(q.last_changed || q.last_updated), q.state]).sort((p, q) => p[0] - q[0]); });
    ids.forEach((id) => { const e = (live.raw || {})[id], l = out[id]; if (e && l.length && l[l.length - 1][1] !== e.state) l.push([Date.parse(e.last_changed), e.state]); }); return out;
  }
  // The same for the drawings, for what stands open or paused now: null while it is being asked, 0 when not known. Asked once for each
  // new state, everything of one moment in one request, never again at the next poll. When the answer is there the drawing is made again.
  const asked = {}; let wanted = null;
  function since(id) {
    const e = live.on && (live.raw || {})[id]; if (!e || GONE.test(e.state)) return 0; const k = asked[id]; if (k && k.s === e.state && k.c === e.last_changed) return k.at;   // a new last_changed: it may have closed and opened while the page slept
    asked[id] = { s: e.state, c: e.last_changed, at: null }; if (!wanted) { wanted = []; Promise.resolve().then(async () => {
      const ids = wanted, was = ids.map((i) => asked[i]); wanted = null; let got = null; try { got = pastRows(await getJson('/api/ha?path=' + encodeURIComponent(pastPath(ids)), { headers: head() }), ids); } catch (x) { /* no answer: no time */ }
      ids.forEach((i, n) => { was[n].at = got ? changed(got[i]) : 0; });
      if (document.body.classList.contains('house3d')) { if (window.hccHouse) window.hccHouse.update(); } else window.hccLive.life();
    }); } wanted.push(id); return null;
  }
  const head = () => { const h = { Authorization: 'Bearer ' + token }; if (base) h['X-HA-Base'] = base; return h; };
  // The first reading inside the app: the app has just asked the same question and shares its answer (twenty seconds at most). Asked twice, a
  // slow line needed two seconds more until the house stood there. Only the first: after a tap on a light nobody wants an older answer.
  let first = true;
  async function shared() {
    const P = first && app(); first = false; if (!P || !P.haFetch) return null;
    const r = await P.haFetch('/api/states'), a = r.ok ? await r.json() : null, e = P._haShared && P._haShared['/api/states']; return a && a.length ? { a, at: e && e.at } : null;   // it hangs or breaks: no answer, said at once, not asked a second time
  }
  // What the app read in the last half minute, for the first picture; the new reading is asked for at once and takes its place. The bar says
  // the time it was read, not the time it was shown.
  function keptByApp() { const P = app(), a = P && P._grdStates, at = P && P._grdReadAt; return a && a.length && Date.now() - at >= 0 && Date.now() - at < 30000 ? { a, at } : null; }
  function take(arr) { const S = {}; arr.forEach(s => { S[s.entity_id] = s; }); live.raw = S; live.states = heardOnly(S); live.err = ''; }
  async function poll() {
    if (document.hidden) return;
    const opening = first; let read = 0;
    const box = getJson('/api/hours').then(h => { live.mower = h; }, () => { /* mower stays as last known */ });
    try {
      const hdr = { Authorization: 'Bearer ' + token }; if (base) hdr['X-HA-Base'] = base;
      const kept = opening && keptByApp(); if (kept) { take(kept.a); show(kept.at); }
      const got = await shared(); if (got) read = got.at;
      const arr = got ? got.a : await getJson('/api/ha?path=' + encodeURIComponent('/api/states'), { headers: hdr }); if (!arr.length) throw new Error('empty answer');   // still starting: nothing in it is "well"
      take(arr);
    } catch (e) { live.err = (e && e.message) || 'no answer'; live.states = null; }
    if (opening) show(read);   // the house first; the mower's box and the warnings a moment later
    await box;
    if (!app() && !(live.warn && live.warn.ok && Date.now() - live.warn.at < 300000)) try { const d = await getJson('/api/alerts'); live.warn = d.ok ? { alerts: d.alerts || [], ok: true, at: Date.now() } : { alerts: (live.warn || {}).alerts, ok: d.ok }; } catch (e) { live.warn = { alerts: (live.warn || {}).alerts, ok: false }; }
    show(read);
  }
  function show(read) {
    live.when = read ? new Date(read) : new Date();
    live.res = {}; Object.keys(MAP).forEach(n => { live.res[n] = judge(+n); });
    live.needs = needs();
    paintBar();
    try { paintCluster(); } catch (e) { console.warn('cluster', e); }   // gauges must never break the status lights
    if (window.hccPlan) window.hccPlan.rerender();
    if (window.hccHouse && document.body.classList.contains('house3d')) { try { window.hccHouse.update(); } catch (e) { console.warn('house model', e); } return; }   // the model shows: nobody sees the drawing under it
    try { paintLife(); } catch (e) { console.warn('life layer', e); }   // never let decoration break the status lights
  }

  /* ---------- THE INSTRUMENT CLUSTER ----------
     Jeff 2026-10-06: "it needs to look like you are looking at a live car dashboard where you can
     see shit working on the map". The dots on the plan say WHICH device; this band says HOW THE
     HOUSE IS DOING, in numbers you can read across the room.

     It reads only what the 20 s poll already fetched - no extra calls, nothing commanded.
     Every entity id below was taken from a live /api/states dump on 2026-10-06, not guessed:
       sensor.my_weather_station_inside_temperature / _temperature   (Jeff's own PWS)
       sensor.water_flow · alarm_control_panel.blink_loewen301 · cover.garage_door
       binary_sensor.remote_ui · input_datetime.grandfather_clock_heartbeat
       sensor.electric_smarthub_energy_monthly_usage_4501007001_<repeat>  (the id really is doubled)
     TEMPERATURES ARE FAHRENHEIT - house rule, never print Celsius to Jeff. */
  const CL_ELEC = 'sensor.electric_smarthub_energy_monthly_usage_4501007001_electric_smarthub_energy_monthly_usage_4501007001';

  function num(id, dp) {
    const s = live.states && live.states[id];
    if (!s) return null;
    const v = parseFloat(s.state);
    if (!isFinite(v)) return null;
    return dp == null ? v : +v.toFixed(dp);
  }
  const known = (v) => !/^(unknown|unavailable)$/.test(v);
  function stt(id) { const s = live.states && live.states[id]; return s ? s.state : null; }

  function paintCluster() {
    const el = document.getElementById('cluster');
    if (!el) return;
    if (!live.on || !live.states) { el.innerHTML = ''; return; }

    const inside = num('sensor.my_weather_station_inside_temperature', 0);
    const out = num('sensor.my_weather_station_temperature', 0);
    const flow = num('sensor.water_flow', 2);
    const kwh = num(CL_ELEC, 0);
    const alarm = stt('alarm_control_panel.blink_loewen301');
    const garage = stt('cover.garage_door');
    const net = stt('binary_sensor.remote_ui');
    const c = counts();
    const bad = c.down + c.alarm;

    // lights/switches genuinely on, excluding the helper groups and the camera-motion switches
    let lit = 0, mute = 0;
    Object.keys(live.states).forEach(id => {
      if (!/^(light|switch)\./.test(id)) return;
      if (/all_lights|do_not_disturb|camera_motion_detection|_led$|auto_update/.test(id)) return;
      if (/^light\.[a-z0-9_]*_repeater$/.test(id)) return;                     // Zigbee repeaters' indicator LEDs, not lights (12-11)
      const at = live.states[id].attributes; if (at && Array.isArray(at.entity_id)) return;   // a group is not one more light
      if (/^switch\./.test(id) && !/lamp|light|cans/i.test((at && at.friendly_name) || id)) return;   // a plug counts only if it runs a light - the hot-water pump is not one
      if (live.states[id].state === 'on') lit++; else if (!known(live.states[id].state)) mute++;   // no answer is not "off"
    });

    // the clock heartbeat: HA holds a timestamp the Beast refreshes every 5 min
    let beatMin = null;
    // its own timestamp: the words in the state are house time, which a phone in another zone reads hours wrong
    const hb = live.states['input_datetime.grandfather_clock_heartbeat'], t = hb && hb.attributes ? +hb.attributes.timestamp * 1000 : NaN;
    if (t > 0) beatMin = Math.round((Date.now() - t) / 60000);

    const tiles = [];
    const T = (k, v, u, lamp, cls, title) => tiles.push({ k, v, u, lamp, cls, title });

    // 12-11: a frozen station kept its last value under a green lamp. Amber after 60 min with no report.
    const hour = min => ' at ' + new Date(Date.now() - min * 6e4).toLocaleString('en-US', Object.assign({ timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }, min > 1200 ? { weekday: 'short' } : {}));
    const quiet = id => { const s = live.states[id]; const t = s ? Date.parse(s.last_reported || s.last_updated) : NaN; return isNaN(t) ? null : Math.round((Date.now() - t) / 60000); };
    const qIn = quiet('sensor.my_weather_station_inside_temperature'), qOut = quiet('sensor.my_weather_station_temperature');
    T('Inside', inside == null ? '--' : inside, '°F' + (inside != null && qIn > 60 ? hour(qIn) : ''), inside == null ? 'idle' : qIn > 60 ? 'warn' : 'ok',
      inside == null ? '' : inside >= 78 ? 'hot' : inside <= 64 ? 'cold' : '', 'Ambient weather station, indoor sensor' + (qIn > 60 ? ' - NO NEW READING FOR ' + qIn + ' MIN' : ''));
    T('Outside', out == null ? '--' : out, '°F' + (out != null && qOut > 60 ? hour(qOut) : ''), out == null ? 'idle' : qOut > 60 ? 'warn' : 'ok',
      out == null ? '' : out >= 90 ? 'hot' : out <= 40 ? 'cold' : '', 'Jeff’s own weather station' + (qOut > 60 ? ' - NO NEW READING FOR ' + qOut + ' MIN' : ''));
    T('Alarm', alarm && known(alarm) ? (alarm === 'armed_away' ? 'ARMED' : alarm === 'armed_home' ? 'HOME' : alarm === 'disarmed' ? 'OFF' : String(alarm).toUpperCase()) : '--',
      '', !alarm || !known(alarm) ? 'idle' : /^armed/.test(alarm) ? 'ok' : 'warn', '', 'Blink system arm state');
    T('Garage', garage && known(garage) ? String(garage).toUpperCase() : '--', '',
      !garage || !known(garage) ? 'idle' : garage === 'closed' ? 'ok' : 'warn', garage && known(garage) && garage !== 'closed' ? 'alarmed' : '',
      'Open in daytime heat is CORRECT by Jeff’s rule; still open after 10 PM is a real finding');
    T('Last water use', flow == null ? '--' : flow.toFixed(2), 'gpm', flow == null ? 'idle' : flow > 2 ? 'warn' : 'ok', '',
      'The meter sends a new number once an hour: this is the average of the hour in which water last ran');
    T('Power this month', kwh == null ? '--' : kwh, 'kWh', kwh == null ? 'idle' : 'ok', '', 'SmartHub running total since the 1st');
    T('Lights on', lit || !mute ? lit : '--', mute ? mute + ' not known' : '', lit ? 'ok' : 'idle', '', 'Real lights and plugs that are on right now' + (mute ? ' - ' + mute + ' DO NOT ANSWER' : ''));
    T('Devices', c.ok, 'ok', bad ? 'bad' : c.warn ? 'warn' : 'ok', bad ? 'alarmed' : '',
      bad ? (bad + ' down') : c.warn ? (c.warn + ' need a look') : 'Everything that reports is answering');
    T('Internet', net === 'on' ? 'UP' : net == null || !known(net) ? '--' : 'DOWN', '', net === 'on' ? 'ok' : net == null || !known(net) ? 'idle' : 'bad',
      net === 'off' ? 'alarmed' : '', 'Home Assistant cloud link');

    let html = '';
    tiles.forEach(t => {
      const small = typeof t.v === 'string' && t.v.length > 4 ? ' sm' : '';
      html += '<div class="cl ' + (t.cls || '') + '" title="' + esc(t.title || '') + '">'
        + '<div class="cl-k">' + esc(t.k) + '</div>'
        + '<div class="cl-v' + small + '">' + esc(String(t.v)) + (t.u ? '<span class="cl-u">' + esc(t.u) + '</span>' : '') + '</div>'
        + '<span class="cl-s ' + t.lamp + '"></span></div>';
    });
    // the clock tile carries the live pip, so a frozen page is visible at a glance
    const stale = beatMin == null || beatMin > 15;
    html += '<div class="cl beat' + (stale ? ' stale' : '') + '" title="'
      + esc(beatMin == null ? 'No heartbeat from the Beast yet' : 'The clock refreshes this every 5 minutes; over 15 means it is stuck')
      + '"><div class="cl-k">Clock</div><div class="cl-v sm"><span class="beat-pip"></span>'
      + (beatMin == null ? '--' : beatMin <= 1 ? 'LIVE' : beatMin + '<span class="cl-u">min</span>') + '</div></div>';

    el.innerHTML = html;
  }

  /* ---------- THE HOUSE, ALIVE ----------
     Jeff 09:40: "add more life to the map, show the tvs on off etc really make it look like it's
     alive". Everything here is drawn from real HA state on every poll - nothing is simulated:
       · room light: every can on a dimmer that is ON throws a warm pool, scaled by its brightness
       · bed lamps glow; the garage fan spins; the hot-water pump's loop circulates
       · TVs: screen lit + flickering when playing, steady when paused, faint when on, a red standby
         dot when off - with the app, the title and a progress bar
       · Echo rings glow cyan while playing
       · doors: an open contact lights its doorway amber with how long it has been open;
         the garage door shows OPEN / moving
       · sprinklers spray when a zone runs; the A/C blows cold air down every duct when the relay runs
       · Sharky circles the dock while it cleans; camera motion pulses at the camera
       · weather at the mast (temperature, humidity, wind arrow), inside temperature at the bed,
         rain falling across the whole map while it rains
       · the Mercedes sits in the driveway when it is home
     Two layers: #L-pools (light on the floors, under the cans) and #L-life (on top, no pointer
     events). Dash mode dims the drawing but not these, which is what makes them glow. */
  function layer(id, beforeId) {
    let g = document.getElementById(id); if (g) return g;
    const world = document.getElementById('world'); if (!world) return null;
    g = document.createElementNS(NS, 'g'); g.id = id; g.setAttribute('pointer-events', 'none');
    const before = beforeId && document.getElementById(beforeId);
    if (before) world.insertBefore(g, before); else world.appendChild(g);
    return g;
  }
  function lifeDefs() {
    const svg = document.getElementById('plan'); if (!svg || document.getElementById('pool-warm')) return;
    const defs = document.createElementNS(NS, 'defs');
    defs.innerHTML =
      '<radialGradient id="pool-warm"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc55c" stop-opacity=".45"/><stop offset="1" stop-color="#ffb13b" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="pool-tv"><stop offset="0" stop-color="#bfe0ff" stop-opacity=".85"/><stop offset=".5" stop-color="#5aa7ff" stop-opacity=".3"/><stop offset="1" stop-color="#2a6fff" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="pool-amber"><stop offset="0" stop-color="#ffc04d" stop-opacity=".9"/><stop offset="1" stop-color="#ff9500" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="pool-cyan"><stop offset="0" stop-color="#9ff3ff" stop-opacity=".9"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>' +
      '<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>';
    svg.insertBefore(defs, svg.firstChild);
  }
  const TVS = [   // fixture rect [x,y,w,h] in feet, which way the screen faces, and the entity that tells us
    { rect: [P_H(19.3), 2.8, 0.3, 5.7], face: -1, e: 'media_player.bedroom_apple_tv', name: 'Bedroom TV' },   // keep in step with plan-data.js fixtures
    { rect: [P_H(28.6), 16.6, 0.6, 4.0], face: -1, e: 'media_player.fire_tv_viewing_room', name: 'Living room TV' },
  ];
  function P_H(hx) { return 14.83 + hx; }
  const CANS = { 16: 'light.bedroom_cans', 17: 'light.kitchen_dining_room_cans', 18: 'light.livingroom_cans', 19: 'switch.masterbath_cans' };
  const DOORS = { front: 'binary_sensor.front_door_contact', deck: 'binary_sensor.back_deck_door_contact', man: 'binary_sensor.garage_man_door_contact' };
  const ZONES = { 43: 'switch.z1_front_right', 44: 'switch.z2_front_left', 45: 'switch.z3_back_left', 46: 'switch.z4_back_right', 47: 'switch.z5_right_side_drive', 48: 'switch.garden' };
  const CAMS = { 10: '301_front_doorbell', 11: '301_driveway', 12: 'front_right', 13: 'back_left', 14: '301_backyard', 15: 'garage' };
  const ECHOS = { 54: 'media_player.living_room_echo_dot' };   // 55 was the all-devices GROUP - it lit a room for audio playing anywhere (12-11)

  function paintLife() {
    const hp = window.hccPlan, S = live.states;
    const pools = layer('L-pools', 'L-lighting'), top = layer('L-life', 'L-lamps');
    if (!hp || !pools || !top) return;
    pools.innerHTML = ''; top.innerHTML = '';
    const rain = document.getElementById('rain');
    if (!S) { if (rain) rain.hidden = true; return; }
    lifeDefs();
    const { X, Y, PF, P, devices } = hp;
    const st = id => S[id], on = id => S[id] && S[id].state === 'on';
    const dev = n => devices[n] && !devices[n].removed ? devices[n] : null;
    const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // labels are sized for the whole-house view on Jeff's 1536-wide screen (at Fit the drawing is ~0.6x), so every size is scaled up 1.5x
    const text = (x, y, s, o, parent) => { const a = Object.assign({ x, y, 'font-size': 7, 'text-anchor': 'middle', fill: '#fff', 'font-family': 'var(--body)', 'font-weight': 600 }, o || {}); a['font-size'] = +(a['font-size'] * 1.5).toFixed(1); if (a['stroke-width']) a['stroke-width'] = +(a['stroke-width'] * 1.4).toFixed(1); const t = mk('text', a, parent); t.textContent = s; return t; };
    const mins = iso => Math.max(0, Math.round((Date.now() - iso) / 60000));
    const dur = m => m < 60 ? m + ' min' : m < 2880 ? (m / 60).toFixed(m < 600 ? 1 : 0) + ' h' : Math.round(m / 1440) + ' days';
    const open = e => { const t = since(e.by || e.entity_id); return 'OPEN' + (t ? ' · ' + dur(mins(t)) : ''); };   // the time only when the recorder knows when it opened

    // 1. ROOM LIGHT — a warm pool under every can, brightness from the dimmer
    Object.entries(CANS).forEach(([n, id]) => {
      const e = st(id); if (!e || e.state !== 'on') return;
      const b = e.attributes && e.attributes.brightness != null ? e.attributes.brightness / 255 : 1;
      const k = 0.35 + 0.65 * b;
      (P.cans[n] || []).forEach(c => {
        mk('circle', { cx: X(c[0]), cy: Y(c[1]), r: (2.2 + 1.6 * b) * PF, fill: 'url(#pool-warm)', opacity: (0.75 * k).toFixed(2), class: 'pool' }, pools);
        mk('circle', { cx: X(c[0]), cy: Y(c[1]), r: 3.6, fill: '#fff4d6', opacity: (0.6 + 0.4 * b).toFixed(2), class: 'can-lit' }, top);
      });
    });
    // lamps on plugs
    [[21, 'switch.bed_lamp_socket_1'], [22, 'switch.smart_socket_2_socket_1']].forEach(([n, id]) => {
      const d = dev(n); if (!d || !on(id)) return;
      mk('circle', { cx: X(d.x), cy: Y(d.y), r: 3.2 * PF, fill: 'url(#pool-warm)', opacity: .7, class: 'pool' }, pools);
    });
    // garage fan: a spinning fan beside its plug
    { const d = dev(23); if (d && on('switch.mini_smart_socket11_2_socket_1')) { const g = mk('g', { transform: `translate(${X(d.x) + 24} ${Y(d.y)})` }, top); const r = mk('g', { class: 'spin' }, g); [0, 120, 240].forEach(a => mk('ellipse', { cx: 0, cy: -7, rx: 3, ry: 7, fill: '#cfe8ff', opacity: .9, transform: `rotate(${a})` }, r)); mk('circle', { r: 2.2, fill: '#fff' }, g); } }
    // hot-water circulation pump: a loop that circulates while it runs
    { const d = dev(24); if (d && on('switch.hot_water_heater_socket_1')) { mk('circle', { cx: X(d.x), cy: Y(d.y), r: 17, fill: 'none', stroke: '#ff7a59', 'stroke-width': 2.4, 'stroke-dasharray': '6 5', class: 'flow' }, top); text(X(d.x), Y(d.y) + 27, 'hot water circulating', { 'font-size': 6, fill: '#ffb199' }, top); } }

    // 2. TVs
    TVS.forEach(tv => {
      const e = st(tv.e); const r = tv.rect;
      const x = X(r[0]), y = Y(r[1]), w = r[2] * PF, h = r[3] * PF, cx = x + w / 2, cy = y + h / 2;
      const s = e ? e.state : 'unavailable';
      if (s === 'off' || s === 'standby' || s === 'unavailable' || s === 'unknown') {
        mk('circle', { cx: cx, cy: y + h + 3, r: 1.8, fill: '#3a4250' }, top);     // standby dot: steady + dim. Was a breathing RED dot - Jeff 11-14 "why are there blinking red lights"; colour law = red only when broken
        return;
      }
      const playing = s === 'playing', paused = s === 'paused';
      const glow = playing ? 1 : paused ? .6 : .35;
      mk('ellipse', { cx: cx + tv.face * 4.2 * PF, cy, rx: 5 * PF, ry: 3.6 * PF, fill: 'url(#pool-tv)', opacity: (0.75 * glow).toFixed(2), class: playing ? 'tv-spill flicker' : 'tv-spill' }, pools);
      mk('rect', { x: x - 1, y: y - 1, width: w + 2, height: h + 2, rx: 1.5, fill: playing ? '#cfe6ff' : '#8fb8e8', opacity: glow, class: playing ? 'tv-screen flicker' : 'tv-screen' }, top);
      const a = e.attributes || {};
      const label = (playing ? '▶ ' : paused ? '⏸ ' : '') + (a.app_name || (s === 'on' || s === 'idle' ? 'On' : cap(s))) + (a.media_title ? ' · ' + a.media_title : '');
      const lx = cx + tv.face * 5.6 * PF, ly = y - 10;
      const t = text(lx, ly, label.length > 44 ? label.slice(0, 43) + '…' : label, { 'font-size': 7.5, fill: '#e8f3ff', 'paint-order': 'stroke', stroke: '#0b1420', 'stroke-width': 2.4 }, top);
      if (a.media_duration > 0 && a.media_position != null) {
        let pos = +a.media_position; if (playing && a.media_position_updated_at) pos += (Date.now() - Date.parse(a.media_position_updated_at)) / 1000;
        const f = Math.max(0, Math.min(1, pos / a.media_duration)), bw = 110;
        mk('rect', { x: lx - bw / 2, y: ly + 6, width: bw, height: 4, rx: 1.5, fill: '#23344a' }, top);
        mk('rect', { x: lx - bw / 2, y: ly + 6, width: (bw * f).toFixed(1), height: 4, rx: 1.5, fill: '#5aa7ff' }, top);
      }
    });
    // Echo rings while playing
    Object.entries(ECHOS).forEach(([n, id]) => { const d = dev(+n), e = st(id); if (!d || !e || e.state !== 'playing') return; mk('circle', { cx: X(d.x), cy: Y(d.y), r: 1.6 * PF, fill: 'url(#pool-cyan)', class: 'pulse-soft' }, pools); mk('circle', { cx: X(d.x), cy: Y(d.y), r: 13, fill: 'none', stroke: '#5ee7ff', 'stroke-width': 2.2, class: 'pulse-soft' }, top); });

    // 3. DOORS
    Object.entries(DOORS).forEach(([doorId, id]) => {
      const e = st(id), d = P.doors.find(z => z.id === doorId); if (!e || !d || e.state !== 'on') return;
      const g = d.gap;
      mk('line', { x1: X(g[0]), y1: Y(g[1]), x2: X(g[2]), y2: Y(g[3]), stroke: '#ffb31a', 'stroke-width': 9, 'stroke-linecap': 'round', opacity: .85, class: 'door-open' }, top);
      mk('ellipse', { cx: (X(g[0]) + X(g[2])) / 2, cy: (Y(g[1]) + Y(g[3])) / 2, rx: 2.4 * PF, ry: 2.4 * PF, fill: 'url(#pool-amber)', opacity: .6 }, pools);
      text((X(g[0]) + X(g[2])) / 2, (Y(g[1]) + Y(g[3])) / 2 - 12, open(e), { 'font-size': 7.5, fill: '#ffd27a', 'paint-order': 'stroke', stroke: '#1b1206', 'stroke-width': 2.4 }, top);
    });
    { const e = st('cover.garage_door'), gd = P.bigDoors.find(z => z.id === 'garage-door');
      if (e && gd && /^open|closing/.test(e.state)) {   // not known is not open
        const s = gd.seg, moving = e.state === 'opening' || e.state === 'closing';
        mk('line', { x1: X(s[0]), y1: Y(s[1]), x2: X(s[2]), y2: Y(s[3]), stroke: '#ffb31a', 'stroke-width': 10, 'stroke-linecap': 'round', opacity: .85, class: moving ? 'door-open fast' : 'door-open' }, top);
        text((X(s[0]) + X(s[2])) / 2, Y(s[1]) - 14, 'GARAGE DOOR ' + (moving ? e.state.toUpperCase() + '…' : open(e)), { 'font-size': 8, fill: '#ffd27a', 'paint-order': 'stroke', stroke: '#1b1206', 'stroke-width': 2.4 }, top);
      } }

    // 4. SPRINKLERS
    Object.entries(ZONES).forEach(([n, id]) => { const d = dev(+n); if (!d || !on(id)) return; for (let i = 0; i < 3; i++) mk('circle', { cx: X(d.x), cy: Y(d.y), r: 1.2 * PF, fill: 'none', stroke: '#6fd3ff', 'stroke-width': 2, class: 'spray', style: `animation-delay:${i * 0.6}s` }, top); text(X(d.x), Y(d.y) + 26, 'watering', { 'font-size': 6.5, fill: '#9fe3ff' }, top); });

    // 5. HEAT AND A/C — air down every duct while either runs. Until 12-24 this looked at cooling only, so all winter nothing moved.
    { const air = airIn(S); if (air) { const AIR = { heat: '#ffb070', cool: '#8fe3ff', fan: '#dfe8ee' }[air], POOL = air === 'heat' ? 'url(#pool-warm)' : 'url(#pool-cyan)';
      const du = P.duct, sy = Y(du.supplyY);
      du.trunk.forEach((t, ti) => {
        const x1 = X(t.from), x2 = X(t.to);
        mk('line', { x1, y1: sy, x2, y2: sy, stroke: AIR, 'stroke-width': 3, 'stroke-dasharray': '3 9', 'stroke-linecap': 'round', class: 'air' }, top);
        // Jeff, 2026-10-08: "wind emojis going down the ductwork when the AC or heat is running".
        // Two per trunk segment, staggered, riding from the air handler outward - the segments are
        // listed unit-end first, so from->to IS the direction the air actually travels.
        for (let i = 0; i < 2; i++) {
          const puff = mk('text', { 'font-size': 13, 'text-anchor': 'middle', opacity: .92 }, top);
          puff.textContent = '💨';
          mk('animateMotion', { dur: '3.4s', repeatCount: 'indefinite', begin: (ti * 0.4 + i * 1.7).toFixed(1) + 's', path: `M ${x1} ${sy} L ${x2} ${sy}` }, puff);
        }
      });
      du.branches.forEach(b => { const gm = hp.branchGeom(b); const pts = gm.path.map(p => `${X(p[0])},${Y(p[1])}`).join(' '); mk('polyline', { points: pts, fill: 'none', stroke: AIR, 'stroke-width': 2.4, 'stroke-dasharray': '3 9', 'stroke-linecap': 'round', class: 'air' }, top); mk('circle', { cx: X(gm.reg[0]), cy: Y(gm.reg[1]), r: 1.4 * PF, fill: POOL, opacity: .55, class: 'pulse-soft' }, pools); });
      const u = du.unit; text(X(u.x + u.w / 2), Y(u.y) - 6, { heat: '🔥 HEATING', cool: '❄ COOLING', fan: 'FAN ONLY' }[air], { 'font-size': 8, fill: AIR, 'font-weight': 700 }, top);
    } }

    // 5b. THE MACHINE MESH — Jeff, 2026-10-08: "if the computers are all working together
    // the[n] show there is a network signal between them".
    // Until tonight this was undrawable: a scan of all 575 HA entities found nothing for the
    // Beast, Acer, Lenovo or KitchenPC, so a link here would have been decoration pretending
    // to be data. HCC-Scripts\Publish-MachineHealth.ps1 now publishes one retained MQTT
    // connectivity entity per machine every 5 min, with expire_after 900 so a dead publisher
    // reads UNAVAILABLE rather than holding a stale "online" - these lines go dark instead of
    // lying. Star topology, because the Beast IS the hub: it runs the AI host, the shares and
    // every scheduled job.
    // Colour follows Jeff's law (2026-10-08): up = green, off = black. A laptop that is simply
    // powered off is NOT a fault and must never be drawn red.
    {
      const HUB = 2;
      const MESH = {
        2:  'binary_sensor.hcc_machines_beast_online',
        81: 'binary_sensor.hcc_machines_acer_laptop_online',
        82: 'binary_sensor.hcc_machines_garage_laptop_online',
        83: 'binary_sensor.hcc_machines_kitchenpc_online',
      };
      const hub = dev(HUB);
      if (hub && on(MESH[HUB])) {   // known is only who is online: a still line, nothing that moves as if data were seen
        const hx = X(hub.x), hy = Y(hub.y);
        let online = 1;
        Object.keys(MESH).forEach((k) => {
          const n = +k; if (n === HUB) return;
          const d = dev(n); if (!d) return;
          const alive = on(MESH[n]);
          const x2 = X(d.x), y2 = Y(d.y);
          mk('line', {
            x1: hx, y1: hy, x2, y2,
            stroke: alive ? '#23a55a' : '#0a0d12',
            'stroke-width': alive ? 1.8 : 1,
            'stroke-linecap': 'round',
            opacity: alive ? 0.6 : 0.3,
          }, top);
          if (alive) online++;
        });
        text(hx, hy - 20, online + ' online', { 'font-size': 6.5, fill: '#8fe6ad' }, top);
      }
    }

    // 6. SHARKY — circles the dock while cleaning
    { const d = dev(62), e = st('vacuum.sharky'); if (d && e && /clean|return/.test(e.state)) { const g = mk('g', { transform: `translate(${X(d.x)} ${Y(d.y)})` }, top); const r = mk('g', { class: 'orbit' }, g); mk('circle', { cx: 0, cy: -2.2 * PF, r: 6, fill: '#9aa7b4', stroke: '#fff', 'stroke-width': 1.5 }, r); text(X(d.x), Y(d.y) + 30, e.state === 'cleaning' ? 'Sharky cleaning' : 'Sharky heading home', { 'font-size': 6.5, fill: '#dfe7ef' }, top); } }

    // 7. CAMERA MOTION — a pulse at the camera while Blink reports motion
    Object.entries(CAMS).forEach(([n, id]) => { const d = dev(+n); if (!d || !on('binary_sensor.' + id + '_motion')) return; mk('circle', { cx: X(d.x), cy: Y(d.y), r: 1.2 * PF, fill: 'none', stroke: '#ff5a6e', 'stroke-width': 2.4, class: 'spray' }, top); text(X(d.x), Y(d.y) - 16, 'motion', { 'font-size': 6.5, fill: '#ff9aa6' }, top); });

    // 8. WEATHER at the mast + inside temperature at the bed + rain over everything
    { const t = st('sensor.my_weather_station_temperature'), hu = st('sensor.my_weather_station_humidity'), ws = st('sensor.my_weather_station_wind_speed'), wd = st('sensor.my_weather_station_wind_direction');
      const mast = P.yard.find(y => y.kind === 'mast');
      const old = (min) => !!t && Date.now() - Date.parse(t.last_reported || t.last_updated) > min * 6e4;   // rain and wind are sent only when they change: the temperature tells whether the station still talks
      if (t && mast && !isNaN(+t.state) && !old(60)) {
        const r = mast.rect, x = X(r[0] + r[2] / 2), y = Y(r[1] + r[3]) + 16;
        text(x, y, `${(+t.state).toFixed(1)}°F outside · ${hu ? hu.state + '% hum' : ''}`, { 'font-size': 8.5, fill: '#e8f3ff', 'paint-order': 'stroke', stroke: '#0b1420', 'stroke-width': 2.6 }, top);
        if (ws && wd && !isNaN(+wd.state) && !old(20)) {
          const spd = +ws.state, g = mk('g', { transform: `translate(${x} ${y + 16}) rotate(${(+wd.state + 180) % 360})` }, top);
          mk('path', { d: 'M0,-9 L5,3 L0,0 L-5,3 Z', fill: spd > 0 ? '#9fe9ff' : '#6f7d8c' }, g);
          text(x + 16, y + 19, spd > 0 ? `${spd} mph` : 'calm', { 'font-size': 7, fill: '#bcd3e6', 'text-anchor': 'start' }, top);
        }
      }
      const it = st('sensor.my_weather_station_inside_temperature'), d = dev(21);
      if (it && d && !isNaN(+it.state) && !(live.on && Date.now() - Date.parse(it.last_reported || it.last_updated) > 36e5)) text(X(d.x), Y(d.y) + 26, `${(+it.state).toFixed(1)}°F inside`, { 'font-size': 7, fill: '#ffe2a0', 'paint-order': 'stroke', stroke: '#1b1206', 'stroke-width': 2.2 }, top);
      const pr = st('sensor.my_weather_station_precipitation_intensity');
      if (rain) rain.hidden = !(pr && +pr.state > 0) || old(20);
    }

    // 9. THE MERCEDES — parked in the driveway when it is home
    // 12-11: the tracker is a lapsed PAID service (unavailable since 10-17, Jeff's choice). No data is not
    // "away" - with no tracker reading the car is simply not drawn.
    // The same rule as carHere() in plan-3d.js: its word counts for one hour by the car's own clock, a restart gives the record a new time but not the car.
    if (carSaid(st('device_tracker.gle_350_device_tracker')))
    { const e = st('device_tracker.gle_350_device_tracker'); const home = e && e.state === 'home';
      const cx = X(7.4), cy = Y(-1.4), w = 6.3 * PF, l = 13 * PF;
      const g = mk('g', { transform: `translate(${cx} ${cy})`, opacity: home ? 1 : .35 }, top);
      mk('rect', { x: -w / 2, y: -l / 2, width: w, height: l, rx: 26, fill: home ? '#2b3440' : 'none', stroke: home ? '#9aa7b4' : '#9aa7b4', 'stroke-width': 1.6, 'stroke-dasharray': home ? null : '5 4' }, g);
      if (home) {
        mk('rect', { x: -w / 2 + 10, y: -l / 2 + 42, width: w - 20, height: 34, rx: 8, fill: '#4b6278', opacity: .9 }, g);   // windscreen
        mk('rect', { x: -w / 2 + 12, y: l / 2 - 64, width: w - 24, height: 26, rx: 8, fill: '#4b6278', opacity: .8 }, g);   // rear glass
        const eng = st('binary_sensor.gle_350_engine_state'); const lit = eng && eng.state === 'on';
        [-1, 1].forEach(sx => mk('ellipse', { cx: sx * (w / 2 - 14), cy: -l / 2 + 8, rx: 10, ry: 5, fill: lit ? '#fff7cf' : '#6b7684', class: lit ? 'pulse-soft' : null }, g));
      }
      // Jeff 12:14: "show its location". Away = straight-line miles from zone.home, from the car's own GPS.
      let where = 'away';
      const z = st('zone.home'), ea = e && e.attributes;
      if (!home && z && ea && ea.latitude != null) {
        const R = 3958.8, rad = v => v * Math.PI / 180, la1 = rad(z.attributes.latitude), la2 = rad(ea.latitude);
        const dLa = la2 - la1, dLo = rad(ea.longitude - z.attributes.longitude);
        const mi = 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLo / 2) ** 2));
        where = (mi < 10 ? mi.toFixed(1) : Math.round(mi)) + ' mi away';
      }
      text(cx, cy + l / 2 + 12, home ? 'GLE 350 · home' : 'GLE 350 · ' + where,{ 'font-size': 7.5, fill: '#dfe7ef', 'paint-order': 'stroke', stroke: '#0b1420', 'stroke-width': 2.4 }, top);
    }
  }

  function carSaid(e) {
    const a = (e && e.attributes) || {}; if (!e || !known(e.state)) return false; if (!live.on) return true;   // the showcase, which says that it is not live
    if (!a.timestamp || (a.retrievalstatus && a.retrievalstatus !== 'VALID')) return false;
    let t = String(a.timestamp).replace(' ', 'T');
    if (/(Z|[+-]\d\d:?\d\d)$/.test(t)) t = Date.parse(t);
    else { const u = Date.parse(t.slice(0, 19) + 'Z'); if (isNaN(u)) return false; t = u + u - Date.parse(new Date(u).toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).replace(' ', 'T') + 'Z'); }   // no zone in it: house time
    const old = Date.now() - t; return old > -3e5 && old < 36e5;
  }

  /* ---------- the bar at the top of the map ---------- */
  const bar = document.getElementById('live');
  function counts() { const c = { ok: 0, off: 0, warn: 0, down: 0, alarm: 0, unknown: 0 }; Object.values(live.res).forEach(r => { if (r && r.lvl) c[r.lvl]++; }); return c; }
  function paintBar() {
    if (!bar) return;
    if (!live.on) {
      bar.className = 'live idle';
      // Showcase is a LOOK, not a reading. Say so plainly - a pretty plan that implies the
      // lights are really on would be worse than the dead one it replaces.
      bar.innerHTML = document.body.classList.contains('showcase')
        ? '<span class="led" style="background:' + COLORS.unknown + '"></span><b>SHOWCASE</b> · how the house is laid out, lit for display — <b>not live readings</b>. Log in on the HCC app (loewenhome.com, HMAP tab) for real status.'
        : '<span class="led" style="background:' + COLORS.unknown + '"></span>Live status lights show when this plan is opened while logged in on the HCC app (loewenhome.com, HMAP tab).';
      return;
    }
    if (!live.when) { bar.className = 'live'; bar.innerHTML = '<span class="led pulse" style="background:' + COLORS.unknown + '"></span>Checking every device…'; return; }
    const c = counts(), t = live.when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const A = live.needs || { red: [], needs: [], look: [] };
    bar.className = 'live' + (live.err ? '' : A.red.length ? ' alarm' : A.needs.length ? ' bad' : A.look.length ? ' warn' : ' good');
    bar.innerHTML = (live.err ? '<span class="led" style="background:' + COLORS.unknown + '"></span><b>Can’t reach Home Assistant</b> · ' + esc(live.err) + ' · retrying every minute'
      : '<span class="led pulse" style="background:' + (A.red.length || A.needs.length ? COLORS.down : A.look.length ? COLORS.warn : COLORS.ok) + '"></span><b>LIVE</b> <span class="ct">' + esc(A.say || '') + '</span>'
        + (A.lookSay ? ' <span class="ct"><i style="background:' + COLORS.warn + '"></i>' + A.lookSay + '</span>' : '')
        + ' <span class="ct"><i style="background:' + COLORS.ok + '"></i>' + c.ok + ' reporting</span>'
        + (c.off ? ' <span class="ct"><i style="background:' + COLORS.off + '"></i>' + c.off + ' off</span>' : ''))
      + ' <span class="when">' + t + '</span>';
    bar.title = A.red.length + A.needs.length + A.look.length ? 'Tap to go to the first of them' : 'Everything that reports to Home Assistant is answering';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /* ---------- the lamps ----------
     Jeff 09:24: "They don't look like lights. I want it to be like a car dashboard with real
     illumination." Each light is now a dashboard lamp: a blurred halo of light spilling round it,
     a domed lens (radial gradient, hot white-ish core -> colour -> dark rim), a dark bezel and a
     specular glint. Lit lamps breathe; amber pulses; red blinks with a flashing ring. An OFF lamp
     is an unlit lens with no glow, the way a dash shows a dark indicator.
     Lamps live in their own layer ABOVE the devices so "dash mode" can dim the whole drawing and the
     device dots while the lamps stay at full brightness. pointer-events:none, so a click still lands
     on the device underneath. */
  const NS = 'http://www.w3.org/2000/svg';
  const LENS = {   // [core, colour, rim]
    ok: ['#eafff0', '#2fe07a', '#0b6b33'], warn: ['#fff6d6', '#ffb31a', '#8a5200'],
    down: ['#ffe3e3', '#ff3347', '#7a0a14'], alarm: ['#ffe3e3', '#ff3347', '#7a0a14'],
    off: ['#8d949c', '#5b626a', '#2c3136'], unknown: ['#c9ced4', '#8f969e', '#4a5057'],
  };
  const GLOW = { ok: '#35ff86', warn: '#ffb31a', down: '#ff2d42', alarm: '#ff2d42' };
  let lampLayer = null;
  function ensureDefs() {
    const svg = document.getElementById('plan'); if (!svg || document.getElementById('lamp-glow')) return;
    const defs = document.createElementNS(NS, 'defs');
    let h = '<filter id="lamp-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.2"/></filter>';
    Object.entries(LENS).forEach(([k, c]) => { h += `<radialGradient id="lens-${k}" cx="40%" cy="38%" r="65%"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient>`; });
    defs.innerHTML = h; svg.insertBefore(defs, svg.firstChild);
  }
  function lampsLayer() {
    if (lampLayer && lampLayer.isConnected) return lampLayer;
    const world = document.getElementById('world'); if (!world) return null;
    lampLayer = document.createElementNS(NS, 'g'); lampLayer.id = 'L-lamps'; lampLayer.setAttribute('pointer-events', 'none');
    world.appendChild(lampLayer); return lampLayer;
  }
  function mk(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; }

  /* ---------- hooks plan-app.js calls ---------- */
  // Is air moving in the ducts? 'heat', 'cool', 'fan' or '' - from what the thermostat reports it is doing, never from what it is set to.
  function airIn(S) {
    const c = S && S['climate.hcc_thermostat'], act = c && known(c.state) && c.attributes && c.attributes.hvac_action;
    return { heating: 'heat', cooling: 'cool', fan: 'fan' }[act] || '';
  }
  window.hccLive = {
    air() { return airIn(this.states && this.states()); },
    active: () => live.on,
    clear() { const l = lampsLayer(); if (l) l.innerHTML = ''; },
    decorate(gd, d) {                                   // the lamp on a dot
      const r = live.res[d.n]; if (!live.on || !r || !r.lvl) return;
      ensureDefs(); const layer = lampsLayer(); if (!layer) return;
      const lv = r.lvl;
      const g = mk('g', { transform: gd.getAttribute('transform') + ' translate(9 -9)', class: 'lamp lv-' + lv }, layer);
      if (lv === 'down' || lv === 'alarm') mk('circle', { r: 17, cx: -9, cy: 9, fill: 'none', stroke: GLOW.down, 'stroke-width': 2.6, class: 'down-ring' }, g);
      if (GLOW[lv]) mk('circle', { r: (lv === 'down' || lv === 'alarm') ? 15 : 12, fill: GLOW[lv], filter: 'url(#lamp-glow)', class: 'halo' }, g);
      mk('circle', { r: 7, fill: '#15191e' }, g);                                          // bezel
      mk('circle', { r: 5.7, fill: `url(#lens-${lv})`, class: 'lens' }, g);                   // lens
      mk('ellipse', { cx: -1.9, cy: -2.1, rx: 2.1, ry: 1.3, fill: '#fff', opacity: GLOW[lv] ? .75 : .35 }, g);  // glint
    },
    led(n) { const r = live.res[n]; if (!live.on || !r || !r.lvl) return ''; return '<span class="kled" title="' + WORDS[r.lvl] + '" style="background:' + COLORS[r.lvl] + '"></span>'; },
    detail(n) {
      if (!live.on) return '';
      const r = live.res[n];
      if (!r) return '<div class="ins-live"><div class="lv-h"><span class="kled hollow"></span>Not connected to Home Assistant</div></div>';
      return '<div class="ins-live">' + (r.lvl ? '<div class="lv-h"><span class="kled" style="background:' + COLORS[r.lvl] + '"></span>' + WORDS[r.lvl] + '</div>' : '') + r.lines.map(l => '<div>' + esc(l) + '</div>').join('') + '</div>';
    },
    tip(n) {
      const r = live.res[n]; if (!live.on || !r || !r.lvl) return '';
      // For a problem, show the line that explains it (e.g. "Battery LOW"), not whatever came first ("Dry").
      const why = RANK[r.lvl] >= RANK.warn ? r.lines.find(l => /LOW|unavailable|not found|WATER|No new|Last meter|DISCONNECTED|down|never|unknown/i.test(l)) : null;
      const line = why || r.lines[0];
      return WORDS[r.lvl] + (line ? ' · ' + line : '');
    },
    // Red first, then what needs you, then what is worth a look: the devices behind the app's own list.
    problems() { const A = live.needs; return A ? [].concat(A.red, A.needs, A.look).map(x => x.n).filter((n, i, l) => n && l.indexOf(n) === i) : []; },
    needs: () => live.needs, item: n => { const A = live.needs; return (A && [].concat(A.red, A.needs, A.look).find(x => x.n === +n)) || null; },
    again: poll, words: WORDS, colors: COLORS, level: n => (live.res[n] || {}).lvl,
    // The battery behind a device: how full, whether to change it, whether it answers. "Really low" is the seven-day low, which one good reading cannot hide.
    battery: n => { const m = MAP[n], S = live.states || {}; if (!m || !m.pct || !S[m.pct]) return null; const v = parseFloat(S[m.pct].state), on = id => !!(id && S[id] && S[id].state === 'on'), week = m.bat && m.bat.replace(/_battery_low$/, '_battery_really_low'), fell = on(week) ? parseFloat((S[week].attributes || {}).lowest_7d) : NaN;
      return { n: +n, fell: fell < v ? Math.round(fell) : null, pct: isFinite(v) ? Math.round(v) : null, gone: !isFinite(v), low: on(m.bat) || on(m.bat && m.bat.replace(/_battery_low$/, '_battery_really_low')) || v < 15 }; },
    // When a device last sent word itself: the newest report among what it answers with. Nothing for what does not answer.
    since, changed, talked, signalOf, pastPath, pastRows, raw: id => (live.raw || {})[id],                 // when it really changed: for plan-touch.js and plan-3d.js
    ask: p => fetch('/api/ha?path=' + encodeURIComponent(p), { headers: head(), cache: 'no-store' }),   // reading only: a past day for plan-3d.js
    // The mows with a recorded path and the ground the mower has covered. The server gives places only to a family login: without one nothing is asked.
    yard: async () => {
      let key = ''; try { key = localStorage.getItem('ctrl_token') || ''; } catch (e) {} if (!live.on || !key) return null;
      const get = async u => { const r = await fetch(u, { headers: { 'X-HCC-Ctrl': key }, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
      const a = await get('/api/hours'); if (a.position_hidden) return null; const b = await get('/api/hours?coverage=1');
      return { mows: a.history || [], cells: b.coverage || {}, meter: typeof a.meter_hours === 'number' && isFinite(a.meter_hours) ? a.meter_hours : null, heard: Date.parse(a.lastSync) || null };
    },
    storm: async () => { if (!live.on) return null; const r = await fetch('/api/lightning', { cache: 'no-store' }); return r.ok ? r.json() : null; },
    // When a device last sent word ITSELF: only a time it (or its radio, or its own program) wrote. Home Assistant's last_reported and
    // last_updated are the house system's own clock: every restart moves them, and a timer unplugged for weeks "checked in" that way
    // (Jeff, 26 Dec 2026). A device without a time of its own gives 0, and nothing is said about it.
    heard: n => { const m = MAP[n], S = live.states; if (!m || !S) return 0; const id = m.fresh || m.beat || m.beats || (m.smoke && 'sensor.' + m.smoke + '_last_seen'), e = id && S[id]; if (!e || /^(unavailable|unknown)$/.test(e.state)) return 0;
      const own = m.beats ? +(e.attributes || {}).timestamp * 1000 : Date.parse(e.state); return own > 0 && own < Date.now() + 60000 ? own : 0; },
    get: n => live.res[n], states: () => live.states, err: () => live.err, life: () => { try { paintLife(); } catch (e) { console.warn('life layer', e); } },   // for plan-3d.js
  };

  if (bar) bar.addEventListener('click', () => {
    if (!live.on) return;
    const p = window.hccLive.problems();
    if (window.hccPanel) window.hccPanel(true);
    if (p.length && window.hccPlan) window.hccPlan.select(p[0]);
  });

  // App-only: a way back to the app, and the polling itself.
  if (token) {
    live.on = true;
    document.body.classList.add('live-on');
    // Dash mode: ON by default in the live view (that is what Jeff asked for), remembered per browser.
    const dashBtn = document.getElementById('dash');
    const setDash = on => { document.body.classList.toggle('dash', on); if (dashBtn) { dashBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); dashBtn.innerHTML = on ? '&#9728; Day view' : '&#9790; Dash lights'; } };
    let dashPref = null; try { dashPref = localStorage.getItem('hccPlanDash'); } catch (e) {}
    setDash(dashPref !== '0');
    if (dashBtn) dashBtn.addEventListener('click', () => { const on = !document.body.classList.contains('dash'); setDash(on); try { localStorage.setItem('hccPlanDash', on ? '1' : '0'); } catch (e) {} });
    const back = document.getElementById('back-app'); if (back) back.hidden = false;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    setInterval(poll, POLL_MS);
    poll();
  } else {
    // No token: the plan was opened OUTSIDE the HCC app - a shared link, a browser bookmark,
    // or Jeff showing it to somebody. That is the view most people ever see, and it used to
    // render stone dead: no lamps, no night view, and the "Dash lights" button in index.html
    // sat there visible but wired to nothing, because this whole block was app-only.
    // Showcase mode turns on the dark view and the decorative light pools so the drawing looks
    // like a lit house instead of a CAD plot. It carries NO live data and the bar says so.
    const dashBtn = document.getElementById('dash');
    const setShow = on => {
      document.body.classList.toggle('dash', on);
      document.body.classList.toggle('showcase', on);
      if (dashBtn) { dashBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); dashBtn.innerHTML = on ? '&#9728; Day view' : '&#9790; Dash lights'; }
      paintBar();
    };
    // Jeff, 2026-10-08: "I asked him to make the new house map look like it was a live house
    // with lights and working ceiling fans... it looks plain as hell I don't like to even show
    // people anymore." The living layer was real, but it only draws what is HAPPENING - so with
    // the A/C off and nothing watering, half of it had nothing to render and the map looked dead
    // to anyone he showed it to.
    // plan-demo.js is a snapshot of his real house with the few idle things set to a busy moment.
    // It is used ONLY here, with no token. The moment the plan is opened from the HCC app, poll()
    // overwrites live.states with the truth and none of this is reachable. live.on stays FALSE,
    // so the bar keeps saying SHOWCASE / not live readings.
    if (window.HCC_PLAN_DEMO) { live.states = window.HCC_PLAN_DEMO; live.when = null; }

    let showPref = null; try { showPref = localStorage.getItem('hccPlanShowcase'); } catch (e) {}
    setShow(showPref !== '0');
    // Draw the life layer once from the snapshot - but NOT yet. plan-live.js is loaded BEFORE
    // plan-app.js, so window.hccPlan does not exist at this point and paintLife() would return
    // immediately having drawn nothing. The token path never hits this because poll() is async
    // and by the time it resolves the plan is built. Measured: lifeNodes 0 on the first attempt.
    // Wait for the plan, then draw once. Bounded so a failure to build can never spin forever.
    (function drawShowcase(tries) {
      if (window.hccPlan) {
        try { paintLife(); } catch (e) { console.warn('showcase life layer', e); }
        return;
      }
      if (tries > 0) setTimeout(function () { drawShowcase(tries - 1); }, 100);
    })(50);
    if (dashBtn) dashBtn.addEventListener('click', () => {
      const on = !document.body.classList.contains('showcase');
      setShow(on);
      try { localStorage.setItem('hccPlanShowcase', on ? '1' : '0'); } catch (e) {}
    });
  }
  paintBar();
})();
