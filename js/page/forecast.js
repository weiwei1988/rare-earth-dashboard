// ---- 供給予測 (forecast tab): the choices at the top, the chart and tables of one element. The other parts of the tab are in
// forecast-share.js (all elements against demand) and forecast-adjust.js (感度分析, 前提の調整); the calculation is in forecast-model.js ----
const yfFCCNCol = 'color-mix(in srgb, var(--color-bad) 55%, var(--color-bg))';
const yfFCSc = '基本'; // the bars always show 基本; 悲観 and 楽観 are drawn as a range over them
const yfFCSrc = [
  { k: 'lynas', label: yfT('Lynas（日本向け）') },
  { k: 'mp', label: yfT('MP Materials（日本向け）') },
  { k: 'caremag', label: yfT('Caremag（日本向け）') },
  ...window.yfFCSpec.map(([k, n]) => ({ k, label: yfT(n + '（日本向け、見通し未確定）'), spec: true })),
  { k: 'other', label: yfT('その他の非中国産') },
];
const yfFCSrcOn = () => yfFCSrc.filter((s2) => !s2.spec || window.yfFC.spec);
const yfFCDemand = () => window.yfShDemand(window.yfFC.el);
// totals of one element in one year for 悲観 / 基本 / 楽観 (drawn as a range line over each bar)
const yfFCRange = (el, year) => {
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  // Y: the range is of the supply with the 中国産迂回輸入分 added (the same amount in every scenario), as 脱中国化の達成見込み judges it
  const t = (sc) => { const r = d.data.find((x) => x.element === el && x.scenario === sc && x.year === String(year)); return r ? r.total + (r.cn || 0) : 0; };
  return { lo: t('悲観'), mid: t('基本'), hi: t('楽観') };
};
// the same for a row of the forecast; without data, both ends are the row itself
const yfFCRowRange = (r) => yfFCRange(window.yfFC.el, r.year) || { lo: r.total + (r.cn || 0), hi: r.total + (r.cn || 0) };
// legend drawn inside the chart, right-aligned in the top margin (wraps onto more rows on narrow screens)
// cnFill: the fill of the 中国産迂回輸入分 swatch (a hatch pattern of that svg), or nothing when the chart has none
const yfFCLegend = (svg, W, left, cnFill, has) => {
  const items = yfFCSrcOn().filter((s2) => !s2.spec || !has || has(s2.k)).map((s2) => ({ t: s2.label, k: 'sw', c: window.yfFCCol(s2.k) })).concat(cnFill ? [{ t: yfT('中国産迂回輸入分'), k: 'sw', c: cnFill }] : []).concat([{ t: yfT('需要'), k: 'dem' }, { t: yfT('悲観〜楽観の幅（点＝基本）'), k: 'bar' }]);
  const g = svg.append('g').attr('class', 'yf-fc-legend').style('pointer-events', 'none');
  const parts = items.map((o) => {
    const it = g.append('g');
    if (o.k === 'sw') it.append('rect').attr('x', 0).attr('y', -8).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', o.c);
    else if (o.k === 'dem') it.append('line').attr('x1', 0).attr('x2', 16).attr('y1', -3).attr('y2', -3).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '4 3').style('stroke-width', 1.5);
    else {
      it.append('line').attr('x1', 1).attr('x2', 15).attr('y1', -3).attr('y2', -3).style('stroke', 'var(--color-fg)').style('stroke-width', 1.3);
      [1, 15].forEach((x1) => it.append('line').attr('x1', x1).attr('x2', x1).attr('y1', -8).attr('y2', 2).style('stroke', 'var(--color-fg)').style('stroke-width', 1.3));
      it.append('circle').attr('cx', 8).attr('cy', -3).attr('r', 2.4).style('fill', 'var(--color-fg)');
    }
    const sw = o.k === 'sw' ? 14 : 20;
    const t = it.append('text').attr('x', sw).attr('y', 1).style('font-size', '11px').style('fill', 'var(--color-fg-muted)').text(o.t);
    const tw = t.node().getComputedTextLength ? t.node().getComputedTextLength() || o.t.length * 7 : o.t.length * 7;
    if (tw + sw > W - 6) t.attr('textLength',W-sw-6).attr('lengthAdjust','spacingAndGlyphs');
    return { it, w: sw + tw };
  });
  // Left-align stacked legends for easier scanning.
  const rows = [[]]; let used = 0; const maxW = W - (W < 560 ? 2 : left) - 4;
  parts.forEach((p) => { if (used && used + p.w + 14 > maxW) { rows.push([]); used = 0; } rows[rows.length - 1].push(p); used += p.w + (used ? 14 : 0); });
  rows.forEach((r, ri) => {
    let x = W < 560 ? 2 : left;
    r.forEach((p) => { p.it.attr('transform', `translate(${x},${14 + ri * 16})`); x += p.w + 14; });
  });
  return 14 + rows.length * 16;
};
// the hatch of the 中国産迂回輸入分; each chart has its own, as a pattern in a hidden svg does not draw
const yfFCHatch = (svg, id) => svg.append('defs').append('pattern').attr('id', id).attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
  .call((pt) => { pt.append('rect').attr('width', 6).attr('height', 6).style('fill', yfFCCNCol).style('opacity', 0.35); pt.append('line').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 6).style('stroke', 'var(--color-bad)').style('stroke-width', 2); });
