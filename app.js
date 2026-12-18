{
const D = JSON.parse(document.getElementById('data').textContent);
const API = (window.WORKER_URL || '').replace(/\/$/, '');
const CAT = Object.fromEntries(D.cats.map((c) => [c.key, c]));
const SCH = Object.fromEntries(D.schools.map((s) => [s.cerd, s]));
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Number(n).toLocaleString('en-US');
const qtyTxt = (n) => n.qty == null ? 'Quantity to confirm' : 'Quantity: ' + fmt(n.qty);
const qtyAr = (n) => n.qty == null ? 'الكمية تُحدَّد مع المدرسة' : 'الكمية: ' + n.qty;
const ITEMS = D.items;

let view = 'need', cats = new Set(), reserved = {}, current = null, busy = false;
try { const v = localStorage.getItem('mv'); if (v === 'school' || v === 'need') view = v; } catch {}
[...new Set(D.schools.map((s) => s.caza))].sort().forEach((c) => $('caza').add(new Option(c, c)));

const ITEM = Object.fromEntries(ITEMS.map((n) => [n.id, n]));
const partsOf = (id) => { const e = reserved[id]; if (!e) return []; if (Array.isArray(e.parts)) return e.parts; return [{ pid: id, org: e.org, qty: ITEM[id] ? ITEM[id].qty : null, at: e.at }]; };
const leftOf = (n) => { const p = partsOf(n.id); if (n.qty == null) return p.length ? 0 : null; return Math.max(0, n.qty - p.reduce((s, x) => s + (x.qty || 0), 0)); };
const taken = (id) => leftOf(ITEM[id]) === 0;
const partial = (n) => partsOf(n.id).length > 0 && !taken(n.id);
const whoTxt = (n) => partsOf(n.id).map((p) => esc(p.org) + (n.qty != null && p.qty ? ' (' + fmt(p.qty) + ')' : '') + (p.st === 'approved' ? ' ✓' : p.st === 'pending' ? ' <span class="st-p">(pending approval)</span>' : '')).join(', ');
function filtered() {
  const q = $('q').value.trim().toLowerCase(), cz = $('caza').value, st = $('status').value;
  return ITEMS.filter((n) => {
    const s = SCH[n.cerd];
    if (cats.size && !cats.has(n.cat)) return false;
    if (cz && s.caza !== cz) return false;
    if (st === 'open' && taken(n.id)) return false;
    if (st === 'taken' && !taken(n.id)) return false;
    if (q && !(s.name + ' ' + s.name_ar + ' ' + s.caza + ' ' + s.cerd + ' ' + n.item + ' ' + n.item_ar).toLowerCase().includes(q)) return false;
    return true;
  });
}
function sortSchools(list) {
  const k = $('sort').value, open = (c) => ITEMS.filter((n) => n.cerd === c && !taken(n.id)).length;
  return list.sort((a, b) => k === 'students' ? b.students - a.students : k === 'needs' ? open(b.cerd) - open(a.cerd) || b.students - a.students : k === 'caza' ? a.caza.localeCompare(b.caza) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name));
}
function stat(n) {
  if (taken(n.id)) return `<span class="pl" style="display:block">✓ Fully reserved by ${whoTxt(n)}</span>`;
  if (partial(n)) return `<span class="pp">${fmt(leftOf(n))} of ${fmt(n.qty)} still needed · reserved: ${whoTxt(n)}</span>`;
  return '';
}
function action(n, short) {
  if (short) return taken(n.id) ? '' : `<button class="go" data-pick="${esc(n.id)}">Support</button>`;
  if (taken(n.id)) return `<span class="pl">✓ Fully reserved by ${whoTxt(n)}<span class="ar">محجوز بالكامل</span></span>`;
  const btn = `<button class="go" data-pick="${esc(n.id)}">${short ? 'Support' : 'I can support this'}</button>`;
  if (!partial(n)) return btn;
  return `<span class="pp">${fmt(leftOf(n))} of ${fmt(n.qty)} still needed · reserved: ${whoTxt(n)}<span class="ar">المتبقي ${leftOf(n)} من ${n.qty}</span></span>${btn}`;
}
function extra() {
  if (view !== 'school' || cats.size || $('status').value !== 'all') return [];
  const q = $('q').value.trim().toLowerCase(), cz = $('caza').value;
  return D.schools.filter((s) => !D.items.some((n) => n.cerd === s.cerd) && (!cz || s.caza === cz) && (!q || (s.name + ' ' + s.name_ar + ' ' + s.caza + ' ' + s.cerd).toLowerCase().includes(q))).map((s) => s.cerd);
}
function noReq(s) {
  if (D.items.some((n) => n.cerd === s.cerd)) return '';
  const closed = /closed/i.test(s.track || '');
  return `<p class="noreq">${closed ? 'No requests: the school is closed this year.' : 'No requests: the school reported no needs in the phone survey.'}<span class="ar">${closed ? 'لا طلبات: المدرسة مقفلة هذا العام.' : 'لا طلبات: لم تذكر المدرسة أي حاجات في الاتصال الهاتفي.'}</span></p>`;
}
function say(s) {
  const rows = [['Priorities', 'الأولويات', s.priorities, s.priorities_ar], ['Quantities', 'الكميات', s.quantities, s.quantities_ar], ['Costs stated', 'الكلفة المذكورة', s.costs, s.costs_ar], ['Comments', 'ملاحظات', s.notes, s.notes_ar]].filter((r) => r[2]);
  if (!rows.length) return '';
  return `<details class="more"><summary>What the principal said · ما قاله مدير المدرسة</summary>${rows.map((r) => `<p class="said"><b>${r[0]}:</b> ${esc(r[2])}${r[3] ? `<span class="ar"><b>${r[1]}:</b> ${esc(r[3])}</span>` : ''}</p>`).join('')}</details>`;
}
function meta(s) { return `<div class="meta"><span class="tag">${esc(s.caza)}</span><span class="tag">${fmt(s.students)} student${s.students === 1 ? '' : 's'}</span><span class="tag">CERD ${esc(s.cerd)}</span>${s.track ? `<span class="tag">${esc(s.track)}</span>` : ''}${s.damage && !/^(No Damage|Not recorded)$/.test(s.damage) ? `<span class="tag dmg">${esc(s.damage)} · ${esc(s.damage_ar)}</span>` : ''}${s.area ? `<span class="tag">${esc(s.area)} · ${esc(s.area_ar)}</span>` : ''}</div>${say(s)}`; }
function render() {
  const list = filtered(), total = ITEMS.length, t = ITEMS.filter((n) => taken(n.id)).length;
  $('sOpen').textContent = fmt(total - t); $('sTaken').textContent = fmt(t);
  $('sSchools').textContent = fmt(D.schools.length); $('sStudents').textContent = fmt(D.schools.reduce((a, s) => a + s.students, 0));
  $('pBar').style.width = (total ? (t / total) * 100 : 0) + '%';
  $('chips').innerHTML = D.cats.map((c) => { const n = ITEMS.filter((x) => x.cat === c.key && !taken(x.id)).length; return `<button class="chip" data-cat="${c.key}" aria-pressed="${cats.has(c.key)}">${esc(c.en)}<small>${n}</small></button>`; }).join('');
  $('count').textContent = `${list.length} request${list.length === 1 ? '' : 's'} shown · ${new Set([...list.map((n) => n.cerd), ...extra()]).size} schools`;
  if (!list.length && !extra().length) { $('list').innerHTML = '<p class="empty">No requests match these filters.</p>'; return; }
  if (view === 'need') {
    $('list').innerHTML = D.cats.filter((c) => list.some((n) => n.cat === c.key)).map((c) => {
      const items = list.filter((n) => n.cat === c.key);
      const order = sortSchools([...new Set(items.map((n) => n.cerd))].map((x) => SCH[x])).map((s) => s.cerd);
      const ordered = items.slice().sort((a, b) => order.indexOf(a.cerd) - order.indexOf(b.cerd));
      return `<section><div class="cat"><h2>${esc(c.en)}</h2><span class="ar">${esc(c.ar)}</span><span class="note">${items.length} request${items.length === 1 ? '' : 's'}</span></div><div class="grid">${ordered.map((n) => { const s = SCH[n.cerd]; return `<article class="card${taken(n.id) ? ' taken' : ''}"><p class="need">${esc(n.item)}<span class="ar">${esc(n.item_ar)}</span></p><p class="qty${n.qty == null ? ' tbc' : ''}">${esc(qtyTxt(n))}<span class="ar">${esc(qtyAr(n))}</span></p><h3>${esc(s.name)}</h3><span class="ar">${esc(s.name_ar)}</span>${meta(s)}<div class="act">${action(n)}</div></article>`; }).join('')}</div></section>`;
    }).join('');
  } else {
    const schools = sortSchools([...new Set([...list.map((n) => n.cerd), ...extra()])].map((c) => SCH[c]));
    $('list').innerHTML = `<div class="grid" style="margin-top:18px">${schools.map((s) => `<article class="card school"><h3>${esc(s.name)}</h3><span class="ar">${esc(s.name_ar)}</span>${meta(s)}<div class="rows">${noReq(s)}${list.filter((n) => n.cerd === s.cerd).map((n) => `<div class="row${taken(n.id) ? ' taken' : ''}"><span><span class="need">${esc(n.item)}</span> <span class="qty${n.qty == null ? ' tbc' : ''}">· ${esc(n.qty == null ? 'qty to confirm' : fmt(n.qty))}</span><span class="ar" style="font-size:13px">${esc(n.item_ar)} · ${esc(n.qty == null ? 'الكمية تُحدَّد' : n.qty)}</span>${stat(n)}</span><span class="act">${action(n, true)}</span></div>`).join('')}</div></article>`).join('')}</div>`;
  }
}
function setView(v) { view = v; $('vNeed').setAttribute('aria-pressed', v === 'need'); $('vSchool').setAttribute('aria-pressed', v === 'school'); try { localStorage.setItem('mv', v); } catch {} render(); }
$('vNeed').addEventListener('click', () => setView('need'));
$('vSchool').addEventListener('click', () => setView('school'));
['q', 'caza', 'status', 'sort'].forEach((id) => $(id).addEventListener('input', render));
$('chips').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; const k = b.dataset.cat; cats.has(k) ? cats.delete(k) : cats.add(k); render(); });
function flash(t) { const a = $('access'); a.textContent = t; a.hidden = !t; }

