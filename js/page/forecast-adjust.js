// ---- 供給予測: 感度分析 (which assumption moves the result) and the 前提の調整 panel ----

// ---- 感度分析（年ごとの線グラフ）: which assumption moves the demand coverage, year by year ----
// Start from 基本 for every source; swap one assumption of one source (日本向け比率, the ramp-up rate, or capacity if the
// scenarios differ) to 悲観 and to 楽観, keep the rest at 基本, and follow the element's total over the forecast years.
// One small chart per assumption: 基本 / 悲観に変えたとき / 楽観に変えたとき, plus a reference chart of すべて悲観・すべて楽観.
const yfTNParams = [
  { k: 'share', label: yfT('日本向け比率'), fmt: (a) => a.share + '%' },
  { k: 'rate', label: yfT('稼働率'), fmt: (a, y) => a['r' + y] + '%' },
  { k: 'capacity', label: yfT('能力'), fmt: (a) => d3.format(',')(a.capacity) + 't' },
];
// rows of one element and year: [{ key, src, k, label, pes, opt, base }] in tonnes
const yfTNRows = (el, year) => {
  const d = dash.data('forecast_assumptions');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  const A = window.yfFCOn(window.yfFCAssump(d.data)).filter((a) => a.element === el); // Y includes the 中国産迂回輸入分 (constant) when ticked
  const sources = [...new Set(A.map((a) => a.source))];
  const get = (src, sc) => A.find((a) => a.source === src && a.scenario === sc);
  const val = (src, pick) => { // pick: { capacity, share, rate } → scenario name for each
    const c = get(src, pick.capacity), s2 = get(src, pick.share), r = get(src, pick.rate);
    if (!c || !s2 || !r) return 0;
    return Number(c.capacity) * Number(s2.share) / 100 * Number(r['r' + year]) / 100;
  };
  const B = { capacity: '基本', share: '基本', rate: '基本' };
  const base = sources.reduce((t, src) => t + val(src, B), 0);
  const rows = [];
  sources.forEach((src) => {
    const vb = val(src, B);
    const ap = get(src, '悲観'), ab = get(src, '基本'), ao = get(src, '楽観');
    if (!ap || !ab || !ao) return;
    yfTNParams.forEach((p) => {
      const pes = base - vb + val(src, { ...B, [p.k]: '悲観' });
      const opt = base - vb + val(src, { ...B, [p.k]: '楽観' });
      // the range of the assumption itself (the rate changes by year, so it is described per chart instead)
      const range = p.k === 'rate' ? '' : `（${p.fmt(ap, year)}〜${p.fmt(ao, year)}）`;
      rows.push({ key: src + '|' + p.k, src: yfT(src.replace('（日本向け）', '')), k: p.k, label: p.label + range, pes, opt, base });
    });
  });
  return { base, rows, all: yfFCRange(el, year) };
};
// the series of one element over the forecast years: reference (all 悲観 / all 楽観) first, then the assumptions that
// move the result in at least one year, the biggest swing first
const yfTNSeries = (el) => {
  const yrs = window.yfFCYears, per = yrs.map((y) => yfTNRows(el, y));
  if (per.some((r) => !r)) return null;
  const base = per.map((r) => r.base);
  const ref = { ref: true, src: yfT('参考'), label: yfT('すべて悲観・すべて楽観'), base, pes: per.map((r, i) => (r.all ? r.all.lo : base[i])), opt: per.map((r, i) => (r.all ? r.all.hi : base[i])) };
  const map = new Map();
  per.forEach((R, i) => R.rows.forEach((r) => {
    if (!map.has(r.key)) map.set(r.key, { src: r.src, k: r.k, label: r.label, base, pes: [], opt: [] });
    const m = map.get(r.key); m.pes[i] = r.pes; m.opt[i] = r.opt;
  }));
  const swing = (m) => Math.max(...m.base.map((b, i) => Math.max(Math.abs(m.pes[i] - b), Math.abs(m.opt[i] - b))));
  const rows = [...map.values()].filter((m) => swing(m) >= 0.5).sort((a, b) => swing(b) - swing(a));
  return [ref].concat(rows);
};
// one small chart: the assumption r of one element. c = what the charts of the element share: name, dem, maxV (one y scale, so they
// can be compared), unit (tonnes → the scale's unit) and lab (tonnes → text)
const yfTNCard = ({ name, dem, maxV, unit, lab }, grid, r) => {
  const yrs = window.yfFCYears, last = yrs.length - 1, fmtP = window.yfPct, fmtT = d3.format(',');
  const card = document.createElement('div'); card.className = 'yf-tn-card' + (r.ref ? ' ref' : '');
  const t = document.createElement('p'); t.className = 'yf-tn-t'; t.textContent = r.ref ? r.label : r.src + '｜' + r.label;
  const v = document.createElement('p'); v.className = 'yf-tn-v';
  v.textContent = yfTf('{y}年：悲観 {a}・基本 {b}・楽観 {c}', { y: yrs[last], a: lab(r.pes[last]), b: lab(r.base[last]), c: lab(r.opt[last]) });
  card.append(t, v);
  grid.appendChild(card);
  const W = card.clientWidth || 280, H = 150, m = { l: 40, r: 10, t: 8, b: 20 };
  const svg = d3.select(card).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
    .attr('aria-label', yfTf('{name}：{what}を悲観・楽観に変えたときの需要比の推移', { name, what: t.textContent }));
  const x = d3.scalePoint().domain(yrs).range([m.l + 6, W - m.r - 6]);
  const y = d3.scaleLinear().domain([0, maxV]).nice(4).range([H - m.b, m.t]);
  y.ticks(4).forEach((tv) => {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(tv)).attr('y2', y(tv)).style('stroke', 'var(--cds-chart-grid)');
    svg.append('text').attr('x', m.l - 4).attr('y', y(tv) + 3.5).attr('text-anchor', 'end').style('font-size', '10px').style('fill', 'var(--cds-text-secondary)').text(dem ? fmtP(tv) : fmtT(tv));
  });
  yrs.forEach((yy, i) => { if (i % 2 === 0 || i === last) svg.append('text').attr('x', x(yy)).attr('y', H - 5).attr('text-anchor', 'middle').style('font-size', '10px').style('fill', 'var(--cds-text-secondary)').text(yy); });
  if (dem && y(1) >= m.t) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(1)).attr('y2', y(1)).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '4 3').style('opacity', 0.7);
  yfTNLines(svg, r, { yrs, x, y, unit, lab });
};
// 基本 / 悲観に変えたとき / 楽観に変えたとき
const yfTNLines = (svg, r, { yrs, x, y, unit, lab }) => {
  const line = d3.line().x((d, i) => x(yrs[i])).y((d) => y(unit(d)));
  const series = [['pes', r.pes, 'var(--color-bad)', yfT('悲観に変えたとき')], ['opt', r.opt, 'var(--color-ok)', yfT('楽観に変えたとき')], ['base', r.base, 'var(--color-fg)', yfT('基本')]];
  series.forEach(([k, d, c, nm]) => {
    svg.append('path').datum(d).attr('d', line).style('fill', 'none').style('stroke', c).style('stroke-width', k === 'base' ? 1.6 : 2).style('stroke-dasharray', k === 'base' ? '3 2' : null);
    d.forEach((vv, i) => svg.append('circle').attr('cx', x(yrs[i])).attr('cy', y(unit(vv))).attr('r', k === 'base' ? 1.8 : 2.4).style('fill', c)
      .append('title').text(yfTf('{y}年 {nm}：{p}（{t} t）', { y: yrs[i], nm, p: lab(vv), t: window.yfTon(vv) })));
  });
};
// block header: ● element, demand and the 基本 result of the last year (t tonnes)
const yfTNHead = ({ name, dem, lab }, t) => {
  const yrs = window.yfFCYears;
  const h = document.createElement('h3'); h.className = 'yf-tn-h';
  const dot = document.createElement('i'); dot.className = 'yf-eldot';
  h.append(dot, ' ' + name);
  const sub = document.createElement('span'); sub.className = 'yf-muted';
  sub.textContent = (dem ? yfTf('需要 {n} t/年', { n: d3.format(',')(dem) }) + ' ／ ' : yfT('需要データなし') + ' ／ ') + yfTf('{y}年の基本 {p}（{t} t）', { y: yrs[yrs.length - 1], p: lab(t), t: window.yfTon(t) });
  h.append(' ', sub);
  return h;
};
dash.draw('fc-tornado', (el) => {
  el.classList.remove('dash-skeleton');
  el.replaceChildren();
  const single = window.yfFC.el !== 'all';
  const els = single ? [window.yfFC.el] : window.yfShEls.map(([e]) => e);
  els.forEach((e) => {
    const S = yfTNSeries(e);
    if (!S) { el.textContent = yfT('前提データを読み込めませんでした。'); return; }
    const dem = single ? yfFCDemand() : window.yfShDemand(e);
    const name = (window.yfShEls.find(([k]) => k === e) || [e, e])[1];
    const unit = (t) => (dem ? t / dem : t);
    const lab = (t) => (dem ? window.yfPct(t / dem) : window.yfTon(t) + 't');
    const maxV = Math.max(...S.flatMap((r) => r.pes.concat(r.opt, r.base).map(unit)), dem ? 1.05 : 0) * 1.06 || 1;
    const c = { name, dem, maxV, unit, lab };
    const box = document.createElement('div'); box.className = 'yf-tn-block'; box.dataset.el = e;
    box.appendChild(yfTNHead(c, S[0].base[S[0].base.length - 1]));
    const grid = document.createElement('div'); grid.className = 'yf-tn-grid';
    box.appendChild(grid);
    el.appendChild(box); // on the page before the charts, which measure their width
    S.forEach((r) => yfTNCard(c, grid, r));
  });
});

