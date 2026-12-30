// ---- 供給予測, all elements against Japan's demand: the bars (fc-share), 需要充足率 (fc-cover) and the table (fc-share-table) ----

// ---- demand coverage by element (stacked % of Japan demand) ----
// c = what the parts of the chart share: el, svg, tip, groups (one per element), srcs, W, H, m, narrow, lab (width of the name column),
// barH, lblH, rowH, gap (of one year's row), x0, plotW, x, xMax, brk, xBrk
const yfShYears = window.yfFCYears.map(String);
const yfShGroups = (data) => window.yfShEls.map(([e, name]) => {
  const dem = window.yfShDemand(e);
  const rows = yfShYears.map((y) => data.find((r) => r.element === e && r.scenario === yfFCSc && r.year === y) || { year: y, lynas: 0, mp: 0, caremag: 0, other: 0, total: 0 });
  const rng = yfShYears.map((y) => yfFCRange(e, y));
  return { e, name, dem, rows, rng };
});
// the names and demand figures: how much room they need. Sets demTxt, headH, dx and two of each group and returns the width of the name column
const yfShMeasure = ({ svg, groups, narrow, W }) => {
  // narrow screens put the element name and its demand on a header line above the bars;
  // the demand follows the name's measured width, and drops to a second line when it does not fit
  const measure = (txt, bold) => {
    const t = svg.append('text').style('font-size', 'var(--cds-font-size-caption)').style('font-weight', bold ? 'var(--cds-font-weight-medium)' : null).text(txt);
    const w = t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0;
    t.remove();
    return w || txt.length * 12;
  };
  groups.forEach((g) => {
    g.demTxt = g.dem ? yfTf('需要 {n} t/年', { n: d3.format(',')(g.dem) }) : yfT('需要データなし');
    if (!narrow) { g.headH = 0; return; }
    g.dx = 4 + 12 + measure(g.name, true) + 10;
    g.two = g.dx + measure(g.demTxt) > W - 4;
    g.headH = g.two ? 32 : 18;
  });
  // wide screens: the name column grows to the longest element name (dot + name + gap), so long names such as
  // 「NdPr（ネオジム・プラセオジム）」 never run into the year labels; demand lines are shorter than the names
  return narrow ? 0 : Math.max(170, 6 + 12 + Math.max(...groups.map((g) => Math.max(measure(g.name, true), measure(g.demTxt)))) + 8);
};
// broken axis: 0–150% at full scale; beyond that a compressed segment after a break mark, so 400% or 1000% does not squash the rest
const yfShScale = ({ groups, W, m, lab }) => {
  let maxPct = 1.2;
  groups.forEach((g) => { if (g.dem) g.rows.forEach((r, i) => { maxPct = Math.max(maxPct, (r.total + (r.cn || 0)) / g.dem, (g.rng[i] ? g.rng[i].hi : 0) / g.dem); }); });
  const x0 = lab + 40, plotW = W - m.r - x0; // 40: the years
  const brk = maxPct * 1.05 > 2 ? 1.5 : null;
  const xMax = brk ? Math.ceil(maxPct * 1.05) : Math.max(1.2, maxPct * 1.05);
  const gapW = 12, w1 = brk ? plotW * 0.76 : plotW, w2 = brk ? plotW - w1 - gapW : 0;
  const x = (v) => { const u = Math.max(0, Math.min(v, xMax)); return !brk || u <= brk ? x0 + u / (brk || xMax) * w1 : x0 + w1 + gapW + (u - brk) / (xMax - brk) * w2; };
  const xBrk = brk ? x0 + w1 + gapW / 2 : null;
  return { x0, plotW, x, xMax, brk, xBrk };
};
// the break mark: a short gap with two slanted strokes, over a bar or on the axis
const yfShBreak = ({ svg, brk, xBrk }, yTop, yBot, cover) => {
  if (!brk) return;
  const g2 = svg.append('g').style('pointer-events', 'none');
  if (cover) g2.append('polygon').attr('points', `${xBrk - 5},${yBot} ${xBrk - 1},${yTop} ${xBrk + 5},${yTop} ${xBrk + 1},${yBot}`).style('fill', 'var(--color-bg)');
  [-3, 3].forEach((dx) => g2.append('line').attr('x1', xBrk + dx - 2).attr('x2', xBrk + dx + 2).attr('y1', yBot).attr('y2', yTop).style('stroke', 'var(--color-fg-muted)').style('stroke-width', 1.2));
};
// grid lines and their labels
const yfShGrid = ({ svg, H, m, plotW, x, xMax, brk }) => {
  const fmtP = window.yfPct;
  const ticks = brk ? [0, 0.5, 1, 1.5] : d3.ticks(0, xMax, Math.max(3, Math.floor(plotW / 90)));
  if (brk) {
    const step = [0.5, 1, 2, 2.5, 5, 10, 20].find((st) => Math.floor(xMax / st) - Math.floor(brk * 1.3 / st) <= 3);
    for (let t = Math.ceil(brk * 1.3 / step) * step; t <= xMax + 1e-9; t += step) ticks.push(+t.toFixed(4));
  }
  // tick labels that would touch the previous one are left out (the compressed part after the break is short on narrow screens)
  let tickR = -Infinity;
  ticks.forEach((t) => {
    svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', m.t - 4).attr('y2', H - m.b + 4).style('stroke', 'var(--cds-chart-grid)');
    const lbl = svg.append('text').attr('x', x(t)).attr('y', H - 8).attr('text-anchor', 'middle').style('fill', 'var(--cds-text-secondary)').style('font-size', 'var(--cds-font-size-caption)').text(fmtP(t));
    const w = (lbl.node().getComputedTextLength && lbl.node().getComputedTextLength()) || fmtP(t).length * 7;
    if (x(t) - w / 2 < tickR + 6) lbl.remove(); else tickR = x(t) + w / 2;
  });
};
// background, name and demand of one element (gy = its top)
const yfShHead = ({ svg, W, narrow, rowH, gap }, g, gy) => {
  const gH = g.headH + yfShYears.length * rowH - gap;
  svg.append('rect').attr('x', 0).attr('y', gy - 6).attr('width', W).attr('height', gH + 12)
    .attr('rx',8).attr('fill',window.yfElColor(g.e)).attr('opacity',0.045);
  if (!narrow) svg.append('rect').attr('x',0).attr('y',gy-6).attr('width',3).attr('height',gH+12).attr('fill',window.yfElColor(g.e));
  const lx = narrow ? 4 : 6, ly = narrow ? gy + 11 : gy + gH / 2;
  // element name with a dot in the element's theme colour; the demand line below / beside it starts at the same x as the dot
  svg.append('circle').attr('cx', lx + 4).attr('cy', (narrow ? ly : ly - 3) - 4).attr('r', 4).style('fill', window.yfElColor(g.e));
  svg.append('text').attr('x', lx + 12).attr('y', narrow ? ly : ly - 3).style('fill', 'var(--color-fg)').style('font-size', 'var(--cds-font-size-caption)').style('font-weight', 'var(--cds-font-weight-medium)').text(g.name);
  svg.append('text').attr('x', narrow ? (g.two ? lx : g.dx) : lx).attr('y', narrow ? (g.two ? ly + 14 : ly) : ly + 13).style('fill', 'var(--cds-text-secondary)').style('font-size', 'var(--cds-font-size-caption)')
    .text(g.demTxt);
};
// range line: 悲観 to 楽観 (caps), drawn across the bar of the chosen scenario, with a dot at the scenario itself
const yfShRange = ({ svg, x, xMax, barH }, by, { lo, hi, pctAll }) => {
  const cy = by + barH / 2;
  if (hi > lo) {
    svg.append('line').attr('x1', x(lo)).attr('x2', x(hi)).attr('y1', cy).attr('y2', cy).style('stroke', 'var(--color-fg)').style('stroke-width', 1.3);
    [lo, hi].forEach((v) => { if (v <= xMax) svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', by - 1).attr('y2', by + barH + 1).style('stroke', 'var(--color-fg)').style('stroke-width', 1.3); });
  }
  if (pctAll > 0) svg.append('circle').attr('cx',x(pctAll)).attr('cy',cy).attr('r',3.5)
    .attr('fill','var(--color-fg)').attr('stroke','var(--color-bg)').attr('stroke-width',1.4).attr('pointer-events','none');
};
// numbers above the bar: 悲観 at the left cap, the chosen scenario at the bar end, 楽観 at the right cap.
// Y: the 中国産迂回輸入分 is one more stacked source, so the main figure and the caps include it (what 脱中国化の達成見込み judges). met = the main figure reaches the demand
const yfShNums = ({ svg, W, x0, x }, by, { lo, hi, pctAll }, met) => {
  const fmtP = window.yfPct;
  const labs = [];
  if (hi > lo && fmtP(lo) !== fmtP(pctAll)) labs.push({ v: lo, t: fmtP(lo), main: false });
  labs.push({ v: pctAll, t: fmtP(pctAll), main: true });
  if (hi > lo && fmtP(hi) !== fmtP(pctAll)) labs.push({ v: hi, t: fmtP(hi), main: false });
  labs.sort((a2, b2) => a2.v - b2.v);
  let prevR = x0 - 2;
  const placed = [];
  labs.forEach((o) => {
    const t = svg.append('text').attr('y', by - 2).style('font-size', o.main ? '12px' : '10px').style('font-variant-numeric', 'tabular-nums')
      .style('font-weight', o.main ? 'var(--cds-font-weight-medium)' : null)
      .style('fill', o.main ? (met ? 'var(--color-ok)' : 'var(--color-fg)') : 'var(--color-fg-muted)').text(o.t);
    const w = t.node().getComputedTextLength ? t.node().getComputedTextLength() || o.t.length * 5.5 : o.t.length * 5.5;
    let lx = Math.max(x(o.v) - w / 2, prevR + 4);
    placed.push({ t, lx, w }); prevR = lx + w;
  });
  // values near the right edge: pack the labels leftwards from the edge so they never overlap
  let lim = W - 2;
  for (let k = placed.length - 1; k >= 0; k--) { const o = placed[k]; o.lx = Math.min(o.lx, lim - o.w); lim = o.lx - 4; }
  placed.forEach((o) => o.t.attr('x', o.lx));
};
const yfShTip = ({ el, svg, tip, srcs, x0, x, barH }, g, r, by, { q, cn, pct, pctAll, lo, hi }) => {
  const fmtP = window.yfPct;
  tip.style('display', null).html('');
  tip.append('div').style('font-weight', 'var(--cds-font-weight-medium)').text(g.name + '｜' + yfTf('{y}年（{sc}）', { y: r.year, sc: yfT(yfFCSc) }));
  srcs.forEach((s) => { if (r[s.k]) tip.append('div').text(s.label + '：' + window.yfTon(r[s.k]) + ' t'); });
  tip.append('div').text(yfTf('合計 {a} t ／ 需要 {b} t ＝ {p}', { a: window.yfTon(r.total), b: d3.format(',')(g.dem), p: fmtP(pct) }));
  tip.append('div').text(yfTf(cn > 0 ? '3シナリオの需要比（中国産を含む）：悲観 {lo} ／ 基本 {mid} ／ 楽観 {hi}' : '3シナリオの需要比：悲観 {lo} ／ 基本 {mid} ／ 楽観 {hi}', { lo: fmtP(lo), mid: fmtP(q.mid / g.dem), hi: fmtP(hi) }));
  if (cn > 0) {
    tip.append('div').text(yfT('中国産迂回輸入分：') + window.yfTon(cn) + ' t');
    tip.append('div').text(yfTf('中国産を含む合計 {a} t ＝ {p}', { a: window.yfTon(r.total + cn), p: fmtP(pctAll) }));
  }
  const tw = tip.node().offsetWidth, th = tip.node().offsetHeight;
  const bx = x(pct) + 44;
  let tx = bx; if (tx + tw > el.clientWidth) tx = Math.max(0, x0 - tw - 8);
  tip.style('left', tx + 'px').style('top', Math.max(0, svg.node().getBoundingClientRect().top - el.getBoundingClientRect().top + by + barH / 2 - th / 2) + 'px');
};
// the bar of one year (by = its top)
const yfShBar = (c, g, r, q, by) => {
  const { svg, tip, srcs, W, m, x0, plotW, x, barH, lblH, brk } = c;
  let acc = 0;
  const bar = svg.append('g').attr('class','yf-hoverrow');
  bar.append('rect').attr('class','yf-guide').attr('x',x0-37).attr('y',by-lblH)
    .attr('width',plotW+37).attr('height',barH+lblH+2).attr('rx',4);
  bar.append('rect').attr('x',x0).attr('y',by).attr('height',barH)
    .attr('width',x(1)-x0).attr('fill','var(--color-border-strong)').attr('opacity',.24);
  srcs.forEach((s) => {
    const v = r[s.k] || 0; if (!v) return;
    const a = acc / g.dem, b = (acc + v) / g.dem;
    bar.append('rect').attr('x', x(a)).attr('y', by).attr('height', barH).attr('width', Math.max(0, x(b) - x(a))).style('fill', window.yfFCCol(s.k));
    acc += v;
  });
  // 中国産の迂回輸入分 (Y): hatched, after the non-China stack
  const cn = r.cn || 0, pctAll = (r.total + cn) / g.dem;
  if (cn > 0) bar.append('rect').attr('x', x(acc / g.dem)).attr('y', by).attr('height', barH).attr('width', Math.max(0, x(pctAll) - x(acc / g.dem)))
    .style('fill', 'url(#yf-sh-cnhatch)').style('stroke', 'var(--color-bad)').style('stroke-width', 0.8);
  const v = { q, cn, pct: r.total / g.dem, pctAll, lo: q.lo / g.dem, hi: q.hi / g.dem }; // as shares of demand
  yfShRange(c, by, v);
  if (brk && Math.max(pctAll, v.hi) > brk) yfShBreak(c, by - 1, by + barH + 1, pctAll > brk);
  yfShNums(c, by, v, window.yfMet(r.total + cn, g.dem));
  bar.append('rect').attr('x', x0).attr('y', by - lblH).attr('width', W - m.r - x0).attr('height', barH + lblH + 2).style('fill', 'transparent')
    .on('pointermove', () => yfShTip(c, g, r, by, v)).on('pointerleave', () => tip.style('display', 'none'));
};
const yfShGroup = (c, g, gy) => {
  yfShHead(c, g, gy);
  g.rows.forEach((r, i) => {
    const by = gy + g.headH + i * c.rowH + c.lblH;
    c.svg.append('text').attr('x', c.x0 - 6).attr('y', by + c.barH - 1).attr('text-anchor', 'end').style('fill', 'var(--cds-text-secondary)').style('font-size', '11px').style('font-weight',600).text(r.year);
    if (g.dem) yfShBar(c, g, r, g.rng[i] || { lo: r.total, hi: r.total }, by);
  });
};
// the 100% line; on narrow screens it stops short of each header line so it does not cross the names and demand
const yfShLine100 = ({ svg, groups, narrow, H, m, x }, pos) => {
  const cuts = narrow ? groups.map((g, gi) => [pos[gi] - 4, pos[gi] + g.headH - 2]) : [];
  let segTop = m.t - 8;
  cuts.concat([[H - m.b + 4, H - m.b + 4]]).forEach(([a, b]) => {
    if (a > segTop) svg.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', segTop).attr('y2', a).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '5 3').style('stroke-width', 1.5);
    segTop = Math.max(segTop, b);
  });
  svg.append('text').attr('x', x(1) + 4).attr('y', narrow ? m.t - 14 : m.t - 1).style('fill', 'var(--color-bad)').style('font-size', '10px').text(yfT('需要100%'));
};
dash.draw('fc-share', (el) => {
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) { yfFCNoData(el, d.status); return; }
  el.classList.remove('dash-skeleton');
  const W = el.clientWidth || 800, narrow = W < 560, m = { t: 18, r: 24, b: 30 };
  const barH = narrow ? 12 : 15, gap = 5, lblH = 15, rowH = lblH + barH + gap, groupGap = 22;
  const groups = yfShGroups(d.data);
  const anyCN = groups.some((g) => g.rows.some((r) => r.cn > 0));
  el.replaceChildren();
  const svg = d3.select(el).append('svg')
    .attr('role', 'img').attr('aria-label', yfTf('元素ごとの日本の年間需要に対する非中国供給の割合（{y0}〜{y1}年、基本シナリオの供給源別の積み上げと悲観〜楽観の幅）', { y0: window.yfFCYears[0], y1: window.yfFCYears[window.yfFCYears.length - 1] }));
  yfFCHatch(svg, 'yf-sh-cnhatch');
  m.t = yfFCLegend(svg, W, 4, anyCN && 'url(#yf-sh-cnhatch)', (k) => groups.some((g) => g.rows.some((r) => r[k] > 0))) + (narrow ? 40 : 22); // narrow: room for 「需要100%」 above the first name line
  const c = { el, svg, groups, srcs: yfFCSrcOn(), W, m, narrow, barH, gap, lblH, rowH };
  c.lab = yfShMeasure(c);
  let y = m.t; const pos = []; // the top of each element
  groups.forEach((g) => { pos.push(y); y += g.headH + yfShYears.length * rowH + groupGap; });
  const H = c.H = y + m.b - groupGap + 6;
  svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  Object.assign(c, yfShScale(c));
  c.tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
  yfShGrid(c);
  groups.forEach((g, i) => yfShGroup(c, g, pos[i]));
  yfShBreak(c, H - m.b - 2, H - m.b + 8, true);
  yfShLine100(c, pos);
});
document.querySelectorAll('#fc-share-dem [data-dem]').forEach((inp) => inp.addEventListener('input', () => window.yfSetDemand(inp.dataset.dem, inp.value)));
dash.onData(() => {
  if (window.yfShInit) return;
  const d = dash.data('demand_jp');
  if (d.status !== 'ok') return;
  window.yfShInit = true;
  document.querySelectorAll('#fc-share-dem [data-dem]').forEach((inp) => { const v = window.yfShDemand(inp.dataset.dem); inp.value = v == null ? '' : String(v); });
});

// ---- 需要充足率: element × year in one scenario (the 楽観・基本・悲観 buttons change this table only; the bars keep the base case) ----
window.yfFCCover = '基本';
document.querySelectorAll('#fc-cover-sc [data-csc]').forEach((b) => b.addEventListener('click', () => {
  window.yfFCCover = b.dataset.csc;
  document.querySelectorAll('#fc-cover-sc [data-csc]').forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
  dash.draw('fc-cover');
}));
dash.draw('fc-cover', (el) => {
  const d = dash.data('forecast');
  if (d.status === 'loading') return;
  const ok = d.status === 'ok' && Array.isArray(d.data), sc = window.yfFCCover;
  el.setAttribute('aria-label', yfT('需要充足率') + ' · ' + yfT(sc));
  document.getElementById('fc-cover-cn').hidden = !(ok && d.data.some((r) => r.cn > 0));
  const t = d3.select(el).html('');
  if (!ok) { t.append('tbody').append('tr').append('td').text(yfT('予測データを読み込めませんでした。')); return; }
  const hr = t.append('thead').append('tr');
  hr.append('th').attr('scope', 'col').text(yfT('元素'));
  window.yfFCYears.forEach((y) => hr.append('th').attr('scope', 'col').text(y));
  const tb = t.append('tbody');
  window.yfShEls.forEach(([e, name]) => {
    const dem = window.yfShDemand(e), tr = tb.append('tr');
    const th = tr.append('th').attr('scope', 'row').attr('title', name);
    th.append('i').attr('class', 'yf-eldot').attr('data-el', e);
    th.append('span').text(e);
    window.yfFCYears.forEach((y) => {
      const r = d.data.find((x) => x.element === e && x.scenario === sc && x.year === String(y));
      const td = tr.append('td');
      if (!dem || !r) { td.text('—'); return; }
      const v = r.total + (r.cn || 0); // Y: with the 中国産迂回輸入分, as 脱中国化の達成見込み judges it
      td.append('span').attr('class', window.yfMet(v, dem) ? 'cov-met' : 'cov-below').text(window.yfPct(v / dem));
      td.attr('title', `${name} · ${y} · ${yfT(sc)} · ${window.yfTon(v)} / ${window.yfTon(dem)} t`);
    });
  });
});

// ---- 全体: summary and table of demand coverage by element ----
const yfShRows = (e) => {
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  return yfShYears.map((y) => d.data.find((r) => r.element === e && r.scenario === yfFCSc && r.year === y) || { year: y, total: 0 });
};
dash.draw('fc-share-table', (tb) => {
  tb.replaceChildren();
  if (!yfShRows('Y')) { const td = tb.insertRow().insertCell(); td.colSpan = window.yfFCYears.length + 2; td.textContent = '—'; return; }
  window.yfShEls.forEach(([e, name]) => {
    const dem = window.yfShDemand(e), rows = yfShRows(e);
    const tr = tb.insertRow();
    const rg = yfShYears.map((y) => yfFCRange(e, y) || { lo: 0, hi: 0 });
    const hasCN = rows.some((r) => r.cn > 0);
    const cells = [name, dem ? d3.format(',')(dem) : '—'].concat(rows.map((r, k) => dem && hasCN ? window.yfPct(r.total / dem) : dem
      ? window.yfPct(r.total / dem) + '（' + window.yfPct(rg[k].lo / dem).replace('%', '') + '〜' + window.yfPct(rg[k].hi / dem).replace('%', '') + '）'
      : window.yfTon(r.total) + 't（' + window.yfTon(rg[k].lo) + '〜' + window.yfTon(rg[k].hi) + '）'));
    cells.forEach((v, i) => {
      const td = tr.insertCell(); td.textContent = v;
      if (i === 0) { const dot = document.createElement('i'); dot.className = 'yf-eldot'; dot.dataset.el = e; dot.style.marginRight = '6px'; td.prepend(dot); }
      if (i > 0) { td.style.textAlign = 'right'; td.style.fontVariantNumeric = 'tabular-nums'; }
      if (i > 1 && !rows.some((q) => q.cn > 0) && window.yfMet(rows[i - 2].total, dem)) td.style.color = 'var(--color-ok)';
    });
    // Y: the same years with the 中国産迂回輸入分 added (a constant in every scenario); the 悲観〜楽観 range is shown here, not on the non-China line
    if (dem && rows.some((r) => r.cn > 0)) {
      const tr2 = tb.insertRow();
      const c0 = tr2.insertCell(); c0.textContent = '　' + yfT('Y（中国産迂回分を含む）'); c0.style.color = 'var(--color-fg-2)';
      tr2.insertCell();
      rows.forEach((r) => {
        const q = yfFCRange(e, r.year) || { lo: 0, hi: 0 };
        const td = tr2.insertCell(); td.textContent = window.yfPct((r.total + (r.cn || 0)) / dem) + '（' + window.yfPct(q.lo / dem).replace('%', '') + '〜' + window.yfPct(q.hi / dem).replace('%', '') + '）';
        td.style.textAlign = 'right'; td.style.fontVariantNumeric = 'tabular-nums';
        if (window.yfMet(r.total + (r.cn || 0), dem)) td.style.color = 'var(--color-ok)';
      });
    }
  });
});