// ---- sign-in ----
let me = null, tok = '';
try { tok = localStorage.getItem('tok') || ''; } catch {}
const authH = () => (tok ? { Authorization: 'Bearer ' + tok } : {});
const ready = () => API && !API.includes('YOUR-NAME');
function showGate(msg) { document.body.classList.add('locked'); if (msg) $('iErr').textContent = msg; }
function enter(user) {
  me = user; $('whoOrg').textContent = me.org; $('who').hidden = false;
  document.body.classList.remove('locked'); window.scrollTo(0, 0);
  render(); loadStatus();
}
// ---- my reservations & photos ----
const ST = { pending: ['Pending Ministry approval', 'بانتظار موافقة الوزارة', 'b-pending'], reserved: ['Pending Ministry approval', 'بانتظار موافقة الوزارة', 'b-pending'], approved: ['✓ Approved by the Ministry', 'تمت الموافقة', 'b-approved'], released: ['Released', 'أُلغي', 'b-other'], declined: ['Not approved', 'لم تتم الموافقة', 'b-other'] };
async function photoURL(path) {
  const r = await fetch(API + '/my/photo?path=' + encodeURIComponent(path), { headers: authH() });
  return r.ok ? URL.createObjectURL(await r.blob()) : '';
}
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.82).split(',')[1]); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('not an image')); };
    img.src = u;
  });
}
async function loadMine() {
  const box = $('mineList'); box.innerHTML = '<p class="hint2">Loading…</p>';
  const r = await fetch(API + '/my', { headers: authH(), cache: 'no-store' }).catch(() => null);
  if (!r || r.status === 401) { if (r) signOut('Please sign in again.'); else box.innerHTML = '<p class="hint2">Could not reach the server.</p>'; return; }
  const list = ((await r.json()).pledges || []).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  if (!list.length) { box.innerHTML = '<p class="hint2">You have no reservations yet.</p>'; return; }
  box.innerHTML = list.map((p, i) => { const s = ST[p.status] || [p.status, '', 'b-other']; return `<div class="mrow" data-i="${i}"><div><b>${esc(p.item)}</b>${p.quantity ? ' · ' + fmt(p.quantity) + (p.quantity_requested ? ' of ' + fmt(p.quantity_requested) : '') : ''} — ${esc(p.school)}, ${esc(p.caza)}</div><div><span class="badge ${s[2]}">${esc(s[0])} · ${esc(s[1])}</span></div>${p.status === 'approved' ? `<div class="thumbs" data-th="${i}"></div><div class="upl"><input type="file" accept="image/*" multiple data-file="${i}" aria-label="Choose photos"><input type="text" maxlength="300" placeholder="Short caption (optional)" data-cap="${i}"><button class="go" type="button" data-up="${i}">Upload photos</button><span class="hint2" data-msg="${i}"></span></div>` : ''}</div>`; }).join('');
  box._list = list;
  list.forEach(async (p, i) => {
    if (p.status !== 'approved' || !p.photos.length) return;
    const th = box.querySelector(`[data-th="${i}"]`);
    for (const f of p.photos) { const u = await photoURL(f.path); const fig = document.createElement('figure'); const im = document.createElement('img'); im.src = u; im.alt = f.caption || 'Photo'; const cap = document.createElement('figcaption'); cap.textContent = f.caption || ''; fig.append(im, cap); th.append(fig); }
  });
}
$('myBtn').addEventListener('click', () => { $('mine').hidden = false; $('mine').scrollIntoView({ behavior: 'smooth' }); loadMine(); });
$('mineClose').addEventListener('click', () => { $('mine').hidden = true; });
$('mineList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-up]'); if (!b) return;
  const i = b.dataset.up, box = $('mineList'), p = box._list[i];
  const files = [...box.querySelector(`[data-file="${i}"]`).files], msg = box.querySelector(`[data-msg="${i}"]`);
  const caption = box.querySelector(`[data-cap="${i}"]`).value.trim();
  if (!files.length) { msg.textContent = 'Choose one or more photos first.'; return; }
  b.disabled = true; let ok = 0;
  for (const [k, f] of files.entries()) {
    msg.textContent = `Uploading ${k + 1} of ${files.length}…`;
    try {
      const data = await shrink(f);
      const r = await fetch(API + '/photo', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authH() }, body: JSON.stringify({ pid: p.pid, data, caption }) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) { msg.textContent = out.error === 'too_many_photos' ? 'You have reached 20 photos for this reservation.' : 'A photo could not be uploaded. Please try again.'; break; }
      ok++;
    } catch { msg.textContent = `"${f.name}" is not a photo we can read.`; }
  }
  b.disabled = false;
  if (ok) { msg.textContent = `${ok} photo${ok === 1 ? '' : 's'} uploaded. Thank you.`; setTimeout(loadMine, 1200); }
});
function signOut(msg) { $('mine').hidden = true; tok = ''; me = null; try { localStorage.removeItem('tok'); } catch {} $('who').hidden = true; showGate(msg); }
function gateTab(up) { $('fUp').hidden = !up; $('fIn').hidden = up; $('tUp').setAttribute('aria-pressed', up); $('tIn').setAttribute('aria-pressed', !up); (up ? $('uOrg') : $('iEmail')).focus(); }
$('tIn').addEventListener('click', () => gateTab(false));
$('tUp').addEventListener('click', () => gateTab(true));
$('signOut').addEventListener('click', () => signOut(''));
async function auth(path, body, errEl) {
  if (!ready()) { errEl.textContent = 'Sign-in is not connected yet. Please try again later.'; return; }
  errEl.textContent = 'Please wait…';
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (!r) { errEl.textContent = 'Could not reach the server. Please try again.'; return; }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) {
    errEl.textContent = ({ login: 'Wrong email or password. · البريد أو كلمة المرور غير صحيحة.', exists: 'An account with this email already exists. Please sign in. · هذا البريد مسجّل مسبقاً.', email: 'Please enter a valid email.', password: 'The password needs at least 8 characters.', org: 'Please enter your organisation name.' })[out.error] || 'That did not work. Please try again.';
    return;
  }
  tok = out.token; try { localStorage.setItem('tok', tok); } catch {}
  errEl.textContent = ''; enter({ org: out.org, email: out.email });
}
$('fIn').addEventListener('submit', (e) => { e.preventDefault(); auth('/login', { email: $('iEmail').value.trim(), password: $('iPass').value }, $('iErr')); });
$('fUp').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('uPass').value !== $('uPass2').value) { $('uErr').textContent = 'The two passwords do not match. · كلمتا المرور غير متطابقتين.'; return; }
  auth('/register', { org: $('uOrg').value.trim(), email: $('uEmail').value.trim(), password: $('uPass').value, website: $('uWeb').value }, $('uErr'));
});