// a chart without data: keep the placeholder while loading, else say so
const yfFCNoData = (el, status) => {
  if (status !== 'loading') { el.classList.remove('dash-skeleton'); el.textContent = status === 'error' ? yfT('予測データを読み込めませんでした。') : '—'; }
};
const yfFCRows = () => {
  if (window.yfFC.el === 'all') return null;
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  const s = window.yfFC;
  return d.data.filter((r) => r.element === s.el && r.scenario === yfFCSc).sort((a, b) => a.year - b.year);
};

// ---- the chart of one element. c = what its parts share: el, svg, tip, rows, rng (悲観〜楽観 of each row), demand, W, H, m, tight, x, y, brk, yBrk, ticks ----
const yfFCHalo = (t) => t.style('paint-order', 'stroke').style('stroke', 'var(--color-bg)').style('stroke-width', 3).style('stroke-linejoin', 'round');
const yfFCOpacity = (r) => (Number(r.year) > new Date().getUTCFullYear() ? 0.75 : 1);
// broken axis (same as the 全体 chart): up to 150% of demand at full scale, a break mark, then the rest compressed
const yfFCScale = ({ rows, rng, demand, H, m }) => {
  const vmax = Math.max(10, d3.max(rows, (r) => r.total + (r.cn || 0)) || 0, d3.max(rng, (q) => q.hi) || 0, demand || 0);
  const brk = demand && vmax * 1.14 > demand * 2 ? demand * 1.5 : null;
  const yTop = brk ? vmax * 1.14 : d3.scaleLinear().domain([0, vmax * 1.14]).nice().domain()[1];
  const plotH = H - m.b - m.t, gapH = 10, h1 = brk ? plotH * 0.72 : plotH, h2 = brk ? plotH - h1 - gapH : 0;
  const y = (v) => { const u = Math.max(0, Math.min(v, yTop)); return !brk || u <= brk ? H - m.b - u / (brk || yTop) * h1 : H - m.b - h1 - gapH - (u - brk) / (yTop - brk) * h2; };
  const yBrk = brk ? H - m.b - h1 - gapH / 2 : null;
  const ticks = brk ? d3.ticks(0, brk, 4).filter((t) => t <= brk) : d3.ticks(0, yTop, 5);
  if (brk) d3.ticks(brk * 1.25, yTop, 2).filter((t) => t > brk * 1.2 && t <= yTop).forEach((t) => ticks.push(t));
  return { y, brk, yBrk, ticks };
};
// the break mark: a short gap with two slanted strokes, across a bar or on the axis
const yfFCBreak = ({ svg, brk, yBrk }, xl, xr) => {
  if (!brk) return;
  const g = svg.append('g').style('pointer-events', 'none');
  g.append('polygon').attr('points', `${xl},${yBrk + 1} ${xr},${yBrk - 5} ${xr},${yBrk - 1} ${xl},${yBrk + 5}`).style('fill', 'var(--color-bg)');
  [-3, 3].forEach((dy) => g.append('line').attr('x1', xl).attr('x2', xr).attr('y1', yBrk + dy + 2).attr('y2', yBrk + dy - 2).style('stroke', 'var(--color-fg-muted)').style('stroke-width', 1.2));
};
const yfFCAxes = ({ svg, W, H, m, tight, x, y, ticks }) => {
  ticks.forEach((t) => {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--cds-chart-grid)');
    svg.append('text').attr('x', m.l - 8).attr('y', y(t) + 4).attr('text-anchor', 'end').style('fill', 'var(--cds-text-secondary)').style('font-size', '10px').style('font-variant-numeric', 'tabular-nums').text(d3.format(',')(t));
  });
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickFormat((v) => (tight ? v : yfTf('{y}年', { y: v }))))
    .call((g) => g.select('.domain').style('stroke', 'var(--cds-chart-axis)')).selectAll('text').attr('dy', '1.1em');
};
// 中国産の迂回輸入分: on top of the non-China stack (acc), hatched, with its own figure inside. Where the range line runs
// through it, the figure moves to the left of the line (on two lines when one does not fit)
const yfFCBarCN = ({ x, y, tight }, g, r, q, acc, cx, cw) => {
  const yt = y(acc + r.cn), yb = y(acc);
  g.append('rect').attr('x', x(r.year)).attr('width', x.bandwidth()).attr('y', yt).attr('height', yb - yt)
    .style('fill', 'url(#yf-fc-cnhatch)').style('stroke', 'var(--color-bad)').style('stroke-width', 1).style('opacity', yfFCOpacity(r));
  const crossed = q.hi > q.lo && y(q.hi) < yb - 2 && y(q.lo) > yt + 2;
  const t1 = yfT('中国産'), t2 = window.yfTon(r.cn) + 't';
  const lt = (tx, ty, a, txt) => yfFCHalo(g.append('text').attr('x', tx).attr('y', ty).attr('text-anchor', a).style('font-size', '10px').style('fill', 'var(--color-fg)').style('font-variant-numeric', 'tabular-nums').text(txt));
  const room = x.bandwidth() / 2 - cw / 2 - 4;
  if (tight) { if (!crossed && yb - yt >= 26) { lt(cx, (yt + yb) / 2 - 2, 'middle', t1); lt(cx, (yt + yb) / 2 + 10, 'middle', t2); } }
  else if (!crossed) { if (yb - yt >= 14) lt(cx, (yt + yb) / 2 + 4, 'middle', t1 + ' ' + t2); }
  else if (room >= 56 && yb - yt >= 14) lt(cx - cw / 2 - 3, (yt + yb) / 2 + 4, 'end', t1 + ' ' + t2);
  else if (room >= 28 && yb - yt >= 26) { lt(cx - cw / 2 - 3, (yt + yb) / 2 - 2, 'end', t1); lt(cx - cw / 2 - 3, (yt + yb) / 2 + 10, 'end', t2); }
};
// range line: 悲観 (bottom cap) to 楽観 (top cap), through the middle of the bar
const yfFCBarRange = ({ y }, g, q, tot, cx, cw) => {
  g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', y(q.lo)).attr('y2', y(q.hi)).style('stroke', 'var(--color-fg)').style('stroke-width', 1.5);
  [q.lo, q.hi].forEach((v) => g.append('line').attr('x1', cx - cw / 2).attr('x2', cx + cw / 2).attr('y1', y(v)).attr('y2', y(v)).style('stroke', 'var(--color-fg)').style('stroke-width', 1.5));
  g.append('circle').attr('cx', cx).attr('cy', y(tot)).attr('r', 3).style('fill', 'var(--color-fg)').style('stroke', 'var(--color-bg)').style('stroke-width', 1);
};
// numbers, kept off the range line: the chosen scenario above both the bar and the top cap, 楽観 above it,
// 悲観 just below the bottom cap (the line ends at the cap)
const yfFCBarNums = ({ y, H, m, tight, brk, yBrk }, g, q, tot, cx) => {
  const hasR = q.hi > q.lo, fmt = (v) => window.yfTon(v) + 't';
  const topY = Math.min(y(tot), hasR ? y(q.hi) - 2 : y(tot));
  const midY = topY - 6;
  yfFCHalo(g.append('text').attr('x', cx).attr('y', midY).attr('text-anchor', 'middle').style('fill', 'var(--color-fg)')
    .style('font-size', tight ? '9px' : 'var(--cds-font-size-caption)').style('font-weight', 'var(--cds-font-weight-medium)').style('font-variant-numeric', 'tabular-nums').text(tight ? window.yfTon(tot) : fmt(tot))); // Y: the whole bar, 中国産迂回輸入分 included
  if (!hasR || tight) return;
  const small = (ty, txt) => yfFCHalo(g.append('text').attr('x', cx).attr('y', ty).attr('text-anchor', 'middle').style('fill', 'var(--color-fg-muted)').style('font-size', '10px')
    .style('font-variant-numeric', 'tabular-nums').text(txt));
  if (q.hi !== tot) {
    let hy = midY - 14;
    if (brk && Math.abs(hy - 4 - yBrk) < 10) hy = yBrk - 8;
    small(hy, yfT('楽観 ') + fmt(q.hi));
  }
  if (q.lo === tot) return;
  let ly = y(q.lo) + 12;
  if (brk && Math.abs(ly - 4 - yBrk) < 10) ly = yBrk + 17;
  if (ly >= H - m.b - 2) return;
  const others = g.selectAll('text').nodes().map((n) => n.getBBox());
  const pl = small(ly, yfT('悲観 ') + fmt(q.lo));
  // it runs into the 中国産 figure (Y, wide screens): slide it to the right of the line's end
  const over = () => { const b = pl.node().getBBox(); return others.some((o) => o.x < b.x + b.width && b.x < o.x + o.width && o.y < b.y + b.height && b.y < o.y + o.height); };
  if (over()) pl.attr('x', cx + 2).attr('text-anchor', 'start');
  if (over()) pl.attr('y', ly + 12);
};
const yfFCBarTip = ({ el, tip, demand }, r, q, ev) => {
  const [px, py] = d3.pointer(ev, el);
  tip.style('display', null).html('');
  tip.append('div').style('font-weight', 'var(--cds-font-weight-medium)').text(yfTf('{y}年（{sc}シナリオ）', { y: r.year, sc: yfT(yfFCSc) }));
  yfFCSrc.forEach((s) => { if (r[s.k]) tip.append('div').text(s.label + '：' + window.yfTon(r[s.k]) + ' t'); });
  tip.append('div').text(yfT(r.cn > 0 ? '非中国の合計：' : '合計：') + window.yfTon(r.total) + ' t');
  if (demand) tip.append('div').text(yfT(r.cn > 0 ? '非中国の需要比：' : '需要比：') + window.yfPct(r.total / demand));
  if (r.cn > 0) {
    tip.append('div').text(yfT('中国産迂回輸入分：') + window.yfTon(r.cn) + ' t');
    tip.append('div').text(yfT('中国産を含む合計：') + window.yfTon(r.total + r.cn) + ' t' + (demand ? yfTf('（需要比 {p}）', { p: window.yfPct((r.total + r.cn) / demand) }) : ''));
  }
  tip.append('div').text(yfTf(r.cn > 0 ? '3シナリオ（中国産を含む）：悲観 {lo} t ／ 基本 {mid} t ／ 楽観 {hi} t' : '3シナリオ：悲観 {lo} t ／ 基本 {mid} t ／ 楽観 {hi} t', { lo: window.yfTon(q.lo), mid: window.yfTon(q.mid), hi: window.yfTon(q.hi) }));
  const tw = tip.node().offsetWidth;
  tip.style('left', Math.min(Math.max(0, px + 12), el.clientWidth - tw) + 'px').style('top', Math.max(0, py - 80) + 'px');
};
// the bar of one year, q = its 悲観〜楽観 range
const yfFCBar = (c, r, q) => {
  const { svg, x, y, H, m, brk } = c;
  let acc = 0;
  const g = svg.append('g').attr('class','yf-hoverrow');
  g.append('rect').attr('class','yf-guide').attr('x',x(r.year)-3).attr('width',x.bandwidth()+6)
    .attr('y',m.t).attr('height',H-m.b-m.t).attr('rx',5);
  yfFCSrc.forEach((s) => {
    const v = r[s.k] || 0;
    if (v > 0) g.append('rect').attr('x', x(r.year)).attr('width', x.bandwidth()).attr('y', y(acc + v)).attr('height', y(acc) - y(acc + v))
      .style('fill', window.yfFCCol(s.k)).style('opacity', yfFCOpacity(r));
    acc += v;
  });
  // cx = the middle of the bar, cw = the width of the caps of the range line
  const cx = x(r.year) + x.bandwidth() / 2, cw = Math.min(14, x.bandwidth() / 3), tot = r.total + (r.cn || 0);
  if (r.cn > 0) yfFCBarCN(c, g, r, q, acc, cx, cw);
  g.append('rect').attr('x', x(r.year)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'transparent');
  if (q.hi > q.lo) yfFCBarRange(c, g, q, tot, cx, cw);
  if (brk && tot > brk) yfFCBreak(c, x(r.year) - 3, x(r.year) + x.bandwidth() + 3);
  else if (brk && q.hi > brk) yfFCBreak(c, cx - cw / 2 - 3, cx + cw / 2 + 3);
  yfFCBarNums(c, g, q, tot, cx);
  g.on('pointermove', (ev) => yfFCBarTip(c, r, q, ev)).on('pointerleave', () => c.tip.style('display', 'none'));
};
// the row of demand ratios under the years
const yfFCRatios = ({ svg, rows, demand, x, H, m, tight }) => {
  const strip = svg.append('g').attr('class','fc-ratios');
  strip.append('text').attr('x',m.l-5).attr('y',H-14).attr('text-anchor','end')
    .attr('fill','var(--color-fg-2)').attr('font-size',10).text(yfT('需要比'));
  for (const r of rows) {
    const center = x(r.year) + x.bandwidth()/2;
    const value = r.total + (r.cn || 0);
    const tone = window.yfMet(value,demand) ? 'met' : 'below';
    const width = x.step() - 2;
    strip.append('rect').attr('x',center-width/2).attr('width',width).attr('y',H-29).attr('height',22)
      .attr('rx',4).attr('fill',tone === 'met' ? 'color-mix(in srgb, var(--color-ok) 16%, var(--color-bg))' : 'color-mix(in srgb, var(--color-warn) 14%, var(--color-bg))');
    const t = strip.append('text').attr('x',center).attr('y',H-14).attr('text-anchor','middle')
      .attr('font-size',tight ? 10 : 12).attr('font-weight',650).attr('fill',tone === 'met' ? 'color-mix(in srgb, var(--color-ok) 72%, var(--color-fg))' : 'color-mix(in srgb, var(--color-warn) 72%, var(--color-fg))')
      .text(window.yfPct(value/demand));
    if(t.node().getComputedTextLength()>width-2) t.attr('textLength',width-2).attr('lengthAdjust','spacingAndGlyphs');
  }
};
const yfFCDemandLine = ({ svg, rows, demand, x, y, W, m }) => {
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(demand)).attr('y2', y(demand))
    .style('stroke', 'var(--color-bad)').style('stroke-dasharray', '6 4').style('stroke-width', 1.5);
  // the demand label sits at the right end, unless a bar's numbers are there: then at the left end, then under the line
  const dl = svg.append('text').attr('class','fc-target').attr('x', W - m.r).attr('y', y(demand) - 5).attr('text-anchor', 'end').style('fill', 'var(--color-bad)')
    .style('font-size', 'var(--cds-font-size-caption)').text(yfT('需要 ') + d3.format(',')(demand) + 't');
  const nums = svg.selectAll('g text').nodes().concat(svg.selectAll('g line').nodes().filter((n) => n.style.stroke === 'var(--color-fg)')).map((n) => n.getBBox());
  const clash = () => { const b = dl.node().getBBox(); return nums.some((o) => o.x < b.x + b.width + 2 && b.x < o.x + o.width + 2 && o.y < b.y + b.height && b.y < o.y + o.height); };
  // other places to try: the left end, then the gaps between neighbouring bars (from the right), above and then below the line
  const mids = rows.slice(1).map((r, i) => (x(rows[i].year) + x.bandwidth() + x(r.year)) / 2).reverse();
  const spots = [[m.l + 4, 'start']].concat(mids.map((mx) => [mx, 'middle']));
  [y(demand) - 5, y(demand) + 13].some((ty) => spots.some(([sx, a]) => { if (!clash()) return true; dl.attr('x', sx).attr('text-anchor', a).attr('y', ty); return !clash(); }));
  // nowhere free (narrow screens, ranges crossing the line in every year): the legend and the demand field above give the figure
  if (clash()) dl.remove();
};
dash.draw('fc-chart', (el) => {
  const rows = yfFCRows();
  if (!rows) { yfFCNoData(el, dash.data('forecast').status); return; }
  el.classList.remove('dash-skeleton');
  const W = el.clientWidth || 700, m = { t: 22, r: 12, b: 30, l: 56 };
  // narrow screens: 7 bars leave about 40px each, so the 悲観 / 楽観 figures are left to the table and the tooltip
  const tight = (W - 68) / window.yfFCYears.length < 70;
  const demand = yfFCDemand();
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', yfT('日本向け供給量の年別積み上げ予測（基本シナリオと悲観〜楽観の幅）'));
  yfFCHatch(svg, 'yf-fc-cnhatch');
  const legH = yfFCLegend(svg, W, m.l, rows.some((r) => r.cn > 0) && 'url(#yf-fc-cnhatch)', (k) => rows.some((r) => r[k] > 0));
  m.t = legH + 26;
  if (demand) m.b += 28;
  const H = (tight ? 334 : 365) + legH + (demand ? 28 : 0);
  svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const c = { el, svg, rows, rng: rows.map(yfFCRowRange), demand, W, H, m, tight };
  c.x = d3.scaleBand().domain(rows.map((r) => r.year)).range([m.l, W - m.r]).padding(0.3);
  Object.assign(c, yfFCScale(c));
  yfFCAxes(c);
  c.tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
  rows.forEach((r, i) => yfFCBar(c, r, c.rng[i]));
  if (demand) yfFCRatios(c);
  yfFCBreak(c, m.l - 7, m.l + 7);
  if (demand) yfFCDemandLine(c);
});

