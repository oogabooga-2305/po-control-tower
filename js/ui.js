(() => {
const $ = (s, r = document) => [...r.querySelectorAll(s)], P = () => dash.params(), go = (o) => dash.setParams({page: 0, po: '', ...o});
const COL = {Accepted: 'ok', 'Partially Accepted': 'pa', Rejected: 'no', 'In Progress': 'pr', Pending: 'pe', 'Delivered, no GRN': 'n1', 'Not delivered': 'n2', 'Returned (RTO)': 'n2', Cancelled: 'n3'}, col = (s) => `var(--${COL[s] || 'n3'})`;
const nf = new Intl.NumberFormat('en-IN'), num = (v) => v == null ? '—' : nf.format(v), pct = (v) => v == null ? '—' : (v * 100).toFixed((v > 0 && v < 0.1) || (v > 0.99 && v < 1) ? 1 : 0) + '%';
const inr = (v) => v == null ? '—' : v >= 1e7 ? `₹${(v / 1e7).toFixed(2)} Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(2)} L` : '₹' + nf.format(Math.round(v));
const dt = (d, f = '%d %b %Y') => d ? d3.utcFormat(f)(new Date(d + 'T00:00:00Z')) : '—';
const FMT = {acceptRate: pct, rejectRate: pct, unitAccept: pct, unitReject: pct, share: pct, topShare: pct, secondShare: pct, value: inr, acceptedValue: inr, rejectedValue: inr, poDate: dt, updated: dt, expected: dt, delDate: dt, revenue: inr, perDay: (v) => v == null ? '—' : v.toFixed(1), tat: (v) => v == null ? '—' : num(v), avgTat: (v) => v == null ? '—' : v.toFixed(1)}, NUMS = 'l30 poUnits sent decided partial open noGrn cancelled unitsAccepted unitsRejected actions units ordered accepted rejected pending skus pos checked rejectedPos rows inDispatch inHub inGrn onlyHere'.split(' ');
const show = (k, v) => FMT[k] ? FMT[k](v) : v == null || v === '' ? '—' : NUMS.includes(k) ? num(v) : String(v);
const h = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (v != null) k === 'on' ? e.addEventListener('click', v) : k === 'style' ? e.style.cssText = v : e.setAttribute(k, v); e.append(...kids.flat().filter((x) => x != null && x !== '')); return e; };
const icon = (...ds) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); for (const d of ds) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); } return s; };
const pill = (s) => h('span', {class: 'pt-pill', style: `--c:${col(s)}`}, s), empty = (t) => h('p', {class: 'pt-empty'}, t);
const said = (d, msg) => d.status === 'ok' ? msg : d.status === 'loading' ? 'Loading…' : 'This data did not load. Reload the page to try again.';
const ready = (el, id, msg = 'No POs match these filters.') => { const d = dash.data(id); if (d.status === 'ok' && (!Array.isArray(d.data) || d.data.length)) return d.data; el.replaceChildren(empty(said(d, msg))); return null; };