async function loadStatus() {
  if (!ready()) { flash('Reservations are not connected yet (set the Worker address in config.js).'); return; }
  try {
    const r = await fetch(API + '/status', { cache: 'no-store' });
    if (!r.ok) throw new Error();
    reserved = (await r.json()).reserved || {};
    if ($('access').textContent.startsWith('Reservations could not')) flash('');
    render();
    if (current && $('dlg').open && !busy) { if (taken(current.id)) { $('msg').textContent = 'Another donor has just reserved the rest of this request. Please choose another.'; $('fOk').disabled = true; } else if (current.qty != null) { const l = leftOf(current); $('fQty').max = l; if (Number($('fQty').value) > l) $('fQty').value = l; $('qLeft').textContent = fmt(l); } }
  } catch { flash('Reservations could not be loaded right now. You can still browse the requests.'); }
}

$('list').addEventListener('click', (e) => {
  const p = e.target.closest('[data-pick]'); if (!p) return;
  current = ITEMS.find((n) => n.id === p.dataset.pick); if (!current) return;
  const s = SCH[current.cerd];
  $('dWhat').innerHTML = `<b>${esc(current.item)}</b> (${esc(qtyTxt(current).toLowerCase())}) for <b>${esc(s.name)}</b>, ${esc(s.caza)}<span class="ar">${esc(current.item_ar)} – ${esc(s.name_ar)}</span>`;
  $('fOrgShow').textContent = me ? me.org : ''; $('msg').textContent = ''; $('fOk').disabled = false;
  const left = leftOf(current);
  $('qWrap').hidden = current.qty == null;
  if (current.qty != null) { $('fQty').max = left; $('fQty').value = left; $('qLeft').textContent = fmt(left) + (left < current.qty ? ` (of ${fmt(current.qty)} requested; the rest is already reserved)` : ''); }
  try { $('dlg').showModal(); } catch { $('dlg').setAttribute('open', ''); }
  $('fName').focus();
});
$('fCancel').addEventListener('click', () => $('dlg').close());
$('frm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!current || busy) return;
  const body = { id: current.id, name: $('fName').value.trim(), contact: $('fContact').value.trim(), note: $('fNote').value.trim() };
  if (current.qty != null) {
    const q = Math.floor(Number($('fQty').value)), left = leftOf(current);
    if (!(q >= 1) || q > left) { $('msg').textContent = `Please enter a number between 1 and ${left}.`; return; }
    body.qty = q;
  }
  if (!body.name || !body.contact) { $('msg').textContent = 'Please fill in the contact person and phone.'; return; }
  busy = true; $('fOk').disabled = true; $('msg').textContent = 'Reserving…';
  try {
    let r;
    for (let k = 0; k < 3; k++) {
      r = await fetch(API + '/pledge', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authH() }, body: JSON.stringify(body) });
      if (r.status !== 503) break;
      $('msg').textContent = 'Many donors are reserving right now. Retrying…';
      await new Promise((res) => setTimeout(res, 1500 + Math.random() * 1500));
    }
    const out = await r.json().catch(() => ({}));
    if (r.status === 401) { $('dlg').close(); signOut('Your session has ended. Please sign in again.'); return; }
    if (r.status === 409 && out.error === 'too_many') { await loadStatus(); const l = leftOf(current); $('fQty').max = l; $('fQty').value = l; $('qLeft').textContent = fmt(l); $('msg').textContent = `Another donor just reserved part of this. Only ${fmt(l)} still needed; please adjust and confirm.`; $('fOk').disabled = false; return; }
    if (r.status === 409) { $('msg').textContent = `Sorry, ${out.org || 'another donor'} has just reserved the rest of this request.`; await loadStatus(); return; }
    if (!r.ok) throw new Error(out.error || r.status);
    reserved[current.id] = { parts: [...partsOf(current.id), { pid: out.pid, org: me.org, qty: out.quantity ?? null, at: new Date().toISOString(), st: 'pending' }] };
    $('dlg').close(); $('frm').reset(); render();
    flash(`Thank you. ${out.quantity ? fmt(out.quantity) + ' × ' : ''}${current.item} for ${SCH[current.cerd].name} ${out.quantity ? 'are' : 'is'} now reserved for ${me.org} and waiting for Ministry approval. You can follow it under "My reservations".`);
  } catch { $('msg').textContent = 'That did not save. Please try again in a minute.'; $('fOk').disabled = false; }
  finally { busy = false; }
});

(async () => {
  if (!tok || !ready()) { showGate(ready() ? '' : 'Sign-in is not connected yet. Please try again later.'); return; }
  const r = await fetch(API + '/me', { headers: authH(), cache: 'no-store' }).catch(() => null);
  if (r && r.ok) enter(await r.json()); else signOut(r ? 'Please sign in again.' : 'Could not reach the server. Please try again.');
})();
setInterval(() => { if (!document.hidden && me) loadStatus(); }, 30000);
}