// 年別の内訳: years run across (columns), the supply sources and totals run down (rows); the same layout for every element
dash.draw('fc-table-head', (tr) => {
  const rows = yfFCRows();
  tr.replaceChildren();
  const th0 = document.createElement('th'); th0.textContent = yfT('内訳'); tr.appendChild(th0);
  (rows || []).forEach((r) => { const th = document.createElement('th'); th.textContent = yfTf('{y}年', { y: r.year }); th.style.textAlign = 'right'; tr.appendChild(th); });
});
dash.draw('fc-table', (tb) => {
  const rows = yfFCRows();
  tb.replaceChildren();
  if (!rows) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = window.yfFCYears.length + 1; td.textContent = '—'; return; }
  const demand = yfFCDemand(), f = window.yfTon;
  // one order for every element: the sources in the order of the stacked bars (Lynas, MP Materials, Caremag, the projects
  // without a firm outlook, その他の非中国産, 中国産迂回輸入分), then the total, the 悲観〜楽観 range and the demand ratio, all of what is
  // stacked. The projects without a firm outlook and 中国産迂回輸入分 appear only when their box is ticked and the element has them
  const has = (k) => rows.some((r) => r[k] > 0);
  const all = (r) => r.total + (r.cn || 0);
  const lines = [
    { label: yfT('Lynas（日本向け）'), k: 'lynas', v: (r) => f(r.lynas) },
    { label: yfT('MP Materials（日本向け）'), k: 'mp', v: (r) => f(r.mp) },
    { label: yfT('Caremag（日本向け）'), k: 'caremag', v: (r) => f(r.caremag) },
    ...yfFCSrcOn().filter((s) => s.spec && has(s.k)).map((s) => ({ label: s.label, k: s.k, v: (r) => f(r[s.k]) })),
    { label: yfT('その他の非中国産'), k: 'other', v: (r) => f(r.other) },
    ...(has('cn') ? [{ label: yfT('中国産迂回輸入分'), k: 'cn', v: (r) => f(r.cn) }] : []),
    { label: yfT('合計'), total: true, v: (r) => f(all(r)) },
    { label: yfT('悲観〜楽観'), v: (r) => { const q = yfFCRowRange(r); return f(q.lo) + '〜' + f(q.hi); } },
    // 脱中国化の達成見込み judges the element by this line
    { label: yfT('需要比'), v: (r) => (demand ? window.yfPct(all(r) / demand) : '—'), ok: (r) => window.yfMet(all(r), demand) },
  ];
  lines.forEach((ln) => {
    const tr = tb.insertRow();
    const th = tr.insertCell(); th.textContent = ln.label;
    // the same swatch colours as the chart above
    if (ln.k) { const sw = document.createElement('i'); sw.style.cssText = 'display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px;background:' + (ln.k === 'cn' ? 'repeating-linear-gradient(45deg, var(--color-bad) 0 2px, transparent 2px 4px)' : window.yfFCCol(ln.k)); th.prepend(sw); }
    if (ln.total) tr.style.fontWeight = 'var(--cds-font-weight-medium)';
    rows.forEach((r) => {
      const td = tr.insertCell(); td.textContent = ln.v(r);
      td.style.textAlign = 'right'; td.style.fontVariantNumeric = 'tabular-nums';
      if (ln.ok && ln.ok(r)) td.style.color = 'var(--color-ok)';
    });
  });
});
dash.draw('fc-basis', (ul) => {
  const d = dash.data('forecast_assumptions');
  ul.replaceChildren();
  if (d.status !== 'ok') { const li = document.createElement('li'); li.textContent = '—'; ul.appendChild(li); return; }
  const s = window.yfFC, yrs = window.yfFCYears;
  const keys = [];
  window.yfFCOn(d.data).filter((a) => s.el === 'all' || a.element === s.el).forEach((a) => { const k = a.element + '|' + a.source; if (!keys.includes(k)) keys.push(k); });
  keys.forEach((k) => {
    const [el, src] = k.split('|');
    const by = (sc) => d.data.find((a) => a.element === el && a.source === src && a.scenario === sc);
    const b = by('基本') || by('悲観') || by('楽観'), scs = ['悲観', '基本', '楽観'].filter(by);
    const same = (f) => scs.every((sc) => String(by(sc)[f]) === String(b[f]));
    const cap = same('capacity') ? d3.format(',')(b.capacity) + yfT('t/年') : scs.map((sc) => yfT(sc) + ' ' + d3.format(',')(by(sc).capacity)).join(yfT('・')) + yfT('t/年');
    const share = same('share') ? b.share + '%' : scs.map((sc) => yfT(sc) + ' ' + by(sc).share + '%').join(yfT('・'));
    // the same ramp in every scenario is written once; a ramp that never changes is written as one figure
    const seq = (sc) => yrs.map((y) => by(sc)['r' + y]);
    const flat = (v) => v.every((n) => String(n) === String(v[0]));
    const sameRamp = scs.every((sc) => seq(sc).join() === seq(scs[0]).join());
    const one = (v) => (flat(v) ? yfTf('毎年{p}%', { p: v[0] }) : v.join('→') + '%');
    const ramp = sameRamp ? (scs.length > 1 ? yfT('3シナリオとも') : '') + one(seq(scs[0])) : scs.map((sc) => yfT(sc) + ' ' + one(seq(sc))).join(yfT('、'));
    const li = document.createElement('li');
    li.textContent = (s.el === 'all' ? el + '｜' : '') + yfT(src) + '｜' + yfTf('能力 {cap} × 日本向け {share} × 稼働率（{y0}→{y1}年：{ramp}）。', { cap, share, y0: yrs[0], y1: yrs[yrs.length - 1], ramp }) + b.basis;
    ul.appendChild(li);
  });
});

