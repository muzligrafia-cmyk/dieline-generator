// ============================================================
//  APP (browser only)
// ============================================================
// ---------- start-up safety: wipe saved settings when they stop the app from starting ----------
const APP_KEYS = ['dlg.last', 'dlg.ui', 'dlg.colours', 'dlg.ann'];
function wipeAppData(keepBases) {
  try { for (const k of APP_KEYS) localStorage.removeItem(k); if (!keepBases) localStorage.removeItem('dlg.bases'); } catch (e) {}
}
function startupFailed(err) {
  console.error(err);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#D5E3E3;font:14px DM Sans,sans-serif;color:#254A50;z-index:99';
  box.innerHTML = `<div style="background:#fff;padding:24px;border-radius:12px;max-width:440px;box-shadow:0 10px 40px rgba(37,74,80,.3)"><h3 style="margin:0 0 10px">The Dieline Generator could not start</h3><p style="margin:0 0 14px;color:#7799A5">Saved settings were cleared and it still failed. Error: ${String(err && err.message || err).replace(/</g, '&lt;')}</p><button style="font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #254A50;background:#254A50;color:#fff;cursor:pointer">Clear everything (including saved bases) and reload</button></div>`;
  box.querySelector('button').onclick = () => { wipeAppData(false); location.href = location.pathname; };
  document.body.appendChild(box);
}
function startApp() {
const $ = s => document.querySelector(s);
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const fmt = v => typeof v === 'number' ? (Math.round(v * 10) / 10).toString() : v;
const fmtMM = v => typeof v === 'number' ? fmt(v) + ' mm' : v;
const parseNum = s => { const n = parseFloat(String(s).replace(',', '.').trim()); return isFinite(n) ? n : null; };

let bases = LS.get('dlg.bases', []);
let col = LS.get('dlg.colours', null);
if (!col || !col.c) col = { c: JSON.parse(JSON.stringify(HOUSE)), pinkRule: true, lw: 0.1, margin: 10 };
for (const k in HOUSE) if (!col.c[k]) col.c[k] = JSON.parse(JSON.stringify(HOUSE[k]));
// carry old saved settings over to the new default cut colour (only if still on the old green default)
if (!col.v2) { for (const k of ['outer', 'inner']) if (col.c[k].hex.toLowerCase() === '#00ff00') col.c[k].hex = '#003087'; col.v2 = true; saveColEarly(); }
function saveColEarly() { LS.set('dlg.colours', col); }
// UI preferences: theme + show codes
let ui = Object.assign({ theme: 'light', codes: true, listMode: 'dropdown', cat: 'all', collapsed: {} }, LS.get('dlg.ui', {}));
const applyTheme = () => document.documentElement.setAttribute('data-theme', ui.theme === 'dark' ? 'dark' : 'light');
applyTheme();
function saveUI() { LS.set('dlg.ui', ui); }
// old saved template ids from earlier versions
const ID_ALIAS = { lidbox: 'lid_tray', euro: 'env4', pocket: 'env4', rte_a102: 'rte_sw', rte_a101: 'rte_sw', rte_a200: 'rte', rte_a210: 'rte', ste_b102: 'ste', ste_b101: 'ste', ste_b200: 'ste', ste_b210: 'ste', snap_e101: 'snap', snap_e200: 'snap', snap_e210: 'snap', auto_f101: 'auto', auto_f200: 'auto', auto_f210: 'auto' };
function migrate(s) {
  if (!s) return s;
  if (ID_ALIAS[s.tplId]) s.tplId = ID_ALIAS[s.tplId];
  if (s.values) {
    if (s.values.mirror === 'right') s.mirror = true; delete s.values.mirror;
    if (s.values.thumbW > 0 && s.values.thumbOn === undefined) s.values.thumbOn = true;
    if (s.values.winW > 0 && s.values.winOn === undefined) s.values.winOn = true;
    if (s.values.holeR > 0 && s.values.holesOn === undefined) s.values.holesOn = true;
  }
  return s;
}
bases.forEach(migrate);
let state = migrate(LS.get('dlg.last', null));
if (!state || !TPLMAP[state.tplId]) state = freshState('rte');
let res = null;

function freshState(id) { return { tplId: id, baseId: null, t: TPLMAP[id].t, dimsMode: 'inside', values: {}, mirror: false }; }
function saveLast() { LS.set('dlg.last', state); }
function saveCol() { LS.set('dlg.colours', col); }
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.style.opacity = 1; clearTimeout(toast.t); toast.t = setTimeout(() => el.style.opacity = 0, 2400); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const liveCode = () => res ? codeOf(res.tpl, res.v) : '';

// ---------- left: template list (dropdown / collapsible / dividers — chosen in Settings) ----------
let leftQuery = '';
const BASES_CAT = 'My template bases';
function listGroups() {
  const q = leftQuery.trim().toLowerCase();
  const match = (...s) => !q || s.join(' ').toLowerCase().includes(q);
  const groups = [];
  const CAT_ORDER = ['Folding cartons', 'Corrugated', 'Boxes with lid', 'Polygonal boxes', 'Pillow boxes', 'Trays & sleeves', 'Envelopes', 'Paper bags', 'Cards & tags', 'Geometric shapes'];
  for (const c of [...new Set(TPL.map(t => t.cat))].sort((x, y) => ((CAT_ORDER.indexOf(x) + 99) % 99) - ((CAT_ORDER.indexOf(y) + 99) % 99))) groups.push({ cat: c, items: TPL.filter(t => t.cat === c && match(t.name, t.sub || '', codeOf(t), c)).map(t => ({ t })) });
  groups.push({ cat: BASES_CAT, items: bases.filter(b => TPLMAP[b.tplId] && match(b.name, TPLMAP[b.tplId].name, BASES_CAT)).map(b => ({ b })) });
  return groups;
}
function renderLeft() {
  const el = $('#left'); el.innerHTML = '';
  const mode = ui.listMode || 'dropdown';
  if (mode !== 'dividers') {
    const box = document.createElement('div'); box.className = 'lhead';
    box.innerHTML = `<input type="search" class="lsearch" placeholder="Search boxes…" value="${esc(leftQuery)}">` + (mode === 'dropdown' ? `<select class="lcat"></select>` : '');
    const si = box.querySelector('input');
    si.oninput = () => { leftQuery = si.value; renderList(); };
    if (mode === 'dropdown') box.querySelector('select').onchange = e => { ui.cat = e.target.value; saveUI(); renderList(); };
    el.appendChild(box);
  }
  if (TplFolder.state === 'needs-permission') {
    const fb = document.createElement('button'); fb.className = 'wide folderNote'; fb.textContent = `Reconnect templates folder “${TplFolder.folderName}”`;
    fb.title = 'The browser asks again after a restart — one click loads your saved bases from the folder';
    fb.onclick = async () => { if (await TplFolder.reconnect()) toast('Templates folder connected'); };
    el.appendChild(fb);
  }
  const list = document.createElement('div'); list.id = 'tplList'; el.appendChild(list);
  renderList();
}
function itemButton(it) {
  const b = document.createElement('button');
  if (it.t) {
    const t = it.t;
    b.className = 'tpl' + (state.tplId === t.id && !state.baseId ? ' on' : '');
    const extra = [t.sub, ui.codes ? `<span class="code">${codeOf(t)}</span>` : ''].filter(Boolean).join(' · ');
    b.innerHTML = `<span class="nm">${t.name}${extra ? `<small>${extra}</small>` : ''}</span>`;
    b.onclick = () => { state = freshState(t.id); saveLast(); renderAll(true); };
  } else {
    const bs = it.b, T = TPLMAP[bs.tplId];
    b.className = 'tpl' + (state.baseId === bs.id ? ' on' : '');
    const code = ui.codes ? ` · <span class="code">${codeOf(T, Object.assign(defaultsV(T), bs.values, { mirror: !!bs.mirror }))}</span>` : '';
    b.innerHTML = `<span class="nm">${esc(bs.name)}<small>${T.name}${code}</small></span><span class="del" title="Delete this base">×</span>`;
    b.onclick = e => {
      if (e.target.classList.contains('del')) { confirmDelete(bs); return; }
      state = { tplId: bs.tplId, baseId: bs.id, t: bs.t, dimsMode: bs.dimsMode, values: JSON.parse(JSON.stringify(bs.values)), mirror: !!bs.mirror };
      saveLast(); renderAll(true);
    };
  }
  return b;
}
function renderList() {
  const list = $('#tplList'); if (!list) return; list.innerHTML = '';
  const mode = ui.listMode || 'dropdown', groups = listGroups(), searching = leftQuery.trim() !== '';
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  const emptyBases = `<div class="empty">None yet. Set up a box, then press “Save as template base…”.</div>`;
  if (mode === 'dropdown') {
    const selEl = $('#left .lcat');
    if (!groups.some(g => g.cat === ui.cat)) ui.cat = 'all';
    selEl.innerHTML = `<option value="all">All categories (${total})</option>` + groups.map(g => `<option value="${esc(g.cat)}"${g.cat === ui.cat ? ' selected' : ''}>${esc(g.cat)} (${g.items.length})</option>`).join('');
    selEl.value = ui.cat || 'all';
    const shown = ui.cat && ui.cat !== 'all' ? groups.filter(g => g.cat === ui.cat) : groups;
    for (const g of shown) {
      if (!g.items.length && (searching || g.cat !== BASES_CAT)) continue;
      if (shown.length > 1) list.insertAdjacentHTML('beforeend', `<div class="cat">${esc(g.cat)}</div>`);
      if (!g.items.length) list.insertAdjacentHTML('beforeend', emptyBases);
      for (const it of g.items) list.appendChild(itemButton(it));
    }
  } else if (mode === 'collapse') {
    ui.collapsed = ui.collapsed || {};
    for (const g of groups) {
      if (searching && !g.items.length) continue;
      const open = searching || !ui.collapsed[g.cat];
      const hd = document.createElement('button'); hd.className = 'grp' + (open ? ' open' : '');
      hd.innerHTML = `<span class="chev">›</span><span class="gname">${esc(g.cat)}</span><span class="cnt">${g.items.length}</span>`;
      hd.onclick = () => { ui.collapsed[g.cat] = open; saveUI(); renderList(); };
      list.appendChild(hd);
      if (!open) continue;
      if (!g.items.length) list.insertAdjacentHTML('beforeend', emptyBases);
      for (const it of g.items) list.appendChild(itemButton(it));
    }
  } else {
    groups.forEach((g, i) => {
      list.insertAdjacentHTML('beforeend', `<div class="cat${i ? ' div' : ''}">${esc(g.cat)}</div>`);
      if (!g.items.length) list.insertAdjacentHTML('beforeend', emptyBases);
      for (const it of g.items) list.appendChild(itemButton(it));
    });
  }
  if (searching && !groups.some(g => g.items.length)) list.insertAdjacentHTML('beforeend', `<div class="empty">No box matches “${esc(leftQuery)}”.</div>`);
}
const LEGEND = `<div class="legend">
<p><b>FC-</b> folding carton, followed by the top and the bottom closure:<br><b>B</b> tuck lid on the back panel · <b>F</b> tuck lid on the front panel · <b>S</b> snap lock · <b>A</b> auto / crash lock</p>
<p>Suffix after a dash: <b>M</b> mirrored · <b>T</b> thumb cutout · <b>W</b> window</p>
<p><b>BG-</b> paper bag, followed by the bottom and the handle:<br><b>F</b> folded (diamond) bottom · <b>S</b> slit bottom · <b>T</b> tapered slit bottom<br><b>N</b> no handle · <b>R</b> rope holes · <b>D</b> die-cut slot · <b>L</b> loop · <b>P</b> flat strips<br>Suffix: <b>C</b> scalloped top edge · <b>M</b> mirrored</p>
<p><b>GB-SL-</b> gift bag with snap-lock bottom and flap: <b>C</b> scalloped · <b>R</b> round · <b>H</b> handle slot · <b>S</b> straight<br><b>GB-TN</b> tent bag</p>
<p><b>FEFCO</b> international corrugated code (0200, 0201, 0203, 0427)</p>
<p><b>LB-</b> box with lid: <b>TN / TS / TT</b> tray box (no / square / tapered corner flaps) · <b>TB</b> tube box (<b>-H</b> hand holes) · <b>DW</b> double-wall box · <b>P4…</b> polygon box with lid (number = sides) · <b>CF</b> coffin box (<b>-D</b> double walls)</p>
<p><b>PB-PR6</b> prism box · <b>PB-PY6</b> pyramid box (number = sides)</p>
<p><b>PL-</b> pillow box: <b>CE</b> curved ends · <b>PO</b> pointed ends · <b>SQ</b> square. Suffix: <b>A</b> asymmetric · <b>T</b> thumb notch · <b>W</b> window · <b>O</b> oval hang hole · <b>H1</b> tabs both sides · <b>H2 / H3</b> double side tab (slot / with centre hole)</p>
<p><b>TR-GC</b> tray, glued corners · <b>TR-FB</b> fold-back tray · <b>TR-NS</b> nestable tray · <b>TR-P6</b> polygonal tray<br><b>SL-4P</b> sleeve (<b>-T</b> thumb notch, <b>-TT</b> on both panels)<br></p>
<p><b>EN-</b> envelope: <b>4F-E / P / O / W / S</b> four-flap (euro, portrait, open end, wallet, square; <b>B</b> box depth, <b>L</b> liner) · <b>PT</b> petal (<b>-B</b> box, <b>K</b> lock) · <b>PG6</b> polygon envelope (number = sides) · <b>SS-D / R / O</b> side-seam (dome, rounded, oval flap) · <b>FL</b> flapless (<b>-B</b> box) · <b>TF-P / R / A / L</b> trifold (point, rounded, arc, long point; <b>K</b> pocket) · <b>PS-</b> pocket sleeve (<b>C</b> semicircle, <b>V</b>, <b>A</b> arc, <b>W</b> wave, <b>D</b> diagonal, <b>R</b> round corner, <b>K</b> cusp, <b>S</b> steps, <b>M</b> curved V)</p>
<p><b>TG-</b> tag: <b>H-</b> hang tag + top/bottom letters (<b>S</b> square, <b>R</b> round, <b>C</b> chamfer, <b>P</b> point, <b>V</b> notch, <b>I</b> inverted corners, <b>L</b> leaf; <b>O</b> circle, <b>D</b> diamond) · <b>FT / FS</b> folded tag (top / side fold) · <b>BN</b> bottle neck (<b>2</b> two folds) · <b>DH</b> door hanger (<b>-K</b> hook)</p>
<p><b>CD-</b> card: <b>S-</b> shape (<b>RC</b> rectangle, <b>CI</b> circle, <b>OV</b> oval, <b>AR</b> arch, <b>DA</b> double arch, <b>SC</b> scallop, <b>WV</b> wavy, <b>WO</b> wavy oval, <b>VT</b> vintage) · <b>T1 / T2</b> ticket, single / double fold (<b>R</b> rounded, <b>N</b> notched, <b>P</b> perforated stub) · <b>I-B / T / G</b> invitation, bifold / trifold / gatefold (<b>AU / AD</b> arched doors rising / falling, <b>W</b> wave, <b>K</b> bracket edges)</p>
<p><b>GS-</b> geometric shape: <b>PR-</b> prism (<b>N6</b> regular 6 sides, <b>R</b> rectangle, <b>RH</b> rhombus, <b>TZ</b> trapezoid, <b>ST5</b> star; <b>-O</b> oblique, <b>-X</b> cross net) · <b>PY4 / FR4</b> pyramid / frustum · <b>GM-D / B / C / P</b> gem (diamond, brilliant, crystal, bipyramid) + sides · <b>ST5</b> 3D star · <b>PL-4 / 6 / 8 / 12 / 20</b> platonic solid by faces · <b>GD2</b> geodesic sphere by detail · <b>CY / CN / CT</b> cylinder, cone, truncated cone (<b>-C</b> caps) · <b>SPF / SPH</b> gore sphere / hemisphere + gores</p></div>`;

// ---------- right: parameters ----------
function isOff(p) { return p.en && !(res && res.v[p.en]); }
function renderRight() {
  const tpl = TPLMAP[state.tplId], el = $('#right'); const keepScroll = el.scrollTop; el.innerHTML = '';
  requestAnimationFrame(() => el.scrollTop = keepScroll);
  const sec = (h, extra, key) => { const e = document.createElement('h2'); e.innerHTML = h; if (extra) e.appendChild(extra); if (key) e.dataset.key = key; el.appendChild(e); };
  sec('Material');
  el.appendChild(numRow({ key: '__t', label: 'Material thickness', unit: 'mm', min: 0, max: 30 }, state.t, false, v => { state.t = v; }));
  if (tpl.dims.length) {
    el.appendChild(selRow('Dimensions are', [['inside', 'Inside (contents fit)'], ['outside', 'Outside']], state.dimsMode, v => {
      const d = v === 'outside' ? 2 * state.t : -2 * state.t;
      for (const p of tpl.params) if (tpl.dims.includes(p.key)) { const cur = state.values[p.key] ?? p.def; state.values[p.key] = Math.round((cur + d) * 100) / 100; }
      state.dimsMode = v; renderRight();
    }));
  }
  let group = null;
  for (const p of tpl.params) {
    if (p.show && res && !p.show(res.v)) continue;
    const g = p.group || 'Details';
    if (p.type === 'check' && p.row) {
      if (g !== group) { sec(g); group = g; }
      const r = document.createElement('div'); r.className = 'row'; r.dataset.key = p.key;
      r.innerHTML = `<label>${p.label}</label><input type="checkbox" class="chk" ${res && res.v[p.key] ? 'checked' : ''}>`;
      r.lastChild.onchange = e => { state.values[p.key] = e.target.checked; saveLast(); regen(); renderRight(); };
      el.appendChild(r); continue;
    }
    if (p.type === 'check') {
      // a tick box in the section heading turns the whole group on/off
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'chk'; cb.checked = !!(res && res.v[p.key]); cb.title = 'Turn ' + p.label.toLowerCase() + ' on or off';
      cb.onchange = () => { state.values[p.key] = cb.checked; saveLast(); regen(); renderRight(); };
      sec(p.label, cb, p.key); group = g; continue;
    }
    if (g !== group) { sec(g); group = g; }
    let row;
    if (p.type === 'select') row = selRow(p.label, p.options, state.values[p.key] ?? p.def, v => { state.values[p.key] = v; }, true);
    else {
      const manual = state.values[p.key];
      const isAuto = p.auto && (manual === undefined || manual === null);
      const lbl = tpl.dims.includes(p.key) ? `${p.label}<small>${state.dimsMode}</small>` : p.label;
      row = numRow({ ...p, label: lbl }, isAuto ? (res?.autoVals[p.key] ?? 0) : (manual ?? p.def), isAuto, v => { state.values[p.key] = v; });
    }
    row.dataset.key = p.key;
    if (isOff(p)) { row.classList.add('off'); row.querySelectorAll('input,select,button').forEach(x => x.disabled = true); }
    el.appendChild(row);
  }
  sec('Calculated sizes');
  el.insertAdjacentHTML('beforeend', `<table class="info" id="info"></table><div class="note">All sizes in mm. Panels are measured score to score; inside sizes get +1× thickness per panel so the folded box keeps your inside size.</div>`);
  sec('Layout');
  const mr = document.createElement('div'); mr.className = 'row';
  mr.innerHTML = `<label>Mirror layout<small>flips the whole dieline left ↔ right</small></label><input type="checkbox" class="chk" ${state.mirror ? 'checked' : ''}>`;
  mr.lastChild.onchange = e => { state.mirror = e.target.checked; saveLast(); regen(); };
  el.appendChild(mr);
  const rd = document.createElement('button'); rd.className = 'wide'; rd.textContent = state.baseId ? 'Back to the saved base' : 'Reset this box to defaults';
  rd.onclick = () => { const id = state.tplId; state = state.baseId ? (() => { const b = bases.find(x => x.id === state.baseId); return { tplId: b.tplId, baseId: b.id, t: b.t, dimsMode: b.dimsMode, values: JSON.parse(JSON.stringify(b.values)), mirror: !!b.mirror }; })() : freshState(id); saveLast(); renderAll(false); toast(state.baseId ? 'Back to the saved base' : 'Defaults restored'); };
  el.appendChild(rd);
  fillInfo(); markBad();
}
function sliderMax(p, value) {
  if (p.max !== undefined) return p.max;
  if (p.key === '__t') return Math.max(10, Math.ceil(value * 2));
  return Math.max(20, Math.ceil(Math.max(value, p.def || 0) * 2.5 / 10) * 10);
}
function numRow(p, value, isAuto, set, noRegen, noSlider) {
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<label>${p.label}</label>${p.auto ? `<button class="auto${isAuto ? ' on' : ''}" title="Auto: calculated from size and thickness">Auto</button>` : '<span class="autoph"></span>'}<span class="inbox">${p.pre || p.rad ? `<span class="pre">${p.pre || 'R'}</span>` : ''}<input type="text" inputmode="decimal" value="${fmt(value)}"${isAuto ? ' class="isauto"' : ''}></span><span class="u">${p.unit === '°' ? '°' : p.unit === '' ? '' : 'mm'}</span>`;
  const inp = row.querySelector('input'), ab = row.querySelector('.auto');
  inp.dataset.key = p.key;
  let sl = null;
  if (!noSlider) {
    sl = document.createElement('input'); sl.type = 'range';
    sl.max = sliderMax(p, Math.abs(+value || 0)); sl.min = (p.min ?? 0) < 0 ? -sl.max : (p.min ?? 0);
    sl.step = p.step ?? (p.unit === '°' ? 1 : (p.key === '__t' ? 0.1 : 0.5));
    sl.value = value; row.appendChild(sl); inp._sl = sl;
    sl.addEventListener('input', () => { inp.value = fmt(+sl.value); apply(true); });
    sl.addEventListener('change', () => { sl.max = sliderMax(p, Math.abs(+sl.value)); if ((p.min ?? 0) < 0) sl.min = -sl.max; });
  }
  const apply = fromSlider => {
    const n = parseNum(inp.value); if (n === null) return;
    let v = n; if (p.min !== undefined) v = Math.max(p.min, v); if (p.max !== undefined) v = Math.min(p.max, v);
    if (ab) { ab.classList.remove('on'); inp.classList.remove('isauto'); }
    if (sl && !fromSlider) { if (v > +sl.max) sl.max = sliderMax(p, v); sl.value = v; }
    set(v); afterChange(noRegen, p.key);
  };
  inp.addEventListener('input', () => apply(false));
  inp.addEventListener('blur', () => { const n = parseNum(inp.value); if (n === null) inp.value = fmt(value); });
  inp.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const st = e.shiftKey ? 10 : (p.unit === '°' ? 1 : (p.key === '__t' || p.key === '__lw') ? 0.1 : 1);
    const n = (parseNum(inp.value) ?? 0) + (e.key === 'ArrowUp' ? st : -st);
    inp.value = fmt(Math.round(n * 100) / 100); apply(false);
  });
  inp.addEventListener('focus', () => inp.select());
  if (ab) ab.onclick = () => {
    if (ab.classList.contains('on')) { ab.classList.remove('on'); inp.classList.remove('isauto'); set(parseNum(inp.value)); afterChange(false, p.key); }
    else { delete state.values[p.key]; ab.classList.add('on'); inp.classList.add('isauto'); afterChange(false, null); }
  };
  return row;
}
function selRow(label, options, value, set, rerender) {
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<label>${label}</label><select>${options.map(([v, l]) => `<option value="${v}"${v === value ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  row.querySelector('select').onchange = e => { set(e.target.value); afterChange(false, null); if (rerender) renderRight(); };
  return row;
}
function afterChange(noRegen, editingKey) {
  saveLast();
  if (noRegen) return;
  regen();
  document.querySelectorAll('#right input[type=text]').forEach(inp => {
    const k = inp.dataset.key; if (!k || k === editingKey) return;
    if (inp.classList.contains('isauto') && res.autoVals[k] !== undefined) {
      inp.value = fmt(res.autoVals[k]);
      if (inp._sl) { if (res.autoVals[k] > +inp._sl.max) inp._sl.max = Math.ceil(res.autoVals[k] * 2); inp._sl.value = res.autoVals[k]; }
    }
  });
  fillInfo(); markBad();
}
function fillInfo() {
  const el = $('#info'); if (!el || !res) return;
  const rows = [...res.info, ['Blank size', `${fmt(res.bounds.w)} × ${fmt(res.bounds.h)}`]];
  el.innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${fmtMM(b)}${typeof b === 'string' && /×|\d \/ \d|^Ø/.test(b) && !/mm$/.test(b) ? ' mm' : ''}</td></tr>`).join('');
}
// keys of settings that currently cause a warning
const badKeys = () => new Set(res ? res.warn.flatMap(w => w.keys) : []);
function markBad() {
  const bad = badKeys();
  document.querySelectorAll('#right .row[data-key], #right h2[data-key]').forEach(r => r.classList.toggle('bad', bad.has(r.dataset.key)));
}
function focusKey(k) {
  const r = document.querySelector(`#right .row[data-key="${k}"], #right h2[data-key="${k}"]`); if (!r) return;
  r.scrollIntoView({ behavior: 'smooth', block: 'center' }); r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash');
}

// ---------- preview ----------
const svg = $('#view');
let vb = { x: 0, y: 0, w: 100, h: 100 };
const setVB = () => { svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); drawAnn(); };
function fit() {
  if (!res) return;
  const b = res.bounds, cw = svg.clientWidth || 800, ch = svg.clientHeight || 600, pad = 0.1;
  const s = Math.max(b.w * (1 + 2 * pad) / cw, b.h * (1 + 2 * pad) / ch);
  vb.w = cw * s; vb.h = ch * s; vb.x = b.x + b.w / 2 - vb.w / 2; vb.y = b.y + b.h / 2 - vb.h / 2; setVB();
}
function regen() { res = build(state); draw(); }
function draw() {
  if (!res) return;
  let h = `<defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="${col.c.glue.hex}" fill-opacity=".25"/><line x1="0" y1="0" x2="0" y2="4" stroke="${col.c.glue.hex}" stroke-width="1.6"/></pattern></defs>`;
  const ln = (p, hex, w = 1.8) => `<path d="${p.svg()}" fill="none" stroke="${hex}" stroke-width="${w}" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
  for (const P of res.parts) {
    h += `<path d="${P.outline.svg()} ${P.inner.map(p => p.svg()).join(' ')}" style="fill:var(--paper)" fill-rule="evenodd"/>`;
    for (const g of P.glue) h += `<path d="${g.svg()}" fill="url(#hatch)" stroke="none"/>`;
    const oc = (col.pinkRule && P.inner.length) ? col.c.outerHoles.hex : col.c.outer.hex;
    for (const p of P.score) h += ln(p, col.c.score.hex);
    for (const p of P.perf) h += ln(p, col.c.perf.hex);
    for (const p of P.inner) h += ln(p, col.c.inner.hex, 2);
    for (const p of P.cut) h += ln(p, oc, 2);
    h += ln(P.outline, oc, 2);
  }
  svg.innerHTML = h;
  drawAnn();
  $('#status').textContent = `Blank size: ${fmt(res.bounds.w)} × ${fmt(res.bounds.h)} mm`;
  $('#warn').innerHTML = res.warn.map((w, i) => `<div data-i="${i}" title="Click to jump to the setting">⚠ ${esc(w.msg)}${w.keys.length ? ' <b>›</b>' : ''}</div>`).join('');
  const base = state.baseId && bases.find(b => b.id === state.baseId);
  $('#tplTitle').innerHTML = esc(base ? base.name : res.tpl.name) + (base ? `<span class="hsub">${esc(res.tpl.name)}</span>` : '') + (ui.codes ? `<span class="hcode">${esc(liveCode())}</span>` : '');
  markBad();
}
$('#warn').addEventListener('click', e => { const d = e.target.closest('div[data-i]'); if (!d) return; const w = res.warn[+d.dataset.i]; if (w && w.keys.length) focusKey(w.keys[0]); });

// ---------- on-dieline measurements (click to edit) ----------
let showAnn = LS.get('dlg.ann', true);
function annValue(k) {
  const p = res.tpl.params.find(x => x.key === k); if (!p || p.type === 'select' || p.type === 'check') return null;
  if (isOff(p)) return null;
  const m = state.values[k], auto = !!p.auto && (m === undefined || m === null);
  return { p, val: +(auto ? res.autoVals[k] : (m ?? p.def)), auto };
}
function drawAnn() {
  const old = svg.querySelector('#annG'); if (old) old.remove();
  if (!res || !showAnn) return;
  const s = vb.w / (svg.clientWidth || 800), fs = 11.5 * s, aw = 6 * s, sw = 1.1 * s, th = fs * 1.6;
  const N = v => +v.toFixed(4), bad = badKeys();
  let out = '';
  const placed = [];
  const hits = (x, y, w, hh) => placed.some(r => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + hh > r.y);
  const items = res.ann.map(a => ({ a, av: annValue(a.k) })).filter(o => o.av && isFinite(o.av.val));
  items.sort((p, q) => (p.a.t === 'l' ? 1 : 0) - (q.a.t === 'l' ? 1 : 0));
  const offs = [[16, -16], [20, 0], [16, 16], [-16, -16], [-20, 0], [-16, 16], [0, -22], [0, 22], [30, -30], [34, 0], [30, 30], [-30, -30], [-34, 0], [-30, 30], [0, -38], [0, 38], [46, -46], [-46, -46], [46, 46], [-46, 46]];
  // arrowhead with its tip at (x,y) pointing along (ex,ey)
  const head = (x, y, ex, ey) => { const nx = -ey, ny = ex, w = aw * 0.45; return `M${N(x - ex * aw + nx * w)} ${N(y - ey * aw + ny * w)}L${N(x)} ${N(y)}L${N(x - ex * aw - nx * w)} ${N(y - ey * aw - ny * w)}`; };
  for (const { a, av } of items) {
    const isBad = bad.has(a.k), cls = isBad ? ' bad' : '';
    const txt = (av.p.pre || (av.p.rad ? 'R' : '')) + fmt(av.val) + (av.p.unit === '°' ? '°' : '');
    const tw = (txt.length * 0.6 + 1.3) * fs;
    let cx, cy;
    if (a.t === 'd') {
      const dx = a.x2 - a.x1, dy = a.y2 - a.y1, L = Math.hypot(dx, dy); if (L < 1e-6) continue;
      const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const tick = (x, y) => `M${N(x + nx * aw)} ${N(y + ny * aw)}L${N(x - nx * aw)} ${N(y - ny * aw)}`;
      out += `<path class="annl${cls}" d="M${N(a.x1)} ${N(a.y1)}L${N(a.x2)} ${N(a.y2)}${L > aw * 2.5 ? head(a.x2, a.y2, ux, uy) + head(a.x1, a.y1, -ux, -uy) : ''}${tick(a.x1, a.y1)}${tick(a.x2, a.y2)}" stroke-width="${N(sw)}" pointer-events="none"/>`;
      cx = (a.x1 + a.x2) / 2; cy = (a.y1 + a.y2) / 2;
    } else if (a.t === 'g') {
      // offset between two points: perpendicular extension lines + arrows running into them
      const X = a.axis === 'x';
      const p1 = X ? a.x1 : a.y1, p2 = X ? a.x2 : a.y2;       // positions along the measured axis
      const lo = Math.min(p1, p2), hi = Math.max(p1, p2), d = hi - lo;
      const at = a.at + a.off * s;                            // where the dimension line runs (other axis)
      const P = (u, w) => X ? [u, w] : [w, u];                 // (along, across) -> (x, y)
      const ext = (u, from) => { const dir = Math.sign(at - from) || 1; const [x1, y1] = P(u, from + dir * 2 * s), [x2, y2] = P(u, at + dir * aw * 0.8); return `M${N(x1)} ${N(y1)}L${N(x2)} ${N(y2)}`; };
      let d$ = ext(p1, X ? a.y1 : a.x1) + ext(p2, X ? a.y2 : a.x2);
      const ex = X ? 1 : 0, ey = X ? 0 : 1;
      const inside = d / s > aw * 2 + tw / s + 8;             // room for arrows + label between the lines?
      if (inside) {
        const [ax, ay] = P(lo, at), [bx, by] = P(hi, at);
        d$ += `M${N(ax)} ${N(ay)}L${N(bx)} ${N(by)}` + head(bx, by, ex, ey) + head(ax, ay, -ex, -ey);
        [cx, cy] = P((lo + hi) / 2, at);
      } else {
        const tail = aw * 2.2;
        const [a1x, a1y] = P(lo - tail, at), [a2x, a2y] = P(lo, at), [b1x, b1y] = P(hi + tail, at), [b2x, b2y] = P(hi, at);
        d$ += `M${N(a1x)} ${N(a1y)}L${N(a2x)} ${N(a2y)}` + head(a2x, a2y, ex, ey) + `M${N(b1x)} ${N(b1y)}L${N(b2x)} ${N(b2y)}` + head(b2x, b2y, -ex, -ey);
        if (d > 1e-6) { const [mx1, my1] = P(lo, at), [mx2, my2] = P(hi, at); d$ += `M${N(mx1)} ${N(my1)}L${N(mx2)} ${N(my2)}`; }
        // label beside the outer arrow, on whichever side is free
        const cand = X ? [[hi + tail + tw / 2 + 3 * s, at], [lo - tail - tw / 2 - 3 * s, at]] : [[at, hi + tail + th / 2 + 2 * s], [at, lo - tail - th / 2 - 2 * s]];
        let pick = cand[0];
        for (const c of cand) { const [qx, qy] = X ? c : [c[0], c[1]]; if (!hits(qx - tw / 2, qy - th / 2, tw, th)) { pick = c; break; } }
        [cx, cy] = pick;
      }
      out += `<path class="annl${cls}" d="${d$}" stroke-width="${N(sw)}" pointer-events="none"/>`;
    } else {
      let best = offs[0];
      for (const o of offs) {
        const bx = a.x + o[0] * s + (o[0] < 0 ? -tw : o[0] === 0 ? -tw / 2 : 0), by = a.y + o[1] * s - th / 2;
        if (!hits(bx - 2 * s, by - 2 * s, tw + 4 * s, th + 4 * s)) { best = o; break; }
      }
      const ox = a.x + best[0] * s, oy = a.y + best[1] * s;
      out += `<circle class="annd${cls}" cx="${N(a.x)}" cy="${N(a.y)}" r="${N(2.4 * s)}" pointer-events="none"/><path class="annl${cls}" d="M${N(a.x)} ${N(a.y)}L${N(ox)} ${N(oy)}" stroke-width="${N(sw)}" pointer-events="none"/>`;
      cx = ox + (best[0] < 0 ? -tw / 2 : best[0] === 0 ? 0 : tw / 2); cy = oy;
    }
    placed.push({ x: cx - tw / 2, y: cy - th / 2, w: tw, h: th });
    out += `<g class="ann${av.auto ? ' auto' : ''}${cls}" data-k="${a.k}"><title>${esc(av.p.label)}${av.auto ? ' (Auto)' : ''} — click to edit</title>` +
      `<rect x="${N(cx - tw / 2)}" y="${N(cy - th / 2)}" width="${N(tw)}" height="${N(th)}" rx="${N(th / 2)}" stroke-width="${N(sw)}"/>` +
      `<text x="${N(cx)}" y="${N(cy)}" font-size="${N(fs)}" text-anchor="middle" dominant-baseline="central" font-family="DM Sans, sans-serif" font-weight="${av.auto ? 500 : 700}" pointer-events="none">${txt}</text></g>`;
  }
  svg.insertAdjacentHTML('beforeend', `<g id="annG">${out}</g>`);
}
const annEdit = $('#annEdit'); let annKey = null;
function openAnnEditor(g) {
  const k = g.dataset.k, av = annValue(k); if (!av) return;
  focusKey(k);
  const r = g.getBoundingClientRect(), mr = $('main').getBoundingClientRect();
  annKey = k; annEdit.value = fmt(av.val); annEdit.title = av.p.label;
  annEdit.style.display = 'block';
  annEdit.style.left = (r.left + r.width / 2 - mr.left - 42) + 'px';
  annEdit.style.top = (r.top + r.height / 2 - mr.top - 15) + 'px';
  annEdit.focus(); annEdit.select();
  toast(av.p.label + (av.auto ? ' — typing a value switches Auto off' : ''));
}
function closeAnnEditor(commit) {
  if (!annKey) return;
  const k = annKey; annKey = null; annEdit.style.display = 'none';
  if (!commit) return;
  const p = res.tpl.params.find(x => x.key === k), n = parseNum(annEdit.value); if (n === null) return;
  let v = n; if (p.min !== undefined) v = Math.max(p.min, v); if (p.max !== undefined) v = Math.min(p.max, v);
  state.values[k] = v; saveLast(); regen(); renderRight();
}
annEdit.addEventListener('keydown', e => {
  if (e.key === 'Enter') closeAnnEditor(true);
  else if (e.key === 'Escape') closeAnnEditor(false);
  else if (e.key === 'Tab') { e.preventDefault(); closeAnnEditor(true); }
});
annEdit.addEventListener('blur', () => closeAnnEditor(true));
const annBtn = $('#zAnn'); annBtn.classList.toggle('on', showAnn);
annBtn.onclick = () => { showAnn = !showAnn; LS.set('dlg.ann', showAnn); annBtn.classList.toggle('on', showAnn); drawAnn(); };
let drag = null;
svg.addEventListener('pointerdown', e => { const ag = e.target.closest && e.target.closest('.ann'); if (ag) { e.preventDefault(); openAnnEditor(ag); return; } if (annKey) annEdit.blur(); drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; svg.setPointerCapture(e.pointerId); svg.classList.add('drag'); });
svg.addEventListener('pointermove', e => { if (!drag) return; const s = vb.w / svg.clientWidth; vb.x = drag.vx - (e.clientX - drag.x) * s; vb.y = drag.vy - (e.clientY - drag.y) * s; setVB(); });
const endDrag = () => { drag = null; svg.classList.remove('drag'); };
svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
function zoomAt(f, ox, oy) { const cw = svg.clientWidth, ch = svg.clientHeight; const px = vb.x + ox / cw * vb.w, py = vb.y + oy / ch * vb.h; vb.w *= f; vb.h *= f; vb.x = px - ox / cw * vb.w; vb.y = py - oy / ch * vb.h; setVB(); }
svg.addEventListener('wheel', e => { e.preventDefault(); if (annKey) annEdit.blur(); const r = svg.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
$('#zIn').onclick = () => zoomAt(1 / 1.3, svg.clientWidth / 2, svg.clientHeight / 2);
$('#zOut').onclick = () => zoomAt(1.3, svg.clientWidth / 2, svg.clientHeight / 2);
$('#zFit').onclick = fit;
window.addEventListener('resize', () => { vb.h = vb.w * svg.clientHeight / svg.clientWidth; setVB(); });

// ---------- modal ----------
function modal(title, bodyHTML, buttons) {
  $('#mTitle').textContent = title; $('#mBody').innerHTML = bodyHTML;
  const bb = $('#mBtns'); bb.innerHTML = '';
  for (const [label, fn, cls] of buttons) { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => { if (fn() !== false) closeModal(); }; bb.appendChild(b); }
  $('#modal').style.display = 'flex';
  const inp = $('#mBody input'); if (inp) { inp.focus(); inp.select(); inp.onkeydown = e => { if (e.key === 'Enter') bb.lastChild.click(); if (e.key === 'Escape') closeModal(); }; }
}
const closeModal = () => $('#modal').style.display = 'none';
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });

function snapshot(name, id) { return { id, name, tplId: state.tplId, t: state.t, dimsMode: state.dimsMode, values: JSON.parse(JSON.stringify(state.values)), mirror: !!state.mirror, saved: Date.now() }; }
function persistBases() { if (!LS.set('dlg.bases', bases)) toast('Could not save — browser storage is blocked'); }
$('#btnSave').onclick = () => {
  const cur = state.baseId && bases.find(b => b.id === state.baseId);
  const def = cur ? cur.name : `${fullName(TPLMAP[state.tplId])} ${dimsLabel()}`;
  const btns = [['Cancel', () => {}]];
  const getName = () => { const n = $('#mBody input').value.trim(); if (!n) { $('#mBody input').focus(); return null; } return n; };
  btns.push(['Save as new base', () => { const n = getName(); if (!n) return false; const b = snapshot(n, 'b' + Date.now()); bases.push(b); persistBases(); TplFolder.write(b); state.baseId = b.id; saveLast(); renderLeft(); draw(); toast(`Saved “${n}”`); }, cur ? '' : 'primary']);
  if (cur) btns.push([`Update “${cur.name}”`, () => { const n = getName(); if (!n) return false; Object.assign(cur, snapshot(n, cur.id)); persistBases(); TplFolder.write(cur); renderLeft(); draw(); toast('Base updated'); }, 'primary']);
  modal('Save as template base', `<p>Saves the box type, thickness and every setting you've typed. Settings still on Auto stay automatic.</p><input type="text" value="${esc(def)}" maxlength="80">`, btns);
};
function confirmDelete(b) {
  modal('Delete template base?', `<p>“${esc(b.name)}” will be removed from this browser${TplFolder.state === 'linked' ? ' and from your templates folder' : ''}. This can't be undone.</p>`, [['Cancel', () => {}], ['Delete', () => {
    bases = bases.filter(x => x.id !== b.id); persistBases(); TplFolder.remove(b);
    if (state.baseId === b.id) state.baseId = null; saveLast(); renderLeft(); draw(); toast('Base deleted');
  }, 'primary']]);
}

// ---------- export ----------
function dimsLabel() { const t = TPLMAP[state.tplId], v = res ? res.v : {}; return t.params.filter(p => p.group === 'Size' && !p.type && (!p.show || p.show(v))).map(p => fmt(+(v[p.key] ?? state.values[p.key] ?? p.def))).filter(x => x !== 'NaN').join('x'); }
function fileBase() {
  const b = state.baseId && bases.find(x => x.id === state.baseId);
  const n = ((res && ui.codes ? codeOf(res.tpl, res.v) + ' ' : '') + (b ? b.name : fullName(TPLMAP[state.tplId]))).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().replace(/\s+/g, '_');
  return `${n}_${dimsLabel()}_t${fmt(+state.t)}`.replace(/,/g, '.');
}
function download(data, name, type) {
  const blob = new Blob([data], { type }); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); toast(`Downloaded ${name}`);
}
$('#btnSVG').onclick = () => { regen(); download(makeSVG(res, col), fileBase() + '.svg', 'image/svg+xml'); };
$('#btnPDF').onclick = () => { regen(); download(makePDF(res, col, fileBase()), fileBase() + '.pdf', 'application/pdf'); };