// ---- 前提の調整: ± buttons and inputs for each element × source, one row per scenario (楽観・基本・悲観) ----
// The capacity is one cell for the three rows (the scenarios share it); the share for Japan and each year's ramp-up rate are
// set per scenario. Built once (not a dash.draw, so typing keeps focus); every change re-runs the forecast and redraws the tab.
const yfADYears = window.yfFCYears;
const yfADScs = ['楽観', '基本', '悲観'];
const yfADFields = [{ k: 'share', label: yfT('日本向け比率（%）') }]
  .concat(yfADYears.map((y) => ({ k: 'r' + y, label: yfTf('{y}年の稼働率（%）', { y }), short: String(y) })));
const yfADStep = (k, base) => (k === 'capacity' ? (base >= 1000 ? 50 : base >= 100 ? 10 : 1) : 5);
const yfADApply = () => { dash.recalc(); yfADMark(); yfADShow(); };
// how many values differ from the data
const yfADCount = () => Object.values(window.yfFCAdj).reduce((n, o) => n + yfADCountOf(o), 0);
// mark changed cells and count them
const yfADMark = () => {
  document.querySelectorAll('#fc-adj-body input[data-adj]').forEach((inp) => {
    inp.closest('.yf-step').classList.toggle('chg', Number(inp.value) !== Number(inp.dataset.base));
  });
  const n = yfADCount();
  const b = document.getElementById('fc-adj-badge'); if (b) { b.hidden = !n; b.textContent = yfTf('{n}項目を調整中', { n }); }
  document.querySelectorAll('#fc-adj-body table[data-el]').forEach((t) => {
    const k = t.querySelectorAll('.yf-step.chg').length, r = t.closest('.yf-adj-el').querySelector('.yf-adj-elreset'); if (r) r.disabled = !k;
  });
};
const yfADSet = (inp, v) => {
  const f = inp.dataset.adj, sc = inp.dataset.sc, max = Number(inp.max) || 1e9;
  v = Math.max(0, Math.min(max, Math.round(Number(v) * 10) / 10));
  if (!isFinite(v)) return;
  inp.value = String(v);
  const key = inp.dataset.key, o = window.yfFCAdj[key] || (window.yfFCAdj[key] = {});
  const same = v === Number(inp.dataset.base);
  if (!sc) { if (same) delete o.capacity; else o.capacity = v; } else {
    const t = o[sc] || (o[sc] = {});
    if (same) delete t[f]; else t[f] = v;
    if (!Object.keys(t).length) delete o[sc];
  }
  if (!Object.keys(o).length) delete window.yfFCAdj[key];
  yfADApply();
};
// one ± stepper; sc = '' for the capacity (all scenarios)
const yfADStepper = (e, src, key, sc, f, base, label) => {
  const o = window.yfFCAdj[key];
  const cur = !o ? base : !sc ? (o.capacity != null ? o.capacity : base) : (o[sc] && o[sc][f] != null ? o[sc][f] : base);
  const st = document.createElement('div'); st.className = 'yf-step';
  const minus = document.createElement('button'); minus.type = 'button'; minus.textContent = '−'; minus.setAttribute('aria-label', yfT('減らす'));
  const plus = document.createElement('button'); plus.type = 'button'; plus.textContent = '＋'; plus.setAttribute('aria-label', yfT('増やす'));
  const inp = document.createElement('input'); inp.type = 'number'; inp.min = '0'; inp.max = String(f === 'capacity' ? 100000 : f === 'share' ? 100 : 300);
  const stepv = yfADStep(f, base); inp.step = String(stepv);
  inp.value = String(cur); inp.dataset.adj = f; inp.dataset.key = key; inp.dataset.sc = sc; inp.dataset.base = String(base);
  inp.setAttribute('aria-label', `${e}｜${yfT(src)}｜${yfT(sc || '3シナリオ共通')}｜${label}`);
  inp.title = yfTf('{sc}の{label}（元の前提 {base}）', { sc: yfT(sc || '3シナリオ共通'), label, base });
  minus.addEventListener('click', () => yfADSet(inp, Number(inp.value) - stepv));
  plus.addEventListener('click', () => yfADSet(inp, Number(inp.value) + stepv));
  inp.addEventListener('input', () => { if (inp.value !== '') yfADSet(inp, inp.value); });
  inp.addEventListener('change', () => { if (inp.value === '') yfADSet(inp, base); });
  st.append(minus, inp, plus);
  return st;
};
// the two header rows of an element's table
const yfADHead = (tbl) => {
  const hr = tbl.createTHead().insertRow();
  [yfT('供給源'), yfT('能力（t/年）'), yfT('シナリオ')].concat(yfADFields.map((f) => f.short ? f.short : f.label)).forEach((t, i) => { const th = document.createElement('th'); th.textContent = t; if (i > 3) th.title = yfTf('{y}年の稼働率（%）', { y: t }); hr.appendChild(th); });
  const sub = tbl.tHead.insertRow(); sub.className = 'sub';
  ['', yfT('3シナリオ共通'), '', ''].concat(yfADYears.map((y, i) => (i === 0 ? yfT('← 各年の稼働率（%）') : ''))).forEach((t) => { const th = document.createElement('th'); th.textContent = t; sub.appendChild(th); });
};
// the rows of one source, rows = the assumptions of the element
const yfADSource = (tbl, rows, e, src) => {
  const get = (sc) => rows.find((a) => a.source === src && a.scenario === sc);
  const b = get('基本'); if (!b) return;
  const key = e + '|' + src;
  const tb = tbl.createTBody(); tb.className = 'yf-adj-src'; // one tbody per source, so the three rows hide and show together
  if (b.spec) tb.dataset.spec = '1';
  if (window.yfFCIsCN(src)) tb.dataset.cn = '1';
  yfADScs.forEach((sc, i) => {
    const a = get(sc) || b;
    const tr = tb.insertRow(); tr.dataset.sc = sc;
    if (i === 0) {
      const c0 = tr.insertCell(); c0.rowSpan = yfADScs.length; c0.className = 'src'; c0.textContent = yfT(src.replace('（日本向け）', '')) + (b.spec ? yfT('（見通し未確定）') : '');
      const cc = tr.insertCell(); cc.rowSpan = yfADScs.length; cc.className = 'cap';
      cc.appendChild(yfADStepper(e, src, key, '', 'capacity', Number(b.capacity), yfT('能力（t/年）')));
    }
    const cs = tr.insertCell(); cs.className = 'sc'; cs.textContent = yfT(sc);
    yfADFields.forEach((f) => { const td = tr.insertCell(); td.appendChild(yfADStepper(e, src, key, sc, f.k, Number(a[f.k]), f.label)); });
  });
};
// name, reset button and table of one element
const yfADElement = (rows, e, name) => {
  const wrap = document.createElement('div'); wrap.className = 'yf-adj-el'; wrap.dataset.adjEl = e;
  const h = document.createElement('div'); h.className = 'yf-adj-h'; h.dataset.el = e;
  const dot = document.createElement('i'); dot.className = 'yf-eldot';
  const nm = document.createElement('span'); nm.textContent = name;
  const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'yf-linkbtn yf-adj-elreset'; rb.textContent = yfT('この元素を元に戻す'); rb.disabled = true;
  rb.addEventListener('click', () => { wrap.querySelectorAll('input[data-adj]').forEach((inp) => { inp.value = inp.dataset.base; delete window.yfFCAdj[inp.dataset.key]; }); yfADApply(); });
  h.append(dot, nm, rb);
  const tw = document.createElement('div'); tw.className = 'yf-tablewrap';
  const tbl = document.createElement('table'); tbl.className = 'yf-table yf-adj-t'; tbl.dataset.el = e;
  yfADHead(tbl);
  [...new Set(rows.map((a) => a.source))].forEach((src) => yfADSource(tbl, rows, e, src));
  tw.appendChild(tbl);
  wrap.append(h, tw);
  return wrap;
};
const yfADBuild = () => {
  const box = document.getElementById('fc-adj-body');
  const d = dash.data('forecast_assumptions');
  if (!box || box.dataset.built || d.status !== 'ok') return;
  box.dataset.built = '1';
  window.yfShEls.forEach(([e, name]) => {
    const rows = d.data.filter((a) => a.element === e);
    if (rows.length) box.appendChild(yfADElement(rows, e, name));
  });
  yfADMark();
  yfADShow();
};
document.getElementById('fc-adj-reset')?.addEventListener('click', () => {
  window.yfFCAdjClear();
  document.querySelectorAll('#fc-adj-body input[data-adj]').forEach((inp) => { inp.value = inp.dataset.base; });
  yfADApply();
});
dash.onData(() => { yfADBuild(); yfADShow(); });
// the panel starts closed (it is large); the button in its title opens and closes it, and the badge stays visible either way
document.getElementById('fc-adj-toggle')?.addEventListener('click', (ev) => {
  const b = ev.currentTarget, panel = document.getElementById('fc-adj-panel'), open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open)); b.textContent = yfT(open ? '閉じる' : '開く');
  if (panel) panel.hidden = !open;
});