// ---- the choices at the top of the tab ----
// how many assumptions of one element and source are adjusted (o = its entry in window.yfFCAdj)
const yfADCountOf = (o) => (o.capacity != null ? 1 : 0) + ['楽観', '基本', '悲観'].reduce((m, sc) => m + Object.keys(o[sc] || {}).length, 0);
// show the table of the chosen element only; 全体 shows no steppers, just a note and what is currently adjusted
const yfADShow = () => {
  const el = window.yfFC.el, all = el === 'all';
  document.querySelectorAll('#fc-adj-body [data-adj-el]').forEach((w) => { w.hidden = all || w.dataset.adjEl !== el; });
  document.querySelectorAll('#fc-adj-body tbody[data-spec]').forEach((tb) => { tb.hidden = !window.yfFC.spec; });
  document.querySelectorAll('#fc-adj-body tbody[data-cn]').forEach((tb) => { tb.hidden = !window.yfFC.cn; });
  const note = document.getElementById('fc-adj-allnote'), intro = document.getElementById('fc-adj-intro');
  if (intro) intro.hidden = all;
  if (!note) return;
  note.hidden = !all;
  const list = document.getElementById('fc-adj-list');
  if (list) {
    const items = Object.keys(window.yfFCAdj).map((k) => { const [e, src] = k.split('|'), o = window.yfFCAdj[k]; return e + '｜' + yfT(src.replace('（日本向け）', '')) + '：' + yfTf('{n}項目', { n: yfADCountOf(o) }); });
    list.textContent = items.length ? yfT('調整中：') + items.join(yfT('、')) : '';
    list.hidden = !items.length;
  }
};
const yfFCSync = () => {
  const s = window.yfFC;
  document.querySelectorAll('#fc-controls [data-fel]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fel === s.el)));
  const all = s.el === 'all';
  [['fc-one', all], ['fc-one-tbl', all], ['fc-demand-wrap', all], ['fc-basis-one', all], ['fc-all', !all], ['fc-basis-all', !all]].forEach(([id, h]) => { const e = document.getElementById(id); if (e) e.hidden = h; });
  // the demand input takes the chosen element's theme colour and symbol
  const dw = document.getElementById('fc-demand-wrap'), de = document.getElementById('fc-demand-el');
  if (dw && !all) dw.dataset.el = window.yfElKey(s.el);
  if (de) de.textContent = all ? '' : s.el;
  if (!all) document.querySelectorAll('#fc-demand').forEach((inp) => { const v = yfFCDemand(); inp.value = v == null ? '' : String(v); });
  ['fc-chart', 'fc-table-head', 'fc-table', 'fc-basis', 'fc-cover', 'fc-share', 'fc-share-table', 'fc-tornado'].forEach((n) => dash.draw(n));
  yfADShow();
};
document.querySelectorAll('#fc-controls [data-fel]').forEach((b) => b.addEventListener('click', () => { window.yfFC.el = b.dataset.fel; yfFCSync(); }));
// 積み上げに含める: 見通し未確定の案件（Lofdal・Carina・Energy Fuels） and 中国産迂回輸入分 (Y), checkboxes ticked at first; the same two boxes
// on 供給予測 and 脱中国化の達成見込み move together
window.yfFCSpecSync = () => document.querySelectorAll('[data-finc]').forEach((q) => q.setAttribute('aria-pressed', String(!!window.yfFC[q.dataset.finc])));
document.querySelectorAll('[data-finc]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.finc;
  window.yfFC[k] = !window.yfFC[k];
  window.yfFCSpecSync();
  document.querySelectorAll('[data-spec-only]').forEach((e) => { e.hidden = !window.yfFC.spec; });
  dash.recalc();
  yfADShow();
}));
window.yfFCSpecSync();
document.querySelectorAll('#fc-demand').forEach((inp) => inp.addEventListener('input', () => {
  window.yfSetDemand(window.yfFC.el, inp.value);
  document.querySelectorAll(`#fc-share-dem [data-dem="${window.yfFC.el}"]`).forEach((o) => { o.value = inp.value.trim() || (yfFCDemand() ?? ''); });
}));
dash.onData(() => {
  if (window.yfFC.inputInit) return;
  const f = dash.data('demand_jp');
  if (f.status !== 'ok') return;
  window.yfFC.inputInit = true;
  document.querySelectorAll('#fc-demand').forEach((inp) => { const v = yfFCDemand(); inp.value = v == null ? '' : String(v); });
});
