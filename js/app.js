/*
 * app.js — antarmuka aplikasi Catatan Kerja
 */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const fmtTgl = s => { const d = parseYmd(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
const fmtTglPendek = s => { const d = parseYmd(s); return `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)}`; };
const fmtBulan = ym => { const [y, m] = ym.split('-').map(Number); return `${BULAN[m - 1]} ${y}`; };
const fmtNum = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('id-ID');
const fmtMenit = m => { m = Math.round(Number(m) || 0); const h = Math.floor(m / 60); return h ? `${h} j ${m % 60 ? (m % 60) + ' m' : ''}`.trim() : `${m} m`; };
const thisMonth = () => today().slice(0, 7);
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return ymd(d).slice(0, 7); };

const ICON = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  sheet: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/></svg>',
  sync: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16m0-4a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"/></svg>',
};

const UI = {
  logDate: today(),
  logTab: 'daftar',
  cekFilter: 'proses',
  cekCari: '',
  todoFilter: 'aktif',
  lapMonth: thisMonth(),
};

// ---------- Komponen umum ----------
function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, ms);
}
function openModal(html, onMount, opts = {}) {
  $('#modal .sheet').classList.toggle('wide', !!opts.wide);
  $('#modalBody').oninput = null; $('#modalBody').onchange = null;
  $('#modalBody').innerHTML = html;
  $('#modal').hidden = false;
  document.body.style.overflow = 'hidden';
  $$('[data-close]', $('#modal')).forEach(b => b.onclick = closeModal);
  onMount && onMount($('#modalBody'));
}
function closeModal() { $('#modal').hidden = true; $('#modalBody').innerHTML = ''; document.body.style.overflow = ''; }
function sheetHead(title, sub = '') {
  return `<div class="sheet-head"><div><div class="h2">${esc(title)}</div>${sub ? `<div class="small muted">${esc(sub)}</div>` : ''}</div><button class="icon-btn" data-close aria-label="Tutup">${ICON.x}</button></div>`;
}
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); }
  catch {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  toast('Disalin ke clipboard');
}
function unitList() {
  const s = new Set();
  Store.all('log').forEach(l => l.unit && s.add(l.unit.trim()));
  Store.all('cek').forEach(c => c.unit && s.add(c.unit.trim()));
  return [...s].sort((a, b) => a.localeCompare(b));
}
function katOptions(sel) {
  return `<option value="">— pilih kegiatan —</option>` + kategoriList().map(k =>
    `<option value="${k.id}" ${k.id === sel ? 'selected' : ''}>${k.no}. ${esc(k.nama)}</option>`).join('')
    + (sel && katById(sel) && katById(sel).aktif === false ? `<option value="${sel}" selected>${esc(katById(sel).nama)} (nonaktif)</option>` : '');
}
function raOptions(sel) {
  return `<option value="">— pilih rencana aksi —</option>` + raList().map(r =>
    `<option value="${r.id}" ${r.id === sel ? 'selected' : ''}>${r.no}. ${esc(r.nama)}</option>`).join('')
    + (sel && raById(sel) && raById(sel).aktif === false ? `<option value="${sel}" selected>${esc(raById(sel).nama)} (nonaktif)</option>` : '');
}
function katShort(k) { if (!k) return '(kegiatan dihapus)'; return k.nama.length > 70 ? k.nama.slice(0, 68) + '…' : k.nama; }
function statusHari(date) { const h = Store.get('hari', date); return h ? h.status || '' : ''; }

// ---------- Router ----------
const ROUTES = {
  beranda: { title: 'Catatan Kerja', fn: viewBeranda },
  log: { title: 'Log Harian', fn: viewLog },
  cek: { title: 'Pengecekan Data', fn: viewCek },
  pelaporan: { title: 'Pelaporan', fn: viewPelaporan },
  todo: { title: 'Deadline & To-Do', fn: viewTodo },
  catatan: { title: 'Catatan Lepas', fn: viewCatatan },
  laporan: { title: 'Laporan', fn: viewLaporan },
  pengaturan: { title: 'Pengaturan', fn: viewPengaturan },
};
function route() { return (location.hash.slice(1) || 'beranda').split('/')[0]; }
function render() {
  const r = ROUTES[route()] ? route() : 'beranda';
  $('#pageTitle').textContent = ROUTES[r].title;
  document.body.dataset.r = r;
  $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.r === r));
  const v = $('#view');
  const y = window.scrollY;
  v.innerHTML = '';
  ROUTES[r].fn(v);
  if (render._last === r) window.scrollTo(0, y); else window.scrollTo(0, 0);
  render._last = r;
}
function renderSync() {
  const el = $('#syncStatus');
  const dirty = Store.dirtyCount();
  let cls = '', txt = '';
  if (!Sync.configured()) { cls = 'offline'; txt = 'Lokal saja · belum terhubung'; }
  else if (Sync.status === 'syncing') { cls = 'syncing'; txt = 'Menyinkronkan…'; }
  else if (Sync.status === 'error') { cls = 'error'; txt = 'Gagal sinkron · ketuk untuk ulang'; }
  else if (!navigator.onLine || Sync.status === 'offline') { cls = 'offline'; txt = `Offline${dirty ? ` · ${dirty} menunggu` : ''}`; }
  else if (dirty) { cls = 'syncing'; txt = `${dirty} perubahan menunggu`; }
  else {
    cls = 'ok';
    const t = Store.meta.lastSyncAt;
    txt = t ? `Tersinkron ${new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Terhubung';
  }
  if (Store.blobs.size) txt += ` · ${Store.blobs.size} foto menunggu upload`;
  el.className = 'sync-pill ' + cls; el.textContent = txt;
  el.title = Sync.error || '';
}

// ---------- Ilustrasi (gaya gambar tangan) ----------
const ART = {
  hero: `<svg class="art" viewBox="0 0 240 230" aria-hidden="true">
    <g stroke="#141414" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M176 18c-14-10-30-8-36 2 12 6 24 6 36-2z" fill="#141414"/>
      <path d="M180 16c4-14 18-20 30-16-4 12-16 18-30 16z" fill="#141414"/>
      <path d="M178 22c-6-12-2-24 6-30 6 10 4 22-6 30z" fill="#141414"/>
      <path d="M182 24c14-4 26 2 30 12-12 4-24 0-30-12z" fill="#141414"/>
      <path d="M156 34h46l-5 34h-36z" fill="#ffffff"/>
      <path d="M163 44v18M172 44v18M181 44v18M190 44v18" stroke-width="1.2" opacity=".5"/>
      <rect x="96" y="70" width="160" height="28" rx="3" fill="#ff6b5e"/>
      <path d="M232 72v24M238 72v24" stroke="#ffffff" stroke-width="1.6"/>
      <rect x="86" y="98" width="170" height="28" rx="3" fill="#a08cf5"/>
      <path d="M232 100v24M238 100v24" stroke="#ffffff" stroke-width="1.6"/>
      <rect x="100" y="126" width="156" height="28" rx="3" fill="#35c4b2"/>
      <path d="M232 128v24M238 128v24" stroke="#ffffff" stroke-width="1.6"/>
      <rect x="80" y="154" width="176" height="28" rx="3" fill="#ffb27a"/>
      <path d="M232 156v24M238 156v24" stroke="#ffffff" stroke-width="1.6"/>
      <rect x="60" y="182" width="196" height="12" rx="2" fill="#141414"/>
      <path d="M78 194v34M238 194v34" stroke-width="5" stroke="#141414"/>
      <path d="M24 150h56l-6 58c-1 6-5 9-11 9H41c-6 0-10-3-11-9z" fill="#ff6b5e"/>
      <path d="M79 162c16-2 22 8 18 18-3 9-12 12-20 10" fill="none" stroke-width="5" stroke="#ff6b5e"/>
      <path d="M79 162c16-2 22 8 18 18-3 9-12 12-20 10" fill="none"/>
      <path d="M38 140c-4-6 4-8 0-14M52 140c-4-6 4-8 0-14M66 140c-4-6 4-8 0-14" fill="none" stroke="#141414" stroke-width="2"/>
    </g>
    <g stroke="#141414" stroke-width="1.6" stroke-linecap="round">
      <rect x="150" y="77" width="44" height="14" rx="2" fill="#ffffff"/><path d="M156 84h30" stroke-width="1.4"/>
      <rect x="132" y="105" width="44" height="14" rx="2" fill="#ffffff"/><path d="M138 112h30" stroke-width="1.4"/>
      <rect x="158" y="133" width="44" height="14" rx="2" fill="#ffffff"/><path d="M164 140h30" stroke="#141414" stroke-width="1.4"/>
      <rect x="118" y="161" width="44" height="14" rx="2" fill="#ffffff"/><path d="M124 168h30" stroke-width="1.4"/>
      <path d="M52 192c-10-7-14-12-10-17 3-4 8-3 10 1 2-4 7-5 10-1 4 5 0 10-10 17z" fill="#ffffff"/>
    </g>
  </svg>`,
  mug: `<svg class="doodle" viewBox="0 0 80 80" aria-hidden="true"><g stroke="#2b2622" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 34h38l-4 32c-1 4-4 6-8 6H28c-4 0-7-2-8-6z" fill="#f6b68e"/><path d="M54 40c10-1 14 6 11 12-2 6-8 8-13 7" fill="none"/><path d="M28 26c-3-4 3-6 0-10M38 26c-3-4 3-6 0-10M48 26c-3-4 3-6 0-10" fill="none"/><path d="M8 74h64" /></g></svg>`,
  paper: `<svg class="doodle" viewBox="0 0 80 80" aria-hidden="true"><g stroke="#2b2622" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8h34l12 12v52H18z" fill="#fffdf8" transform="rotate(-4 40 40)"/><path d="M28 30h24M28 40h24M28 50h14" transform="rotate(-4 40 40)"/><circle cx="58" cy="60" r="13" fill="#86cdb5"/><path d="m52 60 4 4 8-8" stroke="#2b2622" stroke-width="2.8"/></g></svg>`,
  sun: `<svg class="doodle" viewBox="0 0 80 80" aria-hidden="true"><g stroke="#2b2622" stroke-width="2.2" stroke-linecap="round"><circle cx="40" cy="40" r="14" fill="#f6b68e"/><path d="M40 10v8M40 62v8M10 40h8M62 40h8M19 19l6 6M55 55l6 6M61 19l-6 6M25 55l-6 6" stroke="#f6b68e" stroke-width="3"/></g></svg>`,
};
function emptyState(doodle, title, sub = '', extra = '') {
  return `<div class="empty">${ART[doodle] || ''}<span class="et">${esc(title)}</span>${sub ? esc(sub) : ''}${extra}</div>`;
}
function initials(s) {
  const w = String(s || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase();
}
function hashIdx(s, n) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % n; }

// ---------- Grafik & stiker ----------
function burst(text, fill, size = 104, rot = -10, pos = '') {
  const pts = [], n = 14, cx = 50, cy = 50;
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? 37 : 49, a = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  const lines = String(text).split('\n');
  return `<svg class="sticker" viewBox="0 0 100 100" style="width:${size}px;height:${size}px;${pos};transform:rotate(${rot}deg)" aria-hidden="true">
    <polygon points="${pts.join(' ')}" fill="${fill}" stroke="#2b2622" stroke-width="1.6" stroke-linejoin="round"/>
    ${lines.map((l, i) => `<text x="50" y="${50 + (i - (lines.length - 1) / 2) * 16 + 5}" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="700" font-size="${lines.length > 1 && i === 0 ? 18 : 14}" fill="#2b2622">${esc(l)}</text>`).join('')}
  </svg>`;
}
function ring(pct) {
  const r = 26, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return `<div class="ring"><svg viewBox="0 0 66 66" aria-hidden="true"><circle cx="33" cy="33" r="${r}" fill="#fffaf3" stroke="#2b2622" stroke-width="1.5"/><circle cx="33" cy="33" r="${r}" fill="none" stroke="#2b262222" stroke-width="7"/>
    <circle cx="33" cy="33" r="${r}" fill="none" stroke="#2b2622" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 33 33)"/></svg><b>${Math.round(p)}%</b></div>`;
}
function weekBars(target) {
  const t = today(); const dow = (parseYmd(t).getDay() + 6) % 7; const mon = addDays(t, -dow);
  const lab = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  return `<div class="bars">${lab.map((l, i) => {
    const ds = addDays(mon, i); const p = rekapHari(ds).poin;
    return `<div class="bcol ${ds === t ? 'now' : ''}" title="${fmtTgl(ds)}: ${fmtNum(p)} poin"><span class="bv">${p ? fmtNum(p) : ''}</span><div class="btrack"><div class="bfill" style="height:${p ? Math.max(4, Math.min(100, p / target * 100)) : 0}%"></div></div><span class="bl">${l}</span></div>`;
  }).join('')}</div>`;
}
function monthLine(ym) {
  const M = buildMatrix(ym);
  const n = M.days.length;
  const upto = ym === thisMonth() ? Number(today().slice(8, 10)) : n;
  const cum = []; let c = 0;
  for (let i = 0; i < upto; i++) { c += M.dayTotals[i]; cum.push(c); }
  const W = 320, H = 132, pl = 32, pr = 10, pt = 10, pb = 22;
  const step = c > 200 ? 100 : c > 80 ? 50 : c > 30 ? 20 : 10;
  const max = Math.max(step, Math.ceil(c / step) * step);
  const x = i => pl + (i * (W - pl - pr)) / Math.max(1, n - 1);
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  const pts = cum.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const grid = [0, max / 2, max].map(v => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#2b262233" stroke-width="1"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#2b2622">${fmtNum(v)}</text>`).join('');
  const ticks = [1, 8, 15, 22, 29].filter(d => d <= n).map(d => `<text x="${x(d - 1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#2b2622">${d}</text>`).join('');
  const dots = cum.map((v, i) => (i % 7 === 0 || i === cum.length - 1) ? `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#fffaf3" stroke="#2b2622" stroke-width="1.5"/>` : '').join('');
  const area = cum.length > 1 ? `<path d="M${x(0)},${y(0)} L${pts.join(' L')} L${x(cum.length - 1)},${y(0)} Z" fill="#fffaf366"/>` : '';
  const tg = Number(Store.settings.target) || 14;
  return { total: c, hit: M.dayTotals.filter(v => v >= tg).length, svg: `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Poin kumulatif ${fmtBulan(ym)}: ${fmtNum(c)}" font-family="Poppins, sans-serif">${grid}${ticks}${area}<polyline points="${pts.join(' ')}" fill="none" stroke="#2b2622" stroke-width="1.8" stroke-dasharray="4 4" stroke-linecap="round"/>${dots}</svg>` };
}

// =====================================================================
// BERANDA
// =====================================================================
UI.calMonth = thisMonth();

function notifTodo(x) {
  const d = x.deadline ? parseYmd(x.deadline) : null;
  const av = x.prioritas === 'tinggi' ? 0 : x.prioritas === 'rendah' ? 2 : 1;
  const tt = today();
  const bub = x.selesai || !x.deadline ? '' : x.deadline < tt ? '<span class="bubble salmon">TELAT!</span>' : x.deadline === tt ? '<span class="bubble">HARI INI!</span>' : '';
  const dchip = d
    ? `<div class="dchip dc-${av}" aria-label="${fmtTgl(x.deadline)}"><span class="m">${BULAN[d.getMonth()].slice(0, 3)}</span><span class="d">${d.getDate()}</span><span class="w">${HARI[d.getDay()].slice(0, 3)}</span></div>`
    : `<div class="dchip dc-${av}"><span class="m">—</span><span class="d">★</span><span class="w">bebas</span></div>`;
  return `<div class="notif" data-edit="${x.id}">${bub}
    ${dchip}
    <div class="grow"><div class="t clamp2">${esc(x.judul)}</div><div style="margin-top:4px">${dlBadge(x)}</div></div>
    <button class="cb ${x.selesai ? 'on' : ''}" data-toggle="${x.id}" aria-label="Tandai selesai">${x.selesai ? ICON.check : ''}</button>
  </div>`;
}
function notifCek(x) {
  const c = x.c;
  return `<div class="notif" data-cek="${c.id}">
    <div class="avatar av-${hashIdx(c.unit, 4)}">${esc(initials(c.unit))}</div>
    <div class="grow"><div class="t">${esc(c.unit)}</div>
      <div class="small muted">${c.indikator ? esc(c.indikator) + ' · ' : ''}${c.periode ? fmtBulan(c.periode) : ''}</div></div>
    <div class="when">${x.open ? `<span class="badge warn">${x.open} perbaikan</span>` : x.ke ? '<span class="badge pri">cek ulang</span>' : '<span class="badge">belum dicek</span>'}</div>
  </div>`;
}

function calendarHtml() {
  const ym = UI.calMonth;
  const M = buildMatrix(ym);
  const target = Number(Store.settings.target) || 14;
  const [Y, Mo] = ym.split('-').map(Number);
  const lead = (new Date(Y, Mo - 1, 1).getDay() + 6) % 7;
  const t = today();
  const dl = {};
  Store.all('todo').filter(x => !x.selesai && x.deadline && x.deadline.startsWith(ym)).forEach(x => { dl[x.deadline] = (dl[x.deadline] || 0) + 1; });
  const wd = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const cells = M.days.map((d, i) => {
    const p = M.dayTotals[i];
    const lvl = p <= 0 ? 0 : p >= target ? 3 : p >= target / 2 ? 2 : 1;
    const cls = [lvl ? 'l' + lvl : '', d.weekend || d.status === 'libur' ? 'we' : '', d.ds === t ? 'today' : '', d.status && !p ? 'stc' : '', d.libur ? (d.libur.jenis === 'cb' ? 'hcb' : 'hol') : ''].join(' ');
    const lab = `${d.d} ${BULAN[Mo - 1]}: ${fmtNum(p)} poin${dl[d.ds] ? `, ${dl[d.ds]} deadline` : ''}${d.libur ? ', ' + d.libur.nama : d.status ? ', ' + STATUS_HARI[d.status].label : ''}`;
    return `<button class="${cls}" data-day="${d.ds}" aria-label="${esc(lab)}" title="${esc(lab)}">${d.d}${d.status && !p ? `<em>${STATUS_HARI[d.status].excel}</em>` : p ? `<em>${fmtNum(p)}</em>` : ''}${dl[d.ds] ? `<i class="dot ${d.ds >= t ? 'soon' : ''}"></i>` : ''}</button>`;
  });
  return `<div class="card">
    <div class="cal-head">
      <button class="icon-btn" data-cal="-1" aria-label="Bulan sebelumnya">${ICON.left}</button>
      <div style="text-align:center"><div class="h2">${fmtBulan(ym)}</div><div class="tiny muted">${fmtNum(M.total)} poin bulan ini</div></div>
      <button class="icon-btn" data-cal="1" aria-label="Bulan berikutnya">${ICON.right}</button>
    </div>
    <div class="cal">${wd.map((w, i) => `<div class="wd ${i > 4 ? 'we' : ''}">${w}</div>`).join('')}${'<span></span>'.repeat(lead)}${cells.join('')}</div>
    <div class="legend"><span><i style="background:var(--orange-2)"></i>ada catatan</span><span><i style="background:#f9c49e"></i>≥ ½ target</span><span><i style="background:var(--green)"></i>target tercapai</span><span><i style="background:var(--orange);border-radius:50%"></i>deadline</span><span><i class="lg-hol"></i>libur nasional</span><span><i class="lg-hcb"></i>cuti bersama</span></div>
    ${(() => { const hs = M.days.filter(d => d.libur); return hs.length ? `<div class="hol-list">${hs.map(d => `<div><b>${d.d}</b> <span class="${d.libur.jenis === 'cb' ? 'hcb-t' : 'hol-t'}">${esc(d.libur.nama)}</span></div>`).join('')}</div>` : ''; })()}
    ${ym !== thisMonth() ? '<button class="btn sm" data-cal="0" style="margin-top:10px">Kembali ke bulan ini</button>' : ''}
  </div>`;
}

function daySheet(ds) {
  const rk = rekapHari(ds);
  const st = statusHari(ds);
  const target = Number(Store.settings.target) || 14;
  const todos = Store.all('todo').filter(x => x.deadline === ds).sort(sortTodo);
  openModal(`
    ${sheetHead(fmtTgl(ds), st ? STATUS_HARI[st].label : '')}
    ${liburInfo(ds) ? `<div class="hol-banner ${liburInfo(ds).jenis}">${liburInfo(ds).jenis === 'cb' ? '🏖️ Cuti bersama' : '🇮🇩 Libur nasional'}: <b>${esc(liburInfo(ds).nama)}</b></div>` : ''}
    <div class="row" style="align-items:baseline;gap:6px"><span class="big-num">${fmtNum(rk.poin)}</span><span class="muted">/ ${target} poin · ${rk.logs.length} kegiatan · ${fmtMenit(rk.menit)}</span></div>
    <div class="progress ${rk.poin >= target ? 'over' : ''}" style="margin:8px 0 4px"><span style="width:${Math.min(100, rk.poin / target * 100)}%"></span></div>
    <div class="section-title">Kegiatan</div>
    <div class="card flush list">${rk.logs.length ? rk.logs.map(l => `<div class="item" data-log="${l.id}"><div class="time">${l.mulai || '—'}</div><div class="grow"><div class="t clamp2">${esc(l.uraian || katShort(katById(l.kategoriId)))}</div><div class="tiny muted">${fmtMenit(l.durasi)} · ${fmtNum(rawPoin(l.durasi, katById(l.kategoriId)))} poin</div></div></div>`).join('')
      : emptyState('mug', 'Belum ada catatan', 'Hari ini masih kosong.')}</div>
    <div class="section-title">Deadline</div>
    <div class="card flush" id="dsTodo">${todos.length ? todos.map(todoItem).join('') : '<div class="empty">Tidak ada deadline di tanggal ini</div>'}</div>
    <div class="sheet-foot">
      <button class="btn" id="dsTodoAdd">${ICON.plus} To-do</button>
      <button class="btn" id="dsLog">Buka log</button>
      <span class="grow"></span>
      <button class="btn pri" id="dsAdd">${ICON.plus} Catat kegiatan</button>
    </div>`, root => {
    $('#dsAdd', root).onclick = () => { closeModal(); formLog(null, ds); };
    $('#dsLog', root).onclick = () => { closeModal(); UI.logDate = ds; UI.logTab = 'daftar'; location.hash = '#log'; render(); };
    $('#dsTodoAdd', root).onclick = () => { closeModal(); formTodo(null, ds); };
    $$('[data-log]', root).forEach(el => el.onclick = () => { closeModal(); formLog(Store.get('log', el.dataset.log)); });
    bindTodoList(root, () => daySheet(ds));
  });
}

function viewBeranda(v) {
  const t = today();
  const h = new Date().getHours();
  const salam = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  const nama = (Store.settings.nama || '').split(' ')[0];
  const todos = Store.all('todo').filter(x => !x.selesai);
  const telat = todos.filter(x => x.deadline && x.deadline < t).length;
  const fokus = todos.filter(x => x.deadline && x.deadline <= addDays(t, 3)).sort(sortTodo);
  const lapB = laporBerjalan();
  const lapFokus = lapB.filter(x => x.state !== 'soon' && x.j.batas <= addDays(t, 3));
  const dlItems = [...fokus.map(x => ({ d: x.deadline, h: notifTodo(x) })), ...lapFokus.map(x => ({ d: x.j.batas, h: laporCard(x) }))]
    .sort((a, b) => a.d.localeCompare(b.d));
  const temuanOpen = Store.all('temuan').filter(x => x.status !== 'closed');
  const cekAktif = Store.all('cek').filter(c => c.status !== 'fix')
    .map(c => ({ c, open: temuanOpen.filter(x => x.cekId === c.id).length, ke: Store.all('putaran').filter(p => p.cekId === c.id).length }))
    .sort((a, b) => b.open - a.open || b.c.updatedAt - a.c.updatedAt);

  v.innerHTML = `
    <div class="home-head">
      <div class="date">${fmtTgl(t)}</div>
      <div class="h1">${salam}${nama ? `, ${esc(nama)}!` : '!'}</div>
    </div>
    ${!Sync.configured() ? `<a class="notif" href="#pengaturan" style="margin-top:14px;text-decoration:none;color:inherit;background:var(--peach-2)">
      <div class="avatar av-3">!</div><div class="grow"><div class="t">Data baru tersimpan di perangkat ini</div><div class="small muted">Hubungkan ke Google Sheets agar aman & bisa dibuka di HP dan laptop.</div></div><span class="when">${ICON.right}</span></a>` : ''}
    <div class="tiles">
      <a class="tile t-coral" href="#todo"><div><div class="n">${todos.length}</div><div class="l">to-do aktif${telat ? ` · ${telat} telat` : ''}</div></div>${ICON.right}</a>
      <a class="tile t-purple" href="#pelaporan"><div><div class="n">${lapB.length}</div><div class="l">pelaporan belum</div></div>${ICON.right}</a>
      <a class="tile t-teal" href="#cek"><div><div class="n">${cekAktif.length}</div><div class="l">unit belum fix</div></div>${ICON.right}</a>
    </div>
    <button class="btn cta" id="bAddLog">${ICON.plus} Catat kegiatan</button>
    <div class="dash">
      <div>
        <div class="section-title">Kalender kerja</div>
        <div id="calBox">${calendarHtml()}</div>
      </div>
      <div>
        <div class="section-title">Deadline terdekat <a class="small" href="#todo" style="margin-left:auto;font-weight:500">Semua</a></div>
        <div id="homeTodo">${dlItems.length ? dlItems.slice(0, 8).map(x => x.h).join('') : `<div class="card">${emptyState('sun', 'Aman terkendali', 'Tidak ada deadline 3 hari ke depan.')}</div>`}</div>
        <div class="section-title">Cek data berjalan <a class="small" href="#cek" style="margin-left:auto;font-weight:500">Semua</a></div>
        <div>${cekAktif.length ? cekAktif.slice(0, 5).map(notifCek).join('') : `<div class="card">${emptyState('paper', 'Semua data unit fix', 'Tidak ada pengecekan yang berjalan.')}</div>`}</div>
      </div>
    </div>`;
  $('#bAddLog').onclick = () => formLog(null, t);
  const bindCal = () => {
    $$('[data-cal]', v).forEach(b => b.onclick = () => {
      const n = Number(b.dataset.cal);
      if (!n) UI.calMonth = thisMonth();
      else { const [y, m] = UI.calMonth.split('-').map(Number); const nd = new Date(y, m - 1 + n, 1); UI.calMonth = ymd(nd).slice(0, 7); }
      $('#calBox').innerHTML = calendarHtml(); bindCal();
    });
    $$('[data-day]', v).forEach(b => b.onclick = () => daySheet(b.dataset.day));
  };
  bindCal();
  bindTodoList(v);
  bindCekList(v);
  bindLapor(v, thisMonth());
}

// ---------- Foto bukti ----------
async function compressImage(file, max = 1600, q = 0.75) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('File bukan gambar')); i.src = url; });
    const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
