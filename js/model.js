(() => {
dash.loader('mp', {
  description: 'Reads the sheet as it is exported, keeps its own column names and adds the sheet row number. Drops only fully empty rows.',
  fn: ({answer}) => {
    const t = String(answer), all = []; let row = [], c = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(c); c = ''; }
      else if (ch === '\n') { row.push(c); all.push(row); row = []; c = ''; }
      else if (ch !== '\r') c += ch;
    }
    if (c || row.length) { row.push(c); all.push(row); }
    const h = all.findIndex((r) => r.some((x) => x.trim() === 'PO Number'));
    if (h < 0) throw new Error('No "PO Number" column in this file. Upload the MP Consignments - Status tab as CSV.');
    const names = all[h].map((x) => x.replace(/`/g, '').trim());
    const cols = ['Sheet row', ...names.filter((n, i) => n && n !== 'q' && names.indexOf(n) === i)];
    const rows = [];
    all.forEach((r, i) => {
      if (i <= h || r.every((x) => !x.trim())) return;
      const o = {'Sheet row': i + 1};
      names.forEach((n, j) => { if (cols.includes(n) && names.indexOf(n) === j) o[n] = (r[j] || '').trim() || null; });
      rows.push(o);
    });
    return {columns: cols, rows};
  },
});

dash.calc('pos', {
  title: 'PO master (one row per PO number)',
  description: 'Joins the four sheets on PO number. Accepted and rejected come only from a GRN. Delivered is never counted as accepted. Only rows tagged FK Minutes are used. Where a PO is not in Vendor Hub, its order quantity and value come from the Open PO report.',
  inputs: ['mp', 'vendorhub', 'grn', 'grn_sku', 'places', 'fkm'],
  fn: (mp, vendorhub, grn, grnSku, places, fkm) => {
    const S = (x) => String(x ?? '').trim();
    const N = (x) => { const t = S(x).replace(/,/g, ''); return /^\d+(\.\d+)?$/.test(t) ? +t : null; };
    const M = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12};
    const p2 = (n) => String(n).padStart(2, '0');
    const D = (x) => {
      const t = S(x); let m = t.match(/^(\d{4}-\d\d-\d\d)/); if (m) return m[1];
      m = t.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/); if (m && +m[2] <= 12) return `${m[3]}-${p2(m[2])}-${p2(m[1])}`;
      m = t.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/); return m && M[m[2].toLowerCase()] ? `${m[3]}-${p2(M[m[2].toLowerCase()])}-${p2(m[1])}` : null;
    };
    const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
    const now = new Date(), today = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
    const sum = (a, f) => a.reduce((s, r) => { const v = f(r); return v == null ? s : (s ?? 0) + v; }, null);
    const rules = places.map((r) => [new RegExp(`\\b(?:${r.match})\\b`), r]), memo = {};
    const place = (l) => { const k = S(l).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return memo[k] ??= (k && rules.find(([re]) => re.test(k))?.[1]) || {}; };
    const clean = (t) => [...new Set(S(t).split(/[,|]/).map((x) => x.trim()).filter((x) => x && !/^(pending_reco|bd_accepted)$/.test(x)))].join(', ');
    const why = (t) => /refus/i.test(t) ? 'Warehouse refused shipment' : /appoint|slot/i.test(t) ? 'Appointment or slot issue' : /closed/i.test(t) ? 'Warehouse closed' : /expired/i.test(t) ? 'PO expired' : /shelf/i.test(t) ? 'Shelf life issue' : /address/i.test(t) ? 'Address issue' : /full|chock|space/i.test(t) ? 'Warehouse full' : /stock/i.test(t) ? 'Stock not available' : 'No reason recorded';
    const by = new Map(), get = (k) => by.get(k) || by.set(k, {lines: [], dup: 0, vh: null, vhDup: 0, grn: [], sku: []}).get(k);
    for (const r of mp) {
      if (!/^(fk|flipkart) minutes$/i.test(S(r.Marketplace))) continue;
      const k = S(r['PO Number']); if (!k) continue;
      const g = get(k), pl = place(r.Location);
      const same = g.lines.find((l) => S(l['Invoice No']) === S(r['Invoice No']) && N(l.Qty) === N(r.Qty) && (place(l.Location).city || S(l.Location)) === (pl.city || S(r.Location)));
      if (same) g.dup++; g.lines.push({...r, isDup: !!same});
    }
    for (const r of vendorhub) { const k = S(r['Purchase Order ID']); if (!k || k === 'Purchase Order ID') continue; const g = get(k); if (g.vh) g.vhDup++; else g.vh = r; }
    const opn = new Map(); for (const [po, , pd, ex, , wh, ord, rec, , rej, pend, app, st] of fkm?.openpo?.lines || []) { const o = opn.get(po) || opn.set(po, {'Purchase Order ID': po, 'Order Date': pd, 'Expiry Date': ex, 'Origin Warehouse': wh, Status: st, q: 0, a: 0, r: 0, j: 0, p: 0, __src: 'Open PO report'}).get(po); o.q += ord; o.a += ord * app; o.r += rec; o.j += rej; o.p += pend; }
    window.PO_OPEN = new Map(); for (const [po, o] of opn) { const row = {...o, 'Total Ordered Quantity': String(o.q), 'Total Amount': String(Math.round(o.a * 100) / 100), 'Total Received Quantity': String(o.r), 'Total Rejected Quantity': String(o.j), 'Total Pending Quantity': String(o.p)}; window.PO_OPEN.set(po, row); const g = get(po); if (!g.vh) g.vh = row; }
    for (const r of grn) if (S(r['PO Number'])) get(S(r['PO Number'])).grn.push(r);
    for (const r of grnSku) if (S(r['PO Number'])) get(S(r['PO Number'])).sku.push(r);
    const out = [];
    for (const [po, g] of by) {
      const f = [], L = g.lines, real = L.filter((l) => !l.isDup), v = g.vh;
      const when = (l) => D(l['Delivery date']) || D(l['Dispatch Date']) || D(l['PO Date']) || '';
      const last = L.length ? [...L].sort((a, b) => when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : a['Sheet row'] - b['Sheet row']).at(-1) : null;
      const kind = (l) => { const s = S(l?.Status).toLowerCase(); return /cancel/.test(s) ? 'Cancelled' : /^rto|returned/.test(s) || S(l?.['RTO Status']) ? 'Returned (RTO)' : s === 'delivered' ? 'Delivered, no GRN' : s === 'not delivered' ? 'Not delivered' : s === 'in transit' || D(l?.['Dispatch Date']) ? 'In Progress' : 'Pending'; };
      let channel = S(L.find((l) => l.Marketplace)?.Marketplace) || (v ? 'FK Minutes' : 'Unspecified');
      channel = {firstcry: 'FirstCry', firstclub: 'Firstclub', retail: 'Retail'}[channel.toLowerCase()] || channel;
      if (channel === 'Unspecified') f.push('Marketplace missing');
      if (!/\d/.test(po)) f.push('PO number missing (name only)');
      const location = S(last?.Location) || S(v?.['Origin Warehouse']) || S(g.grn[0]?.Warehouse), pl = place(location);
      if (!pl.state) f.push('Location not mapped to a state');
      if (new Set(L.map((l) => place(l.Location).state).filter(Boolean)).size > 1) f.push('Same PO sent to different states');
      if (g.dup) f.push('Repeated row in dispatch sheet'); if (g.vhDup) f.push('Repeated row in Vendor Hub');
      const raw = v ? D(v['Order Date']) : L.map((l) => D(l['PO Date'])).filter(Boolean).sort()[0] || null;
      const disp = L.map((l) => D(l['Dispatch Date'])).filter(Boolean).sort()[0] || null, del = D(last?.['Delivery date']);
      const bad = raw && disp && days(raw, disp) > 200, poDate = bad ? null : raw;
      const promo = L.map((l) => S(l['PO Date'])).find((t) => /[a-z]/i.test(t)) || null;
      if (promo) f.push('Promo or sample line (PO date says ' + promo + ')');
      if (raw > today) f.push('PO date in the future');
      if (bad) f.push('PO date looks wrong'); else if (!raw) f.push('PO date missing or unreadable');
      if (last && D(last['Dispatch Date']) && del && del < D(last['Dispatch Date'])) f.push('Delivery date before dispatch date');
      const dispatched = sum(real, (l) => N(l.Qty)), ordered = v ? N(v['Total Ordered Quantity']) : dispatched;
      if (ordered == null) f.push('Quantity missing');
      let status, accepted = null, rejected = null, pending = null;
      const grnTotal = sum(g.grn, (r) => N(r['Qty Total']));
      if (g.grn.length) {
        accepted = sum(g.grn, (r) => N(r['Qty Received'])); rejected = sum(g.grn, (r) => N(r['Qty Rejected']));
        pending = Math.max(0, (ordered ?? grnTotal) - accepted - rejected);
        status = !accepted && rejected ? 'Rejected' : !rejected && !pending ? 'Accepted' : 'Partially Accepted';
        if (dispatched != null && grnTotal !== dispatched) f.push('GRN quantity differs from dispatched');
        if (v && (N(v['Total Received Quantity']) !== accepted || N(v['Total Rejected Quantity']) !== rejected)) f.push('GRN and Vendor Hub quantities differ');
        if (last && kind(last) !== 'Delivered, no GRN') f.push('GRN exists but dispatch sheet says ' + (S(last.Status) || 'no status'));
      } else {
        status = v && S(v.Status) === 'cancelled' ? 'Cancelled' : last ? kind(last) : 'Pending';
        if (status === 'Cancelled') pending = 0; else if (/Progress|Pending|Not del/.test(status)) pending = ordered;
        if (v && S(v.Status) === 'cancelled' && last && kind(last) === 'Delivered, no GRN') f.push('Cancelled in Vendor Hub but delivered');
      }
      if (new Set(L.map(kind)).size > 1) f.push('Rows for this PO show different statuses');
      if (last && !S(last.Status) && D(last['Dispatch Date'])) f.push('Dispatched with no status');
      if (v && !L.length && S(v.Status) !== 'cancelled') f.push('In Vendor Hub, not in dispatch sheet');
      const value = v && S(v.Status) !== 'cancelled' ? N(v['Total Amount']) : null;
      const expiry = v ? D(v['Expiry Date']) : null, open = /Progress|Pending/.test(status);
      const expected = v ? D(v['Required By Date']) : open ? del : null;
      const remark = S(last?.Remark), fail = /Not del|RTO/.test(status) ? why(remark) : '';
      const reason = [...new Set(g.grn.map((r) => clean(r['Rejection Reasons'])).filter(Boolean))].join(', ') || (fail || null);
      const updated = [raw > today ? null : poDate, disp && disp <= today ? disp : null, del && del <= today ? del : null, ...g.grn.map((r) => D(r['GRN Email Date (IST)']))].filter(Boolean).sort().at(-1) || null;
      const age = poDate ? days(poDate, today) : null;
      const action = rejected ? 'Units rejected at GRN' : f.includes('Cancelled in Vendor Hub but delivered') ? 'Cancelled in Vendor Hub but delivered' : v && open && expiry < today ? 'PO expired before receipt' : status === 'Returned (RTO)' ? 'Returned (RTO)' : status === 'Not delivered' ? 'Not delivered' : status === 'In Progress' && del && del < today ? 'Past delivery date, still in transit' : status === 'Pending' && age > 7 ? 'Not dispatched 7+ days after PO' : pending && g.grn.length ? 'Short received, balance open' : null;
      const wh = [v?.['Origin Warehouse'], g.grn[0]?.Warehouse, location].map((x) => S(x).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_(\d+)_nl$/, '_$1nl')).find((x) => /_wh_nl_/.test(x)) || null;
      out.push({po, poDate, warehouse: wh, location, city: pl.city || (pl.state ? 'City not given' : 'Unmapped'), state: pl.state || 'Unmapped', skus: g.sku.length ? new Set(g.sku.map((r) => r.FSN)).size : null,
        ordered, orderedFrom: v ? v.__src || 'Vendor Hub' : 'Dispatch sheet', dispatched, accepted, rejected, pending, value,
        acceptedValue: status === 'Accepted' ? value : null, rejectedValue: status === 'Rejected' ? value : null,
        status, updated, expected, delivered: status === 'Delivered, no GRN' || g.grn.length ? del : null, delDate: del || null, tat: (status === 'Delivered, no GRN' || g.grn.length) && del && poDate && days(poDate, del) >= 0 ? days(poDate, del) : null, expiry, reason, remark: remark || null, promo, action, age,
        skuList: [...new Set(g.sku.map((r) => r.FSN))].join(' '), flags: f.join(' | ') || null, sources: [L.length && 'Dispatch sheet', v && (v.__src || 'Vendor Hub'), g.grn.length && 'GRN'].filter(Boolean).join(' + ')});
    }
    return out.sort((a, b) => (b.poDate || '') < (a.poDate || '') ? -1 : 1);
  },
});

dash.calc('view', {
  title: 'POs in the current filters', description: 'The PO master after the filters at the top of the page. inPlace is true where the state and city filters also match.',
  inputs: ['pos'],
  fn: (pos) => {
    const p = dash.params(), q = (p.q || '').toLowerCase().trim(), focus = {
      decided: (r) => r.accepted != null, nogrn: (r) => r.accepted == null, short: (r) => r.accepted != null && r.pending > 0, rejunits: (r) => r.rejected > 0, value: (r) => r.value != null, open: (r) => /Progress|Pending/.test(r.status), lost: (r) => /Cancel|Not del|RTO/.test(r.status), action: (r) => r.action, flagged: (r) => r.flags};
    const [lo, hi] = (p.size || '').split('-'), day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const due = (r) => focus.open(r) && r.expiry && (p.expiry === 'past' ? r.expiry < day(0) : r.expiry >= day(0) && r.expiry <= day(+p.expiry));
    return pos.filter((r) => (!p.size || (r.ordered != null && r.ordered >= +lo && (!hi || r.ordered <= +hi))) && (!p.expiry || due(r)) && (!p.from || (r.poDate && r.poDate >= p.from)) && (!p.to || (r.poDate && r.poDate <= p.to)) && (!p.dfrom || (r.delDate && r.delDate >= p.dfrom)) && (!p.dto || (r.delDate && r.delDate <= p.dto)) && (!p.warehouse || r.warehouse === p.warehouse) && (!p.status || r.status === p.status)
      && (!p.sku || r.skuList.split(' ').includes(p.sku)) && (!p.reason || (r.reason || '').split(', ').includes(p.reason)) && (!p.action || r.action === p.action) && (!p.flag || (r.flags || '').split(' | ').includes(p.flag))
      && (!p.focus || focus[p.focus]?.(r)) && (!q || `${r.po} ${r.location} ${r.city}`.toLowerCase().includes(q)))
      .map((r) => ({...r, inPlace: (!p.state || r.state === p.state) && (!p.city || r.city === p.city)}));
  },
});

dash.calc('kpi', {
  title: 'Headline numbers', description: 'Acceptance rate = fully accepted POs / POs with a GRN. Unit rates = accepted or rejected units / units checked at GRN.',
  inputs: ['view'],
  fn: (view) => {
    const v = view.filter((r) => r.inPlace), n = (s) => v.filter((r) => r.status === s).length;
    const add = (k) => v.reduce((s, r) => r[k] == null ? s : (s ?? 0) + r[k], null), rate = (a, b) => b ? a / b : null;
    const decided = v.filter((r) => r.accepted != null).length, a = add('accepted'), j = add('rejected'), del = n('Delivered, no GRN') + decided, fail = n('Not delivered') + n('Returned (RTO)');
    return [{sent: v.length, accepted: n('Accepted'), rejected: n('Rejected'), partial: n('Partially Accepted'), open: n('In Progress') + n('Pending'), noGrn: n('Delivered, no GRN'), lost: n('Cancelled') + fail, decided,
      acceptRate: rate(n('Accepted'), decided), rejectRate: rate(n('Rejected'), decided), rejPos: v.filter((r) => r.rejected > 0).length, unitAccept: rate(a, a + j), unitReject: rate(j, a + j),
      value: add('value'), valuePos: v.filter((r) => r.value != null).length, acceptedValue: add('acceptedValue'), rejectedValue: add('rejectedValue'), partialValue: v.filter((r) => r.status === 'Partially Accepted' && r.value != null).reduce((s, r) => s + r.value, 0),
      ordered: add('ordered'), promoUnits: v.reduce((s, r) => s + (r.promo ? r.ordered || 0 : 0), 0), unitsAccepted: a, unitsRejected: j, fail, deliverRate: rate(del, del + fail), actions: v.filter((r) => r.action).length, flagged: v.filter((r) => r.flags).length}];
  },
});

dash.calc('by_status', {
  title: 'POs by current status', inputs: ['view'],
  fn: (view) => {
    const m = {}; for (const r of view) if (r.inPlace) { const o = m[r.status] ??= {status: r.status, pos: 0, units: 0, value: null}; o.pos++; o.units += r.ordered || 0; if (r.value != null) o.value = (o.value || 0) + r.value; }
    return Object.values(m).sort((a, b) => b.pos - a.pos);
  },
});

dash.calc('trend', {
  title: 'POs over time', description: 'Each PO is counted in the period it was raised. POs with no usable date are left out.', inputs: ['view'],
  fn: (view) => {
    const g = dash.params().grain || 'week', m = {};
    const key = (d) => { if (g === 'day') return d; if (g === 'month') return d.slice(0, 7) + '-01'; const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };
    for (const r of view) if (r.inPlace && r.poDate) {
      const o = m[key(r.poDate)] ??= {period: key(r.poDate), sent: 0, accepted: 0, partial: 0, rejected: 0, unitsAccepted: 0, unitsRejected: 0, delivered: 0, failed: 0};
      o.sent++; o[r.status] = (o[r.status] || 0) + 1; if (r.status === 'Accepted') o.accepted++; if (r.status === 'Partially Accepted') o.partial++; if (r.status === 'Rejected') o.rejected++;
      o.unitsAccepted += r.accepted || 0; o.unitsRejected += r.rejected || 0; if (r.accepted != null || r.status === 'Delivered, no GRN') o.delivered++; if (/Not del|RTO/.test(r.status)) o.failed++;
    }
    return Object.values(m).sort((a, b) => a.period < b.period ? -1 : 1).map((o) => { const d = o.accepted + o.partial + o.rejected, u = o.unitsAccepted + o.unitsRejected, x = o.delivered + o.failed;
      return {...o, decided: d, acceptRate: d ? o.accepted / d : null, rejectRate: d ? o.rejected / d : null, unitReject: u ? o.unitsRejected / u : null, deliverRate: x ? o.delivered / x : null}; });
  },
});

for (const [id, key, title] of [['by_state', 'state', 'POs by state'], ['by_city', 'city', 'POs by city']]) dash.calc(id, {
  title, description: 'Acceptance rate uses only POs with a GRN. Delivery success = delivered / (delivered + not delivered + returned).', inputs: ['view'],
  fn: id === 'by_state' ? (view) => window.poRoll(view, 'state') : (view) => window.poRoll(view.filter((r) => r.inPlace), 'city'),
});
window.poRoll = (rows, key) => {
  const m = {};
  for (const r of rows) {
    const o = m[r[key]] ??= {[key]: r[key], state: r.state, sent: 0, accepted: 0, rejected: 0, partial: 0, open: 0, noGrn: 0, failed: 0, cancelled: 0, value: null, acceptedValue: null, rejectedValue: null, units: 0, unitsAccepted: null, unitsRejected: null, rejPos: 0, actions: 0, tatSum: 0, tatN: 0};
    o.sent++; const k = {Accepted: 'accepted', Rejected: 'rejected', 'Partially Accepted': 'partial', 'In Progress': 'open', 'Pending': 'open', 'Delivered, no GRN': 'noGrn', 'Not delivered': 'failed', 'Returned (RTO)': 'failed', Cancelled: 'cancelled'}[r.status]; o[k]++;
    o.units += r.ordered || 0; if (r.rejected > 0) o.rejPos++; if (r.action) o.actions++; if (r.tat != null) { o.tatSum += r.tat; o.tatN++; }
    for (const [a, b] of [['value', 'value'], ['acceptedValue', 'acceptedValue'], ['rejectedValue', 'rejectedValue'], ['unitsAccepted', 'accepted'], ['unitsRejected', 'rejected']]) if (r[b] != null) o[a] = (o[a] || 0) + r[b];
  }
  return Object.values(m).map((o) => { const d = o.accepted + o.rejected + o.partial, x = d + o.noGrn; return {...o, decided: d, acceptRate: d ? o.accepted / d : null, rejectRate: d ? o.rejected / d : null, deliverRate: x + o.failed ? x / (x + o.failed) : null, avgTat: o.tatN ? Math.round(o.tatSum / o.tatN * 10) / 10 : null}; }).sort((a, b) => b.sent - a.sent);
};

dash.calc('skus', {
  title: 'SKUs at GRN', description: 'From the GRN SKU tab, for POs in the current filters. Units checked is what the GRN counted; ordered units per SKU are not in any sheet.', inputs: ['grn_sku', 'view'],
  fn: (grnSku, view) => {
    const at = new Map(view.filter((r) => r.inPlace).map((r) => [r.po, r])), m = {};
    for (const r of grnSku) {
      const p = at.get(String(r['PO Number']).trim()); if (!p) continue;
      const o = m[r.FSN] ??= {fsn: r.FSN, name: String(r['Product Description']).replace(/^Nat Habit[_ ]*/, '').replace(/ 89\d{11}$/, ''), set: new Set(), rej: new Set(), checked: 0, accepted: 0, rejected: 0, why: {}, where: {}};
      const j = +r['Qty Rejected'] || 0; o.set.add(p.po); o.checked += +r['Qty Total'] || 0; o.accepted += +r['Qty Received'] || 0; o.rejected += j;
      if (j) { o.rej.add(p.po); o.where[`${p.city}, ${p.state}`] = (o.where[`${p.city}, ${p.state}`] || 0) + j; for (const w of new Set(String(r['Rejection Reason'] || '').split(/[,|]/).map((x) => x.trim()).filter((x) => x && !/^(pending_reco|bd_accepted)$/.test(x)))) o.why[w] = (o.why[w] || 0) + 1; }
    }
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]).join('; ') || null, all = Object.values(m).reduce((s, o) => s + o.rejected, 0);
    return Object.values(m).map((o) => ({fsn: o.fsn, name: o.name, pos: o.set.size, checked: o.checked, accepted: o.accepted, rejected: o.rejected, rejectRate: o.checked ? o.rejected / o.checked : null, share: all ? o.rejected / all : null, rejectedPos: o.rej.size, reason: top(o.why, 1), places: top(o.where, 3)})).sort((a, b) => b.rejected - a.rejected || b.checked - a.checked);
  },
});

dash.calc('city_sku', {
  title: 'City by SKU', description: 'Units counted at GRN, by destination city and SKU, for POs in the current filters. Share is the SKU’s part of all units accepted in that city.', inputs: ['grn_sku', 'view'],
  fn: (grnSku, view) => {
    const at = new Map(view.filter((r) => r.inPlace).map((r) => [r.po, r])), only = dash.params().sku, m = {}, city = {};
    for (const r of grnSku) {
      const p = at.get(String(r['PO Number']).trim()); if (!p || (only && r.FSN !== only)) continue;
      const o = m[p.city + '|' + r.FSN] ??= {city: p.city, state: p.state, fsn: r.FSN, name: String(r['Product Description']).replace(/^Nat Habit[_ ]*/, '').replace(/ 89\d{11}$/, ''), set: new Set(), checked: 0, accepted: 0, rejected: 0};
      o.set.add(p.po); o.checked += +r['Qty Total'] || 0; o.accepted += +r['Qty Received'] || 0; o.rejected += +r['Qty Rejected'] || 0; city[p.city] = (city[p.city] || 0) + (+r['Qty Received'] || 0);
    }
    return Object.values(m).map(({set, ...o}) => ({...o, short: o.name.split(/\||_| for | with /)[0].trim(), pos: set.size, acceptRate: o.checked ? o.accepted / o.checked : null, share: city[o.city] ? o.accepted / city[o.city] : null}));
  },
});

dash.calc('city_best', {
  title: 'Best SKUs by city', description: 'SKUs ranked by units accepted in each city. Supply accepted by Flipkart, not sales to customers.', inputs: ['city_sku'],
  fn: (citySku) => {
    const m = {}; for (const r of citySku) (m[r.city] ??= []).push(r);
    return Object.entries(m).map(([city, a]) => { const s = [...a].sort((x, y) => y.accepted - x.accepted), bad = [...a].filter((x) => x.rejected).sort((x, y) => y.rejected - x.rejected)[0];
      return {city, units: s.reduce((t, x) => t + x.accepted, 0), skus: s.length, top: s[0].short, topShare: s[0].share, second: s[1]?.short ?? null, secondShare: s[1]?.share ?? null, issue: bad ? `${bad.short}: ${bad.rejected} of ${bad.checked} rejected` : null}; }).sort((x, y) => y.units - x.units);
  },
});

dash.calc('reasons', {
  title: 'Reasons recorded', description: 'GRN rejection reasons, and dispatch-sheet remarks grouped for POs not delivered or returned.', inputs: ['view'],
  fn: (view) => { const m = {}; for (const r of view) if (r.inPlace && r.reason) for (const w of r.reason.split(', ')) { const k = (r.rejected > 0 ? 'GRN rejection' : 'Delivery failure'); const o = m[k + w] ??= {kind: k, reason: w, pos: 0, units: 0}; o.pos++; o.units += r.rejected || r.ordered || 0; } return Object.values(m).sort((a, b) => b.pos - a.pos); },
});

dash.calc('actions', {
  title: 'POs needing follow-up', inputs: ['view'],
  fn: (view) => { const m = {}; for (const r of view) if (r.inPlace && r.action) { const o = m[r.action] ??= {action: r.action, pos: 0, units: 0, newest: ''}; o.pos++; o.units += r.ordered || 0; if ((r.poDate || '') > o.newest) o.newest = r.poDate; } return Object.values(m).sort((a, b) => b.pos - a.pos); },
});

dash.calc('issues', {
  title: 'Data problems found', description: 'Counted over every PO, ignoring the filters.', inputs: ['pos'],
  fn: (pos) => { const m = {}; for (const r of pos) for (const f of (r.flags || '').split(' | ').filter(Boolean)) { const o = m[f] ??= {issue: f, pos: 0, example: r.po}; o.pos++; } return Object.values(m).sort((a, b) => b.pos - a.pos); },
});

dash.calc('coverage', {
  title: 'How the sheets match', inputs: ['mp', 'vendorhub', 'grn', 'grn_sku'],
  fn: (mp, vendorhub, grn, grnSku) => {
    const S = (x) => String(x ?? '').trim(), keep = mp.filter((r) => /^(fk|flipkart) minutes$/i.test(S(r.Marketplace)) && S(r['PO Number']));
    const lists = [['Dispatch sheet, FK Minutes rows', keep.length, keep.map((r) => S(r['PO Number']))], ['Vendor Hub', vendorhub.length, vendorhub.map((r) => S(r['Purchase Order ID'])).filter((x) => x && x !== 'Purchase Order ID')], ['GRN, overall tab', grn.length, grn.map((r) => S(r['PO Number']))], ['GRN, SKU tab', grnSku.length, grnSku.map((r) => S(r['PO Number']))]];
    const sets = lists.map((l) => new Set(l[2])), hit = (a, b) => [...a].filter((x) => b.has(x)).length;
    return lists.map(([source, rows, ids], i) => ({source, rows, skipped: rows - ids.length, pos: sets[i].size, inDispatch: hit(sets[i], sets[0]), inHub: hit(sets[i], sets[1]), inGrn: hit(sets[i], sets[2]), onlyHere: [...sets[i]].filter((x) => !sets.some((s, j) => j !== i && s.has(x))).length}));
  },
});

dash.calc('unmapped', {
  title: 'Locations not mapped', inputs: ['pos'],
  fn: (pos) => { const m = {}; for (const r of pos) if (r.state === 'Unmapped') { const k = r.location || '(blank)', o = m[k] ??= {location: k, pos: 0, units: 0}; o.pos++; o.units += r.ordered || 0; } return Object.values(m).sort((a, b) => b.pos - a.pos); },
});

/* FK Minutes sales, stock and open POs, from the files the user uploaded */
window.SALES_REGION = {Binola: 'NCR', Manesar: 'NCR', Gurugram: 'NCR', Farukhnagar: 'NCR', Pataudi: 'NCR', Delhi: 'NCR', Ghaziabad: 'NCR', Noida: 'NCR', Faridabad: 'NCR', Ballabhgarh: 'NCR', Jhajjar: 'NCR', Bulandshahr: 'NCR', Sonipat: 'Sonipat', Hooghly: 'Kolkata', Howrah: 'Kolkata', Uluberia: 'Kolkata', Kolkata: 'Kolkata', Nadia: 'Kolkata', Bhiwandi: 'Mumbai', Mumbai: 'Mumbai', 'Anekal (Bengaluru)': 'Bangalore', Bengaluru: 'Bangalore', 'Hoskote (Bengaluru)': 'Bangalore', Malur: 'Bangalore'};
window.salesDay = (s, n) => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
dash.calc('sales_lines', {
  title: 'Sales lines', description: 'Every sales row in the FK Minutes sales data, priced at the Minutes offer price of its day (the latest listed price after the price list ends, and MRP where a SKU has no price) and grouped into a region with the tracker’s city list plus a few Kolkata suburbs Claude added.', inputs: ['fkm'],
  fn: (fkm) => {
    const cat = new Map((fkm.catalog || []).map((c) => [c.fsn, c])), win = (fkm.prices || []).map((p) => ({sku: p.nh_sku, start: p.start, end: p.end, offer: +p.offer}));
    const reg = new Map((fkm.citymap || []).filter((m) => m.kind === 'sales').map((m) => [String(m.name).toUpperCase(), m.cluster]));
    const title = (s) => String(s).toLowerCase().replace(/(^|[\s(-])([a-z])/g, (a, b, c) => b + c.toUpperCase());
    const price = (sku, date) => { if (!sku) return null; const w = win.filter((x) => x.sku === sku && x.start <= date), hit = w.find((x) => !x.end || x.end >= date) || w.sort((a, b) => (a.start < b.start ? 1 : -1))[0]; return hit ? hit.offer : null; };
    const out = [];
    for (const d of fkm.sales || []) {
      let rows = []; try { rows = JSON.parse(d.rows); } catch (e) { rows = []; }
      for (const [city, fsn, units, mrpVal] of rows) {
        const c = cat.get(fsn), u = +units || 0, p = c ? price(c.nh_sku, d.date) : null, split = city !== 'ALL';
        out.push({date: d.date, split, region: !split ? null : city === 'NA' ? 'City not given' : reg.get(String(city).toUpperCase()) || title(city), fsn, name: c ? c.name : fsn, units: u, revenue: Math.round(u * (p ?? (u ? +mrpVal / u : 0)))});
      }
    }
    return out;
  },
});
dash.calc('sales_kpi', {
  title: 'Sales totals', description: 'Units and revenue over every day with sales data. Revenue a day is the last 7 days with data. Days missing from the data are listed. Follows the SKU filter.', inputs: ['sales_lines'],
  fn: (lines) => {
    const sku = dash.params().sku, L = lines.filter((l) => !sku || l.fsn === sku), days = [...new Set(lines.map((l) => l.date))].sort();
    if (!days.length) return [{units: 0, revenue: 0, from: null, to: null, days: 0, avg7: null, gaps: ''}];
    const have = new Set(days), gaps = []; let s = null;
    for (let d = days[0]; d <= days.at(-1); d = window.salesDay(d, 1)) { if (!have.has(d)) { if (!s) s = d; } else if (s) { gaps.push([s, window.salesDay(d, -1)]); s = null; } }
    const last7 = days.slice(-7), split = [...new Set(lines.filter((l) => l.split).map((l) => l.date))].sort();
    return [{units: d3.sum(L, (l) => l.units), revenue: d3.sum(L, (l) => l.revenue), from: days[0], to: days.at(-1), days: days.length, avg7: Math.round(d3.sum(L.filter((l) => last7.includes(l.date)), (l) => l.revenue) / last7.length), splitFrom: split[0] || null, splitTo: split.at(-1) || null, gaps: gaps.map(([a, b]) => a === b ? a : `${a}|${b}`).join(',')}];
  },
});
dash.calc('sales_trend', {
  title: 'Sales by period and SKU', description: 'Units and revenue per day, week (from Monday) or month, split by SKU. Days with no sales data are marked, not counted as zero. Follows the SKU filter.', inputs: ['sales_lines'],
  fn: (lines) => {
    const p = dash.params(), g = p.sgrain || 'day', sku = p.sku, start = (d) => { const t = new Date(d + 'T00:00:00Z'); return (g === 'week' ? d3.utcMonday.floor(t) : g === 'month' ? d3.utcMonth.floor(t) : t).toISOString().slice(0, 10); };
    const days = [...new Set(lines.map((l) => l.date))].sort(), have = new Set(days); if (!days.length) return [];
    const m = new Map(); for (let d = days[0]; d <= days.at(-1); d = window.salesDay(d, 1)) { const k = start(d), o = m.get(k) || m.set(k, {period: k, units: 0, revenue: 0, days: 0, span: 0, by: {}}).get(k); o.span++; if (have.has(d)) o.days++; }
    for (const l of lines) { if (sku && l.fsn !== sku) continue; const o = m.get(start(l.date)), b = o.by[l.fsn] ??= {units: 0, revenue: 0}; o.units += l.units; o.revenue += l.revenue; b.units += l.units; b.revenue += l.revenue; }
    return [...m.values()].map((o) => ({...o, missing: o.days === 0}));
  },
});
dash.calc('sales_skus', {
  title: 'Sales, stock and open POs by SKU', description: 'Sales over every day with data, and the last 14 days. Stock in stores and in hubs is the ATP report. Pending on open POs is Pending to receive in the Open PO report. Days of cover = stock in stores / units a day over the last 14 days. Follows the SKU filter.', inputs: ['sales_lines', 'fkm'],
  fn: (lines, fkm) => {
    const sku = dash.params().sku, last = d3.max(lines, (l) => l.date); if (!last) return []; const s14 = window.salesDay(last, -13), m = {}, st = fkm.stock || {}, cat = new Map((fkm.catalog || []).map((c) => [c.fsn, c.name]));
    const row = (f) => m[f] ??= {fsn: f, name: cat.get(f) || f, units: 0, revenue: 0, l14: 0, stock: null, hubs: null, onOrder: null};
    for (const l of lines) { if (sku && l.fsn !== sku) continue; const o = row(l.fsn); o.units += l.units; o.revenue += l.revenue; if (l.date >= s14) o.l14 += l.units; }
    for (const [f, c] of Object.entries(st.stores || {})) if (!sku || f === sku) row(f).stock = d3.sum(Object.values(c));
    for (const [f, c] of Object.entries(st.hubs || {})) if (!sku || f === sku) row(f).hubs = d3.sum(Object.values(c));
    for (const l of fkm.openpo?.lines || []) if (!sku || l[1] === sku) { const o = row(l[1]); o.onOrder = (o.onOrder || 0) + l[10]; }
    const tot = d3.sum(Object.values(m), (o) => o.revenue) || 1;
    return Object.values(m).map((o) => { const perDay = Math.round(o.l14 / 14 * 10) / 10; return {...o, share: o.revenue / tot, perDay, cover: perDay && o.stock != null ? Math.round(o.stock / perDay) : null}; }).sort((a, b) => b.revenue - a.revenue);
  },
});
dash.calc('sales_regions', {
  title: 'Sales, stock and POs by region', description: 'Only days with a city split. Sales are grouped with the tracker’s city list; PO cities and stock-report stores are grouped into the same regions (NCR, Sonipat, Kolkata, Mumbai, Bangalore and so on) by Claude. POs are Flipkart Minutes POs dated within the same days, not cancelled. Stock in stores is the ATP report. Days of cover = stock / units a day over the last 14 days. Sales and stock follow the SKU filter; POs ignore all filters.', inputs: ['sales_lines', 'pos', 'fkm'],
  fn: (lines, pos, fkm) => {
    const sku = dash.params().sku, S = lines.filter((l) => l.split), from = d3.min(S, (l) => l.date), to = d3.max(S, (l) => l.date), m = {};
    if (!from) return [];
    const s14 = window.salesDay(to, -13), atp = new Map((fkm.citymap || []).filter((c) => c.kind === 'atp').map((c) => [c.name, c.cluster]));
    const row = (r) => m[r] ??= {region: r, units: 0, revenue: 0, u14: 0, stock: null, pos: 0, poUnits: 0, sk: {}};
    for (const l of S) { if (sku && l.fsn !== sku) continue; const o = row(l.region); o.units += l.units; o.revenue += l.revenue; if (l.date >= s14) o.u14 += l.units; o.sk[l.name] = (o.sk[l.name] || 0) + l.units; }
    for (const [f, c] of Object.entries(fkm.stock?.stores || {})) { if (sku && f !== sku) continue; for (const [city, u] of Object.entries(c)) { const o = row(atp.get(city) || city); o.stock = (o.stock || 0) + u; } }
    for (const p of pos) { if (!p.poDate || p.poDate < from || p.poDate > to || /Cancel/.test(p.status)) continue; const o = row(window.SALES_REGION[p.city] || p.city); o.pos++; o.poUnits += p.ordered || 0; }
    return Object.values(m).map(({sk, u14, ...o}) => { const top = Object.entries(sk).sort((a, b) => b[1] - a[1])[0], perDay = u14 / 14; return {...o, top: top ? `${top[0]} (${top[1]})` : null, cover: perDay && o.stock != null ? Math.round(o.stock / perDay) : null, from, to}; }).filter((o) => o.units || o.pos || (o.stock && o.stock >= 20)).sort((a, b) => b.units - a.units || b.pos - a.pos);
  },
});

})();
