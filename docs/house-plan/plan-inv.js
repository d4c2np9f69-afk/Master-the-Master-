/* plan-inv.js — the house INVENTORY on the house map (OPEN_ITEMS #357, Jeff 2026-12-14).
 *
 * Jeff: "The home map tab and the inventory can be in the same tab (this way it can be added to
 * include other home supplies, e.g. toilet paper and groceries.) the home map could indicate by
 * colors what we're low on, with a push of a button show what needs to be ordered".
 *
 *   - Inventory pane in the side panel: find, filter by room, − / + counts, add / edit / archive.
 *   - A room holding something LOW is tinted amber; holding something OUT (count 0) red.
 *     Tap a tinted room -> the panel opens on that room's items.
 *   - "To order (n)" button in the toolbar: everything at or under its minimum, grouped by store,
 *     with Copy / Share for a shopping trip.
 *
 * Data: /api/inventory (functions/api/inventory.js), family-only - it needs the ctrl_token the HCC
 * app stores at login (same origin, so this page can read it). No token = says so, never fakes.
 * LOW = min is set and qty <= min. Buy = (max, or 2 x min) - qty, at least 1.
 */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let token = ''; try { token = localStorage.getItem('ctrl_token') || ''; } catch (e) {}
  const S = { items: [], loaded: false, err: '', room: '', q: '', lowOnly: false, editing: null };

  const isLow = (it) => !it.archived && it.min != null && (it.qty || 0) <= it.min;
  const isOut = (it) => isLow(it) && (it.qty || 0) === 0;
  const buyQty = (it) => Math.max(1, Math.ceil((it.max != null && it.max > it.min ? it.max : (it.min || 0) * 2 || 1) - (it.qty || 0)));
  const fmt = (n) => (n == null ? '' : String(Math.round(n * 100) / 100));

  function roomList() {
    const P = window.PLAN; const seen = {}; const out = [];
    (P && P.rooms || []).forEach((r) => { if (r.name && !seen[r.id]) { seen[r.id] = 1; out.push({ id: r.id, name: r.name.replace(/\s+/g, ' ') + (r.sub && r.name.length < 9 ? ' ' + r.sub : '') }); } });
    out.push({ id: 'outside', name: 'OUTSIDE / SHED' }, { id: 'other', name: 'OTHER' });
    return out;
  }
  const roomName = (id) => { const r = roomList().find((x) => x.id === id); return r ? r.name : (id || 'no room'); };

  /* ---------- network ---------- */
  async function load() {
    if (!token) { S.err = 'login'; render(); return; }
    try {
      const r = await fetch('/api/inventory', { headers: { 'X-HCC-Ctrl': token }, cache: 'no-store' });
      if (r.status === 401) { S.err = 'login'; render(); return; }
      const d = await r.json();
      if (!r.ok || !d.ok) throw new Error(d.error || ('HTTP ' + r.status));
      S.items = d.items || []; S.loaded = true; S.err = '';
    } catch (e) { S.err = 'Could not load the inventory (' + e.message + ').'; }
    render();
  }
  async function send(body) {
    const r = await fetch('/api/inventory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ ctrl_token: token }, body)) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.error || ('HTTP ' + r.status));
    return d;
  }
  function upsertLocal(it) { const i = S.items.findIndex((x) => x.id === it.id); if (i >= 0) S.items[i] = it; else S.items.push(it); }
  function say(msg) { const s = $('inv-status'); if (s) s.textContent = msg; }

  /* ---------- toolbar button ---------- */
  const tools = document.querySelector('header .tools');
  const orderBtn = document.createElement('button');
  orderBtn.className = 'btn inv-order'; orderBtn.id = 'inv-order'; orderBtn.type = 'button';
  orderBtn.innerHTML = '&#128722; To order <b id="inv-order-n"></b>';
  if (tools) tools.insertBefore(orderBtn, $('dash'));
  orderBtn.addEventListener('click', () => openPane({ lowOnly: true, room: '' }));

  /* ---------- side-panel tab + pane ---------- */
  const tabs = document.querySelector('#side-panel .tabs');
  const tab = document.createElement('button'); tab.className = 'tab'; tab.dataset.pane = 'inv'; tab.innerHTML = 'Inventory';
  if (tabs) tabs.insertBefore(tab, tabs.children[1] || null);
  const pane = document.createElement('div'); pane.className = 'pane'; pane.id = 'pane-inv'; pane.hidden = true;
  const after = $('pane-devices'); if (after) after.parentNode.insertBefore(pane, after.nextSibling);
  // plan-app.js wires the tabs it finds at load; this one is added before it runs, but wire it here
  // too so the order the scripts load in can never leave the tab dead.
  tab.addEventListener('click', () => showPane());
  function showPane() {
    document.querySelectorAll('#side-panel .tab').forEach((x) => x.classList.toggle('on', x === tab));
    document.querySelectorAll('#side-panel .pane').forEach((p) => { p.hidden = p !== pane; });
  }
  function openPane(f) { Object.assign(S, f, { editing: null }); if (window.hccPanel) window.hccPanel(true); showPane(); render(); }

  /* ---------- room tint layer on the map ---------- */
  let layer = null;
  function paintRooms() {
    const hp = window.hccPlan, world = $('world');
    if (!hp || !world) return;
    if (!layer) {
      layer = document.createElementNS(NS, 'g'); layer.id = 'L-inv'; layer.setAttribute('class', 'layer');
      const glow = $('L-glow'); world.insertBefore(layer, glow || null);
    }
    layer.innerHTML = '';
    const by = {};
    S.items.forEach((it) => { if (!isLow(it)) return; const k = it.room || ''; by[k] = by[k] || { low: 0, out: 0 }; by[k].low++; if (isOut(it)) by[k].out++; });
    (hp.P.rooms || []).forEach((r) => {
      const b = by[r.id]; if (!b || (!r.rect && !r.poly)) return;
      const col = b.out ? '#d7263d' : '#e39b00';
      let shape;
      if (r.poly) { shape = document.createElementNS(NS, 'polygon'); shape.setAttribute('points', r.poly.map((p) => hp.X(p[0]) + ',' + hp.Y(p[1])).join(' ')); }
      else { shape = document.createElementNS(NS, 'rect'); shape.setAttribute('x', hp.X(r.rect[0])); shape.setAttribute('y', hp.Y(r.rect[1])); shape.setAttribute('width', r.rect[2] * hp.PF); shape.setAttribute('height', r.rect[3] * hp.PF); }
      shape.setAttribute('fill', col); shape.setAttribute('fill-opacity', '0.34'); shape.setAttribute('stroke', col); shape.setAttribute('stroke-width', '3');
      shape.setAttribute('class', 'inv-room'); shape.dataset.room = r.id;
      const t = document.createElementNS(NS, 'title'); t.textContent = r.name + ': ' + b.low + ' low' + (b.out ? ', ' + b.out + ' out' : '') + ' - tap to see'; shape.appendChild(t);
      layer.appendChild(shape);
    });
  }
  // A tap (not a pan) on a tinted room opens that room's list. The room is read at pointerdown:
  // plan-app.js captures the pointer for panning, so the click itself lands on the <svg>.
  let downAt = null;
  document.addEventListener('pointerdown', (e) => {
    const r = e.target.closest && e.target.closest('.inv-room');
    downAt = r ? { x: e.clientX, y: e.clientY, room: r.dataset.room } : null;
  }, true);
  document.addEventListener('pointerup', (e) => {
    const d = downAt; downAt = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    openPane({ room: d.room, lowOnly: false });
  }, true);

  /* ---------- render the pane ---------- */
  function render() {
    const low = S.items.filter(isLow);
    const n = $('inv-order-n'); if (n) n.textContent = S.loaded ? '(' + low.length + ')' : '';
    orderBtn.classList.toggle('has-low', low.length > 0);
    paintRooms();
    if (S.err === 'login') {
      pane.innerHTML = '<div class="note">The inventory is family-only. <b>Log in to the HCC app on this device</b> (<a href="/">loewenhome.com</a>), then come back - it will show here.</div>';
      return;
    }
    if (S.err) { pane.innerHTML = '<div class="note">' + esc(S.err) + ' <button class="btn" id="inv-retry">Try again</button></div>'; $('inv-retry').onclick = load; return; }
    if (!S.loaded) { pane.innerHTML = '<p class="dim">Loading the inventory…</p>'; return; }
    if (S.editing) { renderEdit(); return; }

    const rooms = roomList();
    const q = S.q.toLowerCase();
    const shown = S.items.filter((it) => !it.archived && (!S.room || it.room === S.room) && (!S.lowOnly || isLow(it)) &&
      (!q || (it.name + ' ' + (it.spot || '') + ' ' + (it.cat || '') + ' ' + (it.store || '')).toLowerCase().includes(q)))
      .sort((a, b) => (isLow(b) - isLow(a)) || a.name.localeCompare(b.name));
    let h = '<div class="pane-top inv-top"><input id="inv-q" type="search" placeholder="Find - toilet paper, drill, bin 4…" aria-label="Find an item" value="' + esc(S.q) + '">' +
      '<button class="btn primary" id="inv-add" type="button">+ Add</button></div>' +
      '<div class="inv-filters"><select id="inv-room" aria-label="Room"><option value="">All rooms</option>' +
      rooms.map((r) => '<option value="' + r.id + '"' + (r.id === S.room ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select>' +
      '<label class="inv-lowonly"><input type="checkbox" id="inv-low"' + (S.lowOnly ? ' checked' : '') + '> To order only</label></div>';
    if (S.lowOnly && low.length) {
      h += '<div class="inv-orderbar"><b>' + low.length + ' to order</b> <button class="btn" id="inv-copy" type="button">Copy list</button>' +
        (navigator.share ? ' <button class="btn" id="inv-share" type="button">Share</button>' : '') + '</div>';
    }
    if (!shown.length) h += '<p class="dim">' + (S.items.length ? (S.lowOnly ? 'Nothing needs ordering' + (S.room ? ' in this room' : '') + '.' : 'No items match.') : 'No items yet. Tap <b>+ Add</b> - toilet paper, groceries, anything with a count.') + '</p>';
    h += '<ul class="inv-list">' + shown.map((it) => {
      const cls = isOut(it) ? ' out' : isLow(it) ? ' low' : '';
      return '<li class="inv-row' + cls + '" data-id="' + it.id + '"><button class="inv-name" type="button" data-act="edit">' + esc(it.name) +
        '<span>' + esc(roomName(it.room)) + (it.spot ? ' · ' + esc(it.spot) : '') + (it.min != null ? ' · min ' + fmt(it.min) : '') + (isLow(it) ? ' · buy ' + buyQty(it) : '') + '</span></button>' +
        '<span class="inv-qty"><button class="btn" type="button" data-act="dec" aria-label="One fewer ' + esc(it.name) + '">−</button><b>' + fmt(it.qty || 0) + (it.unit ? ' <small>' + esc(it.unit) + '</small>' : '') + '</b>' +
        '<button class="btn" type="button" data-act="inc" aria-label="One more ' + esc(it.name) + '">+</button></span></li>';
    }).join('') + '</ul><p class="dim" id="inv-status">' + S.items.filter((i) => !i.archived).length + ' items · saved on loewenhome.com</p>';
    pane.innerHTML = h;
    const qi = $('inv-q'); qi.oninput = () => { S.q = qi.value; const pos = qi.selectionStart; render(); const q2 = $('inv-q'); q2.focus(); q2.setSelectionRange(pos, pos); };
    $('inv-room').onchange = (e) => { S.room = e.target.value; render(); };
    $('inv-low').onchange = (e) => { S.lowOnly = e.target.checked; render(); };
    $('inv-add').onclick = () => { S.editing = { name: '', room: S.room || '', qty: 1, min: null, max: null, unit: '', spot: '', store: '' }; render(); };
    if ($('inv-copy')) $('inv-copy').onclick = () => copyList(low);
    if ($('inv-share')) $('inv-share').onclick = () => navigator.share({ title: 'To order', text: listText(low) }).catch(() => {});
    pane.querySelectorAll('.inv-row').forEach((li) => li.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const it = S.items.find((x) => x.id === li.dataset.id); if (!it) return;
      if (b.dataset.act === 'edit') { S.editing = Object.assign({}, it); render(); return; }
      bump(it, b.dataset.act === 'inc' ? 1 : -1);
    }));
  }

  async function bump(it, delta) {
    const before = it.qty || 0; it.qty = Math.max(0, before + delta); render();
    try { const d = await send({ action: 'qty', id: it.id, delta }); upsertLocal(d.item); render(); say('Saved · ' + it.name + ' = ' + fmt(d.item.qty)); }
    catch (e) { it.qty = before; render(); say('NOT saved - ' + e.message + '. Count put back.'); }
  }

  function listText(low) {
    const by = {};
    low.forEach((it) => { const k = it.store || 'Anywhere'; (by[k] = by[k] || []).push(it); });
    return Object.keys(by).sort().map((k) => k.toUpperCase() + '\n' + by[k].map((it) => '- ' + it.name + ': buy ' + buyQty(it) + (it.unit ? ' ' + it.unit : '') + ' (have ' + fmt(it.qty || 0) + ')').join('\n')).join('\n\n');
  }
  function copyList(low) {
    const t = listText(low);
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('no clipboard'))).then(() => say('List copied - paste it into a text or note.'), () => say('Copy was blocked by the browser.'));
  }

  function renderEdit() {
    const it = S.editing, rooms = roomList();
    const f = (k, label, type, extra) => '<label class="inv-f"><span>' + label + '</span><input id="inv-e-' + k + '" type="' + type + '" value="' + esc(it[k] == null ? '' : it[k]) + '"' + (extra || '') + '></label>';
    pane.innerHTML = '<h3>' + (it.id ? 'Edit item' : 'Add an item') + '</h3>' +
      f('name', 'Name', 'text', ' maxlength="120" placeholder="Toilet paper"') +
      '<label class="inv-f"><span>Room</span><select id="inv-e-room"><option value="">-</option>' + rooms.map((r) => '<option value="' + r.id + '"' + (r.id === it.room ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select></label>' +
      f('spot', 'Where in the room', 'text', ' maxlength="120" placeholder="pantry shelf, Bin 4…"') +
      '<div class="inv-3">' + f('qty', 'Have', 'number', ' min="0" step="any" inputmode="decimal"') + f('min', 'Order at', 'number', ' min="0" step="any" inputmode="decimal" placeholder="none"') + f('max', 'Fill to', 'number', ' min="0" step="any" inputmode="decimal" placeholder="2 × min"') + '</div>' +
      '<div class="inv-3">' + f('unit', 'Unit', 'text', ' maxlength="20" placeholder="rolls"') + f('store', 'Store', 'text', ' maxlength="60" placeholder="Kroger"') + '</div>' +
      '<p class="dim">"Order at" is the minimum: at or under it, the item turns its room amber on the map and goes on the To order list (red when it hits 0).</p>' +
      '<div class="inv-actions"><button class="btn primary" id="inv-save" type="button">Save</button><button class="btn" id="inv-cancel" type="button">Cancel</button>' +
      (it.id ? '<button class="btn danger" id="inv-arch" type="button">Remove from list</button>' : '') + '</div><p class="dim" id="inv-status"></p>';
    $('inv-cancel').onclick = () => { S.editing = null; render(); };
    $('inv-save').onclick = async () => {
      const v = (k) => $('inv-e-' + k).value.trim();
      const item = { name: v('name'), room: $('inv-e-room').value, spot: v('spot'), unit: v('unit'), store: v('store'), qty: v('qty') || 0, min: v('min'), max: v('max') };
      if (it.id) item.id = it.id;
      if (!item.name) { say('A name is needed.'); return; }
      try { const d = await send({ action: 'set', item }); upsertLocal(d.item); S.editing = null; render(); say('Saved · ' + d.item.name); }
      catch (e) { say('NOT saved - ' + e.message); }
    };
    if ($('inv-arch')) $('inv-arch').onclick = async () => {
      try { const d = await send({ action: 'archive', id: it.id, archived: true }); upsertLocal(d.item); S.editing = null; render(); say('Removed from the list (kept in the record).'); }
      catch (e) { say('NOT removed - ' + e.message); }
    };
  }

  window.hccInv = { reload: load, state: S, isLow, buyQty, listText };
  // plan-app.js builds the map after this file loads; paint once it exists.
  const waitPlan = () => { if (window.hccPlan) { render(); load(); } else setTimeout(waitPlan, 50); };
  waitPlan();
})();