/* navigation and filters */
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const VIEWS = ['overview', 'map', 'cities', 'tracker', 'sku', 'sales', 'checks'], view = () => VIEWS.includes(P().tab) ? P().tab : 'overview', MORE = ['action', 'focus', 'size', 'expiry', 'flag'];
let trail = [];
dash.onData(() => {
  const p = P(), tab = view();
  for (const s of $('[data-page]')) s.hidden = s.id !== tab;
  for (const s of $('[data-title]')) s.hidden = s.dataset.title !== tab;
  for (const b of $('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === tab);
  for (const b of $('[data-back]')) b.hidden = !trail.length;
  const more = p.more || MORE.some((k) => p[k]); for (const e of $('.pt-more')) e.hidden = !more; for (const b of $('[data-more]')) b.setAttribute('aria-expanded', !!more);
  for (const b of $('[data-jump]')) { const [k, v] = b.dataset.jump.split('='); b.classList.toggle('on-f', !!v && p[k] === v); }
  for (const b of $('[data-grain]')) b.setAttribute('aria-pressed', b.dataset.grain === (p.grain || 'week'));
  for (const b of $('[data-heat]')) b.setAttribute('aria-pressed', b.dataset.heat === (p.heat || 'accepted'));
  for (const e of $('input[data-set]')) if (document.activeElement !== e) e.value = p[e.dataset.set] ?? '';
  for (const e of $('[data-metric]')) e.value = p.metric || 'acceptRate';
  for (const e of $('[data-period]')) e.value = p.period || ''; for (const e of $('.pt-dates')) e.hidden = p.period !== 'custom';
  for (const e of $('[data-dperiod]')) e.value = p.dperiod || ''; for (const e of $('.pt-ddates')) e.hidden = p.dperiod !== 'custom';
  for (const e of $('[data-allstates]')) e.hidden = !!p.state; for (const e of $('[data-onestate]')) e.hidden = !p.state;
  for (const t of $('[data-sorter] th')) t.dataset.field === p[t.closest('table').dataset.sorter + 'sort'] ? t.setAttribute('aria-sort', p[t.closest('table').dataset.sorter + 'dir'] === 'asc' ? 'ascending' : 'descending') : t.removeAttribute('aria-sort');
});
const open = (tab, o = {}) => { go({...o, tab}); dash.setLink(tab); };
const CLEAR = {q: '', from: '', to: '', period: '', dfrom: '', dto: '', dperiod: '', state: '', city: '', warehouse: '', status: '', sku: '', reason: '', action: '', flag: '', focus: '', size: '', expiry: ''};
const drill = (o) => { const f = {status: '', focus: '', action: '', flag: '', ...o}; if (view() !== 'tracker') { const p = P(); trail = [Object.fromEntries(['tab', ...Object.keys(CLEAR)].map((k) => [k, k === 'tab' ? view() : p[k] ?? '']))]; } open('tracker', f); };
for (const b of $('[data-tab]')) b.addEventListener('click', () => { trail = []; open(b.dataset.tab); });
for (const b of $('[data-back]')) b.addEventListener('click', () => { const [t] = trail; trail = []; if (t) open(t.tab, t); });
for (const b of $('[data-more]')) b.addEventListener('click', () => { const on = P().more || MORE.some((k) => P()[k]); go(on ? {more: false, action: '', focus: '', size: '', expiry: '', flag: ''} : {more: true}); });
for (const b of $('[data-clear]')) b.addEventListener('click', () => go(CLEAR));
for (const b of $('[data-grain]')) b.addEventListener('click', () => dash.setParams({grain: b.dataset.grain}));
for (const b of $('[data-heat]')) b.addEventListener('click', () => dash.setParams({heat: b.dataset.heat}));
for (const b of $('[data-allback]')) b.addEventListener('click', () => go({state: '', city: ''}));
for (const b of $('[data-jump]')) b.addEventListener('click', () => { const [k, v] = b.dataset.jump.split('='); drill({[k]: v && P()[k] === v ? '' : v}); });
for (const e of $('[data-metric]')) e.addEventListener('change', () => dash.setParams({metric: e.value}));
for (const e of $('[data-period]')) e.addEventListener('change', () => go(e.value === 'custom' ? {period: 'custom'} : {period: e.value, from: e.value ? ago(+e.value) : '', to: ''}));
for (const e of $('[data-dperiod]')) e.addEventListener('change', () => { const v = e.value, next = v[0] === 'n'; go(v === 'custom' ? {dperiod: 'custom'} : {dperiod: v, dfrom: !v ? '' : next ? ago(1) : ago(+v), dto: !v ? '' : next ? ago(2 - +v.slice(1)) : ago(1)}); });
for (const t of $('[data-sorter] th[data-sort]')) { t.tabIndex = 0; const f = () => { const p = P(), k = t.dataset.field, c = t.closest('table').dataset.sorter; go({[c + 'sort']: k, [c + 'dir']: p[c + 'sort'] === k && p[c + 'dir'] === 'desc' ? 'asc' : 'desc'}); }; t.addEventListener('click', f); t.addEventListener('keydown', (e) => { if (e.key === 'Enter') f(); }); }
let wait;
for (const e of $('input[data-set]')) e.addEventListener(e.type === 'date' ? 'change' : 'input', () => { if (e.type === 'date' && e.value && !e.validity.valid) return; clearTimeout(wait); wait = setTimeout(() => go({[e.dataset.set]: e.value}), 250); });
const hash = location.hash.slice(1); if (VIEWS.includes(hash)) dash.setParams({tab: hash});
window.addEventListener('beforeprint', () => { for (const s of $('[data-page],[data-title]')) s.hidden = false; });
window.addEventListener('afterprint', () => { const t = view(); for (const s of $('[data-page]')) s.hidden = s.id !== t; for (const s of $('[data-title]')) s.hidden = s.dataset.title !== t; });

const FOC = {decided: 'Has a GRN', nogrn: 'No GRN', rejunits: 'Has rejected units', short: 'Short received', value: 'Has a PO value', open: 'Ongoing', lost: 'Cancelled or not delivered'}, SIZES = {'0-99': 'Under 100 units', '100-249': '100 to 249 units', '250-499': '250 to 499 units', '500-': '500 units or more'}, EXP = {past: 'Ongoing, already expired', 7: 'Ongoing, expires in 7 days', 30: 'Ongoing, expires in 30 days'};
const opts = (key, list, all, extra = {}) => dash.draw('f-' + key, (sel) => {
  const d = dash.data(key === 'sku' ? 'grn_sku' : 'pos'), v = P()[key] ?? '', o = d.status === 'ok' ? list(d.data) : [];
  sel.replaceChildren(new Option(all, ''), ...o.map((x) => Array.isArray(x) ? new Option(x[1], x[0]) : new Option(x)));
  if (v && ![...sel.options].some((x) => x.value === v)) sel.add(new Option(v)); sel.value = v; sel.onchange = () => go({[key]: sel.value, ...extra});
});
const uniq = (r, f) => [...new Set(r.flatMap(f).filter(Boolean))].sort(), sku = (n) => n.replace(/^Nat Habit[_ ]*/, '').replace(/ 89\d{11}$/, '');
opts('state', (r) => uniq(r, (x) => x.state), 'State', {city: ''});
opts('city', (r) => uniq(r.filter((x) => !P().state || x.state === P().state), (x) => x.city), 'City');
opts('warehouse', (r) => uniq(r, (x) => x.warehouse), 'Warehouse');
opts('status', () => Object.keys(COL), 'Status');
opts('reason', (r) => uniq(r, (x) => (x.reason || '').split(', ')), 'Reason');
opts('action', (r) => uniq(r, (x) => x.action), 'Follow-up reason');
opts('flag', (r) => uniq(r, (x) => (x.flags || '').split(' | ')), 'Data problem');
opts('focus', () => Object.entries(FOC), 'GRN and value');
opts('size', () => Object.entries(SIZES), 'Order size');
opts('expiry', () => Object.entries(EXP), 'PO expiry');
opts('sku', (r) => [...new Map(r.map((x) => [x.FSN, sku(x['Product Description']).slice(0, 48)]))].sort((a, b) => a[1] < b[1] ? -1 : 1), 'SKU');
dash.draw('chips', (el) => { const p = P(); el.replaceChildren(...['state', 'city', 'warehouse', 'status', 'reason', 'action', 'flag', 'focus', 'size', 'expiry', 'sku', 'from', 'to', 'dfrom', 'dto', 'q'].filter((k) => p[k]).map((k) => h('button', {class: 'pt-chip', on: () => go({[k]: '', ...(k === 'state' ? {city: ''} : {}), ...(k === 'from' || k === 'to' ? {period: p.period === 'custom' ? 'custom' : ''} : {}), ...(k === 'dfrom' || k === 'dto' ? {dperiod: p.dperiod === 'custom' ? 'custom' : ''} : {})})}, `${k === 'from' ? 'PO from ' + dt(p[k]) : k === 'to' ? 'PO to ' + dt(p[k]) : k === 'dfrom' ? 'Delivery from ' + dt(p[k]) : k === 'dto' ? 'Delivery to ' + dt(p[k]) : k === 'focus' ? FOC[p[k]] : k === 'size' ? SIZES[p[k]] : k === 'expiry' ? EXP[p[k]] : p[k]}  ×`))); });
dash.draw('updated', (el) => { const d = dash.data('refresh'); el.textContent = d.status === 'ok' && d.data.length ? d.data[0].read : '—'; });

/* numbers and tables */
for (const k of ['sent', 'accepted', 'partial', 'rejected', 'open', 'noGrn', 'lost', 'decided', 'acceptRate', 'rejectRate', 'rejPos', 'value', 'valuePos', 'acceptedValue', 'rejectedValue', 'ordered', 'unitsAccepted', 'unitsRejected', 'unitAccept', 'unitReject']) dash.draw('k-' + k, (el) => { const d = dash.data('kpi'); el.textContent = d.status === 'ok' ? (FMT[k] || num)(d.data[0][k]) : '—'; });
const body = (name, id, key, click, cell = {}, pick = (r) => r, more) => dash.draw(name, (tb) => {
  const ths = $('th', tb.closest('table')), d = dash.data(id), rows = d.status === 'ok' ? pick(d.data) : [];
  if (!rows.length) return tb.replaceChildren(h('tr', {}, h('td', {colspan: ths.length}, empty(said(d, 'No POs match these filters.')))));
  tb.replaceChildren(...rows.flatMap((r) => { const tr = h('tr', {'data-key': encodeURIComponent(r[key]), 'data-go': click ? '' : null}, ths.map((t) => { const k = t.dataset.field, v = cell[k] ? cell[k](r) : show(k, r[k]); return h('td', {class: [t.classList.contains('n') ? 'n' : '', ['name', 'places', 'issue', 'reason', 'top', 'second'].includes(k) ? 'w' : '', v === '—' ? 'z' : '', (k === 'rejected' || k === 'unitsRejected') && r[k] > 0 ? 'bad' : ''].join(' ').trim() || null}, v); })); if (click) tr.addEventListener('click', () => click(r)); const x = more?.(r, tb, ths.length); if (x) tr.classList.add('on'); return x ? [tr, x] : [tr]; }));
});
const link = (t, f, a = {}, ic) => h('button', {class: 'pt-link', ...a, on: (e) => { e.stopPropagation(); f(); }}, ic, t), SIZE = 25;
body('t-state', 'by_state', 'state', (r) => go({state: r.state, city: ''}));
body('t-city', 'by_city', 'city', (r) => drill({city: r.city}));
body('t-sku', 'skus', 'fsn', (r) => drill({sku: r.fsn}));
body('t-coverage', 'coverage', 'source');
body('t-refresh', 'refresh', 'sheet');
body('t-unmapped', 'unmapped', 'location', (r) => drill({...CLEAR, q: r.location === '(blank)' ? '' : r.location, flag: 'Location not mapped to a state'}));
body('t-issues', 'issues', 'issue', (r) => drill({...CLEAR, flag: r.issue}));
const sorted = (r, k, dir) => { const s = dir === 'asc' ? 1 : -1; return [...r].sort((a, b) => a[k] == null ? (b[k] == null ? 0 : 1) : b[k] == null ? -1 : (a[k] < b[k] ? -s : a[k] > b[k] ? s : 0)); };
const list = () => { const d = dash.data('view'), p = P(); return d.status !== 'ok' ? [] : sorted(d.data.filter((r) => r.inPlace), p.sort || 'poDate', p.dir); };
body('t-cities', 'by_city', 'city', (r) => drill({city: r.city}), {}, (r) => sorted(r, P().csort || 'sent', P().cdir));
body('t-best', 'city_best', 'city', (r) => drill({city: r.city, focus: 'decided'}));
body('t-pos', 'view', 'po', null, {po: (r) => { const on = P().po === r.po; return link(r.po, () => dash.setParams({po: on ? '' : r.po}), {'aria-expanded': on}, icon('m9 18 6-6-6-6')); }, status: (r) => pill(r.status)}, () => { const g = P().page || 0; return list().slice(g * SIZE, (g + 1) * SIZE); },
  (r, tb, n) => P().po !== r.po ? null : h('tr', {}, h('td', {class: 'dt', colspan: n}, detail(r, tb.closest('.pt-scroll').clientWidth - 48))));
dash.draw('pager', (el) => { const n = list().length, g = P().page || 0; if (n <= SIZE) return el.replaceChildren(h('span', {}, n ? `${num(n)} ${n === 1 ? 'PO' : 'POs'}` : '')); el.replaceChildren(h('span', {}, `${num(g * SIZE + 1)} to ${num(Math.min(n, (g + 1) * SIZE))} of ${num(n)} POs`), ...[['Previous', g - 1], ['Next', g + 1]].map(([t, x]) => { const b = h('button', {class: 'pt-btn', on: () => dash.setParams({page: x, po: ''})}, t); b.disabled = x < 0 || x * SIZE >= n; return b; })); });
dash.draw('backname', (el) => { el.textContent = {overview: 'Overview', map: 'Geo breakdown', cities: 'Cities', sku: 'SKU rejections', sales: 'Sales', checks: 'Data checks'}[trail[0]?.tab] || '—'; });
dash.draw('statename', (el) => { el.textContent = P().state || '—'; });

/* charts */
const tip = (el) => { const t = h('div', {class: 'pt-tip'}); el.append(t); return {on: (e, title, rows) => { t.replaceChildren(h('b', {}, title), ...rows.map(([a, b]) => h('div', {}, h('span', {}, a), h('span', {}, b)))); const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; t.style.left = Math.max(0, x + 16 + t.offsetWidth > r.width ? x - t.offsetWidth - 16 : x + 16) + 'px'; t.style.top = Math.max(0, Math.min(y + 12, r.height - t.offsetHeight)) + 'px'; t.style.opacity = 1; }, off: () => { t.style.opacity = 0; }}; };
const bars = (el, rows) => { const m = d3.max(rows, (r) => r.v) || 1; el.replaceChildren(h('div', {class: 'pt-hbs'}, rows.map((r) => h(r.on ? 'button' : 'div', {class: 'pt-hb', on: r.on}, h('span', {}, r.label), h('b', {}, r.t), h('em', {}, h('u', {style: `width:${100 * r.v / m}%;background:${r.c || 'var(--acc)'}`})))))); };
const legend = (a) => h('div', {class: 'pt-leg'}, a.map(([c, t]) => h('span', {}, h('span', {class: 'pt-sw', style: `background:${c}`}), t)));
const svg = (el, W, H, label) => { const s = d3.create('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', label); el.replaceChildren(s.node()); return s; };
const grain = () => P().grain || 'week', label = (d) => grain() === 'month' ? dt(d, '%b %Y') : dt(d, '%d %b'), long = (d) => grain() === 'week' ? 'Week of ' + dt(d) : label(d);
const range = (d) => { const a = new Date(d + 'T00:00:00Z'), b = new Date(a); grain() === 'month' ? b.setUTCMonth(b.getUTCMonth() + 1, 0) : b.setUTCDate(b.getUTCDate() + (grain() === 'week' ? 6 : 0)); const p = P(), to = b.toISOString().slice(0, 10); return {period: 'custom', from: p.from > d ? p.from : d, to: p.to && p.to < to ? p.to : to}; };
dash.draw('donut', (el) => {
  const D = ready(el, 'by_status'); if (!D) return; const n = d3.sum(D, (d) => d.pos), box = h('div', {class: 'pt-donut'}), s = d3.create('svg').attr('width', 168).attr('height', 168).attr('role', 'img').attr('aria-label', D.map((d) => `${d.status} ${d.pos}`).join(', ')), g = s.append('g').attr('transform', 'translate(84,84)');
  box.append(s.node()); el.replaceChildren(box); const t = tip(el), pick = (d) => drill({status: d.status});
  g.selectAll('path').data(d3.pie().value((d) => d.pos).sort(null).padAngle(0.015)(D)).join('path').attr('d', d3.arc().innerRadius(60).outerRadius(82)).style('fill', (d) => col(d.data.status)).style('cursor', 'pointer').on('click', (e, d) => pick(d.data)).on('pointermove', (e, d) => t.on(e, d.data.status, [['POs', num(d.data.pos)], ['Share', pct(d.data.pos / n)], ['Units ordered', num(d.data.units)], ['PO value', inr(d.data.value)]])).on('pointerleave', t.off);
  g.append('text').attr('text-anchor', 'middle').attr('y', 4).style('font-size', '24px').style('font-weight', 600).style('fill', 'var(--ink)').text(num(n)); g.append('text').attr('text-anchor', 'middle').attr('y', 22).text('POs');
  box.append(h('div', {class: 'pt-rows'}, D.map((d) => h('button', {class: 'pt-row', on: () => pick(d)}, h('span', {class: 'pt-sw', style: `background:${col(d.status)}`}), h('span', {}, d.status), h('b', {style: 'font-weight:500'}, num(d.pos)), h('span', {class: 'pt-sub n'}, pct(d.pos / n))))));
});
dash.draw('actions', (el) => { const D = ready(el, 'actions', 'Nothing needs follow-up.'); if (D) bars(el, D.map((d) => ({label: d.action, v: d.pos, t: num(d.pos), on: () => drill({action: d.action})}))); });
dash.draw('value', (el) => { const D = ready(el, 'by_status'); if (!D) return; const V = D.filter((d) => d.value != null).sort((a, b) => b.value - a.value); V.length ? bars(el, V.map((d) => ({label: d.status, v: d.value, t: inr(d.value), c: col(d.status), on: () => drill({status: d.status, focus: 'value'})}))) : el.replaceChildren(empty('None of these POs has a value in Vendor Hub.')); });
const rej = (el, msg, n) => { const D = ready(el, 'skus', msg); if (!D) return; const R = D.filter((d) => d.rejected).slice(0, n); R.length ? bars(el, R.map((d) => ({label: d.name, v: d.rejected, t: `${num(d.rejected)} ${d.rejected === 1 ? 'unit' : 'units'}, ${pct(d.share)}`, c: 'var(--no)', on: () => drill({sku: d.fsn, focus: 'rejunits'})}))) : el.replaceChildren(empty('No units were rejected.')); };
dash.draw('skubars', (el) => rej(el, 'None of these POs has a GRN.', 20)); dash.draw('stateskus', (el) => rej(el, 'No GRN for this place yet.', 5));
dash.draw('reasons', (el) => { const D = ready(el, 'reasons', 'No reasons recorded for these POs.'); if (!D) return; bars(el, D.map((d) => ({label: d.reason, v: d.pos, t: num(d.pos), c: d.kind === 'GRN rejection' ? 'var(--no)' : 'var(--n2)', on: () => drill({reason: d.reason})}))); el.append(legend([['var(--no)', 'Rejected at GRN'], ['var(--n2)', 'Not delivered']])); });
const axis = (s, D, x, y) => { const step = Math.ceil(D.length / Math.max(2, Math.floor((x.range()[1] - x.range()[0]) / 64))); D.forEach((d, i) => { if (i % step === 0) s.append('text').attr('x', x(d.period) + x.bandwidth() / 2).attr('y', y).attr('text-anchor', 'middle').text(label(d.period)); }); };
const hit = (s, D, x, H, t, rows, click) => s.append('g').selectAll('rect').data(D).join('rect').attr('x', (d) => x(d.period) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('height', H).style('fill', 'transparent').style('cursor', 'pointer').on('pointermove', (e, d) => t.on(e, long(d.period), rows(d))).on('pointerleave', t.off).on('click', (e, d) => click(d));
dash.draw('rates', (el) => {
  const A = ready(el, 'trend'); if (!A) return; const D = A.filter((d) => d.decided), k = dash.data('kpi').data?.[0]; if (!D.length) return el.replaceChildren(empty('None of these POs has a GRN yet.'));
  const W = Math.max(240, el.clientWidth), x = d3.scaleBand(D.map((d) => d.period), [0, W]).padding(0.28), bw = Math.min(64, x.bandwidth()), cx = (d) => x(d.period) + x.bandwidth() / 2, y = d3.scaleLinear([0, 1], [168, 24]), s = svg(el, W, 212, 'PO acceptance rate by period, with the unit rejection rate as a line');
  s.append('line').attr('x2', W).attr('y1', 168).attr('y2', 168).style('stroke', 'var(--line)');
  s.append('g').selectAll('rect').data(D).join('rect').attr('x', (d) => cx(d) - bw / 2).attr('width', bw).attr('y', (d) => y(d.acceptRate)).attr('height', (d) => 168 - y(d.acceptRate)).attr('rx', 3).style('fill', 'var(--ok)');
  if (x.step() > 34) s.append('g').selectAll('text').data(D).join('text').attr('class', 'v').attr('x', cx).attr('y', (d) => y(Math.max(d.acceptRate, d.unitReject || 0)) - 8).attr('text-anchor', 'middle').text((d) => pct(d.acceptRate));
  s.append('path').datum(D).attr('d', d3.line(cx, (d) => y(d.unitReject))).style('fill', 'none').style('stroke', 'var(--no)').style('stroke-width', 1.5); s.append('g').selectAll('circle').data(D).join('circle').attr('cx', cx).attr('cy', (d) => y(d.unitReject)).attr('r', 3).style('fill', 'var(--no)').style('stroke', '#fff').style('stroke-width', 1.5);
  axis(s, D, x, 186); if (x.step() > 34) s.append('g').selectAll('text').data(D).join('text').attr('x', cx).attr('y', 202).attr('text-anchor', 'middle').text((d) => `${d.decided} ${d.decided === 1 ? 'PO' : 'POs'}`);
  el.prepend(h('div', {class: 'pt-rate'}, pct(k?.acceptRate))); const t = tip(el);
  hit(s, D, x, 210, t, (d) => [['POs with a GRN', num(d.decided)], ['Accepted in full', num(d.accepted)], ['PO acceptance rate', pct(d.acceptRate)], ['PO rejection rate', pct(d.rejectRate)], ['Units rejected', `${num(d.unitsRejected)} (${pct(d.unitReject)})`]], (d) => drill({focus: 'decided', ...range(d.period)}));
  el.append(legend([['var(--ok)', 'PO acceptance rate'], ['var(--no)', 'Unit rejection rate']]));
});
dash.draw('trend', (el) => {
  const D = ready(el, 'trend'); if (!D) return; const S = Object.keys(COL).filter((k) => D.some((d) => d[k])), W = Math.max(240, el.clientWidth), x = d3.scaleBand(D.map((d) => d.period), [0, W]).padding(0.28), bw = Math.min(72, x.bandwidth()), cx = (d) => x(d.period) + x.bandwidth() / 2, y = d3.scaleLinear([0, d3.max(D, (d) => d.sent)], [188, 20]), s = svg(el, W, 214, 'POs sent by period, split by current status');
  s.append('line').attr('x2', W).attr('y1', 188).attr('y2', 188).style('stroke', 'var(--line)');
  for (const d of D) { let b = 0; for (const k of S) if (d[k]) { s.append('rect').attr('x', cx(d) - bw / 2).attr('width', bw).attr('y', y(b + d[k])).attr('height', Math.max(1, y(b) - y(b + d[k]) - 1)).style('fill', col(k)); b += d[k]; } }
  if (x.step() > 20) s.append('g').selectAll('text').data(D).join('text').attr('class', 'v').attr('x', cx).attr('y', (d) => y(d.sent) - 6).attr('text-anchor', 'middle').text((d) => d.sent);
  axis(s, D, x, 206); hit(s, D, x, 212, tip(el), (d) => [['POs sent', num(d.sent)], ...S.filter((k) => d[k]).map((k) => [k, num(d[k])])], (d) => drill(range(d.period)));
  el.append(legend(S.map((k) => [col(k), k])));
});
dash.draw('india', (el) => {
  const D = ready(el, 'by_state'), G = dash.data('states'); if (!D) return; if (G.status !== 'ok') return el.replaceChildren(empty(said(G, '')));
  const p = P(), k = p.metric || 'acceptRate', rate = /Rate$/.test(k), bad = /reject/i.test(k), at = new Map(D.map((d) => [d.state, d])), W = Math.max(240, el.clientWidth), H = Math.min(600, W * 1.08), name = (f) => f.properties.st_nm, F = G.data.features, sel = (f) => name(f) === p.state;
  const steps = bad ? [[0, 'Under 5%', '#9CC7B8'], [0.05, '5 to 24%', '#EBD5A8'], [0.25, '25% or more', '#E3A3A3']] : [[0, 'Under 50%', '#E3A3A3'], [0.5, '50 to 74%', '#EBD5A8'], [0.75, '75 to 89%', '#C9E0D7'], [0.9, '90% or more', '#8FBFAE']];
  const mx = d3.max(D, (d) => d.state === 'Unmapped' ? 0 : d[k]) || 0, tint = bad ? ['#FAECEC', '#F0CDCD', '#E3A3A3', '#D46161'] : ['#E9EEF2', '#CBD6DE', '#A5B7C4', '#7C95A7'], fill = (v) => rate ? steps.filter((x) => v >= x[0]).at(-1)[2] : tint[v ? Math.min(3, Math.floor(4 * v / (mx * 1.0001))) : 0], low = (d) => d && rate && d[k] != null && d.decided < 5, NONE = '#F4F6F8';
  const zf = F.find(sel); if (zf) {
    const cities = dash.data('by_city'), pts = dash.data('city_points'); if (cities.status !== 'ok' || pts.status !== 'ok') return el.replaceChildren(empty(said(cities.status !== 'ok' ? cities : pts, '')));
    const xy = new Map(pts.data.map((c) => [c.city, [c.lon, c.lat]])), all = cities.data.filter((c) => c.state === p.state), on = all.filter((c) => xy.has(c.city)), off2 = all.filter((c) => !xy.has(c.city)), proj = d3.geoMercator().fitExtent([[24, 48], [W - 24, H - 24]], zf), at0 = on.map((c) => proj(xy.get(c.city)));
    let near = Infinity; at0.forEach((a, i) => at0.slice(i + 1).forEach((b) => { near = Math.min(near, Math.hypot(a[0] - b[0], a[1] - b[1])); }));
    const z = Math.min(3, Math.max(1, 42 / near)); if (z > 1) { const ex = d3.extent(at0, (a) => a[0]), ey = d3.extent(at0, (a) => a[1]), mid = proj.invert([d3.mean(ex), d3.mean(ey)]), fit = Math.min(z, (W - 200) / Math.max(1, ex[1] - ex[0]), (H - 130) / Math.max(1, ey[1] - ey[0])); proj.scale(proj.scale() * Math.max(1, fit)); const m = proj(mid), t0 = proj.translate(); proj.translate([t0[0] + W / 2 - m[0], t0[1] + H / 2 - m[1]]); }
    const s2 = svg(el, W, H, `Map of ${p.state} with its cities`).style('overflow', 'hidden'), path2 = d3.geoPath(proj), cm = d3.max(on, (c) => c[k]) || 0, shade = (c) => c[k] == null ? '#FFFFFF' : rate ? fill(c[k]) : tint[c[k] ? Math.min(3, Math.floor(4 * c[k] / (cm * 1.0001))) : 0], r = d3.scaleSqrt([0, d3.max(on, (c) => c.sent) || 1], [5, 22]);
    s2.append('g').selectAll('path').data([...F].sort((a, b) => sel(a) - sel(b))).join('path').attr('d', path2).style('fill', (f) => sel(f) ? '#E9EEF2' : NONE).style('stroke', (f) => sel(f) ? 'var(--acc)' : '#D3DAE2').style('stroke-width', (f) => sel(f) ? 1.5 : 0.75);
    el.prepend(h('button', {class: 'pt-btn', style: 'position:absolute;left:0;top:0;z-index:2', on: () => go({state: '', city: ''})}, icon('m12 19-7-7 7-7', 'M19 12H5'), 'All India')); el.append(h('b', {style: 'position:absolute;left:112px;top:8px;font-weight:600;font-size:13px;background:rgba(255,255,255,.85);border-radius:6px;padding:0 6px'}, p.state)); const t2 = tip(el);
    const spots = on.map((c) => { const [x, y] = proj(xy.get(c.city)), q = r(c.sent), text = `${c.city} ${c.sent}`, w = text.length * 6.6, left = x + q + 8 + w > W; return {c, x, y, q, text, left, w, ly: y, lx: left ? x - q - 8 : x + q + 8}; }).sort((a, b) => a.y - b.y), done = [];
    const span = (a) => a.left ? [a.lx - a.w, a.lx] : [a.lx, a.lx + a.w], clash = (a) => done.some((b) => Math.abs(a.ly - b.ly) < 16 && span(a)[0] < span(b)[1] && span(b)[0] < span(a)[1]) || spots.some((b) => b !== a && Math.abs(a.ly - b.y) < b.q + 7 && span(a)[0] < b.x + b.q && span(a)[1] > b.x - b.q);
    for (const a of spots) { const y0 = a.ly, sides = [a.left, !a.left]; let ok = false; for (let d = 0; d < 120 && !ok; d += 4) for (const l of sides) for (const g of [1, -1]) if (!ok) { a.left = l; a.lx = l ? a.x - a.q - 8 : a.x + a.q + 8; a.ly = y0 + g * d; ok = span(a)[0] > 0 && span(a)[1] < W && a.ly > 12 && a.ly < H - 6 && !clash(a); } done.push(a); }
    s2.append('g').style('pointer-events', 'none').selectAll('text').data(F.filter((f) => !sel(f)).map((f) => [name(f), ...path2.centroid(f)]).filter(([n, x, y]) => x > n.length * 4 && x < W - n.length * 4 && y > 50 && y < H - 10 && !spots.some((a) => Math.abs(a.ly - y) < 18 && Math.abs((span(a)[0] + span(a)[1]) / 2 - x) < (a.w + n.length * 7) / 2 + 8 || Math.hypot(a.x - x, a.y - y) < a.q + n.length * 4))).join('text').attr('x', (d) => d[1]).attr('y', (d) => d[2]).attr('text-anchor', 'middle').text((d) => d[0]);
    const g2 = s2.append('g').selectAll('g').data(spots).join('g').attr('class', 'pt-city').attr('tabindex', 0).attr('role', 'button').attr('aria-label', (a) => `${a.c.city}, ${a.c.sent} POs. Open its POs`).style('cursor', 'pointer').on('click', (e, a) => drill({city: a.c.city})).on('keydown', (e, a) => { if (e.key === 'Enter') drill({city: a.c.city}); }).on('pointermove', (e, a) => t2.on(e, a.c.city, [['POs sent', num(a.c.sent)], ['Accepted', num(a.c.accepted)], ['Partially accepted', num(a.c.partial)], ['Rejected', num(a.c.rejected)], ['Ongoing', num(a.c.open)], ['Delivered, no GRN', num(a.c.noGrn)], ['Acceptance rate', pct(a.c.acceptRate)], ['Units rejected', num(a.c.unitsRejected)], ['PO value', inr(a.c.value)]])).on('pointerleave', t2.off);
    g2.append('line').attr('x1', (a) => a.x).attr('y1', (a) => a.y).attr('x2', (a) => a.lx).attr('y2', (a) => a.ly).style('stroke', 'var(--mut)').style('stroke-width', (a) => Math.abs(a.ly - a.y) > 6 ? 0.75 : 0);
    g2.append('circle').attr('cx', (a) => a.x).attr('cy', (a) => a.y).attr('r', (a) => a.q).style('fill', (a) => shade(a.c)).style('stroke', 'var(--acc)').style('stroke-width', 1.25).style('stroke-dasharray', (a) => low(a.c) ? '4 3' : null);
    g2.append('text').attr('class', 'v').attr('x', (a) => a.lx).attr('y', (a) => a.ly + 4).attr('text-anchor', (a) => a.left ? 'end' : 'start').style('paint-order', 'stroke').style('stroke', '#fff').style('stroke-width', 3).text((a) => a.text);
    const v2 = FMT[k] || num; el.append(legend([...(rate ? steps.map((x) => [x[2], x[1]]) : cm ? [[tint[0], 'Lowest'], [tint[3], `Highest, ${v2(cm)}`]] : []), ['#FFFFFF', 'No data']])); el.append(h('p', {class: 'pt-sub', style: 'margin-top:8px'}, `Circle size is the number of POs. Select a city to see its POs.${off2.length ? ` Not placed on the map: ${off2.map((c) => `${c.city} (${c.sent})`).join(', ')}.` : ''}`)); return;
  }
  const s = svg(el, W, H, 'Map of India by state'), path = d3.geoPath(d3.geoMercator().fitExtent([[4, 4], [W - 4, H - 4]], G.data)), t = tip(el);
  const info = (e, f) => { const d = at.get(name(f)); t.on(e, name(f), d ? [['POs sent', num(d.sent)], ['Accepted', num(d.accepted)], ['Partially accepted', num(d.partial)], ['Rejected', num(d.rejected)], ['Ongoing', num(d.open)], ['Delivered, no GRN', num(d.noGrn)], ['Acceptance rate', pct(d.acceptRate)], ['Rejection rate', pct(d.rejectRate)], ['PO value', inr(d.value)], ['Accepted value', inr(d.acceptedValue)], ['Rejected value', inr(d.rejectedValue)], ...(low(d) ? [['Low volume', `${d.decided} with GRN`]] : [])] : [['POs sent', '0']]); };
  s.append('g').selectAll('path').data([...F].sort((a, b) => sel(a) - sel(b) || !!low(at.get(name(a))) - !!low(at.get(name(b))))).join('path').attr('d', path).style('fill', (f) => { const d = at.get(name(f)); return !d || d[k] == null ? NONE : fill(d[k]); }).style('stroke', (f) => sel(f) ? 'var(--ink)' : low(at.get(name(f))) ? 'var(--acc)' : '#BCC6D1').style('stroke-width', (f) => sel(f) ? 2 : low(at.get(name(f))) ? 1.2 : 0.75).style('stroke-dasharray', (f) => !sel(f) && low(at.get(name(f))) ? '4 3' : null).style('cursor', (f) => at.has(name(f)) ? 'pointer' : 'default').on('click', (e, f) => { if (at.has(name(f))) go({state: sel(f) ? '' : name(f), city: ''}); }).on('pointermove', info).on('pointerleave', t.off);
  const off = {Delhi: [0.15, -0.085], Haryana: [-0.15, -0.035], 'West Bengal': [0.15, 0.05]}, lab = s.append('g').style('pointer-events', 'none').selectAll('g').data(F.filter((f) => at.has(name(f)))).join('g');
  lab.each(function (f) { const c = path.centroid(f), o = off[name(f)], [a, b] = o ? [c[0] + o[0] * W, c[1] + o[1] * W] : c, g = d3.select(this); if (o) g.append('line').attr('x1', c[0]).attr('y1', c[1]).attr('x2', a - Math.sign(o[0]) * 4).attr('y2', b).style('stroke', 'var(--mut)').style('stroke-width', 0.75); const x = g.append('text').attr('class', 'v').attr('x', a).attr('y', b - (o ? -4 : 4)).attr('text-anchor', o ? (o[0] > 0 ? 'start' : 'end') : 'middle').style('paint-order', 'stroke').style('stroke', '#fff').style('stroke-width', 3).style('stroke-opacity', 0.85); o ? x.text(`${name(f)} ${at.get(name(f)).sent}`) : x.selectAll('tspan').data([name(f), at.get(name(f)).sent]).join('tspan').attr('x', a).attr('dy', (q, i) => i * 13).text((q) => q); });
  const un = at.get('Unmapped'), v = FMT[k] || num; el.append(legend([...(rate ? steps.map((x) => [x[2], x[1]]) : mx ? [[tint[0], 'Lowest'], [tint[3], `Highest, ${v(mx)}`]] : []), [NONE, rate || !mx ? 'No data' : 'No POs or no data']])); if (un) el.append(h('div', {style: 'margin-top:8px;font-size:12px'}, link(`${num(un.sent)} POs not on the map`, () => drill({state: 'Unmapped', city: ''}))));
});

dash.draw('heat', (el) => {
  const D = ready(el, 'city_sku', 'None of these POs has a GRN, so there is no SKU data yet.'); if (!D) return;
  const k = P().heat || 'accepted', at = new Map(D.map((d) => [d.city + '|' + d.fsn, d])), by = (f) => d3.rollups(D, (v) => ({d: v[0], n: d3.sum(v, (x) => x.accepted), c: d3.sum(v, (x) => x.checked), r: d3.sum(v, (x) => x.rejected)}), f).sort((a, b) => b[1].n - a[1].n), C = by((d) => d.city), S = by((d) => d.fsn), mx = d3.max(D, (d) => d[k]) || 1;
  const tone = k === 'rejected' ? ['#FAECEC', '#F0CDCD', '#E3A3A3'] : ['#EDF5F2', '#D3E7E0', '#B0D3C7', '#8FBFAE'], fill = (d) => k !== 'rejected' && !d.accepted ? '#E3A3A3' : k === 'acceptRate' ? (d[k] >= 1 ? '#D3E7E0' : d[k] >= 0.9 ? '#F5E9D0' : '#E3A3A3') : k === 'rejected' && !d[k] ? 'var(--bg)' : tone[Math.min(tone.length - 1, Math.floor(tone.length * d[k] / (mx * 1.0001)))], f = k === 'share' || k === 'acceptRate' ? pct : num;
  const tot = (o) => k === 'acceptRate' ? pct(o.c ? o.n / o.c : null) : k === 'rejected' ? num(o.r) : k === 'share' ? pct(o.n / (d3.sum(D, (d) => d.accepted) || 1)) : num(o.n), box = h('div', {class: 'pt-scroll'}); el.replaceChildren(box); const t = tip(el);
  box.append(h('table', {class: 'pt-heat'}, h('thead', {}, h('tr', {}, h('th', {}, ''), C.map(([c]) => h('th', {}, c)), h('th', {class: 't'}, 'All cities'))), h('tbody', {}, S.map(([s, o]) => h('tr', {}, h('th', {}, o.d.short), C.map(([c]) => { const d = at.get(c + '|' + s); if (!d) return h('td', {}, h('span', {class: 'pt-hn', role: 'img', 'aria-label': 'Not received'})); const b = h('button', {class: 'pt-hc', style: `background:${fill(d)}`, 'aria-label': `${d.short}, ${c}: ${f(d[k])}`, on: () => drill({city: c, state: '', sku: s, focus: 'decided'})}, f(d[k])); b.addEventListener('pointermove', (e) => t.on(e, `${d.short}, ${c}`, [['Units accepted', num(d.accepted)], ['Units rejected', num(d.rejected)], ['Acceptance', pct(d.acceptRate)], ['Share of city', pct(d.share)], ['POs', num(d.pos)]])); b.addEventListener('pointerleave', t.off); return h('td', {}, b); }), h('td', {class: 't'}, tot(o)))), h('tr', {}, h('th', {}, 'All SKUs'), C.map(([, o]) => h('td', {class: 't', style: 'text-align:center'}, k === 'share' ? '100%' : tot(o))), h('td', {class: 't'}, k === 'acceptRate' ? pct(d3.sum(D, (d) => d.accepted) / d3.sum(D, (d) => d.checked)) : k === 'share' ? '100%' : num(d3.sum(D, (d) => d[k])))))));
  el.append(legend([...(k === 'acceptRate' ? [['#D3E7E0', 'All accepted'], ['#F5E9D0', '90% or more'], ['#E3A3A3', 'Under 90%']] : [[tone[0], 'Low'], [tone.at(-1), 'High'], ...(k === 'rejected' ? [] : [['#E3A3A3', 'All rejected']])]), ['var(--bg)', k === 'rejected' ? 'None rejected, or not received' : 'Not received']]));
});

/* sales */
const SKC = ['#526D82', '#32836B', '#D6A34D', '#6486B5', '#C58A50', '#8792A2', '#D46161', '#A9B4C2'];
dash.draw('s-range', (el) => { const d = dash.data('sales_kpi'); el.textContent = d.status === 'ok' && d.data[0].from ? `${dt(d.data[0].from)} to ${dt(d.data[0].to)}` : '—'; });
dash.draw('s-split', (el) => { const d = dash.data('sales_kpi'); el.textContent = d.status === 'ok' && d.data[0].splitFrom ? `${dt(d.data[0].splitFrom)} to ${dt(d.data[0].splitTo)}` : '—'; });
for (const [n, k, f] of [['s-units', 'units', num], ['s-revenue', 'revenue', inr], ['s-avg7', 'avg7', inr], ['s-to', 'to', dt], ['s-days', 'days', num]]) dash.draw(n, (el) => { const d = dash.data('sales_kpi'); el.textContent = d.status === 'ok' ? f(d.data[0][k]) : '—'; });
body('t-ssku', 'sales_skus', 'fsn', (r) => drill({sku: r.fsn}));
body('t-sreg', 'sales_regions', 'region');
for (const b of $('[data-sgrain]')) b.addEventListener('click', () => dash.setParams({sgrain: b.dataset.sgrain}));
for (const b of $('[data-smetric]')) b.addEventListener('click', () => dash.setParams({smetric: b.dataset.smetric}));
dash.onData(() => { const p = P(); for (const b of $('[data-sgrain]')) b.setAttribute('aria-pressed', b.dataset.sgrain === (p.sgrain || 'day')); for (const b of $('[data-smetric]')) b.setAttribute('aria-pressed', b.dataset.smetric === (p.smetric || 'units')); });
dash.draw('salesbars', (el) => {
  const D = ready(el, 'sales_trend', 'No sales in the file.'), C = dash.data('fkm'); if (!D) return;
  const p = P(), k = p.smetric === 'revenue' ? 'revenue' : 'units', g = p.sgrain || 'day', cat = C.status === 'ok' ? C.data.catalog || [] : [], skus = cat.map((c) => c.fsn).filter((f) => D.some((d) => d.by[f])), name = new Map(cat.map((c) => [c.fsn, c.name])), col2 = (f) => SKC[cat.findIndex((c) => c.fsn === f) % SKC.length];
  const fmt = k === 'revenue' ? inr : num, lab = (d) => g === 'month' ? dt(d, '%b %Y') : dt(d, '%d %b'), W = Math.max(240, el.clientWidth), x = d3.scaleBand(D.map((d) => d.period), [0, W]).padding(D.length > 40 ? 0.15 : 0.28), bw = Math.min(56, x.bandwidth()), cx = (d) => x(d.period) + x.bandwidth() / 2, y = d3.scaleLinear([0, d3.max(D, (d) => d[k]) || 1], [188, 20]).nice(), s = svg(el, W, 214, `FK Minutes sales ${k} by ${g}, split by SKU`);
  s.append('line').attr('x2', W).attr('y1', 188).attr('y2', 188).style('stroke', 'var(--line)');
  for (const d of D) { let b = 0; for (const f of skus) { const v = d.by[f]?.[k]; if (!v) continue; s.append('rect').attr('x', cx(d) - bw / 2).attr('width', bw).attr('y', y(b + v)).attr('height', Math.max(1, y(b) - y(b + v) - (x.step() > 8 ? 1 : 0))).style('fill', col2(f)); b += v; } }
  if (x.step() > 30) s.append('g').selectAll('text').data(D).join('text').attr('class', 'v').attr('x', cx).attr('y', (d) => y(d[k]) - 6).attr('text-anchor', 'middle').text((d) => k === 'revenue' ? (d[k] >= 1e5 ? (d[k] / 1e5).toFixed(1) + 'L' : d[k] >= 1e3 ? Math.round(d[k] / 1e3) + 'k' : d[k]) : d[k]);
  const step = Math.ceil(D.length / Math.max(2, Math.floor(W / 64))); D.forEach((d, i) => { if (i % step === 0) s.append('text').attr('x', cx(d)).attr('y', 206).attr('text-anchor', 'middle').text(lab(d.period)); });
  const t = tip(el); s.append('g').selectAll('rect').data(D).join('rect').attr('x', (d) => x(d.period) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('height', 212).style('fill', 'transparent').on('pointermove', (e, d) => t.on(e, g === 'week' ? 'Week of ' + dt(d.period) : g === 'month' ? dt(d.period, '%B %Y') : dt(d.period, '%a %d %b'), [['Units', num(d.units)], ['Revenue', inr(d.revenue)], ...skus.filter((f) => d.by[f]?.units).map((f) => [name.get(f) || f, `${num(d.by[f].units)} · ${inr(d.by[f].revenue)}`])])).on('pointerleave', t.off);
  el.append(legend(skus.map((f) => [col2(f), name.get(f) || f])));
});

/* expanded PO record */
const detail = (r, width) => {
  const id = r.po, of = (s, k) => { const x = dash.data(s); return x.status === 'ok' ? x.data.filter((y) => String(y[k] ?? '').trim() === id) : []; }, mp = of('mp', 'PO Number'), vh = of('vendorhub', 'Purchase Order ID')[0], grn = of('grn', 'PO Number'), sk = of('grn_sku', 'PO Number');
  const part = (t, ...k) => h('div', {}, h('h3', {}, t), ...k), kv = (o) => h('div', {class: 'pt-kv'}, o.map(([a, b]) => h('div', {}, h('span', {}, a), b ?? '—')));
  const table = (H, R) => h('div', {class: 'pt-scroll'}, h('table', {}, h('thead', {}, h('tr', {}, H.map((x) => h('th', {class: x[0] === '#' ? 'n' : null}, x.replace('#', ''))))), h('tbody', {}, R.map((q) => h('tr', {}, q.map((c, i) => h('td', {class: [H[i][0] === '#' ? 'n' : '', H[i] === '#Rejected' && +c > 0 ? 'bad' : '', H[i] === 'SKU' || H[i] === 'Reason' ? 'w' : ''].join(' ').trim() || null}, c ?? '—')))))));
  const dmy = (x) => { const m = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(x || ''); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; }, ev = [];
  if (vh) ev.push([vh['Order Date'].slice(0, 10), 'PO raised in Vendor Hub', `${vh['Total Ordered Quantity']} units`], [vh['Expiry Date'].slice(0, 10), 'PO expiry', 'Vendor Hub']);
  for (const m of mp) { const w = `Dispatch sheet, row ${m['Sheet row']}`; ev.push([dmy(m['PO Date']), 'PO date', w], [dmy(m['Dispatch Date']), `Dispatched${m.Transporter ? ' with ' + m.Transporter : ''}`, w], [dmy(m['Delivery date']), m.Status ? `Delivery date, status ${m.Status}` : 'Delivery date, no status', [w, m.Remark].filter(Boolean).join('. ')], [dmy(m['2nd Attempt']), 'Second attempt', w], [dmy(m['3rd Attempt']), 'Third attempt', w]); }
  for (const g of grn) ev.push([d3.utcFormat('%Y-%m-%d')(d3.utcParse('%d-%b-%Y')(g['GRN Email Date (IST)'].slice(0, 11))), `GRN: ${g['Qty Received']} accepted, ${g['Qty Rejected']} rejected`, `Invoice ${g['Invoice Number']}`]);
  const mail = grn.map((g) => g['GRN Email Link']).find((u) => /^https:\/\//.test(u || '')), flags = (r.flags || '').split(' | ').filter(Boolean);
  return h('div', {class: 'pt-det', style: `width:${Math.max(240, width)}px`},
    h('div', {}, kv([['Warehouse', r.warehouse], ['City, state', `${r.city}, ${r.state}`], ['Expected delivery', dt(r.expected)], ['Delivery date', dt(r.delDate)], ['Days to deliver', FMT.tat(r.tat)], ['PO expiry', dt(r.expiry)], [`Ordered (${r.orderedFrom})`, num(r.ordered)], ['Dispatched', num(r.dispatched)], ['Accepted', num(r.accepted)], ['Rejected', num(r.rejected)], ['Pending', num(r.pending)], ['PO value', inr(r.value)], ['Follow-up', r.action], ['Reason', r.reason], ['Remark in sheet', r.remark]]), mail ? h('p', {style: 'margin-top:16px'}, h('a', {href: mail, target: '_blank', rel: 'noopener', class: 'pt-link'}, 'Open the GRN email', icon('M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'))) : null),
    part('SKUs', sk.length ? h('p', {class: 'pt-sub'}, 'Units as checked at GRN. Ordered, pending and value per SKU are not in any sheet.') : h('p', {class: 'pt-sub'}, 'No sheet lists this PO’s SKUs, because it has no GRN.'), sk.length ? table(['SKU', 'FSN', '#Checked', '#Accepted', '#Rejected', 'Reason'], sk.map((x) => [sku(x['Product Description']), x.FSN, x['Qty Total'], x['Qty Received'], x['Qty Rejected'], x['Rejection Reason']])) : null),
    part('What each sheet says', table(['Sheet', 'Status', '#Ordered or sent', '#Received', '#Rejected', '#Pending'], [...(vh ? [['Vendor Hub', vh.Status, vh['Total Ordered Quantity'], vh['Total Received Quantity'], vh['Total Rejected Quantity'], vh['Total Pending Quantity']]] : []), ...mp.map((m) => [`Dispatch sheet, row ${m['Sheet row']}`, m.Status, m.Qty, null, null, null]), ...grn.map((g) => ['GRN', 'Received ' + g['Received %'], g['Qty Total'], g['Qty Received'], g['Qty Rejected'], null])])),
    h('div', {class: 'pt-two'}, part('History', h('ul', {class: 'pt-time'}, ev.filter((e) => e[0]).sort((a, b) => a[0] < b[0] ? -1 : 1).map((e) => h('li', {}, h('b', {}, `${dt(e[0])}: ${e[1]}`), h('span', {class: 'pt-sub'}, e[2]))))), part('Discrepancies', flags.length ? h('ul', {class: 'pt-sub', style: 'padding-left:16px'}, flags.map((x) => h('li', {}, x))) : h('p', {class: 'pt-sub'}, 'None found.'))));
};
})();