function fotoSrc(f) {
  if (f.dataUrl) return f.dataUrl;
  if (f.driveId) return `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.driveId)}&sz=w600`;
  const b = Store.blobs.get(f.id); return b ? b.dataUrl : '';
}
function fotoThumbs(list, removable = false) {
  return (list || []).map(f => `<div class="fthumb" data-fid="${f.id}">
    <button type="button" class="fimg" data-view="${f.id}" aria-label="Lihat foto"><img src="${esc(fotoSrc(f))}" alt="Bukti foto" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'fph',textContent:'📷'}))"></button>
    ${f.driveId ? '' : '<span class="fpend" title="Menunggu upload">⏳</span>'}
    ${removable ? `<button type="button" class="fdel" data-fdel="${f.id}" aria-label="Hapus foto">${ICON.x}</button>` : ''}
  </div>`).join('');
}
function openLightbox(f) {
  let lb = $('#lightbox');
  if (!lb) { lb = document.createElement('div'); lb.id = 'lightbox'; lb.className = 'lightbox'; document.body.appendChild(lb); }
  const big = f.driveId ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.driveId)}&sz=w1600` : fotoSrc(f);
  lb.innerHTML = `<div class="lb-inner"><img src="${esc(big)}" alt="Bukti foto"><div class="row" style="justify-content:center;margin-top:12px">
    ${f.url ? `<a class="btn sm" href="${esc(f.url)}" target="_blank" rel="noopener">Buka di Google Drive ↗</a>` : '<span class="badge warn">Belum terupload</span>'}
    <button class="btn sm" id="lbClose">Tutup</button></div></div>`;
  lb.hidden = false;
  const close = () => { lb.hidden = true; lb.innerHTML = ''; };
  lb.onclick = e => { if (e.target === lb || e.target.id === 'lbClose') close(); };
}
/** Pemilih foto di dalam form. Mengembalikan controller dengan finalize(table, recId, nameBase, folderYm). */
function fotoPicker(root, existing) {
  const st = { list: (existing || []).map(f => ({ ...f })), removed: [] };
  const box = $('.fpick', root);
  const draw = () => {
    $('.fgrid', box).innerHTML = fotoThumbs(st.list, true);
    $('.fcount', box).textContent = st.list.length ? `${st.list.length} foto` : '';
    $$('[data-view]', box).forEach(b => b.onclick = () => openLightbox(st.list.find(f => f.id === b.dataset.view)));
    $$('[data-fdel]', box).forEach(b => b.onclick = () => {
      const i = st.list.findIndex(f => f.id === b.dataset.fdel);
      if (i >= 0) { const [f] = st.list.splice(i, 1); if (f.driveId) st.removed.push(f); }
      draw();
    });
  };
  $('input[type=file]', box).onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    for (const file of files) {
      if (!file.type.startsWith('image/')) { toast('Hanya file gambar'); continue; }
      try { st.list.push({ id: uid(), dataUrl: await compressImage(file), status: 'pending', isNew: true }); draw(); }
      catch (err) { toast('Gagal membaca foto: ' + err.message); }
    }
  };
  draw();
  return {
    /** Siapkan array foto untuk disimpan di record; blob baru disimpan setelah record tersimpan. */
    build(nameBase) {
      let n = 0;
      return st.list.map(f => {
        n++;
        if (!f.isNew) { const { dataUrl, isNew, ...rest } = f; return rest; }
        f.name = `${nameBase}_${n}.jpg`.replace(/\s+/g, '_').replace(/[^\w.\-]/g, '');
        return { id: f.id, name: f.name, status: 'pending', createdAt: Date.now() };
      });
    },
    async commit(table, recId, folderYm) {
      for (const f of st.list.filter(x => x.isNew)) await Store.addBlob({ id: f.id, table, recId, name: f.name, folder: folderYm, dataUrl: f.dataUrl, createdAt: Date.now() });
      for (const f of st.removed) if (navigator.onLine && Sync.configured()) Sync.call({ action: 'trash', fileId: f.driveId }).catch(() => {});
      if (st.list.some(x => x.isNew)) Uploader.run();
    },
  };
}
const FOTO_FIELD = `<div class="field fpick"><span>Bukti foto (opsional) <em class="fcount tiny muted" style="font-style:normal;font-weight:500"></em></span>
  <div class="fgrid"></div>
  <label class="btn sm" style="margin-top:8px;cursor:pointer">📷 Tambah foto<input type="file" accept="image/*" multiple hidden></label>
  <div class="hint">Dari kamera atau galeri. Foto dikecilkan otomatis lalu disimpan ke Google Drive.</div></div>`;
const fotoSlug = s => String(s || '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().slice(0, 40);

// =====================================================================
// LOG HARIAN
// =====================================================================
function viewLog(v) {
  const d = UI.logDate;
  const rk = rekapHari(d);
  const target = Number(Store.settings.target) || 14;
  const st = statusHari(d);
  const dow = parseYmd(d).getDay();
  const tabs = [['daftar', 'Daftar'], ['kategori', 'Poin per kegiatan'], ['eoffice', 'Format E-Office']];

  v.innerHTML = `
    <div class="datenav">
      <button class="btn sm" id="dPrev" aria-label="Hari sebelumnya">${ICON.left}</button>
      <input type="date" class="input" id="dPick" value="${d}">
      <button class="btn sm" id="dNext" aria-label="Hari berikutnya">${ICON.right}</button>
      ${d !== today() ? '<button class="btn sm" id="dToday">Hari ini</button>' : ''}
    </div>
    <div class="row spread wrap" style="margin:12px 2px 0">
      <div><div class="h2">${fmtTgl(d)}</div>${dow === 0 || dow === 6 ? '<span class="badge bad">Akhir pekan</span> ' : ''}${liburInfo(d) ? `<span class="badge ${liburInfo(d).jenis === 'cb' ? 'warn' : 'bad'}">${liburInfo(d).jenis === 'cb' ? 'Cuti bersama' : 'Libur nasional'}: ${esc(liburInfo(d).nama)}</span>` : ''}</div>
      <select class="input" id="dStatus" style="width:auto;min-height:34px;padding:5px 10px">
        ${Object.entries(STATUS_HARI).map(([k, o]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${o.label}</option>`).join('')}
      </select>
    </div>
    <div class="card" style="margin-top:12px">
      <div class="row spread"><div><span class="big-num" style="font-size:24px">${fmtNum(rk.poin)}</span> <span class="muted">/ ${target} poin</span></div><div class="muted small">${rk.logs.length} kegiatan · ${fmtMenit(rk.menit)}</div></div>
      <div class="progress ${rk.poin >= target ? 'over' : ''}" style="margin-top:8px"><span style="width:${Math.min(100, rk.poin / target * 100)}%"></span></div>
    </div>
    <div class="chips" style="margin:14px 0 10px">${tabs.map(([k, l]) => `<button class="chip ${UI.logTab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="logBody"></div>
    <button class="fab" id="fabLog" aria-label="Tambah kegiatan">${ICON.plus}</button>`;

  const go = nd => { UI.logDate = nd; render(); };
  $('#dPrev').onclick = () => go(addDays(d, -1));
  $('#dNext').onclick = () => go(addDays(d, 1));
  $('#dPick').onchange = e => e.target.value && go(e.target.value);
  if ($('#dToday')) $('#dToday').onclick = () => go(today());
  $('#dStatus').onchange = async e => {
    const val = e.target.value;
    const prev = Store.data.hari.get(d);
    await Store.put('hari', { ...(prev || {}), id: d, status: val, deleted: 0 });
    toast('Status hari disimpan'); render();
  };
  $$('[data-tab]').forEach(b => b.onclick = () => { UI.logTab = b.dataset.tab; render(); });
  $('#fabLog').onclick = () => formLog(null, d);

  const body = $('#logBody');
  if (UI.logTab === 'daftar') {
    body.innerHTML = rk.logs.length ? `<div class="card flush list">${rk.logs.map(l => {
      const k = katById(l.kategoriId); const ra = raById(l.raId);
      return `<div class="item" data-id="${l.id}">
        <div class="time">${l.mulai ? esc(l.mulai) : '—'}<br><span class="tiny">${l.selesai ? esc(l.selesai) : ''}</span></div>
        <div class="grow">
          <div class="t clamp2">${esc(l.uraian || katShort(k))}</div>
          <div class="small muted clamp2">${k ? k.no + '. ' : ''}${esc(katShort(k))}</div>
          <div class="row wrap" style="gap:6px;margin-top:5px">
            <span class="badge pri">${fmtMenit(l.durasi)} · ${fmtNum(rawPoin(l.durasi, k))} poin</span>
            ${l.unit ? `<span class="badge">${esc(l.unit)}</span>` : ''}
            ${l.foto && l.foto.length ? `<span class="badge">📷 ${l.foto.length}</span>` : ''}
            ${ra ? '' : '<span class="badge warn">Rencana aksi belum dipilih</span>'}
          </div>
        </div></div>`;
    }).join('')}</div>` : `<div class="card">${emptyState('mug', 'Belum ada catatan', 'Catat kegiatan pertamamu di tanggal ini.', `<br><button class="btn pri" style="margin-top:12px" id="bEmptyAdd">${ICON.plus} Catat kegiatan</button>`)}</div>`;
    $$('.item[data-id]', body).forEach(it => it.onclick = () => formLog(Store.get('log', it.dataset.id)));
    if ($('#bEmptyAdd')) $('#bEmptyAdd').onclick = () => formLog(null, d);
  } else if (UI.logTab === 'kategori') {
    body.innerHTML = rk.rows.length ? `<div class="tbl-wrap"><table class="tbl simple"><thead><tr><th>No</th><th>Kegiatan</th><th class="num">Menit</th><th class="num">Poin</th></tr></thead><tbody>
      ${rk.rows.map(r => `<tr><td>${r.k ? r.k.no : '?'}</td><td>${esc(r.k ? r.k.nama : '(dihapus)')}</td><td class="num">${r.menit}</td><td class="num b">${fmtNum(r.poin)}</td></tr>`).join('')}
      </tbody><tfoot><tr><td></td><td>Jumlah capaian poin harian</td><td class="num">${rk.menit}</td><td class="num">${fmtNum(rk.poin)}</td></tr></tfoot></table></div>
      <div class="hint">Menit per kegiatan dijumlahkan dulu, lalu dikonversi ke poin (pembulatan: ${({ half: '0,5 terdekat', halfDown: '0,5 ke bawah', none: 'tanpa pembulatan' })[Store.settings.pembulatan]}).</div>`
      : '<div class="card empty">Belum ada kegiatan.</div>';
  } else {
    const eo = eofficeHari(d);
    const allTxt = eo.items.filter(x => x.teks).map(x => `${x.ra.nama}\n${x.teks}`).join('\n\n');
    body.innerHTML = `
      <div class="row spread" style="margin-bottom:8px"><div class="small muted">Rincian kegiatan dikelompokkan per rencana aksi, siap disalin ke E-Office.</div>
      ${allTxt ? `<button class="btn sm" id="bCopyAll">${ICON.copy} Salin semua</button>` : ''}</div>
      ${eo.tanpa.length ? `<div class="card" style="background:var(--warn-2);border-color:#f1d3a8;margin-bottom:10px"><div class="small"><b>${eo.tanpa.length} kegiatan</b> belum punya rencana aksi, jadi belum masuk ke daftar ini.</div></div>` : ''}
      <div class="card flush">${eo.items.map((x, i) => `
        <div class="eo-row ${x.teks ? '' : 'empty-ra'}">
          <div><div class="eo-ra">${x.ra.no}. ${esc(x.ra.nama)}</div>${x.teks ? `<div class="eo-txt">${esc(x.teks)}</div><div class="tiny muted" style="margin-top:3px">${fmtMenit(x.menit)}</div>` : ''}</div>
          ${x.teks ? `<button class="btn sm ghost" data-copy="${i}" aria-label="Salin">${ICON.copy}</button>` : '<span></span>'}
        </div>`).join('')}</div>`;
    $$('[data-copy]', body).forEach(b => b.onclick = () => copyText(eo.items[b.dataset.copy].teks));
    if ($('#bCopyAll')) $('#bCopyAll').onclick = () => copyText(allTxt);
  }
}

// Jam mulai/selesai opsional; durasi yang dipakai untuk poin.
function bindJamDurasi(root, f, after = () => {}) {
  const fromTimes = () => {
    const a = toMin(f.mulai.value), b = toMin(f.selesai.value);
    if (a !== null && b !== null && b > a) f.durasi.value = b - a;
    after();
  };
  f.mulai.onchange = () => {
    const a = toMin(f.mulai.value), d = Math.round(Number(f.durasi.value));
    if (a !== null && !f.selesai.value && d > 0) f.selesai.value = fromMin(a + d);
    fromTimes();
  };
  f.selesai.onchange = fromTimes;
  f.durasi.oninput = () => {
    const a = toMin(f.mulai.value), d = Math.round(Number(f.durasi.value));
    if (a !== null && d > 0) f.selesai.value = fromMin(a + d);
    after();
  };
  const btn = $('[data-nojam]', root);
  if (btn) btn.onclick = () => { f.mulai.value = ''; f.selesai.value = ''; f.durasi.focus(); after(); };
}
const JAM_HINT = '<div class="hint">Jam boleh dikosongkan, cukup isi durasi. Mengubah durasi otomatis menggeser jam selesai. <button type="button" class="btn sm ghost" data-nojam style="padding:2px 6px;min-height:0">Kosongkan jam</button></div>';

function defaultMulai(date) {
  const ls = logsOn(date).filter(l => l.selesai);
  if (ls.length) return ls.map(l => l.selesai).sort().pop();
  return Store.settings.jamMasuk || '07:30';
}

function formLog(rec, presetDate) {
  const isNew = !rec;
  const date = rec ? rec.tanggal : (presetDate || today());
  let r;
  if (rec) r = { ...rec };
  else {
    const mulai = defaultMulai(date);
    const now = nowHM();
    const selesai = date === today() && toMin(now) > toMin(mulai) ? now : fromMin(toMin(mulai) + 30);
    r = { tanggal: date, mulai, selesai, durasi: toMin(selesai) - toMin(mulai), kategoriId: '', raId: '', unit: '', uraian: '' };
  }
  const units = unitList();
  openModal(`
    ${sheetHead(isNew ? 'Catat kegiatan' : 'Ubah kegiatan', fmtTgl(date))}
    <form id="fLog" autocomplete="off">
      <div class="grid3">
        <label class="field"><span>Tanggal</span><input type="date" class="input" name="tanggal" value="${esc(r.tanggal)}" required></label>
        <label class="field"><span>Mulai</span><input type="time" class="input" name="mulai" value="${esc(r.mulai || '')}"></label>
        <label class="field"><span>Selesai</span><input type="time" class="input" name="selesai" value="${esc(r.selesai || '')}"></label>
      </div>
      <label class="field"><span>Durasi (menit)</span><input type="number" class="input" name="durasi" min="1" step="1" value="${esc(r.durasi || '')}" required>
        ${JAM_HINT}<div class="hint b" id="poinInfo"></div></label>
      <label class="field"><span>Kegiatan utama (untuk poin)</span><select class="input" name="kategoriId" required>${katOptions(r.kategoriId)}</select></label>
      <label class="field"><span>Rencana aksi (E-Office)</span><select class="input" name="raId">${raOptions(r.raId)}</select>
        <div class="hint">Otomatis terisi sesuai kegiatan utama, boleh diganti.</div></label>
      <label class="field"><span id="lblUnit">Unit (opsional)</span><input class="input" name="unit" list="dlUnit" value="${esc(r.unit || '')}" placeholder="mis. Instalasi Rawat Inap">
        <datalist id="dlUnit">${units.map(u => `<option value="${esc(u)}">`).join('')}</datalist></label>
      <label class="field"><span id="lblUraian">Rincian kegiatan harian</span><textarea class="input" name="uraian" rows="3" placeholder="Tulis seperti yang akan diisi di E-Office">${esc(r.uraian || '')}</textarea>
        <div class="sug" id="sug"></div></label>
      <label class="field" id="rapatBox" hidden><span>Notulen / hasil rapat (opsional)</span><textarea class="input" name="notulen" rows="4" placeholder="Poin penting, keputusan, tindak lanjut…">${esc(r.notulen || '')}</textarea>
        <div class="hint">Masuk ke daftar rapat di menu Laporan.</div></label>
      ${FOTO_FIELD}
      <div class="sheet-foot">
        ${isNew ? '' : `<button type="button" class="btn bad" id="bDel">Hapus</button><button type="button" class="btn" id="bDup">Duplikat</button>`}
        <span class="grow"></span>
        <button type="button" class="btn" data-close>Batal</button>
        <button class="btn pri" type="submit">Simpan</button>
      </div>
    </form>`, root => {
    const f = $('#fLog', root);
    const fp = fotoPicker(root, r.foto);
    const upd = () => {
      const k = katById(f.kategoriId.value);
      const m = Number(f.durasi.value) || 0;
      $('#poinInfo', root).textContent = k ? `Standar: ${k.menit} menit = ${fmtNum(k.poin)} poin → durasi ini ≈ ${fmtNum(rawPoin(m, k))} poin` : '';
    };
    const rapatUi = () => {
      const isR = rapatKatIds().includes(f.kategoriId.value);
      $('#rapatBox', root).hidden = !isR;
      $('#lblUnit', root).textContent = isR ? 'Tempat / penyelenggara rapat (opsional)' : 'Unit (opsional)';
      $('#lblUraian', root).textContent = isR ? 'Topik / agenda rapat' : 'Rincian kegiatan harian';
      f.unit.placeholder = isR ? 'mis. Ruang Rapat Komite Mutu' : 'mis. Instalasi Rawat Inap';
    };
    const sug = () => {
      const kid = f.kategoriId.value;
      const seen = new Set();
      const list = Store.all('log').filter(l => l.kategoriId === kid && l.uraian && l.id !== r.id)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .filter(l => !seen.has(l.uraian) && seen.add(l.uraian)).slice(0, 6);
      $('#sug', root).innerHTML = list.length ? `<span class="tiny muted" style="width:100%">Pernah ditulis:</span>` + list.map((l, i) => `<button type="button" data-i="${i}">${esc(l.uraian.length > 80 ? l.uraian.slice(0, 78) + '…' : l.uraian)}</button>`).join('') : '';
      $$('#sug button', root).forEach(b => b.onclick = () => { f.uraian.value = list[b.dataset.i].uraian; if (!f.unit.value && list[b.dataset.i].unit) f.unit.value = list[b.dataset.i].unit; });
    };
    bindJamDurasi(root, f, upd);
    f.kategoriId.onchange = () => {
      const k = katById(f.kategoriId.value);
      if (k && k.ra) f.raId.value = k.ra;
      upd(); sug(); rapatUi();
    };
    upd(); sug(); rapatUi();
    f.onsubmit = async e => {
      e.preventDefault();
      const dur = Math.round(Number(f.durasi.value));
      if (!f.kategoriId.value) return toast('Pilih kegiatan utama dulu');
      if (!(dur > 0)) return toast('Durasi harus lebih dari 0 menit');
      const out = {
        ...r, tanggal: f.tanggal.value, mulai: f.mulai.value, selesai: f.selesai.value, durasi: dur,
        kategoriId: f.kategoriId.value, raId: f.raId.value, unit: f.unit.value.trim(), uraian: f.uraian.value.trim(),
        notulen: rapatKatIds().includes(f.kategoriId.value) ? f.notulen.value.trim() : (r.notulen || ''),
      };
      if (!out.id) out.id = uid();
      const kk = katById(out.kategoriId);
      out.foto = fp.build(`${out.tanggal}_Log_${fotoSlug(out.uraian || (kk && kk.nama))}`);
      if (!out.foto.length) delete out.foto;
      await Store.put('log', out);
      await fp.commit('log', out.id, out.tanggal.slice(0, 7));
      closeModal(); toast('Kegiatan tersimpan');
      if (route() === 'log') UI.logDate = out.tanggal;
      render();
    };
    if (!isNew) {
      $('#bDel', root).onclick = async () => { if (!confirm('Hapus kegiatan ini?')) return; await Store.del('log', r.id); closeModal(); toast('Dihapus'); render(); };
      $('#bDup', root).onclick = () => {
        const { id, createdAt, updatedAt, _dirty, ...rest } = r;
        const mulai = defaultMulai(r.tanggal);
        closeModal();
        formLog(null, r.tanggal);
        const f2 = $('#fLog');
        f2.kategoriId.value = rest.kategoriId; f2.raId.value = rest.raId; f2.unit.value = rest.unit || ''; f2.uraian.value = rest.uraian || '';
        f2.mulai.value = mulai; f2.selesai.value = fromMin(toMin(mulai) + Number(rest.durasi || 30)); f2.durasi.value = rest.durasi;
        f2.kategoriId.dispatchEvent(new Event('change')); f2.raId.value = rest.raId;
      };
    }
  });
}

// =====================================================================
// PENGECEKAN DATA
// =====================================================================
function cekInfo(c) {
  const put = Store.all('putaran').filter(p => p.cekId === c.id).sort((a, b) => a.ke - b.ke);
  const tem = Store.all('temuan').filter(t => t.cekId === c.id);
  return { put, tem, open: tem.filter(t => t.status !== 'closed'), last: put[put.length - 1] };
}
function cekItem(x) {
  const c = x.c || x;
  const info = cekInfo(c);
  const st = c.status === 'fix' ? '<span class="badge ok">FIX</span>'
    : info.open.length ? `<span class="badge warn">${info.open.length} perlu perbaikan</span>`
      : info.put.length ? '<span class="badge pri">Menunggu konfirmasi</span>' : '<span class="badge">Belum dicek</span>';
  return `<div class="item" data-cek="${c.id}">
    <div class="avatar av-${hashIdx(c.unit, 4)}">${esc(initials(c.unit))}</div>
    <div class="grow">
      <div class="row spread"><div class="t">${esc(c.unit)}</div>${st}</div>
      <div class="small muted">${c.periode ? fmtBulan(c.periode) : ''}${c.indikator ? ' · ' + esc(c.indikator) : ''}</div>
      <div class="tiny muted" style="margin-top:3px">${info.put.length ? `${info.put.length}× pengecekan · terakhir ${fmtTglPendek(info.last.tanggal)}` : 'Belum ada putaran pengecekan'}</div>
    </div></div>`;
}
function bindCekList(root) { $$('[data-cek]', root).forEach(el => el.onclick = () => cekDetail(el.dataset.cek)); }

function viewCekProses(v) {
  const all = Store.all('cek').filter(c => !c.backfill);
  const q = UI.cekCari.toLowerCase();
  const list = all.filter(c => UI.cekFilter === 'semua' || (UI.cekFilter === 'fix' ? c.status === 'fix' : c.status !== 'fix'))
    .filter(c => !q || [c.unit, c.indikator, c.periode && fmtBulan(c.periode)].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (b.periode || '').localeCompare(a.periode || '') || b.updatedAt - a.updatedAt);
  const groups = {};
  list.forEach(c => { (groups[c.periode || '-'] = groups[c.periode || '-'] || []).push(c); });
  const nProses = all.filter(c => c.status !== 'fix').length;

  v.innerHTML = `
    <div class="row" style="gap:8px;margin-top:12px">
      <input class="input grow" id="cari" placeholder="Cari unit / indikator…" value="${esc(UI.cekCari)}">
    </div>
    <div class="chips" style="margin:10px 0">
      ${[['proses', `Berjalan (${nProses})`], ['fix', 'Fix'], ['semua', 'Semua']].map(([k, l]) => `<button class="chip ${UI.cekFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}
    </div>
    ${list.length ? Object.entries(groups).map(([p, arr]) => `
      <div class="section-title">${p === '-' ? 'Tanpa periode' : 'Data ' + fmtBulan(p)} · ${arr.filter(c => c.status === 'fix').length}/${arr.length} fix</div>
      <div class="card flush list">${arr.map(cekItem).join('')}</div>`).join('')
      : `<div class="card">${all.length ? emptyState('paper', 'Tidak ada yang cocok') : emptyState('paper', 'Belum ada pengecekan', 'Tambahkan unit yang datanya sedang kamu cek.')}</div>`}
    <button class="fab" id="fabCek" aria-label="Pengecekan baru">${ICON.plus}</button>`;
  $('#cari').oninput = e => { UI.cekCari = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#cari'); el.focus(); el.setSelectionRange(pos, pos); };
  $$('[data-f]').forEach(b => b.onclick = () => { UI.cekFilter = b.dataset.f; render(); });
  $('#fabCek').onclick = () => formCek(null);
  bindCekList(v);
}

function formCek(rec, preset = {}) {
  const isNew = !rec;
  const r = rec ? { ...rec } : { unit: preset.unit || '', periode: preset.periode || prevMonth(), indikator: '', catatan: '', status: 'proses' };
  const units = [...new Set([...unitCekList(), ...unitList()])];
  openModal(`
    ${sheetHead(isNew ? 'Pengecekan data baru' : 'Ubah pengecekan')}
    <form id="fCek" autocomplete="off">
      <label class="field"><span>Unit</span><input class="input" name="unit" list="dlUnit2" value="${esc(r.unit)}" required placeholder="mis. ICU">
        <datalist id="dlUnit2">${units.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
        <div class="hint" id="uMatch"></div></label>
      <div class="grid2">
        <label class="field"><span>Periode data</span><input type="month" class="input" name="periode" value="${esc(r.periode)}" required></label>
        <label class="field"><span>Indikator / jenis data (opsional)</span><input class="input" name="indikator" value="${esc(r.indikator || '')}" placeholder="mis. INM"></label>
      </div>
      <label class="field"><span>Catatan (opsional)</span><textarea class="input" name="catatan" rows="2">${esc(r.catatan || '')}</textarea></label>
      ${isNew ? `<label class="check"><input type="checkbox" name="lanjut" checked><span>Langsung catat pengecekan pertama</span></label>` : ''}
      <div class="sheet-foot">
        ${isNew ? '' : '<button type="button" class="btn bad" id="bDel">Hapus</button>'}
        <span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Simpan</button>
      </div>
    </form>`, root => {
    const f = $('#fCek', root);
    const um = () => {
      const v = f.unit.value.trim(); const hit = unitCekList().find(u => normUnit(u) === normUnit(v));
      $('#uMatch', root).innerHTML = !v ? '' : hit ? `✓ Masuk ke Fix Unit sebagai <b>${esc(hit)}</b>` : '<span style="color:var(--bad)">⚠ Tidak ada di daftar Fix Unit. Pilih dari daftar atau tambahkan di Kelola unit.</span>';
    };
    f.unit.oninput = um; um();
    f.onsubmit = async e => {
      e.preventDefault();
      const out = await Store.put('cek', { ...r, unit: f.unit.value.trim(), periode: f.periode.value, indikator: f.indikator.value.trim(), catatan: f.catatan.value.trim() });
      const lanjut = isNew && f.lanjut.checked;
      closeModal(); render();
      if (lanjut) formPutaran(out.id); else cekDetail(out.id);
    };
    if (!isNew) $('#bDel', root).onclick = async () => {
      if (!confirm('Hapus pengecekan ini beserta riwayat & temuannya? (Log harian yang sudah tercatat tidak ikut terhapus)')) return;
      const info = cekInfo(r);
      for (const p of info.put) await Store.del('putaran', p.id);
      for (const t of info.tem) await Store.del('temuan', t.id);
      await Store.del('cek', r.id);
      closeModal(); toast('Dihapus'); render();
    };
  });
}

/** Tabel temuan dikelompokkan per pengecekan (putaran ditemukan). */
function temuanTable(list, info, { check = false, done = false, copy = false } = {}) {
  const groups = {};
  list.forEach(t => { (groups[t.putaranDitemukan] = groups[t.putaranDitemukan] || []).push(t); });
  return Object.keys(groups).map(Number).sort((a, b) => a - b).map(ke => {
    const p = info.put.find(x => x.ke === ke);
    const rows = groups[ke];
    return `<div class="tgroup">
      <div class="tg-head"><b>Pengecekan ${ke}</b><span>${p ? fmtTgl(p.tanggal) + ' · ' : ''}${rows.length} sheet</span>${copy ? `<button type="button" class="btn sm" data-copyg="${ke}">${ICON.copy} Salin</button>` : ''}</div>
      <table class="ttbl">
        <thead><tr>${check ? '<th class="c-ck">OK</th>' : ''}<th class="c-no">No</th><th class="c-sh">Nama sheet</th><th>Masalah / yang perlu diperbaiki</th>${done ? '<th class="c-dn">Diperbaiki</th>' : ''}${check ? '<th class="c-ac"></th>' : ''}</tr></thead>
        <tbody>${rows.map((t, i) => `<tr${check ? ` class="ckrow"` : ''}>
          ${check ? `<td class="c-ck"><input type="checkbox" data-fixed="${t.id}" aria-label="${esc(t.sheet || 'sheet')} sudah diperbaiki"></td>` : ''}
          <td class="c-no">${i + 1}</td>
          <td class="c-sh">${esc(t.sheet || '(tanpa nama)')}</td>
          <td>${esc(t.masalah || '—')}</td>
          ${done ? `<td class="c-dn">Pengecekan ${t.putaranSelesai}</td>` : ''}
          ${check ? `<td class="c-ac"><button type="button" class="btn sm ghost" data-other="${t.id}" title="Masalah lama sudah OK, tapi ada masalah baru di sheet ini">↻ Masalah lain</button></td>` : ''}
        </tr>`).join('')}</tbody>
      </table></div>`;
  }).join('');
}

/** Teks daftar perbaikan untuk dikirim lewat chat (format WhatsApp). */
function temuanTeks(c, info, list) {
  const groups = {};
  list.forEach(t => { (groups[t.putaranDitemukan] = groups[t.putaranDitemukan] || []).push(t); });
  const parts = Object.keys(groups).map(Number).sort((a, b) => a - b).map(ke => {
    const p = info.put.find(x => x.ke === ke);
    return `*Pengecekan ${ke}*${p ? ` (${fmtTgl(p.tanggal)})` : ''}\n` +
      groups[ke].map((t, i) => `${i + 1}. ${t.sheet || '(tanpa nama)'}${t.masalah ? ': ' + t.masalah : ''}`).join('\n');
  });
  return `*${c.unit}${c.periode ? ' — Data ' + fmtBulan(c.periode) : ''}${c.indikator ? ' (' + c.indikator + ')' : ''}*\nSheet yang perlu diperbaiki:\n\n${parts.join('\n\n')}\n\nMohon dibantu perbaikannya. Terima kasih.`;
}

/** Ubah pengecekan yang sudah tersimpan: tanggal, jam/durasi, catatan, dan temuan yang ditemukan di pengecekan itu. */
function formEditPutaran(putId) {
  const p = Store.get('putaran', putId);
  if (!p) return;
  const c = Store.get('cek', p.cekId);
  const lg = p.logId ? Store.get('log', p.logId) : null;
  const found = Store.all('temuan').filter(t => t.cekId === p.cekId && t.putaranDitemukan === p.ke);
  const k08 = katById('k08') ? 'k08' : '';
  openModal(`
    ${sheetHead(`Ubah pengecekan ${p.ke}`, `${c.unit} · data ${c.periode ? fmtBulan(c.periode) : ''}`)}
    <form id="fEp" autocomplete="off">
      <div class="cols2"><div>
      <div class="grid3">
        <label class="field"><span>Tanggal</span><input type="date" class="input" name="tanggal" value="${esc(p.tanggal)}" required></label>
        <label class="field"><span>Mulai</span><input type="time" class="input" name="mulai" value="${esc(lg ? lg.mulai || '' : '')}"></label>
        <label class="field"><span>Selesai</span><input type="time" class="input" name="selesai" value="${esc(lg ? lg.selesai || '' : '')}"></label>
      </div>
      <label class="field"><span>Durasi (menit)</span><input type="number" class="input" name="durasi" min="1" value="${esc(p.durasi || '')}">${JAM_HINT}</label>
      <label class="field"><span>Catatan (opsional)</span><input class="input" name="catatan" value="${esc(p.catatan || '')}"></label>
      ${found.length ? `<div class="section-title">Temuan di pengecekan ${p.ke}</div>
      <div class="trow thead"><span>No</span><span>Nama sheet</span><span>Masalah / yang perlu diperbaiki</span><span></span></div>
      ${found.map((t, i) => `<div class="trow" data-tid="${t.id}"><span class="tno">${i + 1}</span><input class="input" data-k="sheet" value="${esc(t.sheet || '')}"><input class="input" data-k="masalah" value="${esc(t.masalah || '')}"><span></span></div>`).join('')}
      <div class="hint">Untuk menambah atau menghapus temuan, hapus pengecekan terakhir lalu catat ulang.</div>` : ''}
      </div><div>
      <div class="card">
        ${lg ? `<div class="b">Tercatat di Log Harian</div>
          <div class="small muted" style="margin:4px 0 10px">Tanggal, jam & durasi log ikut diperbarui.</div>
          <label class="field" style="margin-bottom:0"><span>Rincian kegiatan di log</span><textarea class="input" name="uraian" rows="4">${esc(lg.uraian || '')}</textarea></label>`
          : `<label class="check" style="padding-top:0"><input type="checkbox" name="toLog"><span><b>Catat ke Log Harian</b><br><span class="small muted">Pengecekan ini belum tercatat di log.</span></span></label>
          <div id="epLog" style="display:none">
            <label class="field"><span>Kegiatan utama</span><select class="input" name="kategoriId">${katOptions(k08)}</select></label>
            <label class="field" style="margin-bottom:0"><span>Rincian kegiatan</span><textarea class="input" name="uraian" rows="3">${esc(`Melakukan pengecekan${p.ke > 1 ? ' perbaikan' : ''} data unit ${c.unit} periode ${c.periode ? fmtBulan(c.periode) : ''}${p.ke > 1 ? ` (pengecekan ke-${p.ke})` : ''}`)}</textarea></label>
          </div>`}
      </div>
      </div></div>
      <div class="sheet-foot"><span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Simpan perubahan</button></div>
    </form>`, root => {
    const f = $('#fEp', root);
    bindJamDurasi(root, f);
    if (f.toLog) f.toLog.onchange = () => { $('#epLog', root).style.display = f.toLog.checked ? '' : 'none'; };
    f.onsubmit = async e => {
      e.preventDefault();
      const dur = Math.round(Number(f.durasi.value) || 0);
      if ((lg || (f.toLog && f.toLog.checked)) && !(dur > 0)) return toast('Isi durasi lebih dari 0 menit');
      let logId = p.logId || '';
      if (lg) {
        await Store.put('log', { ...lg, tanggal: f.tanggal.value, mulai: f.mulai.value, selesai: f.selesai.value, durasi: dur, uraian: f.uraian.value.trim() });
      } else if (f.toLog && f.toLog.checked) {
        if (!f.kategoriId.value) return toast('Pilih kegiatan utama');
        const k = katById(f.kategoriId.value);
        const n = await Store.put('log', { tanggal: f.tanggal.value, mulai: f.mulai.value, selesai: f.selesai.value, durasi: dur, kategoriId: f.kategoriId.value, raId: (k && k.ra) || '', unit: c.unit, uraian: f.uraian.value.trim(), sumber: 'cek', cekId: c.id });
        logId = n.id;
      }
      await Store.put('putaran', { ...p, tanggal: f.tanggal.value, durasi: dur, catatan: f.catatan.value.trim(), logId });
      for (const row of $$('[data-tid]', root)) {
        const t = Store.get('temuan', row.dataset.tid);
        const sheet = $('[data-k=sheet]', row).value.trim(), masalah = $('[data-k=masalah]', row).value.trim();
        if (t && (t.sheet !== sheet || (t.masalah || '') !== masalah)) await Store.put('temuan', { ...t, sheet, masalah });
      }
      if (c.status === 'fix' && c.fixAt && p.ke === Store.all('putaran').filter(x => x.cekId === c.id).length) await Store.put('cek', { ...c, fixAt: f.tanggal.value });
      closeModal(); toast('Pengecekan diperbarui'); render(); cekDetail(c.id);
    };
  }, { wide: true });
}

function cekDetail(id) {
  const c = Store.get('cek', id);
  if (!c) return;
  const info = cekInfo(c);
  const closed = info.tem.filter(t => t.status === 'closed');
  openModal(`
    ${sheetHead(c.unit, `Data ${c.periode ? fmtBulan(c.periode) : ''}${c.indikator ? ' · ' + c.indikator : ''}`)}
    <div class="row wrap" style="gap:6px;margin-bottom:12px">
      ${c.status === 'fix' ? `<span class="badge ok">FIX${c.fixAt ? ' · ' + fmtTglPendek(c.fixAt) : ''}</span>` : '<span class="badge warn">Proses</span>'}
      <span class="badge">${info.put.length}× pengecekan</span>
      <span class="badge">${info.open.length} temuan terbuka</span>
      <span class="badge">${closed.length} sudah diperbaiki</span>
    </div>
    ${c.catatan ? `<div class="card small" style="margin-bottom:12px">${esc(c.catatan)}</div>` : ''}
    <div class="row" style="margin-bottom:14px">
      <button class="btn pri grow" id="bPut">${ICON.plus} ${info.put.length ? 'Cek perbaikan (pengecekan ' + (info.put.length + 1) + ')' : 'Catat pengecekan pertama'}</button>
    </div>

    <div class="cols2"><div>
    <div class="section-title">Sheet yang perlu diperbaiki${info.open.length ? `<button class="btn sm" id="bCopyAll" style="margin-left:auto">${ICON.copy} Salin daftar</button>` : ''}</div>
    <div class="card flush">${info.open.length ? temuanTable(info.open, info, { copy: Object.keys(info.open.reduce((a, t) => (a[t.putaranDitemukan] = 1, a), {})).length > 1 })
      : `<div class="empty">${info.put.length ? 'Tidak ada temuan terbuka ✓' : 'Belum ada pengecekan'}</div>`}</div>
    ${closed.length ? `<div class="section-title">Sudah diperbaiki</div><div class="card flush done-tbl">${temuanTable(closed, info, { done: true })}</div>` : ''}
    </div><div>

    ${info.put.length ? `<div class="section-title">Riwayat pengecekan</div>
    <div class="timeline">${info.put.map(p => {
      const found = info.tem.filter(t => t.putaranDitemukan === p.ke);
      const fixed = info.tem.filter(t => t.putaranSelesai === p.ke);
      return `<div class="tl-item ${p.hasil === 'ok' ? 'ok' : ''}">
        <div class="row spread"><div class="b">Pengecekan ${p.ke}</div><div class="row" style="gap:4px"><button class="icon-btn ib" data-editput="${p.id}" title="Ubah pengecekan ${p.ke}" aria-label="Ubah pengecekan ${p.ke}">${ICON.edit}</button><button class="icon-btn ib bad" data-delput="${p.id}" title="Hapus pengecekan ${p.ke}" aria-label="Hapus pengecekan ${p.ke}">${ICON.trash}</button></div></div>
        <div class="small muted">${fmtTgl(p.tanggal)}${p.durasi ? ' · ' + fmtMenit(p.durasi) : ''}</div>
        <div class="small" style="margin-top:4px">${p.hasil === 'ok' ? '✅ Data OK' : '🔧 Perlu perbaikan'}${fixed.length ? ` · ${fixed.length} perbaikan diterima` : ''}${found.length ? ` · ${found.length} temuan baru` : ''}</div>
        ${found.length ? `<div class="tiny muted">Temuan: ${found.map(t => esc(t.sheet)).join(', ')}</div>` : ''}
        ${p.catatan ? `<div class="tiny muted">${esc(p.catatan)}</div>` : ''}
      </div>`;
    }).join('')}</div>` : ''}
    </div></div>

    <div class="sheet-foot">
      <button class="btn" id="bEdit">Ubah</button>
      ${c.status === 'fix' ? '<button class="btn" id="bReopen">Buka lagi</button>' : `<button class="btn" id="bFix" ${info.open.length ? 'disabled title="Masih ada temuan terbuka"' : ''}>Tandai FIX</button>`}
      <span class="grow"></span><button class="btn" data-close>Tutup</button>
    </div>`, root => {
    $('#bPut', root).onclick = () => { closeModal(); formPutaran(c.id); };
    $('#bEdit', root).onclick = () => { closeModal(); formCek(c); };
    if ($('#bCopyAll', root)) $('#bCopyAll', root).onclick = () => copyText(temuanTeks(c, info, info.open));
    $$('[data-copyg]', root).forEach(b => b.onclick = () => copyText(temuanTeks(c, info, info.open.filter(t => t.putaranDitemukan === Number(b.dataset.copyg)))));
    if ($('#bFix', root)) $('#bFix', root).onclick = async () => { await Store.put('cek', { ...c, status: 'fix', fixAt: today() }); toast('Data unit ditandai FIX'); render(); cekDetail(c.id); };
    if ($('#bReopen', root)) $('#bReopen', root).onclick = async () => { await Store.put('cek', { ...c, status: 'proses', fixAt: '' }); render(); cekDetail(c.id); };
    $$('[data-editput]', root).forEach(b => b.onclick = () => { closeModal(); formEditPutaran(b.dataset.editput); });
    $$('[data-delput]', root).forEach(b => b.onclick = async () => {
      const p = Store.get('putaran', b.dataset.delput);
      const isLast = p.ke === info.put.length;
      if (!isLast) return toast('Hanya pengecekan terakhir yang bisa dihapus');
      if (!confirm(`Hapus pengecekan ${p.ke}? Temuan baru di pengecekan ini ikut terhapus, perbaikan yang diterima dibuka lagi. Log harian terkait tidak ikut terhapus.`)) return;
      for (const t of info.tem) {
        if (t.putaranDitemukan === p.ke) await Store.del('temuan', t.id);
        else if (t.putaranSelesai === p.ke) await Store.put('temuan', { ...t, status: 'open', putaranSelesai: null });
      }
      await Store.del('putaran', p.id);
      if (c.status === 'fix') await Store.put('cek', { ...c, status: 'proses', fixAt: '' });
      render(); cekDetail(c.id);
    });
  }, { wide: true });
}

function formPutaran(cekId) {
  const c = Store.get('cek', cekId);
  const info = cekInfo(c);
  const ke = info.put.length + 1;
  const d = today();
  const mulai = defaultMulai(d);
  const now = nowHM();
  const selesai = toMin(now) > toMin(mulai) ? now : fromMin(toMin(mulai) + 30);
  const k08 = katById('k08') ? 'k08' : '';
  const raDef = (katById(k08) && katById(k08).ra) || '';
  let uraianManual = false;

  openModal(`
    ${sheetHead(`Pengecekan ${ke}`, `${c.unit} · data ${c.periode ? fmtBulan(c.periode) : ''}`)}
    <form id="fPut" autocomplete="off">
      <div class="cols2"><div>
      <div class="grid3">
        <label class="field"><span>Tanggal</span><input type="date" class="input" name="tanggal" value="${d}" required></label>
        <label class="field"><span>Mulai</span><input type="time" class="input" name="mulai" value="${mulai}"></label>
        <label class="field"><span>Selesai</span><input type="time" class="input" name="selesai" value="${selesai}"></label>
      </div>
      <label class="field"><span>Durasi (menit)</span><input type="number" class="input" name="durasi" min="1" value="${toMin(selesai) - toMin(mulai)}">${JAM_HINT}</label>

      ${info.open.length ? `<div class="section-title" style="margin-top:4px">Cek perbaikan sebelumnya <span class="tiny muted" style="font-weight:500">· centang yang sudah OK</span></div>
      <div class="card flush">${temuanTable(info.open, info, { check: true })}
        <div class="row" style="padding:8px 14px;border-top:1px solid #2b262233"><button type="button" class="btn sm ghost" id="bAllOk">${ICON.check} Centang semua</button></div></div>` : ''}

      <div class="section-title">${ke === 1 ? 'Sheet yang perlu diperbaiki' : `Temuan baru di pengecekan ${ke} (jika ada)`}</div>
      <div class="trow thead"><span>No</span><span>Nama sheet</span><span>Masalah / yang perlu diperbaiki</span><span></span></div>
      <div id="newRows"></div>
      <button type="button" class="btn sm" id="bAddRow">${ICON.plus} Tambah sheet</button>
      <div class="hint">Kosongkan jika semua data sudah sesuai.</div>
      </div><div>

      <label class="field" style="margin-top:12px"><span>Catatan (opsional)</span><input class="input" name="catatan"></label>
      <label class="check" id="fixWrap"><input type="checkbox" name="fix"><span><b>Data unit sudah FIX</b><br><span class="small muted">Tidak ada lagi yang perlu diperbaiki</span></span></label>

      <div class="card" style="margin-top:8px">
        <label class="check" style="padding-top:0"><input type="checkbox" name="toLog" checked><span><b>Catat juga ke Log Harian</b></span></label>
        <div id="logOpts">
          <label class="field"><span>Kegiatan utama</span><select class="input" name="kategoriId">${katOptions(k08)}</select></label>
          <label class="field"><span>Rencana aksi</span><select class="input" name="raId">${raOptions(raDef)}</select></label>
          <label class="field" style="margin-bottom:0"><span>Rincian kegiatan (otomatis, bisa diubah)</span><textarea class="input" name="uraian" rows="4"></textarea></label>
        </div>
      </div>
      </div></div>
      <div class="sheet-foot"><span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Simpan pengecekan ${ke}</button></div>
    </form>`, root => {
    const f = $('#fPut', root);
    const rowsEl = $('#newRows', root);
    const addRow = (sheet = '', masalah = '', focusMasalah = false) => {
      const div = document.createElement('div');
      div.className = 'trow';
      div.innerHTML = `<span class="tno"></span><input class="input" placeholder="Nama sheet" data-k="sheet" value="${esc(sheet)}"><input class="input" placeholder="Masalah / yang perlu diperbaiki" data-k="masalah" value="${esc(masalah)}"><button type="button" class="btn sm ghost" aria-label="Hapus baris">${ICON.x}</button>`;
      $('button', div).onclick = () => { div.remove(); renum(); refresh(); };
      $$('input', div).forEach(i => i.oninput = refresh);
      $('[data-k=masalah]', div).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addRow(); refresh(); } };
      rowsEl.appendChild(div);
      renum();
      (focusMasalah ? $('[data-k=masalah]', div) : $('input', div)).focus();
    };
    const renum = () => $$('.trow .tno', rowsEl).forEach((el, i) => { el.textContent = i + 1; });
    const state = () => {
      const fixedIds = $$('[data-fixed]', root).filter(i => i.checked).map(i => i.dataset.fixed);
      const baru = $$('.trow', rowsEl).map(r => ({ sheet: $('[data-k=sheet]', r).value.trim(), masalah: $('[data-k=masalah]', r).value.trim() })).filter(x => x.sheet || x.masalah);
      const sisa = info.open.length - fixedIds.length + baru.length;
      return { fixedIds, baru, sisa };
    };
    const genUraian = s => {
      const subj = `data ${c.indikator ? c.indikator + ' ' : ''}unit ${c.unit} periode ${c.periode ? fmtBulan(c.periode) : ''}`.replace(/\s+/g, ' ').trim();
      let t = ke === 1 ? `Melakukan pengecekan ${subj}` : `Melakukan pengecekan perbaikan ${subj} (pengecekan ke-${ke})`;
      const parts = [];
      if (ke > 1 && s.fixedIds.length) parts.push(`${s.fixedIds.length} perbaikan sudah sesuai`);
      if (s.baru.length) parts.push(`${s.baru.length} sheet perlu perbaikan (${s.baru.map(b => b.sheet || b.masalah).join(', ')})`);
      if (ke > 1 && info.open.length - s.fixedIds.length > 0) parts.push(`${info.open.length - s.fixedIds.length} perbaikan sebelumnya belum sesuai`);
      if (s.sisa === 0) parts.push('data sudah sesuai/fix');
      return t + (parts.length ? ': ' + parts.join(', ') : '');
    };
    const refresh = () => {
      const s = state();
      const fixBox = f.fix;
      fixBox.disabled = s.sisa > 0;
      if (s.sisa > 0) fixBox.checked = false;
      else if (!fixBox.dataset.touched) fixBox.checked = true;
      $('#fixWrap', root).style.opacity = s.sisa > 0 ? .45 : 1;
      if (!uraianManual) f.uraian.value = genUraian(s);
    };
    f.fix.onchange = () => { f.fix.dataset.touched = 1; };
    f.uraian.oninput = () => { uraianManual = true; };
    $$('[data-fixed]', root).forEach(i => i.onchange = () => { i.closest('tr').classList.toggle('on', i.checked); refresh(); });
    $$('[data-other]', root).forEach(b => b.onclick = () => {
      const t = Store.get('temuan', b.dataset.other);
      const cb = $(`[data-fixed="${t.id}"]`, root);
      if (!cb.checked) { cb.checked = true; cb.dispatchEvent(new Event('change')); }
      addRow(t.sheet || '', '', true); refresh();
      toast('Masalah lama ditandai OK. Tulis masalah barunya di bawah.', 3000);
    });
    $$('tr.ckrow', root).forEach(tr => tr.onclick = e => {
      if (e.target.closest('input, button')) return;
      const cb = $('input', tr); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change'));
    });
    if ($('#bAllOk', root)) $('#bAllOk', root).onclick = () => {
      const all = $$('[data-fixed]', root); const on = !all.every(i => i.checked);
      all.forEach(i => { i.checked = on; i.dispatchEvent(new Event('change')); });
    };
    $('#bAddRow', root).onclick = () => { addRow(); refresh(); };
    bindJamDurasi(root, f);
    f.toLog.onchange = () => { $('#logOpts', root).style.display = f.toLog.checked ? '' : 'none'; };
    f.kategoriId.onchange = () => { const k = katById(f.kategoriId.value); if (k && k.ra) f.raId.value = k.ra; };
    if (ke === 1) { addRow(); $('input', rowsEl).blur(); }
    refresh();

    f.onsubmit = async e => {
      e.preventDefault();
      const s = state();
      const dur = Math.round(Number(f.durasi.value) || 0);
      if (f.toLog.checked) {
        if (!f.kategoriId.value) return toast('Pilih kegiatan utama untuk log');
        if (!(dur > 0)) return toast('Isi durasi agar bisa dicatat ke log');
      }
      const hasil = s.sisa > 0 ? 'perbaikan' : 'ok';
      let logId = '';
      if (f.toLog.checked) {
        const lg = await Store.put('log', {
          tanggal: f.tanggal.value, mulai: f.mulai.value, selesai: f.selesai.value, durasi: dur,
          kategoriId: f.kategoriId.value, raId: f.raId.value, unit: c.unit, uraian: f.uraian.value.trim(), sumber: 'cek', cekId: c.id,
        });
        logId = lg.id;
      }
      await Store.put('putaran', { cekId: c.id, ke, tanggal: f.tanggal.value, durasi: dur, catatan: f.catatan.value.trim(), hasil, logId });
      for (const id of s.fixedIds) { const t = Store.get('temuan', id); await Store.put('temuan', { ...t, status: 'closed', putaranSelesai: ke }); }
      for (const b of s.baru) await Store.put('temuan', { cekId: c.id, sheet: b.sheet, masalah: b.masalah, status: 'open', putaranDitemukan: ke, putaranSelesai: null });
      const fix = hasil === 'ok' && f.fix.checked;
      await Store.put('cek', { ...Store.get('cek', c.id), status: fix ? 'fix' : 'proses', fixAt: fix ? f.tanggal.value : '' });
      closeModal();
      toast(fix ? 'Tersimpan · data unit FIX ✅' : 'Pengecekan tersimpan');
      render(); cekDetail(c.id);
    };
  }, { wide: true });
}

// =====================================================================
// CEK DATA: tab Proses Cek · Fix Unit · Fix Data
// =====================================================================
UI.cekTab = 'proses'; UI.fuYear = Number(prevMonth().slice(0, 4)); UI.fuQuick = false;
UI.fdMonth = prevMonth(); UI.fdView = 'list'; UI.fdOpen = {};
const BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const ST_ICON = {
  fix: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  proses: '<svg viewBox="0 0 24 24"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/></svg>',
  belum: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>',
  nanti: '<svg viewBox="0 0 24 24"><path d="M8 12h8"/></svg>',
};
const ST_LABEL = { fix: 'Fix', proses: 'Proses cek', belum: 'Belum dicek', nanti: 'Belum waktunya' };
const ymOf = (y, m) => `${y}-${pad(m)}`;
/** Sel yang terisi di Excel/Sheets dianggap "sudah". */
const isMark = v => { const t = String(v || '').trim().toLowerCase(); return !!t && !['-', '0', 'belum', 'false', 'tidak', 'no', 'n'].includes(t); };

function viewCek(v) {
  const tabs = [['proses', 'Proses Cek'], ['unit', 'Fix Unit'], ['data', 'Fix Data']];
  v.innerHTML = `<div class="seg" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${UI.cekTab === k}" class="${UI.cekTab === k ? 'on' : ''}" data-ctab="${k}">${l}</button>`).join('')}</div><div id="cekBody"></div>`;
  $$('[data-ctab]', v).forEach(b => b.onclick = () => { UI.cekTab = b.dataset.ctab; render(); });
  const body = $('#cekBody', v);
  if (UI.cekTab === 'unit') viewFixUnit(body);
  else if (UI.cekTab === 'data') viewFixData(body);
  else viewCekProses(body);
}

// ---------------- FIX UNIT ----------------
function fuCell(unit, y, m) {
  const ym = ymOf(y, m);
  const s = statusUnit(unit, ym);
  const backfill = s.list.length && s.list.every(c => c.backfill);
  return { ym, ...s, backfill };
}
function viewFixUnit(v) {
  const y = UI.fuYear;
  const units = unitCekList();
  const last = prevMonth();
  const lastY = Number(last.slice(0, 4)), lastM = Number(last.slice(5, 7));
  const sumYm = y === lastY ? last : ymOf(y, 12);
  const cnt = { fix: 0, proses: 0, belum: 0 };
  units.forEach(u => { const s = statusUnit(u, sumYm).st; if (cnt[s] !== undefined) cnt[s]++; });
  const tot = units.length || 1;
  v.innerHTML = `
    <div class="datenav" style="margin-top:12px">
      <button class="btn sm" data-fy="-1" aria-label="Tahun sebelumnya">${ICON.left}</button>
      <div class="grow" style="text-align:center"><div class="h2">Fix Unit ${y}</div><div class="tiny">otomatis dari pengecekan</div></div>
      <button class="btn sm" data-fy="1" aria-label="Tahun berikutnya">${ICON.right}</button>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="row spread wrap"><div class="b">Data ${fmtBulan(sumYm)}</div>
        <div class="row wrap" style="gap:6px"><span class="stp fix">${ST_ICON.fix}${cnt.fix} fix</span><span class="stp proses">${ST_ICON.proses}${cnt.proses} proses</span><span class="stp belum">${ST_ICON.belum}${cnt.belum} belum</span></div></div>
      <div class="stackbar"><span class="fix" style="width:${cnt.fix / tot * 100}%"></span><span class="proses" style="width:${cnt.proses / tot * 100}%"></span><span class="belum" style="width:${cnt.belum / tot * 100}%"></span></div>
    </div>
    <div class="row wrap" style="margin:14px 0 10px;gap:8px">
      <button class="chip ${UI.fuQuick ? 'on' : ''}" id="fuQuick" aria-pressed="${UI.fuQuick}">⚡ Isi cepat ${UI.fuQuick ? 'ON' : 'OFF'}</button>
      <button class="btn sm" id="fuBulk">✓ Tandai FIX massal</button>
      <button class="btn sm" id="fuPaste">${ICON.copy} Tempel dari Excel</button>
      <button class="btn sm" id="fuCopy">${ICON.copy} Salin tabel</button>
      <button class="btn sm ghost" id="fuUnits">Kelola unit</button>
    </div>
    ${UI.fuQuick ? '<div class="hint" style="margin:-2px 0 10px">Isi cepat: ketuk sel merah untuk langsung menandai FIX (tanpa detail pengecekan). Ketuk lagi untuk membatalkan.</div>' : ''}
    <div class="tbl-wrap fu-wrap"><table class="fgrid-tbl">
      <thead><tr><th class="u">Unit</th>${BLN3.map((b, i) => `<th>${b}</th>`).join('')}</tr></thead>
      <tbody>${units.map(u => `<tr><th class="u" scope="row">${esc(u)}</th>${BLN3.map((b, i) => {
        const c = fuCell(u, y, i + 1);
        return `<td><button class="stc ${c.st}${c.backfill ? ' bf' : ''}" data-fu="${esc(u)}" data-ym="${c.ym}" aria-label="${esc(u)} ${b} ${y}: ${ST_LABEL[c.st]}" title="${esc(u)} · ${b} ${y}: ${ST_LABEL[c.st]}${c.backfill ? ' (isi cepat)' : ''}">${ST_ICON[c.st]}</button></td>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <div class="legend"><span><i class="lg-fix"></i>Fix</span><span><i class="lg-proses"></i>Proses cek</span><span><i class="lg-belum"></i>Belum dicek</span><span><i class="lg-nanti"></i>Belum waktunya</span></div>`;
  $$('[data-fy]', v).forEach(b => b.onclick = () => { UI.fuYear += Number(b.dataset.fy); render(); });
  $('#fuQuick', v).onclick = () => { UI.fuQuick = !UI.fuQuick; render(); };
  $('#fuBulk', v).onclick = () => fuBulk();
  $('#fuPaste', v).onclick = () => fuPaste();
  $('#fuCopy', v).onclick = () => copyText(fuTsv(y));
  $('#fuUnits', v).onclick = () => kelolaUnit();
  $$('[data-fu]', v).forEach(b => b.onclick = async () => {
    const unit = b.dataset.fu, ym = b.dataset.ym;
    const c = statusUnit(unit, ym);
    if (c.st === 'nanti') return toast(`Data ${fmtBulan(ym)} belum waktunya dicek`);
    if (UI.fuQuick && c.st === 'belum') { await Store.put('cek', { unit, periode: ym, indikator: '', catatan: 'Diisi lewat Fix Unit', status: 'fix', fixAt: '', backfill: true }); render(); return; }
    if (UI.fuQuick && c.list.length && c.list.every(x => x.backfill)) { for (const x of c.list) await Store.del('cek', x.id); render(); return; }
    if (!c.list.length) return formCek(null, { unit, periode: ym });
    if (c.list.length === 1) return cekDetail(c.list[0].id);
    openModal(`${sheetHead(unit, 'Data ' + fmtBulan(ym))}<div class="card flush list">${c.list.map(cekItem).join('')}</div>`, root => bindCekList(root));
  });
}
function fuTsv(y) {
  const rows = [['UNIT', ...BLN3.map((_, i) => i + 1)].join('\t')];
  unitCekList().forEach(u => rows.push([u, ...BLN3.map((_, i) => { const s = statusUnit(u, ymOf(y, i + 1)).st; return s === 'fix' ? '✓' : s === 'proses' ? 'proses' : ''; })].join('\t')));
  return rows.join('\n');
}
function monthRangeFields(from, to) {
  return `<div class="grid2"><label class="field"><span>Dari bulan data</span><input type="month" class="input" name="dari" value="${from}" required></label>
    <label class="field"><span>Sampai bulan data</span><input type="month" class="input" name="sampai" value="${to}" required></label></div>`;
}
function monthsBetween(a, b) { const out = []; let m = a; while (m <= b && out.length < 60) { out.push(m); m = shiftYm(m, 1); } return out; }
function fuBulk() {
  const units = unitCekList();
  const y = UI.fuYear;
  const defTo = shiftYm(prevMonth(), -1) < ymOf(y, 1) ? ymOf(y, 1) : (shiftYm(prevMonth(), -1) > ymOf(y, 12) ? ymOf(y, 12) : shiftYm(prevMonth(), -1));
  openModal(`${sheetHead('Tandai FIX massal', 'Untuk mengisi bulan-bulan yang sudah lewat')}
    <form id="fBulk">${monthRangeFields(ymOf(y, 1), defTo)}
      <div class="field"><span>Unit <button type="button" class="btn sm ghost" id="bAllU" style="margin-left:6px">Pilih/lepas semua</button></span>
        <div class="ucheck">${units.map(u => `<label class="check"><input type="checkbox" name="u" value="${esc(u)}" checked><span>${esc(u)}</span></label>`).join('')}</div></div>
      <div class="card small" id="bulkInfo"></div>
      <div class="hint">Hanya sel <b>merah (belum dicek)</b> yang diisi. Sel kuning/hijau dari pengecekan sungguhan tidak diubah.</div>
      <div class="sheet-foot"><span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Tandai FIX</button></div>
    </form>`, root => {
    const f = $('#fBulk', root);
    const plan = () => {
      const us = $$('[name=u]', root).filter(i => i.checked).map(i => i.value);
      const ms = monthsBetween(f.dari.value, f.sampai.value).filter(m => m < today().slice(0, 7));
      const todo = []; us.forEach(u => ms.forEach(m => { if (statusUnit(u, m).st === 'belum') todo.push([u, m]); }));
      $('#bulkInfo', root).innerHTML = `<b>${todo.length}</b> sel akan ditandai FIX (${us.length} unit × ${ms.length} bulan).`;
      return todo;
    };
    f.oninput = plan; f.onchange = plan; plan();
    $('#bAllU', root).onclick = () => { const all = $$('[name=u]', root); const on = !all.every(i => i.checked); all.forEach(i => { i.checked = on; }); plan(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const todo = plan();
      if (!todo.length) return toast('Tidak ada sel yang perlu diisi');
      for (const [u, m] of todo) await Store.put('cek', { unit: u, periode: m, indikator: '', catatan: 'Diisi lewat Fix Unit (massal)', status: 'fix', fixAt: '', backfill: true });
      closeModal(); toast(`${todo.length} sel ditandai FIX`); render();
    };
  }, { wide: true });
}
function pasteModal(title, help, parse, apply) {
  openModal(`${sheetHead(title, 'Salin tabel dari Excel / Google Sheets, lalu tempel di sini')}
    <div class="grid2"><label class="field"><span>Tahun data</span><input type="number" class="input" id="pYear" value="${UI.fuYear}" min="2020" max="2100"></label></div>
    <label class="field"><span>Tempel di sini (Ctrl+V)</span><textarea class="input mono" id="pText" rows="9" placeholder="${esc(help)}"></textarea></label>
    <div class="hint">Sel bulan yang terisi (v, ✓, 1, ok, tanggal, dll) dianggap <b>sudah</b>. Sel kosong, "-", atau "0" dianggap belum. Data yang sudah ada tidak dihapus.</div>
    <div class="card small" id="pInfo" style="margin-top:12px">Belum ada data ditempel.</div>
    <div class="sheet-foot"><span class="grow"></span><button class="btn" data-close>Batal</button><button class="btn pri" id="pGo" disabled>Impor</button></div>`, root => {
    let res = null;
    const run = () => {
      const txt = $('#pText', root).value, y = Number($('#pYear', root).value);
      if (!txt.trim()) { res = null; $('#pInfo', root).textContent = 'Belum ada data ditempel.'; $('#pGo', root).disabled = true; return; }
      res = parse(txt, y);
      $('#pInfo', root).innerHTML = res.info;
      $('#pGo', root).disabled = !res.todo.length;
    };
    $('#pText', root).oninput = run; $('#pYear', root).oninput = run;
    $('#pGo', root).onclick = async () => { if (!res) return; await apply(res.todo); closeModal(); toast(`${res.todo.length} sel diimpor`); render(); };
  }, { wide: true });
}
const splitRows = txt => txt.replace(/\r/g, '').split('\n').filter(l => l.trim()).map(l => l.split('\t'));
function fuPaste() {
  pasteModal('Tempel Fix Unit dari Excel', 'Contoh baris:  IGD ⇥ v ⇥ v ⇥ v ⇥ …  (kolom Unit + 12 kolom bulan)', (txt, y) => {
    const units = unitCekList(); const map = {}; units.forEach(u => { map[normUnit(u)] = u; });
    const todo = [], unknown = []; let rowsOk = 0, skip = 0;
    for (const cells of splitRows(txt)) {
      const i = cells.findIndex(c => map[normUnit(c)]);
      if (i < 0) { const t = cells.find(c => c.trim()); if (t && !/^(unit|bulan|pengecekan|\d+)$/i.test(t.trim())) unknown.push(t.trim()); continue; }
      rowsOk++;
      const u = map[normUnit(cells[i])];
      cells.slice(i + 1, i + 13).forEach((val, k) => {
        if (!isMark(val)) return;
        const m = ymOf(y, k + 1);
        if (m >= today().slice(0, 7) || statusUnit(u, m).st !== 'belum') { skip++; return; }
        todo.push([u, m]);
      });
    }
    return { todo, info: `<b>${rowsOk}</b> unit dikenali · <b>${todo.length}</b> sel akan ditandai FIX${skip ? ` · ${skip} dilewati (sudah ada / belum waktunya)` : ''}${unknown.length ? `<br><span style="color:var(--bad)">Tidak dikenali: ${unknown.slice(0, 8).map(esc).join(', ')}${unknown.length > 8 ? '…' : ''}</span>` : ''}` };
  }, async todo => { for (const [u, m] of todo) await Store.put('cek', { unit: u, periode: m, indikator: '', catatan: 'Diimpor dari Excel', status: 'fix', fixAt: '', backfill: true }); });
}
function kelolaUnit() {
  const list = unitCekList();
  openModal(`${sheetHead('Kelola daftar unit', 'Urutan di sini = urutan di tabel Fix Unit')}
    <label class="field"><span>Satu unit per baris</span><textarea class="input" id="uList" rows="14">${esc(list.join('\n'))}</textarea></label>
    <div class="hint">Penulisan nama boleh sedikit berbeda dengan yang diketik saat pengecekan (mis. "Bedah 2" = "Irna Bedah 2").</div>
    <div class="sheet-foot"><button class="btn ghost" id="uReset">Kembalikan bawaan</button><span class="grow"></span><button class="btn" data-close>Batal</button><button class="btn pri" id="uSave">Simpan</button></div>`, root => {
    $('#uReset', root).onclick = () => { $('#uList', root).value = DEFAULT_UNIT_CEK.join('\n'); };
    $('#uSave', root).onclick = async () => {
      const arr = [...new Set($('#uList', root).value.split('\n').map(s => s.trim()).filter(Boolean))];
      if (!arr.length) return toast('Daftar unit kosong');
      await Store.put('master', { ...Store.master, id: 'master', unitCek: arr });
      closeModal(); toast('Daftar unit disimpan'); render();
    };
  });
}

// ---------------- FIX DATA ----------------
function fdChildren(id) { return fixDataList().filter(i => i.p === id); }
function viewFixData(v) {
  const ym = UI.fdMonth;
  const items = fixDataList();
  const leaves = fixDataLeaves();
  const done = leaves.filter(i => isReady(i.id, ym)).length;
  v.innerHTML = `
    <div class="datenav" style="margin-top:12px">
      <button class="btn sm" data-fm="-1" aria-label="Bulan sebelumnya">${ICON.left}</button>
      <div class="grow" style="text-align:center"><div class="h2">${UI.fdView === 'year' ? 'Fix Data ' + ym.slice(0, 4) : 'Data ' + fmtBulan(ym)}</div><div class="tiny">centang data yang sudah diproses / ready</div></div>
      <button class="btn sm" data-fm="1" aria-label="Bulan berikutnya">${ICON.right}</button>
    </div>
    <div class="row wrap" style="margin:12px 0 0;gap:8px">
      <button class="chip ${UI.fdView === 'list' ? 'on' : ''}" data-fv="list">Checklist bulanan</button>
      <button class="chip ${UI.fdView === 'year' ? 'on' : ''}" data-fv="year">Tabel tahunan</button>
    </div>
    ${UI.fdView === 'list' ? `<div class="card" style="margin-top:12px">
      <div class="row spread"><div><span class="big-num" style="font-size:28px">${done}</span><span class="muted"> / ${leaves.length} data ready</span></div><span class="b">${Math.round(done / (leaves.length || 1) * 100)}%</span></div>
      <div class="progress ${done === leaves.length ? 'over' : ''}" style="margin-top:10px"><span style="width:${done / (leaves.length || 1) * 100}%"></span></div>
    </div>` : ''}
    <div class="row wrap" style="margin:12px 0 4px;gap:8px">
      <button class="btn sm" id="fdBulk">✓ Tandai ready massal</button>
      <button class="btn sm" id="fdPaste">${ICON.copy} Tempel dari Excel</button>
      <button class="btn sm" id="fdCopy">${ICON.copy} Salin tabel</button>
    </div>
    <div id="fdBody"></div>`;
  $$('[data-fm]', v).forEach(b => b.onclick = () => { UI.fdMonth = shiftYm(ym, UI.fdView === 'year' ? 12 * Number(b.dataset.fm) : Number(b.dataset.fm)); render(); });
  $$('[data-fv]', v).forEach(b => b.onclick = () => { UI.fdView = b.dataset.fv; render(); });
  $('#fdBulk', v).onclick = () => fdBulk();
  $('#fdPaste', v).onclick = () => fdPaste();
  $('#fdCopy', v).onclick = () => copyText(fdTsv(Number(ym.slice(0, 4))));
  const body = $('#fdBody', v);
  if (UI.fdView === 'year') return fdYear(body, Number(ym.slice(0, 4)));

  let html = '', open = false;
  items.forEach(it => {
    if (it.t === 'g') {
      const g = fdGroupLeaves(it.id);
      html += `${open ? '</div>' : ''}<div class="section-title">${esc(it.nama)} <span class="tiny muted" style="font-weight:500">${g.filter(i => isReady(i.id, ym)).length}/${g.length}</span></div><div class="card flush fdlist">`;
      open = true; return;
    }
    const kids = fdChildren(it.id);
    if (it.p) { if (!UI.fdOpen[it.p]) return; html += fdRow(it, ym, true); return; }
    if (kids.length) {
      const n = kids.filter(k => isReady(k.id, ym)).length;
      const st = n === kids.length ? 'on' : n ? 'part' : '';
      html += `<div class="fdrow parent"><button class="cb ${st === 'on' ? 'on' : ''} ${st === 'part' ? 'part' : ''}" data-fdp="${esc(it.id)}" aria-label="Centang semua ${esc(it.nama)}">${st === 'on' ? ICON.check : st === 'part' ? '<i></i>' : ''}</button>
        <button class="fdname" data-fdt="${esc(it.id)}"><span class="kode">${esc(it.kode || '')}</span> ${esc(it.nama)} <span class="badge ${st === 'on' ? 'ok' : st === 'part' ? 'warn' : ''}">${n}/${kids.length} unit</span> <span class="chev">${UI.fdOpen[it.id] ? '▾ tutup' : '▸ lihat unit'}</span></button></div>`;
      return;
    }
    html += fdRow(it, ym, false);
  });
  body.innerHTML = html + (open ? '</div>' : '');
  $$('[data-fdc]', body).forEach(b => b.onclick = async () => { await fdToggle(b.dataset.fdc, ym); render(); });
  $$('[data-fdp]', body).forEach(b => b.onclick = async () => {
    const kids = fdChildren(b.dataset.fdp); const all = kids.every(k => isReady(k.id, ym));
    for (const k of kids) await fdSet(k.id, ym, !all);
    render();
  });
  $$('[data-fdt]', body).forEach(b => b.onclick = () => { UI.fdOpen[b.dataset.fdt] = !UI.fdOpen[b.dataset.fdt]; render(); });
}
function fdGroupLeaves(gid) {
  const l = fixDataList(); const i0 = l.findIndex(i => i.id === gid); const out = [];
  for (let i = i0 + 1; i < l.length && l[i].t !== 'g'; i++) if (!l.some(j => j.p === l[i].id)) out.push(l[i]);
  return out;
}
function fdRow(it, ym, child) {
  const on = isReady(it.id, ym); const r = on ? Store.get('fixdata', fixDataId(it.id, ym)) : null;
  return `<div class="fdrow ${child ? 'child' : ''} ${on ? 'done' : ''}"><button class="cb ${on ? 'on' : ''}" data-fdc="${esc(it.id)}" aria-label="${esc(it.nama)} ready">${on ? ICON.check : ''}</button>
    <button class="fdname" data-fdc="${esc(it.id)}">${it.kode ? `<span class="kode">${esc(it.kode)}</span> ` : ''}${esc(it.nama)}${r && r.tanggal ? `<span class="tiny muted"> · ${fmtTglPendek(r.tanggal)}</span>` : ''}</button></div>`;
}
async function fdSet(itemId, ym, on) {
  const id = fixDataId(itemId, ym); const cur = Store.data.fixdata.get(id);
  if (on && (!cur || cur.deleted)) await Store.put('fixdata', { ...(cur || {}), id, deleted: 0, itemId, periode: ym, tanggal: today() });
  if (!on && cur && !cur.deleted) await Store.del('fixdata', id);
}
async function fdToggle(itemId, ym) { await fdSet(itemId, ym, !isReady(itemId, ym)); }
function fdYear(body, y) {
  const items = fixDataList();
  body.innerHTML = `<div class="tbl-wrap fu-wrap" style="margin-top:8px"><table class="fgrid-tbl fd-tbl">
    <thead><tr><th class="u">Indikator</th>${BLN3.map(b => `<th>${b}</th>`).join('')}</tr></thead>
    <tbody>${items.map(it => {
      if (it.t === 'g') return `<tr class="grp"><th class="u" colspan="13">${esc(it.nama)}</th></tr>`;
      const kids = fdChildren(it.id);
      return `<tr class="${it.p ? 'child' : ''}"><th class="u" scope="row" title="${esc(it.nama)}">${it.kode ? `<b>${esc(it.kode)}</b> ` : ''}${esc(it.nama)}</th>${BLN3.map((b, i) => {
        const ym = ymOf(y, i + 1);
        if (kids.length) { const n = kids.filter(k => isReady(k.id, ym)).length; const st = n === kids.length ? 'fix' : n ? 'proses' : 'kosong';
          return `<td><button class="stc ${st} frac" data-fyp="${esc(it.id)}" data-ym="${ym}" title="${n}/${kids.length} unit">${n ? `${n}/${kids.length}` : ''}</button></td>`; }
        const on = isReady(it.id, ym);
        return `<td><button class="stc ${on ? 'fix' : 'kosong'}" data-fyc="${esc(it.id)}" data-ym="${ym}" aria-label="${esc(it.nama)} ${b}: ${on ? 'ready' : 'belum'}">${on ? ST_ICON.fix : ''}</button></td>`;
      }).join('')}</tr>`;
    }).join('')}</tbody></table></div>`;
  $$('[data-fyc]', body).forEach(b => b.onclick = async () => { await fdToggle(b.dataset.fyc, b.dataset.ym); render(); });
  $$('[data-fyp]', body).forEach(b => b.onclick = async () => {
    const kids = fdChildren(b.dataset.fyp); const all = kids.every(k => isReady(k.id, b.dataset.ym));
    for (const k of kids) await fdSet(k.id, b.dataset.ym, !all); render();
  });
}
function fdTsv(y) {
  const rows = [['INDIKATOR', '', ...BLN3.map((_, i) => i + 1)].join('\t')];
  fixDataList().forEach(it => {
    if (it.t === 'g') { rows.push(it.nama); return; }
    const kids = fdChildren(it.id);
    rows.push([it.kode || '', it.nama, ...BLN3.map((_, i) => { const ym = ymOf(y, i + 1); const ok = kids.length ? kids.every(k => isReady(k.id, ym)) : isReady(it.id, ym); return ok ? '✓' : ''; })].join('\t'));
  });
  return rows.join('\n');
}
function fdBulk() {
  const y = Number(UI.fdMonth.slice(0, 4));
  const defTo = shiftYm(prevMonth(), -1);
  const groups = fixDataList().filter(i => i.t === 'g');
  openModal(`${sheetHead('Tandai ready massal', 'Untuk mengisi bulan-bulan yang sudah lewat')}
    <form id="fdB">${monthRangeFields(ymOf(y, 1), defTo < ymOf(y, 1) ? ymOf(y, 1) : defTo)}
      <div class="field"><span>Kelompok indikator</span>${groups.map(g => `<label class="check"><input type="checkbox" name="g" value="${esc(g.id)}" checked><span>${esc(g.nama)} (${fdGroupLeaves(g.id).length} data)</span></label>`).join('')}</div>
      <div class="card small" id="fdInfo"></div>
      <div class="sheet-foot"><span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Tandai ready</button></div>
    </form>`, root => {
    const f = $('#fdB', root);
    const plan = () => {
      const gs = $$('[name=g]', root).filter(i => i.checked).map(i => i.value);
      const ms = monthsBetween(f.dari.value, f.sampai.value);
      const its = gs.flatMap(fdGroupLeaves); const todo = [];
      its.forEach(it => ms.forEach(m => { if (!isReady(it.id, m)) todo.push([it.id, m]); }));
      $('#fdInfo', root).innerHTML = `<b>${todo.length}</b> centang akan ditambahkan (${its.length} data × ${ms.length} bulan).`;
      return todo;
    };
    f.oninput = plan; f.onchange = plan; plan();
    f.onsubmit = async e => {
      e.preventDefault(); const todo = plan();
      if (!todo.length) return toast('Semua sudah tercentang');
      for (const [id, m] of todo) await fdSet(id, m, true);
      closeModal(); toast(`${todo.length} data ditandai ready`); render();
    };
  });
}
function fdPaste() {
  pasteModal('Tempel Fix Data dari Excel', 'Salin kolom A sampai N dari form cek data (kode, nama, bulan 1–12)', (txt, y) => {
    const items = fixDataList().filter(i => i.t !== 'g');
    const nk = s => String(s || '').toLowerCase().replace(/["“”']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    let ptr = 0, rowsOk = 0; const todo = [], seen = new Set(), unknown = [];
    for (const cells of splitRows(txt)) {
      const code = (cells[0] || '').trim(), name = (cells[1] || '').trim();
      if (!code && !name) continue;
      let idx = -1;
      for (let i = ptr; i < items.length && idx < 0; i++) {
        const it = items[i];
        if (code && it.kode && nk(it.kode) === nk(code)) idx = i;
        else if (!code && !it.kode && nk(it.nama) === nk(name)) idx = i;
      }
      if (idx < 0) { if (!/^(indikator|ikt ksm|\d+)?$/i.test(nk(code || name)) && !/^\d+$/.test(code)) unknown.push(code || name); continue; }
      ptr = idx + 1; rowsOk++;
      const it = items[idx];
      const targets = fdChildren(it.id).length ? fdChildren(it.id) : [it];
      cells.slice(2, 14).forEach((val, k) => {
        if (!isMark(val)) return;
        const m = ymOf(y, k + 1);
        targets.forEach(t => { const key = t.id + '|' + m; if (!seen.has(key) && !isReady(t.id, m)) { seen.add(key); todo.push([t.id, m]); } });
      });
    }
    return { todo, info: `<b>${rowsOk}</b> baris dikenali · <b>${todo.length}</b> centang akan ditambahkan${unknown.length ? `<br><span style="color:var(--bad)">Tidak dikenali: ${unknown.slice(0, 8).map(esc).join(', ')}${unknown.length > 8 ? '…' : ''}</span>` : ''}` };
  }, async todo => { for (const [id, m] of todo) await fdSet(id, m, true); });
}

// =====================================================================
// TO-DO & DEADLINE
// =====================================================================
const PRIO = { tinggi: 0, sedang: 1, rendah: 2 };
function sortTodo(a, b) {
  return (a.deadline || '9999-99-99').localeCompare(b.deadline || '9999-99-99') || (a.jam || '99').localeCompare(b.jam || '99') || (PRIO[a.prioritas] ?? 1) - (PRIO[b.prioritas] ?? 1);
}
function dlBadge(x) {
  if (!x.deadline) return '';
  const n = diffDays(x.deadline, today());
  const jam = x.jam ? ' ' + x.jam : '';
  if (x.selesai) return `<span class="badge">${fmtTglPendek(x.deadline)}${jam}</span>`;
  if (n < 0) return `<span class="badge bad">Terlambat ${-n} hari</span>`;
  if (n === 0) return `<span class="badge warn">Hari ini${jam}</span>`;
  if (n === 1) return `<span class="badge pri">Besok${jam}</span>`;
  return `<span class="badge">${fmtTglPendek(x.deadline)}${jam} · ${n} hari lagi</span>`;
}
function todoItem(x) {
  return `<div class="todo ${x.selesai ? 'done' : ''}" data-todo="${x.id}">
    <span class="prio ${x.prioritas || 'sedang'}"></span>
    <button class="cb ${x.selesai ? 'on' : ''}" data-toggle="${x.id}" aria-label="Tandai selesai">${x.selesai ? ICON.check : ''}</button>
    <div class="grow" data-edit="${x.id}" style="cursor:pointer">
      <div class="t">${esc(x.judul)}</div>
      ${x.catatan ? `<div class="small muted clamp2">${esc(x.catatan)}</div>` : ''}
      <div class="row wrap" style="gap:6px;margin-top:4px">${dlBadge(x)}</div>
    </div></div>`;
}
function bindTodoList(root, after) {
  $$('[data-toggle]', root).forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const x = Store.get('todo', b.dataset.toggle);
    await Store.put('todo', { ...x, selesai: !x.selesai, selesaiAt: !x.selesai ? today() : '' });
    toast(!x.selesai ? 'Selesai ✓' : 'Dibuka lagi');
    render(); after && after();
  });
  $$('[data-edit]', root).forEach(el => el.onclick = () => formTodo(Store.get('todo', el.dataset.edit)));
}
function viewTodo(v) {
  const t = today();
  const all = Store.all('todo');
  let list = all.filter(x => UI.todoFilter === 'semua' || (UI.todoFilter === 'selesai' ? x.selesai : !x.selesai));
  let html = '';
  if (UI.todoFilter === 'aktif') {
    const g = { 'Terlambat': [], 'Hari ini': [], 'Besok': [], '7 hari ke depan': [], 'Nanti': [], 'Tanpa deadline': [] };
    list.sort(sortTodo).forEach(x => {
      if (!x.deadline) return g['Tanpa deadline'].push(x);
      const n = diffDays(x.deadline, t);
      g[n < 0 ? 'Terlambat' : n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : n <= 7 ? '7 hari ke depan' : 'Nanti'].push(x);
    });
    html = Object.entries(g).filter(([, a]) => a.length).map(([k, a]) => `<div class="section-title" ${k === 'Terlambat' ? 'style="color:var(--bad)"' : ''}>${k} (${a.length})</div><div class="card flush">${a.map(todoItem).join('')}</div>`).join('');
  } else {
    list.sort((a, b) => UI.todoFilter === 'selesai' ? (b.selesaiAt || '').localeCompare(a.selesaiAt || '') || b.updatedAt - a.updatedAt : sortTodo(a, b));
    html = list.length ? `<div class="card flush" style="margin-top:12px">${list.map(todoItem).join('')}</div>` : '';
  }
  const nAktif = all.filter(x => !x.selesai).length;
  v.innerHTML = `
    <div class="chips">${[['aktif', `Aktif (${nAktif})`], ['selesai', 'Selesai'], ['semua', 'Semua']].map(([k, l]) => `<button class="chip ${UI.todoFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
    ${html || `<div class="card" style="margin-top:12px">${UI.todoFilter === 'aktif' ? emptyState('sun', 'Tidak ada to-do aktif', 'Tambahkan dengan tombol +') : emptyState('paper', 'Kosong')}</div>`}
    <button class="fab" id="fabTodo" aria-label="Tambah to-do">${ICON.plus}</button>`;
  $$('[data-f]', v).forEach(b => b.onclick = () => { UI.todoFilter = b.dataset.f; render(); });
  $('#fabTodo').onclick = () => formTodo(null);
  bindTodoList(v);
}
function formTodo(rec, presetDeadline) {
  const isNew = !rec;
  const r = rec ? { ...rec } : { judul: '', catatan: '', deadline: presetDeadline || '', jam: '', prioritas: 'sedang', selesai: false };
  const quick = [['Hari ini', 0], ['Besok', 1], ['+3 hari', 3], ['+1 minggu', 7]];
  openModal(`
    ${sheetHead(isNew ? 'To-do baru' : 'Ubah to-do')}
    <form id="fTodo" autocomplete="off">
      <label class="field"><span>Apa yang harus dikerjakan?</span><input class="input" name="judul" value="${esc(r.judul)}" required placeholder="mis. Kirim laporan INM ke Komite Mutu"></label>
      <div class="grid2">
        <label class="field"><span>Deadline</span><input type="date" class="input" name="deadline" value="${esc(r.deadline || '')}"></label>
        <label class="field"><span>Jam (opsional)</span><input type="time" class="input" name="jam" value="${esc(r.jam || '')}"></label>
      </div>
      <div class="chips" style="margin:-4px 0 12px">${quick.map(([l, n]) => `<button type="button" class="chip" data-q="${n}">${l}</button>`).join('')}<button type="button" class="chip" data-q="">Tanpa deadline</button></div>
      <label class="field"><span>Prioritas</span><select class="input" name="prioritas">
        ${[['tinggi', 'Tinggi'], ['sedang', 'Sedang'], ['rendah', 'Rendah']].map(([k, l]) => `<option value="${k}" ${r.prioritas === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Catatan (opsional)</span><textarea class="input" name="catatan" rows="3">${esc(r.catatan || '')}</textarea></label>
      ${isNew ? '' : `<label class="check"><input type="checkbox" name="selesai" ${r.selesai ? 'checked' : ''}><span>Sudah selesai</span></label>`}
      <div class="sheet-foot">
        ${isNew ? '' : '<button type="button" class="btn bad" id="bDel">Hapus</button>'}
        <span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Simpan</button>
      </div>
    </form>`, root => {
    const f = $('#fTodo', root);
    $$('[data-q]', root).forEach(b => b.onclick = () => { f.deadline.value = b.dataset.q === '' ? '' : addDays(today(), Number(b.dataset.q)); });
    if (isNew) setTimeout(() => f.judul.focus(), 50);
    f.onsubmit = async e => {
      e.preventDefault();
      const selesai = isNew ? false : f.selesai.checked;
      await Store.put('todo', {
        ...r, judul: f.judul.value.trim(), deadline: f.deadline.value, jam: f.jam.value, prioritas: f.prioritas.value,
        catatan: f.catatan.value.trim(), selesai, selesaiAt: selesai ? (r.selesaiAt || today()) : '',
      });
      closeModal(); toast('To-do tersimpan'); render();
    };
    if (!isNew) $('#bDel', root).onclick = async () => { if (!confirm('Hapus to-do ini?')) return; await Store.del('todo', r.id); closeModal(); render(); };
  });
}

// =====================================================================
// PELAPORAN
// =====================================================================
UI.lapVM = thisMonth();
const ROMAWI = ['I', 'II', 'III', 'IV'];
function shiftYm(ym, n) { const [y, m] = ym.split('-').map(Number); return ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); }
function pelaporanList(all = false) { return Store.all('pelaporan').filter(p => all || p.aktif !== false).sort((a, b) => (a.no || 99) - (b.no || 99)); }
/** Jadwal pelaporan di bulan pelaporan vm ('YYYY-MM'). null bila tidak ada kewajiban bulan itu. */
function jadwalLapor(p, vm) {
  const [Y, M] = vm.split('-').map(Number);
  const nDays = new Date(Y, M, 0).getDate();
  const day = n => `${vm}-${pad(Math.min(Math.max(1, Number(n) || 1), nDays))}`;
  const batas = day(p.tglBatas || 10);
  const mulai = Number(p.tglMulai) > 0 ? day(p.tglMulai) : '';
  if (p.frek === 'triwulan') {
    if (![1, 4, 7, 10].includes(M)) return null;
    const q = M === 1 ? 4 : (M - 1) / 3, y = M === 1 ? Y - 1 : Y;
    return { periode: `${y}-Q${q}`, label: `Triwulan ${ROMAWI[q - 1]} ${y}`, batas, mulai };
  }
  const pym = shiftYm(vm, -1);
  return { periode: pym, label: `Data ${fmtBulan(pym)}`, batas, mulai };
}
function nextJadwal(p, vm) { for (let i = 1; i <= 12; i++) { const m = shiftYm(vm, i); const j = jadwalLapor(p, m); if (j) return j; } return null; }
function statusLapor(p, vm) {
  const j = jadwalLapor(p, vm);
  if (!j) return null;
  const id = `${p.id}_${j.periode}`;
  const rec = Store.get('lapor', id);
  const t = today();
  let state, text;
  if (rec) { state = 'done'; text = `✓ Dilapor ${fmtTglPendek(rec.tanggal)}`; }
  else if (j.mulai && t < j.mulai) { state = 'soon'; text = `Dibuka ${fmtTglPendek(j.mulai)}`; }
  else {
    const n = diffDays(j.batas, t);
    state = n < 0 ? 'late' : n === 0 ? 'today' : 'open';
    text = n < 0 ? `Terlambat ${-n} hari` : n === 0 ? 'Batas hari ini' : `${n} hari lagi`;
  }
  return { p, j, id, rec, state, text };
}
function linkLabel(p) {
  if (p.linkLabel) return p.linkLabel;
  try { return new URL(p.link).hostname; } catch { return 'Buka link'; }
}
function laporCard(x) {
  const d = parseYmd(x.j.batas);
  const dc = x.state === 'done' ? 2 : x.state === 'late' || x.state === 'today' ? 0 : 1;
  const badge = { done: 'ok', late: 'bad', today: 'warn', open: '', soon: 'pri' }[x.state];
  const bub = x.state === 'late' ? '<span class="bubble salmon">TELAT!</span>' : x.state === 'today' ? '<span class="bubble">HARI INI!</span>' : '';
  return `<div class="notif lcard ${x.state}" data-lap="${x.p.id}">${bub}
    <div class="dchip dc-${dc}"><span class="m">${BULAN[d.getMonth()].slice(0, 3)}</span><span class="d">${x.j.mulai ? `${parseYmd(x.j.mulai).getDate()}–${d.getDate()}` : d.getDate()}</span><span class="w">batas</span></div>
    <div class="grow">
      <div class="t">${x.p.no ? x.p.no + '. ' : ''}${esc(x.p.nama)}</div>
      <div class="small muted">${esc(x.j.label)}</div>
      <div class="row wrap" style="gap:6px;margin-top:5px">
        <span class="badge ${badge}">${x.text}</span>${x.rec && x.rec.foto && x.rec.foto.length ? `<span class="badge">📷 ${x.rec.foto.length}</span>` : ''}
        ${x.p.link ? `<a class="badge linkb" href="${esc(x.p.link)}" target="_blank" rel="noopener" data-stop>↗ ${esc(linkLabel(x.p))}</a>` : `<span class="badge muted-b" title="Isi link di Kelola daftar">${x.p.linkLabel ? '📄 ' + esc(x.p.linkLabel) : 'Belum ada link'}</span>`}
      </div>
    </div>
    <button class="cb ${x.state === 'done' ? 'on' : ''}" data-lapcb="${x.p.id}" aria-label="Tandai sudah dilaporkan">${x.state === 'done' ? ICON.check : ''}</button>
  </div>`;
}
function bindLapor(root, vm, after) {
  $$('[data-stop]', root).forEach(a => a.onclick = e => e.stopPropagation());
  const open = id => formLapor(Store.get('pelaporan', id), vm, after);
  $$('[data-lap]', root).forEach(el => el.onclick = () => open(el.dataset.lap));
  $$('[data-lapcb]', root).forEach(b => b.onclick = e => { e.stopPropagation(); open(b.dataset.lapcb); });
}
/** Pelaporan bulan ini yang belum dilapor (untuk Beranda). */
function laporBerjalan() {
  return pelaporanList().map(p => statusLapor(p, thisMonth())).filter(x => x && x.state !== 'done');
}
function viewPelaporan(v) {
  const vm = UI.lapVM;
  const items = pelaporanList().map(p => statusLapor(p, vm)).filter(Boolean);
  const nanti = pelaporanList().filter(p => !jadwalLapor(p, vm)).map(p => ({ p, j: nextJadwal(p, vm) })).filter(x => x.j);
  const done = items.filter(x => x.state === 'done').length;
  const order = { late: 0, today: 1, open: 2, soon: 3, done: 4 };
  items.sort((a, b) => order[a.state] - order[b.state] || a.j.batas.localeCompare(b.j.batas) || (a.p.no || 0) - (b.p.no || 0));
  v.innerHTML = `
    <div class="datenav">
      <button class="btn sm" id="lpPrev" aria-label="Bulan sebelumnya">${ICON.left}</button>
      <div class="grow" style="text-align:center"><div class="h2">${fmtBulan(vm)}</div><div class="tiny">bulan pelaporan</div></div>
      <button class="btn sm" id="lpNext" aria-label="Bulan berikutnya">${ICON.right}</button>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="row spread"><div><span class="big-num" style="font-size:28px">${done}</span><span class="muted"> / ${items.length} sudah dilapor</span></div>
        <button class="btn sm" id="bKelola">Kelola daftar</button></div>
      <div class="progress ${items.length && done === items.length ? 'over' : ''}" style="margin-top:10px"><span style="width:${items.length ? done / items.length * 100 : 0}%"></span></div>
    </div>
    <div class="section-title">Wajib lapor bulan ini</div>
    <div>${items.length ? items.map(laporCard).join('') : `<div class="card">${emptyState('sun', 'Tidak ada pelaporan bulan ini')}</div>`}</div>
    ${nanti.length ? `<div class="section-title">Berikutnya</div><div class="card flush list">${nanti.map(x => `<div class="item" data-lapedit="${x.p.id}"><div class="grow"><div class="t">${esc(x.p.nama)}</div><div class="small muted">${esc(x.j.label)} · batas ${fmtTgl(x.j.batas)}</div></div></div>`).join('')}</div>` : ''}
    ${vm !== thisMonth() ? '<button class="btn sm" id="lpNow" style="margin-top:14px">Kembali ke bulan ini</button>' : ''}`;
  $('#lpPrev').onclick = () => { UI.lapVM = shiftYm(vm, -1); render(); };
  $('#lpNext').onclick = () => { UI.lapVM = shiftYm(vm, 1); render(); };
  if ($('#lpNow')) $('#lpNow').onclick = () => { UI.lapVM = thisMonth(); render(); };
  $('#bKelola').onclick = () => kelolaPelaporan();
  $$('[data-lapedit]', v).forEach(el => el.onclick = () => kelolaPelaporan());
  bindLapor(v, vm);
}
function formLapor(p, vm, after) {
  const x = statusLapor(p, vm);
  if (!x) return;
  const k05 = Store.master.kategori.find(k => /pelaporan/i.test(k.nama)) || null;
  const uraianDef = `Melaksanakan pelaporan ${p.nama} ${x.j.label.replace(/^Data /, 'data ')}`;
  if (x.rec) {
    const lg = x.rec.logId ? Store.get('log', x.rec.logId) : null;
    openModal(`${sheetHead(p.nama, x.j.label)}
      <div class="card"><div class="b">✓ Sudah dilaporkan ${fmtTgl(x.rec.tanggal)}</div>
        ${x.rec.catatan ? `<div class="small" style="margin-top:6px;white-space:pre-wrap">${esc(x.rec.catatan)}</div>` : ''}
        ${lg ? `<div class="tiny muted" style="margin-top:6px">Tercatat di Log Harian: ${esc(lg.uraian)}</div>` : ''}</div>
      ${p.link ? `<a class="btn" href="${esc(p.link)}" target="_blank" rel="noopener" style="margin-top:14px">↗ ${esc(linkLabel(p))}</a>` : ''}
      <div style="margin-top:16px">${FOTO_FIELD}</div>
      <div class="sheet-foot"><button class="btn bad" id="bUndo">Batalkan status</button><span class="grow"></span><button class="btn" data-close>Tutup</button><button class="btn pri" id="bSaveFoto">Simpan foto</button></div>`, root => {
      const fp = fotoPicker(root, x.rec.foto);
      $('#bSaveFoto', root).onclick = async () => {
        const cur = Store.get('lapor', x.id);
        const foto = fp.build(`${cur.tanggal}_Pelaporan_${fotoSlug(p.nama)}_${x.j.periode}`);
        await Store.put('lapor', { ...cur, foto });
        await fp.commit('lapor', x.id, cur.tanggal.slice(0, 7));
        closeModal(); toast('Foto bukti disimpan'); render(); after && after();
      };
      $('#bUndo', root).onclick = async () => {
        if (!confirm('Batalkan status sudah lapor? (Log harian yang sudah tercatat tidak ikut terhapus)')) return;
        await Store.del('lapor', x.id); closeModal(); toast('Status dibatalkan'); render(); after && after();
      };
    });
    return;
  }
  openModal(`${sheetHead(`Tandai sudah lapor`, `${p.nama} · ${x.j.label} · batas ${fmtTglPendek(x.j.batas)}`)}
    <form id="fLap" autocomplete="off">
      ${p.link ? `<a class="btn" href="${esc(p.link)}" target="_blank" rel="noopener" style="margin-bottom:14px">↗ Buka ${esc(linkLabel(p))}</a>` : ''}
      <label class="field"><span>Tanggal dilaporkan</span><input type="date" class="input" name="tanggal" value="${today()}" required></label>
      <label class="field"><span>Catatan (opsional)</span><textarea class="input" name="catatan" rows="2" placeholder="mis. capaian 92%, sudah konfirmasi ke PIC"></textarea></label>
      ${FOTO_FIELD}
      <div class="card">
        <label class="check" style="padding-top:0"><input type="checkbox" name="toLog" ${k05 ? 'checked' : ''}><span><b>Catat juga ke Log Harian</b></span></label>
        <div id="lapLog">
          <div class="grid2">
            <label class="field"><span>Durasi (menit)</span><input type="number" class="input" name="durasi" min="1" value="15"></label>
            <label class="field"><span>Kegiatan utama</span><select class="input" name="kategoriId">${katOptions(k05 ? k05.id : '')}</select></label>
          </div>
          <label class="field" style="margin-bottom:0"><span>Rincian kegiatan</span><textarea class="input" name="uraian" rows="2">${esc(uraianDef)}</textarea></label>
        </div>
      </div>
      <div class="sheet-foot"><span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Simpan</button></div>
    </form>`, root => {
    const f = $('#fLap', root);
    const fp = fotoPicker(root, []);
    const tog = () => { $('#lapLog', root).style.display = f.toLog.checked ? '' : 'none'; };
    f.toLog.onchange = tog; tog();
    f.onsubmit = async e => {
      e.preventDefault();
      let logId = '';
      if (f.toLog.checked) {
        const dur = Math.round(Number(f.durasi.value) || 0);
        if (!f.kategoriId.value) return toast('Pilih kegiatan utama untuk log');
        if (!(dur > 0)) return toast('Isi durasi');
        const k = katById(f.kategoriId.value);
        const lg = await Store.put('log', { tanggal: f.tanggal.value, mulai: '', selesai: '', durasi: dur, kategoriId: f.kategoriId.value, raId: (k && k.ra) || '', unit: '', uraian: f.uraian.value.trim(), sumber: 'pelaporan' });
        logId = lg.id;
      }
      const prev = Store.data.lapor.get(x.id);
      const foto = fp.build(`${f.tanggal.value}_Pelaporan_${fotoSlug(p.nama)}_${x.j.periode}`);
      await Store.put('lapor', { ...(prev || {}), id: x.id, deleted: 0, pelaporanId: p.id, periode: x.j.periode, tanggal: f.tanggal.value, catatan: f.catatan.value.trim(), logId, foto });
      await fp.commit('lapor', x.id, f.tanggal.value.slice(0, 7));
      closeModal(); toast(`${p.nama} ditandai sudah lapor ✓`); render(); after && after();
    };
  });
}
function kelolaPelaporan() {
  const rows = pelaporanList(true).map(p => ({ ...p }));
  const removed = [];
  const draw = root => {
    $('#kpRows', root).innerHTML = rows.map((p, i) => `
      <div class="master-row ${p.aktif === false ? 'off' : ''}" data-i="${i}">
        <div class="row" style="align-items:flex-start">
          <input class="input" style="width:58px" type="number" data-k="no" value="${p.no || i + 1}" aria-label="No">
          <input class="input grow" data-k="nama" value="${esc(p.nama)}" placeholder="Nama pelaporan">
        </div>
        <div class="grid2" style="margin-top:6px">
          <input class="input" data-k="link" value="${esc(p.link || '')}" placeholder="Link (https://…)">
          <input class="input" data-k="linkLabel" value="${esc(p.linkLabel || '')}" placeholder="Nama link / file">
        </div>
        <div class="row wrap" style="margin-top:6px">
          <select class="input" data-k="frek" style="width:auto"><option value="bulanan" ${p.frek !== 'triwulan' ? 'selected' : ''}>Setiap bulan</option><option value="triwulan" ${p.frek === 'triwulan' ? 'selected' : ''}>Setiap triwulan</option></select>
          <label class="small">Tgl mulai <input class="input" style="width:64px;display:inline-block" type="number" min="0" max="31" data-k="tglMulai" value="${p.tglMulai || ''}" placeholder="–"></label>
          <label class="small">Batas tgl <input class="input" style="width:64px;display:inline-block" type="number" min="1" max="31" data-k="tglBatas" value="${p.tglBatas || 10}"></label>
          <label class="check small" style="padding:0"><input type="checkbox" data-k="aktif" ${p.aktif !== false ? 'checked' : ''}> Aktif</label>
          <span class="grow"></span><button type="button" class="btn sm bad" data-del="${i}">Hapus</button>
        </div>
      </div>`).join('');
    $$('[data-del]', root).forEach(b => b.onclick = () => { collect(root); const [r] = rows.splice(b.dataset.del, 1); if (r.id) removed.push(r.id); draw(root); });
  };
  const collect = root => $$('#kpRows .master-row', root).forEach(el => {
    const o = rows[el.dataset.i];
    $$('[data-k]', el).forEach(inp => { const k = inp.dataset.k; o[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Number(inp.value) || 0 : inp.value.trim(); });
  });
  openModal(`${sheetHead('Kelola daftar pelaporan', 'Triwulan: dilapor bulan Jan, Apr, Jul, Okt untuk triwulan sebelumnya')}
    <div id="kpRows"></div>
    <button class="btn sm" id="kpAdd">${ICON.plus} Tambah pelaporan</button>
    <div class="sheet-foot"><span class="grow"></span><button class="btn" data-close>Batal</button><button class="btn pri" id="kpSave">Simpan</button></div>`, root => {
    draw(root);
    $('#kpAdd', root).onclick = () => { collect(root); rows.push({ no: rows.length + 1, nama: '', link: '', linkLabel: '', frek: 'bulanan', tglMulai: 0, tglBatas: 10, aktif: true }); draw(root); $$('[data-k=nama]', root).pop().focus(); };
    $('#kpSave', root).onclick = async () => {
      collect(root);
      if (rows.some(r => !r.nama)) return toast('Nama pelaporan masih ada yang kosong');
      if (rows.some(r => r.link && !/^https?:\/\//i.test(r.link))) return toast('Link harus diawali https://');
      for (const r of rows) {
        const old = r.id && Store.get('pelaporan', r.id);
        const { _dirty, ...cmp } = old || {};
        if (!old || JSON.stringify({ ...cmp, ...r }) !== JSON.stringify(cmp)) await Store.put('pelaporan', { ...(old || {}), ...r });
      }
      for (const id of removed) await Store.del('pelaporan', id);
      closeModal(); toast('Daftar pelaporan disimpan'); render();
    };
  }, { wide: true });
}

// ---------- Editor teks kaya (tebal, miring, warna, stabilo, checklist) ----------
const RT_TEXT = [['#2b2622', 'Hitam'], ['#d93025', 'Merah'], ['#1a73e8', 'Biru'], ['#188038', 'Hijau'], ['#e37400', 'Oranye'], ['#8e24aa', 'Ungu']];
const RT_MARK = [['#fff176', 'Kuning'], ['#b9f6ca', 'Hijau'], ['#ffcdd2', 'Merah muda'], ['#bbdefb', 'Biru'], ['#ffe0b2', 'Oranye']];
const RT_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'UL', 'OL', 'LI', 'DIV', 'P', 'BR', 'SPAN', 'FONT', 'MARK', 'H3', 'H4']);
/** Bersihkan HTML: hanya format teks yang diizinkan (tanpa skrip, link, gambar). */
function sanitizeRich(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const walk = node => {
    [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) return;
      if (ch.nodeType !== 1) { ch.remove(); return; }
      walk(ch);
      if (!RT_TAGS.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); return; }
      const keep = {};
      const col = ch.style && ch.style.color, bg = ch.style && ch.style.backgroundColor;
      if (col) keep.color = col;
      if (bg) keep.bg = bg;
      if (ch.tagName === 'FONT' && ch.getAttribute('color')) keep.color = ch.getAttribute('color');
      const isCk = ch.classList.contains('ck'), done = ch.getAttribute('data-done') === '1';
      const st = ch.style || {};
      const wraps = [];
      if (/^(bold|[6-9]00)$/.test(st.fontWeight || '')) wraps.push('b');
      if (st.fontStyle === 'italic') wraps.push('i');
      const deco = `${st.textDecorationLine || ''} ${st.textDecoration || ''}`;
      if (/underline/.test(deco)) wraps.push('u');
      if (/line-through/.test(deco)) wraps.push('s');
      [...ch.attributes].forEach(a => ch.removeAttribute(a.name));
      wraps.forEach(tag => { const w = doc.createElement(tag); while (ch.firstChild) w.appendChild(ch.firstChild); ch.appendChild(w); });
      if (keep.color) ch.style.color = keep.color;
      if (keep.bg) ch.style.backgroundColor = keep.bg;
      if (isCk) { ch.className = 'ck'; ch.setAttribute('data-done', done ? '1' : '0'); }
    });
  };
  const root = doc.body.firstChild; walk(root);
  return root.innerHTML;
}
/** Catatan lama (teks biasa, "- [ ] tugas") menjadi HTML. */
function plainToRich(txt) {
  return String(txt || '').split('\n').map(l => {
    const m = l.match(/^\s*[-*]\s*\[( |x|X)\]\s*(.*)$/);
    if (m) return `<div class="ck" data-done="${m[1] !== ' ' ? 1 : 0}">${esc(m[2]) || '<br>'}</div>`;
    return `<div>${esc(l) || '<br>'}</div>`;
  }).join('');
}
/** HTML catatan menjadi teks biasa (untuk pencarian, salin, Google Sheets). */
function richToPlain(html) {
  const d = document.createElement('div'); d.innerHTML = html || '';
  d.querySelectorAll('.ck').forEach(el => el.prepend(el.getAttribute('data-done') === '1' ? '☑ ' : '☐ '));
  d.querySelectorAll('ol').forEach(ol => [...ol.children].forEach((li, i) => li.prepend(`${i + 1}. `)));
  d.querySelectorAll('ul > li').forEach(li => li.prepend('• '));
  d.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  d.querySelectorAll('div, p, li, h3, h4').forEach(el => el.append('\n'));
  return d.textContent.replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
}
const noteHtml = n => n.isiHtml ? sanitizeRich(n.isiHtml) : plainToRich(n.isi);
const RT_BTN = (cmd, label, title, extra = '') => `<button type="button" class="rtb" data-cmd="${cmd}" title="${title}" aria-label="${title}" ${extra}>${label}</button>`;
function richToolbar() {
  return `<div class="rt-bar" role="toolbar" aria-label="Format teks">
    ${RT_BTN('bold', '<b>B</b>', 'Tebal (Ctrl+B)')}${RT_BTN('italic', '<i>I</i>', 'Miring (Ctrl+I)')}${RT_BTN('underline', '<u>U</u>', 'Garis bawah (Ctrl+U)')}${RT_BTN('strikeThrough', '<s>S</s>', 'Coret')}
    <span class="rt-sep"></span>
    ${RT_BTN('heading', 'H', 'Sub judul')}${RT_BTN('insertUnorderedList', '•≡', 'Daftar poin')}${RT_BTN('insertOrderedList', '1≡', 'Daftar nomor')}${RT_BTN('checklist', '☑', 'Checklist')}
    <span class="rt-sep"></span>
    <span class="rt-pop"><button type="button" class="rtb" data-pop="warna" title="Warna huruf" aria-label="Warna huruf"><span class="rt-a">A</span></button>
      <span class="rt-menu" data-menu="warna">${RT_TEXT.map(([c, l]) => `<button type="button" class="rt-sw" data-color="${c}" title="${l}" aria-label="Huruf ${l}" style="background:${c}"></button>`).join('')}</span></span>
    <span class="rt-pop"><button type="button" class="rtb" data-pop="stabilo" title="Stabilo" aria-label="Stabilo"><span class="rt-hl">ab</span></button>
      <span class="rt-menu" data-menu="stabilo">${RT_MARK.map(([c, l]) => `<button type="button" class="rt-sw" data-mark="${c}" title="Stabilo ${l}" aria-label="Stabilo ${l}" style="background:${c}"></button>`).join('')}<button type="button" class="rt-sw none" data-mark="transparent" title="Hapus stabilo" aria-label="Hapus stabilo">✕</button></span></span>
    ${RT_BTN('removeFormat', 'T<sub>x</sub>', 'Hapus format')}
  </div>`;
}
function bindRichEditor(root, ed) {
  try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch {}
  let saved = null;
  const save = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
  const restore = () => { ed.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
  const exec = (c, v = null) => { restore(); document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); save(); refresh(); };
  const refresh = () => $$('.rtb[data-cmd]', root).forEach(b => {
    const c = b.dataset.cmd; let on = false;
    try { on = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].includes(c) && document.queryCommandState(c); } catch {}
    b.classList.toggle('on', on);
  });
  ed.addEventListener('keyup', () => { save(); refresh(); });
  ed.addEventListener('mouseup', () => { save(); refresh(); });
  ed.addEventListener('input', save);
  document.addEventListener('selectionchange', function h() { if (!ed.isConnected) return document.removeEventListener('selectionchange', h); if (document.activeElement === ed) { save(); refresh(); } });
  // tombol toolbar tidak boleh mencuri seleksi
  $$('.rt-bar button', root).forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
  $$('.rtb[data-cmd]', root).forEach(b => b.onclick = () => {
    const c = b.dataset.cmd;
    if (c === 'heading') { restore(); const blk = document.queryCommandValue('formatBlock').toLowerCase(); exec('formatBlock', blk === 'h3' ? 'div' : 'h3'); return; }
    if (c === 'checklist') { toggleChecklist(); return; }
    if (c === 'removeFormat') { exec('removeFormat'); exec('hiliteColor', 'transparent'); return; }
    exec(c);
  });
  $$('[data-pop]', root).forEach(b => b.onclick = () => {
    const m = $(`[data-menu="${b.dataset.pop}"]`, root); const open = !m.classList.contains('open');
    $$('.rt-menu', root).forEach(x => x.classList.remove('open')); m.classList.toggle('open', open);
  });
  $$('[data-color]', root).forEach(b => b.onclick = () => { exec('foreColor', b.dataset.color); b.closest('.rt-menu').classList.remove('open'); });
  $$('[data-mark]', root).forEach(b => b.onclick = () => { exec('hiliteColor', b.dataset.mark); b.closest('.rt-menu').classList.remove('open'); });
  // checklist: ubah baris yang dipilih menjadi item centang, atau sebaliknya
  const blockOf = n => { while (n && n !== ed) { if (n.nodeType === 1 && /^(DIV|P|H3|H4|LI)$/.test(n.tagName) && n.parentNode === ed) return n; n = n.parentNode; } return null; };
  function toggleChecklist() {
    restore();
    const s = getSelection(); if (!s.rangeCount) return;
    let b = blockOf(s.anchorNode);
    if (!b) { exec('formatBlock', 'div'); b = blockOf(getSelection().anchorNode); }
    if (!b) {
      const d = document.createElement('div'); d.className = 'ck'; d.dataset.done = '0'; d.innerHTML = '<br>'; ed.appendChild(d);
      const rg = document.createRange(); rg.setStart(d, 0); s.removeAllRanges(); s.addRange(rg); save(); return;
    }
    if (b.classList.contains('ck')) { b.classList.remove('ck'); b.removeAttribute('data-done'); }
    else { b.classList.add('ck'); b.dataset.done = '0'; }
    save();
  }
  // klik kotak centang (di sisi kiri baris checklist)
  ed.addEventListener('click', e => {
    const ck = e.target.closest && e.target.closest('.ck');
    if (!ck || !ed.contains(ck)) return;
    const r = ck.getBoundingClientRect();
    if (e.clientX - r.left < 26) { ck.dataset.done = ck.dataset.done === '1' ? '0' : '1'; e.preventDefault(); }
  });
  // Enter pada item checklist kosong = keluar dari checklist
  ed.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    const b = blockOf(getSelection().anchorNode);
    if (b && b.classList.contains('ck') && !b.textContent.trim()) { e.preventDefault(); b.classList.remove('ck'); b.removeAttribute('data-done'); }
    else if (b && b.classList.contains('ck')) setTimeout(() => { const nb = blockOf(getSelection().anchorNode); if (nb && nb !== b && nb.classList.contains('ck')) nb.dataset.done = '0'; }, 0);
  });
  // tempel dari luar: bersihkan format yang tidak didukung
  ed.addEventListener('paste', e => {
    const html = e.clipboardData && e.clipboardData.getData('text/html');
    const txt = e.clipboardData && e.clipboardData.getData('text/plain');
    if (!html && !txt) return;
    e.preventDefault();
    document.execCommand('insertHTML', false, html ? sanitizeRich(html) : plainToRich(txt));
  });
  root.addEventListener('click', e => { if (!e.target.closest('.rt-pop')) $$('.rt-menu', root).forEach(x => x.classList.remove('open')); });
}

// =====================================================================
// CATATAN LEPAS
// =====================================================================
const WARNA_NOTE = [['putih', 'Putih'], ['salmon', 'Salmon'], ['mint', 'Mint'], ['sky', 'Biru'], ['peach', 'Peach']];
const PIN_SVG = '<svg class="pin" viewBox="0 0 24 24"><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/></svg>';
UI.noteCari = ''; UI.noteTag = '';
function noteTags(n) { return String(n.tag || '').split(',').map(t => t.trim()).filter(Boolean); }
function noteCard(n) {
  const tg = noteTags(n);
  const d = new Date(n.updatedAt || n.createdAt || Date.now());
  return `<article class="ncard n-${n.warna || 'putih'}" data-note="${n.id}" tabindex="0">
    ${n.pin ? PIN_SVG : ''}
    ${n.judul ? `<div class="nt">${esc(n.judul)}</div>` : ''}
    <div class="ni rt">${noteHtml(n)}</div>
    <div class="nf">${tg.map(t => `<span class="badge">#${esc(t)}</span>`).join('')}<span>${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)} · ${pad(d.getHours())}.${pad(d.getMinutes())}</span></div>
  </article>`;
}
function viewCatatan(v) {
  const all = Store.all('catatan').sort((a, b) => b.updatedAt - a.updatedAt);
  const tags = [...new Set(all.flatMap(noteTags))].sort((a, b) => a.localeCompare(b));
  const q = UI.noteCari.toLowerCase();
  const list = all.filter(n => (!UI.noteTag || noteTags(n).includes(UI.noteTag)) && (!q || `${n.judul} ${n.isi} ${n.tag}`.toLowerCase().includes(q)));
  const pinned = list.filter(n => n.pin), rest = list.filter(n => !n.pin);
  v.innerHTML = `
    <input class="input" id="nCari" placeholder="Cari catatan…" value="${esc(UI.noteCari)}">
    ${tags.length ? `<div class="chips" style="margin-top:10px"><button class="chip ${!UI.noteTag ? 'on' : ''}" data-tag="">Semua (${all.length})</button>${tags.map(t => `<button class="chip ${UI.noteTag === t ? 'on' : ''}" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}
    ${pinned.length ? `<div class="section-title">Disematkan</div><div class="notes">${pinned.map(noteCard).join('')}</div>` : ''}
    ${rest.length ? `${pinned.length ? '<div class="section-title">Lainnya</div>' : '<div style="height:16px"></div>'}<div class="notes">${rest.map(noteCard).join('')}</div>` : ''}
    ${!list.length ? `<div class="card" style="margin-top:16px">${all.length ? emptyState('paper', 'Tidak ada yang cocok') : emptyState('paper', 'Belum ada catatan', 'Tulis ide, info rapat, nomor penting, atau checklist kecil di sini.')}</div>` : ''}
    <button class="fab" id="fabNote" aria-label="Catatan baru">${ICON.plus}</button>`;
  $('#nCari').oninput = e => { UI.noteCari = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#nCari'); el.focus(); el.setSelectionRange(pos, pos); };
  $$('[data-tag]', v).forEach(b => b.onclick = () => { UI.noteTag = b.dataset.tag; render(); });
  $$('[data-note]', v).forEach(el => {
    el.onclick = () => formNote(Store.get('catatan', el.dataset.note));
    el.onkeydown = e => { if (e.key === 'Enter') formNote(Store.get('catatan', el.dataset.note)); };
  });
  $('#fabNote').onclick = () => formNote(null);
}
function formNote(rec) {
  const isNew = !rec;
  const r = rec ? { ...rec } : { judul: '', isi: '', warna: 'putih', pin: false, tag: UI.noteTag || '' };
  const allTags = [...new Set(Store.all('catatan').flatMap(noteTags))];
  openModal(`
    ${sheetHead(isNew ? 'Catatan baru' : 'Ubah catatan', isNew ? '' : 'Terakhir diubah ' + new Date(r.updatedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}
    <form id="fNote" autocomplete="off">
      <div class="note-cols"><div class="note-main">
        <label class="field"><span>Judul (opsional)</span><input class="input" name="judul" value="${esc(r.judul)}" placeholder="mis. Info rapat komite"></label>
        <div class="field"><span>Isi catatan</span>
          <div class="rt-wrap n-${r.warna || 'putih'}" id="rtWrap">${richToolbar()}
            <div class="rt-ed rt" id="rtEd" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Isi catatan" data-ph="Tulis apa saja…">${noteHtml(r)}</div>
          </div>
          <div class="hint">Pilih teks lalu tekan tombol format. Ketuk kotak ☐ di depan baris checklist untuk mencentang.</div>
        </div>
      </div><div class="note-side">
        <div class="field"><span>Warna kartu</span><div class="swatches">${WARNA_NOTE.map(([k, l]) => `<input type="radio" name="warna" id="w-${k}" value="${k}" ${r.warna === k ? 'checked' : ''}><label for="w-${k}" class="n-${k}" title="${l}" aria-label="${l}"></label>`).join('')}</div></div>
        <label class="field"><span>Tag (pisahkan dengan koma)</span><input class="input" name="tag" list="dlTag" value="${esc(r.tag || '')}" placeholder="mis. rapat, INM"><datalist id="dlTag">${allTags.map(t => `<option value="${esc(t)}">`).join('')}</datalist></label>
        <label class="check"><input type="checkbox" name="pin" ${r.pin ? 'checked' : ''}><span>Sematkan di atas</span></label>
      </div></div>
      <div class="sheet-foot">
        ${isNew ? '' : `<button type="button" class="btn bad" id="bDel">Hapus</button><button type="button" class="btn" id="bCopy">${ICON.copy} Salin</button>`}
        <span class="grow"></span><button type="button" class="btn" data-close>Batal</button><button class="btn pri">Simpan</button>
      </div>
    </form>`, root => {
    const f = $('#fNote', root);
    const ed = $('#rtEd', root);
    if (!ed.innerHTML.trim()) ed.innerHTML = '<div><br></div>';
    bindRichEditor(root, ed);
    $$('[name=warna]', root).forEach(i => i.onchange = () => { $('#rtWrap', root).className = 'rt-wrap n-' + i.value; });
    if (isNew) setTimeout(() => ed.focus(), 60);
    f.onsubmit = async e => {
      e.preventDefault();
      const html = sanitizeRich(ed.innerHTML);
      const isi = richToPlain(html);
      const judul = f.judul.value.trim();
      if (!judul && !isi.trim()) return toast('Catatan masih kosong');
      await Store.put('catatan', { ...r, judul, isi, isiHtml: html, warna: f.warna.value || 'putih', tag: noteTags({ tag: f.tag.value }).join(', '), pin: f.pin.checked });
      closeModal(); toast('Catatan tersimpan'); render();
    };
    if (!isNew) {
      $('#bDel', root).onclick = async () => { if (!confirm('Hapus catatan ini?')) return; await Store.del('catatan', r.id); closeModal(); toast('Dihapus'); render(); };
      $('#bCopy', root).onclick = () => copyText([f.judul.value, richToPlain(sanitizeRich(ed.innerHTML))].filter(Boolean).join('\n\n'));
    }
  }, { wide: true });
}

// =====================================================================
// LAPORAN & EXPORT EXCEL
// =====================================================================
function eoBulanTeks(ym, it, withHead = true) {
  const bln = BULAN[Number(ym.slice(5, 7)) - 1].slice(0, 3);
  return (withHead ? `${it.ra.no === '-' ? '' : it.ra.no + '. '}${it.ra.nama}\n` : '') + it.lines.map(x => `- ${x.teks} (${rangeTgl(x.dates)} ${bln})`).join('\n');
}
function eoBulanSection(ym) {
  const R = eofficeBulan(ym);
  return `<div class="section-title">Rekap E-Office bulanan · ${R.items.length} rencana aksi${R.items.length ? `<button class="btn sm" id="bCopyEoB" style="margin-left:auto">${ICON.copy} Salin semua</button>` : ''}</div>
    ${R.items.length ? `<div class="card flush">${R.items.map((it, i) => `
      <div class="eo-row">
        <div><div class="eo-ra">${it.ra.no === '-' ? '' : it.ra.no + '. '}${esc(it.ra.nama)}</div>
          <div class="tiny muted" style="margin:2px 0 4px">${it.n} kegiatan · ${it.hari} hari · ${fmtMenit(it.menit)}</div>
          <div class="eo-txt">${esc(eoBulanTeks(ym, it, false))}</div></div>
        <button class="btn sm ghost" data-copyeob="${i}" aria-label="Salin">${ICON.copy}</button>
      </div>`).join('')}</div>
      <div class="hint">Uraian yang sama dalam sebulan digabung, tanggalnya ditulis di belakang (mis. "2–4, 9 Des").</div>`
      : `<div class="card">${emptyState('paper', 'Belum ada kegiatan bulan ini')}</div>`}`;
}
function rapatTeks(ym, list) {
  return `*Daftar rapat yang dihadiri — ${fmtBulan(ym)}*\n\n` + list.map((l, i) =>
    `${i + 1}. ${fmtTgl(l.tanggal)}${l.mulai ? `, ${l.mulai}${l.selesai ? '–' + l.selesai : ''}` : ''}\n   ${l.uraian || '(tanpa topik)'}${l.unit ? `\n   Tempat: ${l.unit}` : ''}${l.notulen ? `\n   Hasil: ${l.notulen.replace(/\n/g, '; ')}` : ''}`).join('\n\n');
}
function rapatSection(ym) {
  const list = rapatList(ym);
  const tot = list.reduce((a, l) => a + (Number(l.durasi) || 0), 0);
  return `<div class="section-title">Rapat yang dihadiri · ${list.length}${list.length ? `<button class="btn sm" id="bCopyRapat" style="margin-left:auto">${ICON.copy} Salin daftar</button>` : ''}</div>
    ${list.length ? `<div class="card flush"><table class="ttbl rtbl">
      <thead><tr><th class="c-no">No</th><th class="r-tg">Tanggal & jam</th><th>Topik / agenda</th><th class="r-tp">Tempat</th><th class="r-du">Durasi</th></tr></thead>
      <tbody>${list.map((l, i) => `<tr data-rlog="${l.id}" class="ckrow">
        <td class="c-no">${i + 1}</td>
        <td class="r-tg"><b>${fmtTglPendek(l.tanggal)}</b><br><span class="tiny muted">${HARI[parseYmd(l.tanggal).getDay()]}${l.mulai ? ' · ' + l.mulai + (l.selesai ? '–' + l.selesai : '') : ''}</span></td>
        <td><div class="b">${esc(l.uraian || '(tanpa topik)')}</div>${l.notulen ? `<div class="small muted clamp2" style="white-space:pre-wrap">${esc(l.notulen)}</div>` : ''}</td>
        <td class="r-tp">${esc(l.unit || '—')}</td>
        <td class="r-du">${fmtMenit(l.durasi)}</td></tr>`).join('')}</tbody></table>
      <div class="small muted" style="padding:9px 14px;border-top:1px solid #2b262233">Total ${fmtMenit(tot)} · ketuk baris untuk melihat/ubah notulen</div></div>`
      : `<div class="card">${emptyState('paper', 'Belum ada rapat bulan ini', 'Catat lewat Log Harian dengan kegiatan "Menghadiri Briefing/Rapat/Diskusi".')}</div>`}`;
}
UI.sheetUrl = {};
function viewLaporan(v) {
  const ym = UI.lapMonth;
  const M = buildMatrix(ym);
  const kerja = M.days.filter(d => !d.weekend && !d.status);
  const target = Number(Store.settings.target) || 14;
  const url = UI.sheetUrl[ym] || Store.meta.reportUrl;
  const gs = Sync.configured()
    ? `<div class="row" style="align-items:flex-start;gap:12px">
        <div class="avatar av-3">${ICON.sheet}</div>
        <div class="grow"><div class="h2">Laporan di Google Sheets</div>
          <div class="small muted">Tab <b>Poin ${ym}</b>, <b>E-Office ${ym}</b> dan <b>Cek Data</b> diperbarui otomatis ±10 menit setelah ada perubahan.</div></div>
      </div>
      <div class="row wrap" style="margin-top:12px">
        <button class="btn pri" id="bGs">${ICON.sync} Perbarui sekarang</button>
        ${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener" id="aGs">Buka Google Sheets ${ICON.right}</a>` : ''}
      </div>
      <div class="hint" id="gsInfo">${url ? '' : 'Laporan dibuat saat pertama kali diperbarui.'}</div>`
    : `<div class="row" style="align-items:flex-start;gap:12px"><div class="avatar av-1">${ICON.sheet}</div>
        <div class="grow"><div class="h2">Laporan otomatis di Google Sheets</div>
        <div class="small muted">Hubungkan aplikasi ke Google Sheets dulu, nanti laporan bulanan terbentuk sendiri.</div>
        <a class="btn sm" href="#pengaturan" style="margin-top:10px">Hubungkan</a></div></div>`;
  v.innerHTML = `
    <div class="row">
      <input type="month" class="input" id="lapM" value="${ym}" style="max-width:200px">
      <span class="grow"></span>
      <div class="right"><div class="big-num" style="font-size:28px">${fmtNum(M.total)}</div><div class="tiny muted">poin · ${M.days.filter(d => d.hasData).length}/${kerja.length} hari kerja terisi</div></div>
    </div>
    <div class="card" style="margin-top:14px">${gs}</div>
    <div class="section-title">Pratinjau poin harian · target ${target}/hari</div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>No</th><th class="kat">Kegiatan</th>${M.days.map(d => `<th class="${d.weekend || d.status === 'libur' ? 'wk' : d.status ? 'st' : ''}" title="${HARI[d.dow]}">${d.d}</th>`).join('')}<th>Total</th></tr></thead>
      <tbody>${M.rows.map(r => `<tr><td>${r.k.no}</td><td class="kat" title="${esc(r.k.nama)}">${esc(katShort(r.k))}</td>${r.vals.map((val, i) => {
        const d = M.days[i];
        const cls = d.weekend || d.status === 'libur' ? 'wk' : d.status && !d.hasData ? 'st' : '';
        return `<td class="${cls}">${val ? fmtNum(val) : d.status && !d.hasData && r === M.rows[0] ? STATUS_HARI[d.status].excel : ''}</td>`;
      }).join('')}<td class="b">${r.total ? fmtNum(r.total) : 0}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td class="kat">Jumlah capaian poin harian</td>${M.dayTotals.map(t => `<td>${fmtNum(t)}</td>`).join('')}<td>${fmtNum(M.total)}</td></tr></tfoot>
    </table></div>
    <div class="hint">Merah = akhir pekan / libur. Atur cuti, sakit, dinas luar, atau libur nasional lewat status hari di menu Log Harian.</div>
    ${eoBulanSection(ym)}
    ${rapatSection(ym)}
    <div class="row wrap" style="margin-top:16px"><button class="btn sm" id="bXls">${ICON.dl} Download .xlsx (cadangan offline)</button></div>`;
  { const R = eofficeBulan(ym);
    if ($('#bCopyEoB')) $('#bCopyEoB').onclick = () => copyText(`*Rekap E-Office ${fmtBulan(ym)}*\n\n` + R.items.map(it => eoBulanTeks(ym, it)).join('\n\n'));
    $$('[data-copyeob]', v).forEach(b => b.onclick = () => copyText(eoBulanTeks(ym, R.items[b.dataset.copyeob], false))); }
  if ($('#bCopyRapat')) $('#bCopyRapat').onclick = () => copyText(rapatTeks(ym, rapatList(ym)));
  $$('[data-rlog]', v).forEach(tr => tr.onclick = () => formLog(Store.get('log', tr.dataset.rlog)));
  if ($('#bGs')) $('#bGs').onclick = async () => {
    const b = $('#bGs'); b.disabled = true; b.innerHTML = `${ICON.sync} Memperbarui…`;
    try {
      await Sync.run();
      if (Sync.status === 'error') throw new Error(Sync.error);
      const j = await Sync.call({ action: 'report', ym, ctx: syncCtx() });
      UI.sheetUrl[ym] = j.sheetUrl || j.url;
      if (j.reportUrl) await Store.setMeta('reportUrl', j.reportUrl);
      render(); toast('Laporan di Google Sheets sudah diperbarui');
    } catch (e) {
      b.disabled = false; b.innerHTML = `${ICON.sync} Perbarui sekarang`;
      $('#gsInfo').innerHTML = `<span style="color:var(--bad)">Gagal: ${esc(e.message)}</span>`;
    }
  };
  $('#lapM').onchange = e => { if (e.target.value) { UI.lapMonth = e.target.value; render(); } };
  $('#bXls').onclick = () => {
    try { exportBulanan(ym); toast('File Excel dibuat'); }
    catch (e) { console.error(e); alert('Gagal membuat Excel: ' + e.message); }
  };
}

function exportBulanan(ym) {
  const s = Store.settings;
  const M = buildMatrix(ym);
  const wb = new XLSXMini.Workbook();
  const T = { border: true, v: 'center' };
  const HEAD = { ...T, bold: true, h: 'center', fill: 'F2F1EC', wrap: true };
  const RED = '990000';
  const N = M.days.length;
  const C0 = 5, CT = C0 + N; // kolom tanggal pertama & kolom Total
  const ref = XLSXMini.ref;

  // ---- Sheet 1: Poin Harian ----
  const sh = wb.addSheet('Poin Harian');
  sh.landscape = true;
  sh.set(1, 1, `LOG KEGIATAN HARIAN — ${fmtBulan(ym).toUpperCase()}`, { bold: true, size: 13 });
  const ident = [s.nama && `Nama: ${s.nama}`, s.nip && `NIP: ${s.nip}`, s.jabatan && `Jabatan: ${s.jabatan}`, s.unitKerja && `Unit: ${s.unitKerja}`].filter(Boolean).join('     ');
  if (ident) sh.set(2, 1, ident, { size: 10 });
  const R1 = 4, R2 = 5, RD = 6;
  [['No', 1], ['Kegiatan', 2], ['Menit', 3], ['Poin', 4]].forEach(([t, c]) => { sh.set(R1, c, t, HEAD); sh.set(R2, c, null, HEAD); sh.merge(R1, c, R2, c); });
  sh.set(R1, C0, 'Tanggal', HEAD);
  for (let c = C0 + 1; c < CT; c++) sh.set(R1, c, null, HEAD);
  sh.merge(R1, C0, R1, CT - 1);
  M.days.forEach((d, i) => {
    const red = d.weekend || d.status === 'libur';
    sh.set(R2, C0 + i, d.d, red ? { ...HEAD, fill: RED, color: 'FFFFFF' } : HEAD);
  });
  sh.set(R1, CT, 'Total', HEAD); sh.set(R2, CT, null, HEAD); sh.merge(R1, CT, R2, CT);

  const nR = M.rows.length;
  const lastR = RD + nR - 1;
  M.rows.forEach((r, i) => {
    const row = RD + i;
    sh.set(row, 1, r.k.no, { ...T, h: 'center' });
    sh.set(row, 2, r.k.nama, { ...T, wrap: true });
    sh.set(row, 3, r.k.menit, { ...T, h: 'center' });
    sh.set(row, 4, r.k.poin, { ...T, h: 'center', numFmt: '0.0' });
    r.vals.forEach((val, j) => {
      const d = M.days[j];
      const red = d.weekend || d.status === 'libur';
      sh.set(row, C0 + j, val || null, red ? { ...T, h: 'center', fill: RED, color: 'FFFFFF' } : { ...T, h: 'center' });
    });
    sh.set(row, CT, r.total, { ...T, h: 'center', bold: true }, `SUM(${ref(row, C0)}:${ref(row, CT - 1)})`);
    const len = r.k.nama.length;
    sh.height(row, len > 150 ? 62 : len > 100 ? 47 : len > 50 ? 31 : 16);
  });
  // cuti/sakit/DL: gabungkan kolom vertikal dengan label (seperti "CUTI" di form)
  M.days.forEach((d, j) => {
    if (!d.status || d.status === 'libur' || d.hasData || !nR) return;
    const col = C0 + j;
    sh.set(RD, col, STATUS_HARI[d.status].excel, { ...T, h: 'center', v: 'center', bold: true, rotate: 255, fill: 'F2F2F2' });
    for (let r = RD + 1; r <= lastR; r++) sh.set(r, col, null, { ...T, fill: 'F2F2F2' });
    sh.merge(RD, col, lastR, col);
  });
  const RJ = lastR + 1, RV = lastR + 2;
  sh.set(RJ, 1, 'Jumlah Capaian Poin Harian :', { ...T, bold: true, h: 'right' });
  sh.set(RV, 1, 'Validasi Kasi / Paraf :', { ...T, bold: true, h: 'right' });
  for (let c = 2; c <= 4; c++) { sh.set(RJ, c, null, T); sh.set(RV, c, null, T); }
  sh.merge(RJ, 1, RJ, 4); sh.merge(RV, 1, RV, 4);
  M.days.forEach((d, j) => {
    sh.set(RJ, C0 + j, M.dayTotals[j], { ...T, h: 'center', bold: true }, nR ? `SUM(${ref(RD, C0 + j)}:${ref(lastR, C0 + j)})` : undefined);
    sh.set(RV, C0 + j, null, T);
  });
  sh.set(RJ, CT, M.total, { ...T, h: 'center', bold: true, fill: 'E3EFEC' }, `SUM(${ref(RJ, C0)}:${ref(RJ, CT - 1)})`);
  sh.set(RV, CT, null, T);
  sh.height(RV, 28);
  sh.width(1, 5).width(2, 50).width(3, 7).width(4, 6).width(CT, 8);
  for (let c = C0; c < CT; c++) sh.width(c, 4.6);
  sh.freeze(RD, C0);

  // ---- Sheet 2: E-Office ----
  const eo = wb.addSheet('E-Office');
  eo.set(1, 1, `RINCIAN KEGIATAN HARIAN (E-OFFICE) — ${fmtBulan(ym).toUpperCase()}`, { bold: true, size: 13 });
  ['Tanggal', 'No', 'Rencana Aksi', 'Rincian Kegiatan Harian', 'Menit'].forEach((t, i) => eo.set(3, i + 1, t, HEAD));
  let er = 4;
  M.days.forEach(d => {
    const x = eofficeHari(d.ds);
    const items = x.items.filter(it => it.teks);
    if (x.tanpa.length) items.push({ ra: { no: '-', nama: '(Belum dipilih rencana aksi)' }, teks: rincianTeks(x.tanpa), menit: x.tanpa.reduce((a, l) => a + (Number(l.durasi) || 0), 0) });
    if (!items.length) return;
    const start = er;
    items.forEach(it => {
      eo.set(er, 1, er === start ? fmtTgl(d.ds) : null, { ...T, v: 'top', wrap: true, bold: true });
      eo.set(er, 2, it.ra.no, { ...T, h: 'center', v: 'top' });
      eo.set(er, 3, it.ra.nama, { ...T, v: 'top', wrap: true });
      eo.set(er, 4, it.teks, { ...T, v: 'top', wrap: true });
      eo.set(er, 5, it.menit, { ...T, h: 'center', v: 'top' });
      const lines = Math.max(Math.ceil(it.ra.nama.length / 45), it.teks.split('\n').reduce((a, l) => a + Math.ceil((l.length || 1) / 60), 0));
      eo.height(er, Math.max(16, lines * 15 + 2));
      er++;
    });
    eo.merge(start, 1, er - 1, 1);
  });
  if (er === 4) eo.set(4, 1, 'Belum ada data bulan ini', { italic: true, color: '808080' });
  eo.width(1, 16).width(2, 5).width(3, 45).width(4, 62).width(5, 8);
  eo.freeze(4, 1);

  // ---- Sheet 3: Log Detail ----
  const lg = wb.addSheet('Log Detail');
  const H3 = ['Tanggal', 'Mulai', 'Selesai', 'Menit', 'No', 'Kegiatan Utama', 'Poin (mentah)', 'Rencana Aksi', 'Unit', 'Rincian Kegiatan', 'Bukti Foto'];
  H3.forEach((t, i) => lg.set(1, i + 1, t, HEAD));
  const logs = [...M.logs].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || (a.mulai || '').localeCompare(b.mulai || ''));
  logs.forEach((l, i) => {
    const k = katById(l.kategoriId), ra = raById(l.raId), row = i + 2;
    [l.tanggal, l.mulai || '', l.selesai || '', Number(l.durasi) || 0, k ? k.no : '', k ? k.nama : '', Math.round(rawPoin(l.durasi, k) * 100) / 100, ra ? ra.nama : '', l.unit || '', l.uraian || '', (l.foto || []).map(f => f.url || '(belum terupload)').join('\n')]
      .forEach((val, c) => lg.set(row, c + 1, val, { ...T, v: 'top', wrap: c === 5 || c === 7 || c === 9 || c === 10 }));
  });
  [11, 7, 7, 7, 5, 40, 9, 40, 18, 55, 45].forEach((w, i) => lg.width(i + 1, w));
  lg.freeze(2, 1);

  // ---- Sheet: E-Office Bulanan ----
  const eb = wb.addSheet('E-Office Bulanan');
  eb.set(1, 1, `REKAP E-OFFICE BULANAN — ${fmtBulan(ym).toUpperCase()}`, { bold: true, size: 13 });
  ['No', 'Rencana Aksi', 'Rincian Kegiatan', 'Jml Kegiatan', 'Jml Hari', 'Menit'].forEach((t, i) => eb.set(3, i + 1, t, HEAD));
  const EB = eofficeBulan(ym);
  EB.items.forEach((it, i) => {
    const r = 4 + i, txt = eoBulanTeks(ym, it, false);
    [it.ra.no, it.ra.nama, txt, it.n, it.hari, it.menit].forEach((val, c) => eb.set(r, c + 1, val, { ...T, v: 'top', wrap: c === 1 || c === 2, h: c === 0 || c >= 3 ? 'center' : undefined }));
    eb.height(r, Math.max(18, Math.max(Math.ceil(it.ra.nama.length / 40), txt.split('\n').reduce((a, l) => a + Math.ceil((l.length || 1) / 70), 0)) * 15 + 4));
  });
  if (!EB.items.length) eb.set(4, 1, 'Belum ada data bulan ini', { italic: true, color: '808080' });
  [5, 42, 75, 11, 9, 9].forEach((w, i) => eb.width(i + 1, w));
  eb.freeze(4, 1);

  // ---- Sheet: Rapat ----
  const rp = wb.addSheet('Rapat');
  rp.set(1, 1, `DAFTAR RAPAT YANG DIHADIRI — ${fmtBulan(ym).toUpperCase()}`, { bold: true, size: 13 });
  ['No', 'Tanggal', 'Jam', 'Topik / Agenda', 'Tempat / Penyelenggara', 'Durasi (menit)', 'Notulen / Hasil'].forEach((t, i) => rp.set(3, i + 1, t, HEAD));
  const rl = rapatList(ym);
  rl.forEach((l, i) => {
    [i + 1, fmtTgl(l.tanggal), l.mulai ? l.mulai + (l.selesai ? '–' + l.selesai : '') : '', l.uraian || '', l.unit || '', Number(l.durasi) || 0, l.notulen || '']
      .forEach((val, c) => rp.set(4 + i, c + 1, val, { ...T, v: 'top', wrap: c >= 3, h: c === 0 || c === 5 ? 'center' : undefined }));
  });
  if (!rl.length) rp.set(4, 1, 'Belum ada rapat bulan ini', { italic: true, color: '808080' });
  [5, 22, 12, 45, 25, 10, 50].forEach((w, i) => rp.width(i + 1, w));
  rp.freeze(4, 1);

  // ---- Sheet 4: Cek Data ----
  const cd = wb.addSheet('Cek Data');
  const H4 = ['Unit', 'Periode Data', 'Indikator', 'Status Unit', 'Jumlah Pengecekan', 'Sheet', 'Masalah', 'Ditemukan (putaran)', 'Diperbaiki (putaran)'];
  H4.forEach((t, i) => cd.set(1, i + 1, t, HEAD));
  const cekBulan = Store.all('cek').filter(c => {
    const info = cekInfo(c);
    return c.periode === ym || info.put.some(p => p.tanggal.startsWith(ym)) || (c.status !== 'fix' && c.periode < ym);
  }).sort((a, b) => (a.periode || '').localeCompare(b.periode || '') || a.unit.localeCompare(b.unit));
  let cr = 2;
  cekBulan.forEach(c => {
    const info = cekInfo(c);
    const rows = info.tem.length ? info.tem.sort((a, b) => a.putaranDitemukan - b.putaranDitemukan) : [null];
    rows.forEach(t => {
      [c.unit, c.periode ? fmtBulan(c.periode) : '', c.indikator || '', c.status === 'fix' ? 'FIX' : 'Proses', info.put.length,
        t ? t.sheet : '-', t ? t.masalah : '', t ? t.putaranDitemukan : '', t && t.putaranSelesai ? t.putaranSelesai : (t ? 'belum' : '')]
        .forEach((val, i) => cd.set(cr, i + 1, val, { ...T, wrap: i === 6, fill: i === 3 ? (c.status === 'fix' ? 'E5F4EA' : 'FDF1E2') : undefined }));
      cr++;
    });
  });
  [20, 14, 14, 10, 10, 22, 40, 11, 11].forEach((w, i) => cd.width(i + 1, w));
  cd.freeze(2, 1);

  const nm = (s.nama ? s.nama.split(' ')[0] + '_' : '') + `Log_Kinerja_${ym}.xlsx`;
  XLSXMini.download(wb.toBlob(), nm.replace(/\s+/g, '_'));
}

// =====================================================================
// PENGATURAN
// =====================================================================
function viewPengaturan(v) {
  const s = Store.settings;
  const m = Store.master;
  v.innerHTML = `
    <div class="section-title">Identitas (untuk kop Excel)</div>
    <div class="card">
      <div class="grid2">
        <label class="field"><span>Nama</span><input class="input" id="sNama" value="${esc(s.nama)}"></label>
        <label class="field"><span>NIP</span><input class="input" id="sNip" value="${esc(s.nip)}"></label>
      </div>
      <div class="grid2">
        <label class="field"><span>Jabatan</span><input class="input" id="sJab" value="${esc(s.jabatan)}"></label>
        <label class="field"><span>Unit kerja</span><input class="input" id="sUnit" value="${esc(s.unitKerja)}"></label>
      </div>
    </div>

    <div class="section-title">Poin harian</div>
    <div class="card">
      <div class="grid3">
        <label class="field"><span>Target poin/hari</span><input type="number" step="0.5" class="input" id="sTarget" value="${esc(s.target)}"></label>
        <label class="field"><span>Jam masuk</span><input type="time" class="input" id="sJam" value="${esc(s.jamMasuk)}"></label>
        <label class="field"><span>Pembulatan poin</span><select class="input" id="sRound">
          ${[['half', '0,5 terdekat'], ['halfDown', '0,5 ke bawah'], ['none', 'Tanpa pembulatan']].map(([k, l]) => `<option value="${k}" ${s.pembulatan === k ? 'selected' : ''}>${l}</option>`).join('')}
        </select></label>
      </div>
      <div class="hint">Poin = (total menit kegiatan itu dalam sehari ÷ menit standar) × poin standar, lalu dibulatkan.</div>
      <button class="btn pri" id="bSaveProfil" style="margin-top:8px">Simpan</button>
    </div>

    <div class="section-title">Sinkronisasi Google Sheets</div>
    <div class="card">
      <label class="field"><span>URL Web App Apps Script</span><input class="input" id="sUrl" value="${esc(s.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="field"><span>Token</span><input class="input" id="sToken" value="${esc(s.token)}" placeholder="dari log fungsi setup()"></label>
      <div class="row wrap">
        <button class="btn pri" id="bSaveSync">Simpan & tes koneksi</button>
        <button class="btn" id="bSyncNow">${ICON.sync} Sinkronkan sekarang</button>
      </div>
      <div class="small muted" style="margin-top:8px" id="syncInfo">
        ${Store.meta.lastSyncAt ? 'Sinkron terakhir: ' + new Date(Store.meta.lastSyncAt).toLocaleString('id-ID') : 'Belum pernah sinkron'} · ${Store.dirtyCount()} perubahan menunggu
        ${Sync.error ? `<br><span style="color:var(--bad)">Error: ${esc(Sync.error)}</span>` : ''}
      </div>
    </div>

    <div class="section-title">Master kegiatan utama (${m.kategori.length})</div>
    <div class="card">
      <div class="hint" style="margin:0 0 10px">Sesuaikan dengan form resmi. Kegiatan yang sudah dipakai sebaiknya dinonaktifkan, jangan dihapus.</div>
      <div id="mKat"></div>
      <div class="row"><button class="btn sm" id="bAddKat">${ICON.plus} Tambah kegiatan</button><span class="grow"></span><button class="btn pri sm" id="bSaveKat">Simpan master kegiatan</button></div>
    </div>

    <div class="section-title">Master rencana aksi E-Office (${m.ra.length})</div>
    <div class="card">
      <div id="mRa"></div>
      <div class="row"><button class="btn sm" id="bAddRa">${ICON.plus} Tambah rencana aksi</button><span class="grow"></span><button class="btn pri sm" id="bSaveRa">Simpan rencana aksi</button></div>
    </div>

    <div class="section-title">Hari libur nasional & cuti bersama</div>
    <div class="card" id="liburBox"></div>

    <div class="section-title">Data</div>
    <div class="card">
      <div class="row wrap">
        <button class="btn" id="bBackup">${ICON.dl} Backup (JSON)</button>
        <label class="btn" style="cursor:pointer">Pulihkan dari backup<input type="file" id="fRestore" accept=".json,application/json" hidden></label>
        <button class="btn bad" id="bReset">Hapus data di perangkat ini</button>
      </div>
      <div class="hint">Versi aplikasi ${APP_VERSION}${Store.memoryOnly ? ' · ⚠️ penyimpanan offline tidak tersedia di browser ini' : ''}</div>
    </div>`;

  $('#bSaveProfil').onclick = async () => {
    await Store.saveSettings({
      nama: $('#sNama').value.trim(), nip: $('#sNip').value.trim(), jabatan: $('#sJab').value.trim(), unitKerja: $('#sUnit').value.trim(),
      target: Number($('#sTarget').value) || 14, jamMasuk: $('#sJam').value || '07:30', pembulatan: $('#sRound').value,
    });
    toast('Pengaturan disimpan');
  };
  $('#bSaveSync').onclick = async () => {
    const url = $('#sUrl').value.trim(), token = $('#sToken').value.trim();
    if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return toast('URL harus dari script.google.com');
    const changedTarget = url !== Store.settings.url;
    await Store.saveSettings({ url, token });
    if (changedTarget) await Store.setMeta('lastSync', 0);
    if (!url || !token) { renderSync(); return toast('Sinkronisasi dimatikan'); }
    try { await Sync.call({ action: 'ping' }); toast('Koneksi berhasil ✓'); Sync.run().then(render); }
    catch (e) { alert('Koneksi gagal: ' + e.message); }
    renderSync();
  };
  $('#bSyncNow').onclick = async () => { if (!Sync.configured()) return toast('Isi URL & token dulu'); await Sync.run(); render(); toast(Sync.status === 'ok' ? 'Sinkron selesai' : 'Sinkron gagal'); };

  // master kegiatan
  const kat = m.kategori.map(k => ({ ...k })).sort((a, b) => a.no - b.no);
  const ra = m.ra.map(r => ({ ...r })).sort((a, b) => a.no - b.no);
  const drawKat = () => {
    const usedK = {}; Store.all('log').forEach(l => { usedK[l.kategoriId] = (usedK[l.kategoriId] || 0) + 1; });
    $('#mKat').innerHTML = kat.map((k, i) => `
      <div class="master-row ${k.aktif === false ? 'off' : ''}" data-i="${i}">
        <div class="row" style="align-items:flex-start">
          <input class="input" style="width:58px" type="number" data-k="no" value="${k.no}" title="No urut">
          <textarea class="input grow" rows="2" data-k="nama" style="min-height:48px">${esc(k.nama)}</textarea>
        </div>
        <div class="row wrap" style="margin-top:6px">
          <label class="small">Menit <input class="input" style="width:70px;display:inline-block" type="number" data-k="menit" value="${k.menit}"></label>
          <label class="small">Poin <input class="input" style="width:70px;display:inline-block" type="number" step="0.5" data-k="poin" value="${k.poin}"></label>
          <label class="check small" style="padding:0"><input type="checkbox" data-k="aktif" ${k.aktif !== false ? 'checked' : ''}> Aktif</label>
          <span class="grow"></span>
          <span class="tiny muted">${usedK[k.id] ? `dipakai ${usedK[k.id]}×` : 'belum dipakai'}</span>
          <button type="button" class="btn sm bad" data-delkat="${i}">Hapus</button>
        </div>
        <select class="input" data-k="ra" style="margin-top:6px">${`<option value="">Rencana aksi default: (tidak ada)</option>` + ra.map(r => `<option value="${r.id}" ${r.id === k.ra ? 'selected' : ''}>RA default: ${r.no}. ${esc(r.nama.slice(0, 80))}</option>`).join('')}</select>
      </div>`).join('');
    bindDel();
  };
  const drawRa = () => {
    const usedR = {}; Store.all('log').forEach(l => { usedR[l.raId] = (usedR[l.raId] || 0) + 1; });
    $('#mRa').innerHTML = ra.map((r, i) => `
      <div class="master-row ${r.aktif === false ? 'off' : ''}" data-i="${i}">
        <div class="row" style="align-items:flex-start">
          <input class="input" style="width:58px" type="number" data-k="no" value="${r.no}">
          <textarea class="input grow" rows="2" data-k="nama" style="min-height:48px">${esc(r.nama)}</textarea>
        </div>
        <div class="row" style="margin-top:4px">
          <label class="check small" style="padding:0"><input type="checkbox" data-k="aktif" ${r.aktif !== false ? 'checked' : ''}> Aktif</label>
          <span class="grow"></span>
          <span class="tiny muted">${usedR[r.id] ? `dipakai ${usedR[r.id]}×` : 'belum dipakai'}</span>
          <button type="button" class="btn sm bad" data-delra="${i}">Hapus</button>
        </div>
      </div>`).join('');
    bindDel();
  };
  const collect = (sel, arr) => $$(sel + ' .master-row').forEach(el => {
    const o = arr[el.dataset.i];
    $$('[data-k]', el).forEach(inp => {
      const k = inp.dataset.k;
      o[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Number(inp.value) : inp.value.trim();
    });
  });
  const renumber = (arr, no) => arr.forEach(o => { if (o.no > no) o.no -= 1; });
  function bindDel() {
    $$('[data-delkat]').forEach(b => b.onclick = async () => {
      collect('#mKat', kat); collect('#mRa', ra);
      const k = kat[b.dataset.delkat];
      const n = Store.all('log').filter(l => l.kategoriId === k.id).length;
      if (n) return toast(`Sudah dipakai di ${n} catatan. Hapus centang "Aktif" saja agar riwayat poin tetap benar.`, 4200);
      if (!confirm(`Hapus kegiatan "${k.nama || '(baru)'}"?`)) return;
      kat.splice(b.dataset.delkat, 1); renumber(kat, k.no);
      drawKat(); drawRa(); await saveMaster();
    });
    $$('[data-delra]').forEach(b => b.onclick = async () => {
      collect('#mKat', kat); collect('#mRa', ra);
      const r = ra[b.dataset.delra];
      const n = Store.all('log').filter(l => l.raId === r.id).length;
      if (n) return toast(`Sudah dipakai di ${n} catatan. Hapus centang "Aktif" saja.`, 4200);
      if (!confirm(`Hapus rencana aksi "${r.nama || '(baru)'}"?`)) return;
      ra.splice(b.dataset.delra, 1); renumber(ra, r.no);
      kat.forEach(k => { if (k.ra === r.id) k.ra = ''; });
      drawKat(); drawRa(); await saveMaster();
    });
  }
  drawKat(); drawRa();
  $('#bAddKat').onclick = () => { collect('#mKat', kat); kat.push({ id: 'k' + uid().slice(0, 8), no: kat.length + 1, nama: '', menit: 15, poin: 0.5, ra: '', aktif: true }); drawKat(); };
  $('#bAddRa').onclick = () => { collect('#mRa', ra); ra.push({ id: 'ra' + uid().slice(0, 8), no: ra.length + 1, nama: '', aktif: true }); drawRa(); };
  const saveMaster = async () => {
    collect('#mKat', kat); collect('#mRa', ra);
    if (kat.some(k => !k.nama) || ra.some(r => !r.nama)) return toast('Ada nama yang masih kosong');
    if (kat.some(k => !(k.menit > 0))) return toast('Menit standar harus lebih dari 0');
    await Store.put('master', { ...Store.master, id: 'master', kategori: kat, ra });
    toast('Master disimpan'); render();
  };
  $('#bSaveKat').onclick = saveMaster;
  $('#bSaveRa').onclick = saveMaster;

  // ---- hari libur ----
  UI.liburYear = UI.liburYear || new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);
  const drawLibur = () => {
    const y = UI.liburYear; const list = liburTahun(y);
    const cache = (Store.meta.liburCache || {})[y];
    const srcNote = LIBUR_SKB[y] ? 'Sumber: SKB 3 Menteri (bawaan aplikasi)' : cache ? `Sumber: Google Calendar · diperbarui ${new Date(cache.fetchedAt).toLocaleDateString('id-ID')}` : 'Belum ada data. Hubungkan Google Sheets lalu tekan "Ambil dari Google Calendar".';
    $('#liburBox').innerHTML = `
      <div class="row spread"><div class="row" style="gap:6px"><button class="btn sm" data-ly="-1" aria-label="Tahun sebelumnya">${ICON.left}</button><b style="min-width:48px;text-align:center">${y}</b><button class="btn sm" data-ly="1" aria-label="Tahun berikutnya">${ICON.right}</button></div>
        <span class="small muted">${list.filter(h => h.jenis !== 'cb').length} libur · ${list.filter(h => h.jenis === 'cb').length} cuti bersama</span></div>
      <div class="hint" style="margin:8px 0 10px">${srcNote}</div>
      <div class="hol-tbl">${list.length ? list.map(h => `<div class="hol-row"><span class="hd">${HARI[parseYmd(h.ds).getDay()].slice(0, 3)}, ${fmtTglPendek(h.ds)}</span><span class="grow">${esc(h.nama)}${h.src === 'Manual' ? ' <span class="badge">manual</span>' : ''}</span><span class="badge ${h.jenis === 'cb' ? 'warn' : 'bad'}">${h.jenis === 'cb' ? 'Cuti bersama' : 'Libur'}</span><button class="icon-btn ib bad" data-lhapus="${h.ds}" title="Hapus dari daftar" aria-label="Hapus ${esc(h.nama)}">${ICON.trash}</button></div>`).join('') : '<div class="empty">Belum ada data hari libur untuk tahun ini</div>'}</div>
      <div class="grid3" style="margin-top:12px;align-items:end">
        <label class="field" style="margin:0"><span>Tanggal</span><input type="date" class="input" id="lTgl" min="${y}-01-01" max="${y}-12-31"></label>
        <label class="field" style="margin:0"><span>Nama</span><input class="input" id="lNama" placeholder="mis. Cuti bersama"></label>
        <label class="field" style="margin:0"><span>Jenis</span><select class="input" id="lJenis"><option value="libur">Libur nasional</option><option value="cb">Cuti bersama</option></select></label>
      </div>
      <div class="row wrap" style="margin-top:10px">
        <button class="btn sm" id="lAdd">${ICON.plus} Tambah / ubah tanggal</button>
        <button class="btn sm" id="lFetch">${ICON.sync} Ambil dari Google Calendar</button>
        ${Object.keys(Store.master.liburCustom || {}).some(k => k.startsWith(y + '-')) ? '<button class="btn sm ghost" id="lReset">Kembalikan bawaan</button>' : ''}
      </div>
      <div class="hint">Libur nasional ditandai merah di kalender & laporan poin, cuti bersama ditandai "CB". Kalau kamu tetap masuk kerja di hari itu, cukup catat kegiatannya seperti biasa.</div>`;
    $$('[data-ly]', $('#liburBox')).forEach(b => b.onclick = () => { UI.liburYear += Number(b.dataset.ly); drawLibur(); });
    const saveCust = async cust => { await Store.put('master', { ...Store.master, id: 'master', liburCustom: cust }); drawLibur(); };
    $$('[data-lhapus]', $('#liburBox')).forEach(b => b.onclick = async () => { const c = { ...(Store.master.liburCustom || {}) }; c[b.dataset.lhapus] = { hapus: true }; await saveCust(c); toast('Dihapus dari daftar'); });
    $('#lAdd').onclick = async () => {
      const ds = $('#lTgl').value, nama = $('#lNama').value.trim();
      if (!ds || !nama) return toast('Isi tanggal dan nama');
      const c = { ...(Store.master.liburCustom || {}) }; c[ds] = { nama, jenis: $('#lJenis').value };
      if (ds.slice(0, 4) !== String(UI.liburYear)) UI.liburYear = Number(ds.slice(0, 4));
      await saveCust(c); toast('Hari libur disimpan');
    };
    $('#lFetch').onclick = async () => {
      if (!Sync.configured()) return toast('Hubungkan Google Sheets dulu');
      const b = $('#lFetch'); b.disabled = true; b.textContent = 'Mengambil…';
      try {
        const j = await Sync.call({ action: 'libur', year: UI.liburYear });
        const cache = { ...(Store.meta.liburCache || {}) }; cache[UI.liburYear] = { fetchedAt: Date.now(), list: j.list || [] };
        await Store.setMeta('liburCache', cache);
        toast(LIBUR_SKB[UI.liburYear] ? `Google Calendar: ${j.list.length} tanggal (data SKB bawaan tetap dipakai)` : `${j.list.length} tanggal libur diambil`);
      } catch (e) { alert('Gagal mengambil: ' + e.message + '\n\nPastikan Code.gs terbaru sudah dipasang dan fungsi izinkanKalender sudah dijalankan.'); }
      drawLibur();
    };
    if ($('#lReset')) $('#lReset').onclick = async () => { const c = { ...(Store.master.liburCustom || {}) }; Object.keys(c).forEach(k => { if (k.startsWith(UI.liburYear + '-')) delete c[k]; }); await saveCust(c); };
  };
  drawLibur();

  $('#bBackup').onclick = () => {
    const out = { app: 'catatan-kerja', version: APP_VERSION, exportedAt: new Date().toISOString(), data: {} };
    TABLES.forEach(t => { out.data[t] = [...Store.data[t].values()].map(({ _dirty, ...r }) => r); });
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
    XLSXMini.download(blob, `backup-catatan-kerja-${today()}.json`);
  };
  $('#fRestore').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      if (j.app !== 'catatan-kerja') throw new Error('Bukan file backup aplikasi ini');
      let n = 0;
      for (const t of TABLES) for (const rec of (j.data[t] || [])) {
        const local = Store.data[t].get(rec.id);
        if (!local || (rec.updatedAt || 0) > (local.updatedAt || 0)) { rec._dirty = 1; Store.data[t].set(rec.id, rec); await Store._persist(t, rec); n++; }
      }
      Sync.schedule(); toast(`${n} data dipulihkan`); render();
    } catch (err) { alert('Gagal memulihkan: ' + err.message); }
  };
  $('#bReset').onclick = async () => {
    const dirty = Store.dirtyCount();
    if (!confirm(`Hapus semua data di perangkat ini?${dirty ? `\n\n⚠️ ${dirty} perubahan BELUM tersinkron dan akan hilang!` : '\nData di Google Sheets tidak terhapus dan bisa diambil lagi lewat sinkronisasi.'}`)) return;
    for (const t of TABLES) { Store.data[t].clear(); if (!Store.memoryOnly) await IDB.clear(t); }
    await Store.setMeta('lastSync', 0);
    Store.data.master.set('master', defaultMaster());
    toast('Data lokal dihapus'); render(); Sync.run();
  };
}

// =====================================================================
// START
// =====================================================================
(async function start() {
  await Store.init();
  if (window.__DEMO_SEED) { try { await window.__DEMO_SEED(); } catch (e) { console.warn(e); } }
  Sync.onChange = renderSync;
  Sync.onRemoteChange = () => { if ($('#modal').hidden) render(); };
  window.addEventListener('hashchange', () => { closeModal(); render(); });
  window.addEventListener('online', () => { renderSync(); Sync.run(); });
  window.addEventListener('offline', renderSync);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { Sync.run(); if (route() === 'beranda' && $('#modal').hidden) render(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
  $('#syncStatus').onclick = () => { if (Sync.configured()) Sync.run(); else location.hash = '#pengaturan'; };
  setInterval(() => Sync.run(), 5 * 60 * 1000);
  render(); renderSync();
  Sync.run().then(() => refreshLiburOnline()).then(ch => { if (ch && $('#modal').hidden) render(); }).catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* tidak didukung */ }
  }
})();
