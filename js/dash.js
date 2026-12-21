/* Small stand-in for the Claude dashboard runtime: loads the files in data/, runs the calculations and redraws on every filter change. */
(() => {
  const SOURCES = {
    grn: ['data/grn_overall.csv', 'csv'], grn_sku: ['data/grn_sku_level.csv', 'csv'], vendorhub: ['data/po_data_vendor_hub.csv', 'csv'],
    mp: ['data/mp_fk_minutes.csv', 'text'], refresh: ['data/refresh.json', 'json'], places: ['data/places.json', 'json'],
    states: ['data/india_states.json', 'json'], city_points: ['data/city_points.json', 'json'], fkm: ['data/fkm_sales.json', 'json'],
  };
  const DEFAULTS = {q: '', from: '', to: '', period: '', state: '', city: '', warehouse: '', status: '', sku: '', reason: '', action: '', flag: '', focus: '', size: '', expiry: '', more: false, dperiod: '', dfrom: '', dto: '', sgrain: 'day', smetric: 'units', tab: 'overview', grain: 'week', metric: 'acceptRate', heat: 'accepted', csort: 'sent', cdir: 'desc', sort: 'poDate', dir: 'desc', page: 0, po: ''};
  const calcs = {}, loaders = {}, raw = {}, cache = {}, draws = {}, ons = []; let P = {...DEFAULTS}, ver = 0, reads = null, queued = false;
  const stamp = Date.now();
  const load = (id) => {
    if (raw[id]) return; const [url, kind] = SOURCES[id]; raw[id] = {status: 'loading', data: []};
    fetch(url + '?v=' + stamp, {cache: 'no-store'}).then((r) => { if (!r.ok) throw new Error(r.status + ' ' + url); return kind === 'json' ? r.json() : r.text(); })
      .then((d) => {
        if (kind === 'csv') d = d3.csvParse(d.replace(/^\uFEFF/, ''), (row) => { for (const k in row) if (row[k] === '') row[k] = null; return row; });
        if (loaders[id]) d = loaders[id].fn({answer: d}).rows;
        raw[id] = {status: 'ok', data: d};
      })
      .catch((e) => { console.error(e); raw[id] = {status: 'error', data: [], message: String(e)}; })
      .finally(() => { for (const k in cache) delete cache[k]; schedule(); });
  };
  window.dash = {
    colors: ['#526D82', '#32836B', '#D6A34D', '#D46161', '#6486B5', '#C58A50'],
    params: () => { if (reads) reads.p = true; return {...P}; },
    setParams: (o) => { Object.assign(P, o); ver++; schedule(); },
    resetParams: () => { P = {...DEFAULTS}; ver++; schedule(); },
    setLink: (name) => { try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ } },
    refresh: () => {}, loader: (id, o) => { loaders[id] = o; }, calc: (id, o) => { calcs[id] = o; },
    onData: (f) => { ons.push(f); }, draw: (n, f) => { draws[n] = f; },
    data(id) {
      if (calcs[id]) {
        const c = cache[id]; if (c && (!c.usesP || c.ver === ver)) { if (reads && c.usesP) reads.p = true; return c.r; }
        const outer = reads; reads = {p: false}; const ins = calcs[id].inputs.map((i) => dash.data(i)), bad = ins.find((i) => i.status !== 'ok');
        let r; try { r = bad ? {status: bad.status, data: null} : {status: 'ok', data: calcs[id].fn(...ins.map((i) => i.data))}; } catch (e) { console.error(id, e); r = {status: 'error', data: null}; }
        const u = reads.p; reads = outer; if (reads && u) reads.p = true; if (r.status === 'ok' || r.status === 'error') cache[id] = {r, ver, usesP: u}; return r;
      }
      if (!SOURCES[id]) return {status: 'missing', data: []}; load(id); return raw[id];
    },
  };
  const run = (n) => document.querySelectorAll(`[data-draw="${n}"]`).forEach((e) => { if (e.closest('[hidden]')) return; try { draws[n](e); } catch (x) { console.error('draw', n, x); } });
  const all = () => { queued = false; ons.forEach((f) => { try { f(); } catch (x) { console.error(x); } }); Object.keys(draws).forEach(run); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(all); } };
  window.addEventListener('DOMContentLoaded', () => { Object.keys(SOURCES).forEach(load); schedule(); });
  let w = 0; window.addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; schedule(); } });
})();