// ---------- settings drawer ----------
function renderSettings() {
  const el = $('#dBody'); el.innerHTML = '';
  const sec = t => el.insertAdjacentHTML('beforeend', `<h2>${t}</h2>`);
  sec('Appearance');
  const tr = document.createElement('div'); tr.className = 'row';
  tr.innerHTML = `<label>View mode</label><span class="seg"><button data-v="light">Light</button><button data-v="dark">Dark</button></span>`;
  tr.querySelectorAll('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.v === ui.theme); b.onclick = () => { ui.theme = b.dataset.v; saveUI(); applyTheme(); renderSettings(); }; });
  el.appendChild(tr);
  sec('Template list');
  const lr = document.createElement('div'); lr.className = 'row';
  lr.innerHTML = `<label>Categories shown as</label><span class="seg"><button data-v="dropdown">Search + dropdown</button><button data-v="collapse">Collapsible</button><button data-v="dividers">Dividers</button></span>`;
  lr.querySelectorAll('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.v === (ui.listMode || 'dropdown')); b.onclick = () => { ui.listMode = b.dataset.v; saveUI(); renderLeft(); renderSettings(); }; });
  el.appendChild(lr);
  sec('Box codes');
  const cr = document.createElement('div'); cr.className = 'row';
  cr.innerHTML = `<label>Show box codes<small>in the list, the header and file names</small></label><input type="checkbox" class="chk" ${ui.codes ? 'checked' : ''}>`;
  cr.lastChild.onchange = e => { ui.codes = e.target.checked; saveUI(); renderLeft(); draw(); };
  el.appendChild(cr);
  sec('Line colours (exact RGB)');
  for (const k in col.c) {
    const c = col.c[k], row = document.createElement('div'); row.className = 'row col';
    row.innerHTML = `<input type="color" value="${c.hex}"><label>${c.label}${c.sub ? `<small>${c.sub}</small>` : ''}</label><span class="hex">${hexRGB(c.hex).join(', ')}</span><input type="checkbox" class="chk" title="Include in export" ${c.exp ? 'checked' : ''}>`;
    const [ci, , hx, ck] = row.children;
    ci.oninput = () => { c.hex = ci.value; hx.textContent = hexRGB(c.hex).join(', '); saveCol(); draw(); };
    ck.onchange = () => { c.exp = ck.checked; saveCol(); };
    el.appendChild(row);
  }
  el.insertAdjacentHTML('beforeend', `<div class="note">Tick = included in the exported file.</div>`);
  const pr = document.createElement('div'); pr.className = 'row';
  pr.innerHTML = `<label>Use the “with holes” outer colour when a part has inner cuts</label><input type="checkbox" class="chk" ${col.pinkRule ? 'checked' : ''}>`;
  pr.lastChild.onchange = e => { col.pinkRule = e.target.checked; saveCol(); draw(); };
  el.appendChild(pr);
  el.appendChild(numRow({ key: '__lw', label: 'Export line width', unit: 'mm' }, col.lw, false, v => { col.lw = v; saveCol(); }, true, true));
  el.appendChild(numRow({ key: '__m', label: 'Page margin around dieline', unit: 'mm' }, col.margin, false, v => { col.margin = v; saveCol(); }, true, true));
  const rb = document.createElement('button'); rb.className = 'wide'; rb.textContent = 'Reset to default colours';
  rb.onclick = () => { col.c = JSON.parse(JSON.stringify(HOUSE)); col.pinkRule = true; saveCol(); renderSettings(); draw(); toast('Colours reset'); };
  el.appendChild(rb);
  sec('Template bases');
  const fs = TplFolder.state, fn = esc(TplFolder.folderName);
  el.insertAdjacentHTML('beforeend', `<div class="note">${!TplFolder.supported ? 'This browser cannot link a folder (Chrome and Edge can). Use Export / Import to keep or share your bases as files.'
    : fs === 'linked' ? `Saved to folder <b>${fn}</b> — every base is also a .json file there. Point colleagues to the same (shared) folder to share bases.`
    : fs === 'needs-permission' ? `Linked to <b>${fn}</b>, waiting for permission — click Reconnect.`
    : fs === 'error' ? `Could not write to <b>${fn}</b>. Check the folder still exists, then choose it again.`
    : 'Bases are stored in this browser only. Link a folder to keep them as files that survive clearing the browser and can be shared.'}</div>`);
  const fbtn = (label, fn2) => { const b = document.createElement('button'); b.className = 'wide'; b.textContent = label; b.onclick = fn2; el.appendChild(b); };
  if (TplFolder.supported) {
    if (fs === 'needs-permission') fbtn('Reconnect folder', async () => { if (await TplFolder.reconnect()) toast('Templates folder connected'); });
    fbtn(fs === 'none' ? 'Choose templates folder…' : 'Change folder…', async () => { if (await TplFolder.connect()) toast(`Linked to “${TplFolder.folderName}”`); });
    if (fs === 'linked') fbtn('Sync now', async () => { if (await TplFolder.sync()) toast('Folder synced'); });
    if (fs !== 'none') fbtn('Unlink folder (files stay)', async () => { await TplFolder.disconnect(); toast('Folder unlinked — files were not touched'); });
  }
  fbtn(`Export all bases (${bases.length}) as a file`, () => { if (!bases.length) { toast('No saved bases yet'); return; } download(TplFolder.exportJSON(bases), 'Dieline_template_bases.json', 'application/json'); });
  fbtn('Import bases from files…', () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.multiple = true;
    inp.onchange = async () => {
      const got = await TplFolder.importFiles(inp.files); let added = 0, updated = 0;
      for (const b of got) { const cur = bases.find(x => x.id === b.id); if (!cur) { bases.push(b); added++; } else if ((b.saved || 0) > (cur.saved || 0)) { Object.assign(cur, b); updated++; } else continue; TplFolder.write(b); }
      persistBases(); renderLeft(); renderSettings(); toast(got.length ? `Imported: ${added} new, ${updated} updated` : 'No template bases found in those files');
    };
    inp.click();
  });
  sec('Code key');
  el.insertAdjacentHTML('beforeend', LEGEND);
  sec('App data');
  const ra = document.createElement('button'); ra.className = 'wide'; ra.textContent = 'Reset app data (keeps template bases)';
  ra.onclick = () => modal('Reset app data?', '<p>Clears the last opened box, colours, theme and list settings. Your saved template bases are kept.</p>', [['Cancel', () => {}], ['Reset', () => { wipeAppData(true); location.reload(); }, 'primary']]);
  el.appendChild(ra);
}
const openSettings = () => { renderSettings(); $('#drawer').classList.add('open'); $('#scrim').classList.add('open'); };
const closeSettings = () => { $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); };
$('#btnGear').onclick = openSettings; $('#dClose').onclick = closeSettings; $('#scrim').onclick = closeSettings;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#drawer').classList.contains('open')) closeSettings(); });

function renderAll(refit) { regen(); renderLeft(); renderRight(); if (refit) requestAnimationFrame(fit); }
renderAll(true);
TplFolder.init({
  getBases: () => bases, migrate,
  setBases: list => { bases = list; persistBases(); },
  onChange: () => { renderLeft(); if ($('#drawer').classList.contains('open')) renderSettings(); },
});
}
if (typeof document !== 'undefined') {
  if (/[?&]reset\b/.test(location.search)) { wipeAppData(true); history.replaceState(null, '', location.pathname); }
  try { startApp(); }
  catch (err) {
    // first failure: clear saved settings (keep template bases) and try once more
    try { console.warn('Start-up failed, clearing saved settings', err); wipeAppData(true); document.getElementById('left').innerHTML = ''; document.getElementById('right').innerHTML = ''; startApp(); }
    catch (err2) { startupFailed(err2); }
  }
}
