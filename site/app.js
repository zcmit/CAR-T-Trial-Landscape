(() => {
  const fmt = d3.format(',');
  const PHASES = ['Early phase 1', 'Phase 1', 'Phase 1/2', 'Phase 2', 'Phase 2/3', 'Phase 3', 'Phase 4', 'Not applicable'];
  const STATUSES = ['Recruiting', 'Not yet recruiting', 'Active, not recruiting', 'Enrolling by invitation'];
  const AG_TERM = { 'Claudin18.2': 'claudin 18.2', 'CLL-1': 'CLL1', 'IL13Rα2': 'IL13RA2', CD318: 'CDCP1', 'Nectin-4': 'nectin-4' };
  const AREA_TERM = { Autoimmune: 'autoimmune', 'Solid tumors': 'solid tumor', 'Multiple myeloma': 'multiple myeloma', 'B-cell ALL': 'acute lymphoblastic leukemia', Lymphoma: 'lymphoma', 'AML / MDS': 'acute myeloid leukemia', 'T-cell malignancies': 'T-cell malignancies', CLL: 'chronic lymphocytic leukemia', 'Infectious disease': 'HIV' };
  const PLAT_TERM = { Allogeneic: 'allogeneic', 'In vivo': 'in vivo' };
  const FILTERS = ['antigen', 'area', 'phase', 'platform', 'cell_type', 'sponsor_type', 'status', 'country'];

  let trials = [], papers = {}, preprints = [], limit = 100;
  const state = { q: '', support: false };
  FILTERS.forEach((f) => { state[f] = ''; });

  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const safeLink = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: text });

  // ---- URL hash <-> state, so a filtered view can be shared ----
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    FILTERS.forEach((f) => { state[f] = p.get(f) || ''; });
    state.q = p.get('q') || '';
    state.support = p.get('support') === '1';
  }
  function writeHash() {
    const p = new URLSearchParams();
    FILTERS.forEach((f) => { if (state[f]) p.set(f, state[f]); });
    if (state.q) p.set('q', state.q);
    if (state.support) p.set('support', '1');
    const h = p.toString();
    history.replaceState(null, '', h ? `#${h}` : location.pathname + location.search);
  }
  function set(o) { Object.assign(state, o); limit = 100; writeHash(); render(); }

  // ---- filtering ----
  const valuesOf = (t, f) => (f === 'antigen' ? (t.antigens.length ? t.antigens : ['Not stated']) : f === 'country' ? (t.countries.length ? t.countries : ['Not listed']) : [t[f] || 'Unknown']);
  function filtered() {
    const q = state.q.toLowerCase().trim();
    return trials.filter((t) => (state.support || t.car_product)
      && FILTERS.every((f) => !state[f] || valuesOf(t, f).includes(state[f]))
      && (!q || `${t.nct_id} ${t.title} ${t.sponsor} ${t.interventions} ${t.conditions}`.toLowerCase().includes(q)));
  }
  function countBy(rows, f) {
    const m = new Map();
    rows.forEach((t) => valuesOf(t, f).forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
    return [...m].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n || String(a.label).localeCompare(String(b.label)));
  }

  // ---- charts ----
  function fitText(node, maxW) {
    let s = node.textContent;
    while (s.length > 4 && node.getComputedTextLength() > maxW) { s = s.slice(0, -2); node.textContent = `${s}…`; }
  }
  function hbar(box, rows, { param, max = Infinity, order } = {}) {
    if (order) rows = rows.slice().sort((a, b) => (order.indexOf(a.label) + 1 || 99) - (order.indexOf(b.label) + 1 || 99));
    const extra = Math.max(0, rows.length - max);
    rows = rows.slice(0, max);
    box.replaceChildren();
    if (!rows.length) { box.append(el('p', { className: 'sub', textContent: 'No trials match the current filters.' })); return; }
    const sel = param ? state[param] : '';
    const W = Math.max(240, box.clientWidth), bh = 18, gap = 6, H = rows.length * (bh + gap);
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', box.getAttribute('aria-label'));
    const probe = svg.append('text'); let widest = 0;
    rows.forEach((r) => { probe.text(r.label); widest = Math.max(widest, probe.node().getComputedTextLength()); });
    probe.remove();
    const labW = Math.min(W * 0.45, widest + 10);
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.n) || 1]).range([0, Math.max(10, W - labW - 44)]);
    const tip = d3.select(box).append('div').attr('class', 'tip').style('display', 'none');
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${i * (bh + gap)})`);
    g.append('text').attr('x', labW - 8).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r.label).each(function () { fitText(this, labW - 10); });
    g.append('rect').attr('x', labW).attr('height', bh).attr('rx', 2).attr('width', (r) => Math.max(1, x(r.n)))
      .style('fill', (r) => (!sel || r.label === sel ? 'var(--accent)' : 'var(--mutedbar)'));
    g.append('text').attr('class', 'val').attr('x', (r) => labW + x(r.n) + 4).attr('y', bh / 2).attr('dy', '0.35em').text((r) => fmt(r.n));
    g.append('rect').attr('y', -gap / 2).attr('width', W).attr('height', bh + gap).style('fill', 'transparent').style('cursor', param ? 'pointer' : 'default')
      .on('mousemove', (ev, r) => {
        const [mx, my] = d3.pointer(ev, box);
        tip.style('display', null).style('left', `${Math.max(0, Math.min(mx + 12, W - 220))}px`).style('top', `${my + 14}px`)
          .text(`${r.label}: ${fmt(r.n)} trials${param ? (r.label === sel ? ' · click to clear' : ' · click to filter') : ''}`);
      })
      .on('mouseleave', () => tip.style('display', 'none'))
      .on('click', (ev, r) => { if (param) set({ [param]: sel === r.label ? '' : r.label }); });
    if (extra) box.append(el('p', { className: 'sub', textContent: `${extra} more not shown` }));
  }
  function years(box, rows) {
    box.replaceChildren();
    const m = new Map();
    rows.forEach((t) => { const y = (t.start_date || '').slice(0, 4); if (y) m.set(y, (m.get(y) || 0) + 1); });
    const data = [...m].map(([year, n]) => ({ year, n })).sort((a, b) => a.year.localeCompare(b.year));
    if (!data.length) { box.append(el('p', { className: 'sub', textContent: 'No trials match the current filters.' })); return; }
    const W = Math.max(240, box.clientWidth), H = 200, mg = { t: 16, r: 4, b: 22, l: 4 };
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Trials by start year');
    const x = d3.scaleBand().domain(data.map((d) => d.year)).range([mg.l, W - mg.r]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(data, (d) => d.n)]).range([H - mg.b, mg.t]);
    const step = Math.ceil(data.length / Math.max(1, Math.floor((W - 8) / 40)));
    const tip = d3.select(box).append('div').attr('class', 'tip').style('display', 'none');
    svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (d) => x(d.year)).attr('width', x.bandwidth())
      .attr('y', (d) => y(d.n)).attr('height', (d) => y(0) - y(d.n)).attr('rx', 2).style('fill', 'var(--accent)')
      .on('mousemove', (ev, d) => { const [mx, my] = d3.pointer(ev, box); tip.style('display', null).style('left', `${Math.max(0, Math.min(mx + 12, W - 140))}px`).style('top', `${my + 14}px`).text(`Started ${d.year}: ${fmt(d.n)} trials`); })
      .on('mouseleave', () => tip.style('display', 'none'));
    if (x.bandwidth() >= 22) svg.append('g').selectAll('text').data(data).join('text').attr('class', 'val').attr('text-anchor', 'middle').attr('x', (d) => x(d.year) + x.bandwidth() / 2).attr('y', (d) => y(d.n) - 4).text((d) => d.n);
    svg.append('g').selectAll('text').data(data.filter((d, i) => i % step === 0 || i === data.length - 1)).join('text').attr('text-anchor', 'middle').attr('x', (d) => x(d.year) + x.bandwidth() / 2).attr('y', H - 6).text((d) => d.year);
  }

  // ---- filter controls ----
  function fillSelects() {
    const prod = trials.filter((t) => t.car_product);
    document.querySelectorAll('select[data-f]').forEach((s) => {
      const f = s.dataset.f;
      let opts = countBy(prod, f);
      if (f === 'phase') opts = opts.sort((a, b) => PHASES.indexOf(a.label) - PHASES.indexOf(b.label));
      s.replaceChildren(new Option(s.dataset.all, ''), ...opts.map((o) => new Option(`${o.label} (${o.n})`, o.label)));
      s.onchange = () => set({ [f]: s.value });
    });
  }
  function syncControls() {
    document.querySelectorAll('select[data-f]').forEach((s) => {
      const v = state[s.dataset.f];
      if (v && ![...s.options].some((o) => o.value === v)) s.append(new Option(v, v));
      s.value = v;
    });
    if (document.activeElement !== $('#q')) $('#q').value = state.q;
    $('#support').checked = state.support;
  }

  function topic() {
    const ag = state.antigen ? (AG_TERM[state.antigen] || state.antigen) : '';
    if (ag && papers[ag]) return ag;
    if (state.area && AREA_TERM[state.area]) return AREA_TERM[state.area];
    if (state.platform && PLAT_TERM[state.platform]) return PLAT_TERM[state.platform];
    return '';
  }

  // ---- render ----
  function render() {
    syncControls();
    const rows = filtered();
    const prodAll = trials.filter((t) => t.car_product).length;
    const n = rows.length;
    const pct = (k) => (n ? `${Math.round((100 * k) / n)}%` : '—');
    const ags = countBy(rows, 'antigen').filter((r) => r.label !== 'Not stated');
    const areas = countBy(rows, 'area');
    $('#k-trials').textContent = fmt(n);
    $('#k-all').textContent = fmt(prodAll);
    $('#k-rec').textContent = fmt(rows.filter((t) => t.status === 'Recruiting').length);
    $('#k-ag').textContent = fmt(ags.length);
    $('#k-sp').textContent = fmt(new Set(rows.map((t) => t.sponsor)).size);
    $('#k-ind').textContent = pct(rows.filter((t) => t.sponsor_type === 'Industry').length);
    $('#k-off').textContent = pct(rows.filter((t) => t.platform !== 'Autologous').length);
    $('#k-enr').textContent = fmt(rows.reduce((s, t) => s + (Number(t.enrollment) || 0), 0));
    const take = $('#takeaway');
    take.replaceChildren();
    if (n) {
      take.append(el('b', { textContent: fmt(n) }), ' CAR trials match the current filters.');
      if (ags[0]) take.append(' ', el('b', { textContent: ags[0].label }), ` is the most common target, in ${fmt(ags[0].n)} trials,`);
      if (areas[0]) take.append(' and ', el('b', { textContent: areas[0].label }), ' is the largest indication area.');
    } else take.textContent = 'No trials match the current filters.';

    hbar($('#ch-antigen'), countBy(rows, 'antigen'), { param: 'antigen', max: 20 });
    hbar($('#ch-area'), areas, { param: 'area' });
    hbar($('#ch-phase'), countBy(rows, 'phase'), { param: 'phase', order: PHASES });
    hbar($('#ch-status'), countBy(rows, 'status'), { param: 'status', order: STATUSES });
    hbar($('#ch-platform'), countBy(rows, 'platform'), { param: 'platform' });
    hbar($('#ch-cell'), countBy(rows, 'cell_type'), { param: 'cell_type' });
    hbar($('#ch-stype'), countBy(rows, 'sponsor_type'), { param: 'sponsor_type' });
    years($('#ch-year'), rows);
    hbar($('#ch-country'), countBy(rows, 'country'), { param: 'country', max: 15 });
    hbar($('#ch-sponsor'), countBy(rows, 'sponsor'), { max: 15 });

    const sorted = rows.slice().sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));
    const td = (c, cls) => { const x = el('td', cls ? { className: cls } : {}); if (c instanceof Node) x.append(c); else x.textContent = c == null || c === '' ? '—' : String(c); return x; };
    $('#trial-rows').replaceChildren(...sorted.slice(0, limit).map((t) => el('tr', {}, [
      td(/^NCT\d{8}$/.test(t.nct_id) ? safeLink(`https://clinicaltrials.gov/study/${t.nct_id}`, t.nct_id) : t.nct_id),
      td(t.title, 't'), td(t.antigens.join(', ') || 'Not stated'), td(t.area), td(t.phase), td(t.status), td(t.sponsor), td(t.platform),
      td(t.countries.length > 3 ? `${t.countries.slice(0, 3).join(', ')} +${t.countries.length - 3}` : t.countries.join(', ')), td(t.start_date, 'nw'),
    ])));
    $('#shown').textContent = fmt(Math.min(limit, n));
    $('#total').textContent = fmt(n);
    $('#more').hidden = n <= limit;

    const tp = topic();
    $('#topic').textContent = tp || 'CAR-T overall';
    const pl = papers[tp] || [];
    $('#paper-rows').replaceChildren(...(pl.length ? pl.map((p) => el('tr', {}, [
      td(p.year), td(p.first_author),
      td(safeLink(p.doi ? `https://doi.org/${encodeURI(p.doi)}` : `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(p.pmid)}/`, p.title), 't'),
      td(p.journal), td(p.type),
    ])) : [el('tr', {}, [Object.assign(td('No PubMed papers found for this topic.'), { colSpan: 5 })])]));
  }

  function renderPreprints() {
    const td = (c, cls) => { const x = el('td', cls ? { className: cls } : {}); if (c instanceof Node) x.append(c); else x.textContent = c || '—'; return x; };
    $('#preprint-rows').replaceChildren(...(preprints.length ? preprints.slice(0, 40).map((p) => el('tr', {}, [
      td(p.date, 'nw'), td(p.first_author), td(safeLink(`https://doi.org/${encodeURI(p.doi)}`, p.title), 't'), td(p.category),
    ])) : [el('tr', {}, [Object.assign(td('No CAR preprints in this window.'), { colSpan: 4 })])]));
  }

  function downloadCSV() {
    const cols = ['nct_id', 'title', 'antigens', 'area', 'phase', 'status', 'sponsor', 'sponsor_type', 'platform', 'cell_type', 'countries', 'enrollment', 'start_date', 'conditions', 'interventions'];
    const esc = (v) => `"${String(Array.isArray(v) ? v.join('; ') : v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...filtered().map((t) => cols.map((c) => esc(t[c])).join(','))].join('\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'car-t-trials.csv' });
    document.body.append(a); a.click(); a.remove();
  }

  // ---- wiring ----
  let qt;
  $('#q').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => set({ q: e.target.value.trim() }), 300); });
  $('#support').addEventListener('change', (e) => set({ support: e.target.checked }));
  $('#reset').addEventListener('click', () => { FILTERS.forEach((f) => { state[f] = ''; }); set({ q: '', support: false }); });
  $('#more').addEventListener('click', () => { limit += 100; render(); });
  $('#csv').addEventListener('click', downloadCSV);
  window.addEventListener('hashchange', () => { readHash(); render(); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });

  Promise.all(['trials', 'papers', 'preprints', 'meta'].map((n) => fetch(`data/${n}.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
    .then(([t, p, pp, meta]) => {
      if (!t) { $('#updated').textContent = 'The trial data could not be loaded.'; $('#updated').className = 'updated err'; return; }
      trials = t.rows; papers = p || {}; preprints = pp || [];
      const at = meta?.sources?.trials?.at || meta?.updated;
      $('#updated').textContent = `Data updated ${at ? new Date(at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : 'recently'} · refreshed automatically every Monday · ${fmt(t.total ?? trials.length)} trials matched on ClinicalTrials.gov`;
      readHash(); fillSelects(); render(); renderPreprints();
    });
})();
