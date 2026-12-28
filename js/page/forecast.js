// ---- Japan-bound supply forecast ----
// The user can override the assumptions per element and source in the 「前提の調整」 panel, each scenario on its own row:
// window.yfFCAdj['<element>|<source>'] = { capacity, 悲観: { share, r2026… }, 基本: {…}, 楽観: {…} }.
// capacity is the same in every scenario, so one value applies to all three; the share for Japan and the ramp-up rates are
// set per scenario. yfFCAssump() applies them; every calculation that reads the assumptions goes through it, so the stacked
// bars, the 悲観〜楽観 ranges, the coverage chart, the tables and the sensitivity analysis agree.
window.yfFCAdj = {};
// the forecast period (2026〜2032). Every year list on this tab and on 脱中国化の達成見込み reads it
window.yfFCYears = [2026, 2027, 2028, 2029, 2030, 2031, 2032];
window.yfFCAssump = (rows) => (rows || []).map((a) => {
  const o = window.yfFCAdj[a.element + '|' + a.source];
  if (!o) return a;
  const sc = o[a.scenario] || {};
  if (o.capacity == null && !Object.keys(sc).length) return a;
  return { ...a, ...(o.capacity != null ? { capacity: o.capacity } : {}), ...sc };
});
window.yfFCIsCN = (src) => String(src).startsWith('中国産');
// projects without a firm outlook (rows with spec = true) count only when the user chooses 「含む」: key, and how the source name begins
window.yfFCSpec = [['lofdal', 'Lofdal'], ['carina', 'Carina'], ['ef', 'Energy Fuels'], ['rockingham', 'Rockingham'], ['longonjo', 'Longonjo'], ['northstanmore', 'North Stanmore'], ['goschen', 'Goschen'], ['src', 'SRC']];
// source name → the column it is added to
window.yfFCKey = (src) => { const m = [['lynas', 'Lynas'], ['mp', 'MP'], ['caremag', 'Caremag'], ...window.yfFCSpec].find(([, n]) => String(src).startsWith(n)); return m ? m[0] : 'other'; };
// The choice lives in window.yfFC.spec; switching it calls dash.recalc, which clears the cached forecast and redraws every tab
// the same goes for the 中国産迂回輸入分 (window.yfFC.cn). Both boxes are ticked at first
window.yfFCOn = (rows) => (rows || []).filter((a) => (!a.spec || (window.yfFC && window.yfFC.spec)) && (!window.yfFCIsCN(a.source) || (window.yfFC && window.yfFC.cn)));
const yfFCCNCol = 'color-mix(in srgb, var(--color-bad) 55%, var(--color-bg))';
// tonnes for Japan in a year: capacity × share for Japan × utilization
window.yfFCVolume = (a, y) => Number(a.capacity) * Number(a.share) / 100 * Number(a['r' + y]) / 100;
dash.calc('forecast', {
  title: '日本向け供給の年別予測（元素・シナリオ・供給源別）',
  description: '能力 × 日本向け比率 × 各年の稼働率。total は非中国の合計。中国産の迂回輸入分（source が「中国産」で始まる行）は cn に分けて total には含めない',
  inputs: ['forecast_assumptions'],
  fn: (raw) => {
    const assumptions = window.yfFCOn(window.yfFCAssump(raw));
    const years = window.yfFCYears;
    const out = {};
    assumptions.forEach((a) => {
      years.forEach((y) => {
        const key = a.element + '|' + a.scenario + '|' + y;
        if (!out[key]) out[key] = { key, element: a.element, scenario: a.scenario, year: String(y), lynas: 0, mp: 0, caremag: 0, other: 0, ...Object.fromEntries(window.yfFCSpec.map(([k]) => [k, 0])), total: 0, cn: 0 };
        const v = window.yfFCVolume(a, y); // not rounded: only the display rounds (yfTon, yfPct)
        // Chinese-origin imports (via detour schemes) are supply, but not non-China supply: kept apart from total
        if (window.yfFCIsCN(a.source)) { out[key].cn += v; return; }
        const col = window.yfFCKey(a.source);
        out[key][col] += v;
        out[key].total += v;
      });
    });
    return Object.values(out);
  },
});
window.yfFC = { el: 'all', spec: true, cn: true, demand: {} };
const yfFCSc = '基本'; // the bars always show 基本; 悲観 and 楽観 are drawn as a range over them
// same colours as the timeline and world map: Lynas = blue, JOGMEC・商社 projects (MP Materials, Caremag) = orange shades, other = grey
// projects without a firm outlook: Lofdal and Carina take the fifth chart colour, Carina a lighter shade; Energy Fuels the colour
// of その他海外 on the timeline and the world map; the five projects added later have their own colours (--fc-… in css/tokens.css)
const yfFCCol = (k) => (k === 'lynas' ? dash.colors[0] : k === 'caremag' ? dash.colors[1]
  : k === 'mp' ? 'color-mix(in srgb, ' + dash.colors[1] + ' 45%, var(--color-bg))'
  : k === 'lofdal' ? dash.colors[4] : k === 'carina' ? 'color-mix(in srgb, ' + dash.colors[4] + ' 50%, var(--color-bg))' : k === 'ef' ? dash.colors[5]
  : window.yfFCSpec.some(([s]) => s === k) ? `var(--fc-${k})` : 'var(--color-fg-muted)');
window.yfFCCol = yfFCCol;
const yfFCSrc = [
  { k: 'lynas', label: yfT('Lynas（日本向け）') },
  { k: 'mp', label: yfT('MP Materials（日本向け）') },
  { k: 'caremag', label: yfT('Caremag（日本向け）') },
  ...window.yfFCSpec.map(([k, n]) => ({ k, label: yfT(n + '（日本向け、見通し未確定）'), spec: true })),
  { k: 'other', label: yfT('その他の非中国産') },
];
const yfFCSrcOn = () => yfFCSrc.filter((s2) => !s2.spec || window.yfFC.spec);
const yfFCDemand = () => {
  const s = window.yfFC;
  if (s.demand[s.el] != null) return s.demand[s.el];
  const dj = dash.data('demand_jp');
  if (dj.status === 'ok') { const r = dj.data.find((x) => x.element === s.el); if (r) return Number(r.demand); }
  return null;
};
// totals of one element in one year for 悲観 / 基本 / 楽観 (drawn as a range line over each bar)
const yfFCRange = (el, year) => {
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  // Y: the range is of the supply with the 中国産迂回輸入分 added (the same amount in every scenario), as 脱中国化の達成見込み judges it
  const t = (sc) => { const r = d.data.find((x) => x.element === el && x.scenario === sc && x.year === String(year)); return r ? r.total + (r.cn || 0) : 0; };
  return { lo: t('悲観'), mid: t('基本'), hi: t('楽観') };
};
// legend drawn inside the chart, right-aligned in the top margin (wraps onto more rows on narrow screens)
// cnFill: the fill of the 中国産迂回輸入分 swatch (a hatch pattern of that svg), or nothing when the chart has none
const yfFCLegend = (svg, W, left, cnFill, has) => {
  const items = yfFCSrcOn().filter((s2) => !s2.spec || !has || has(s2.k)).map((s2) => ({ t: s2.label, k: 'sw', c: yfFCCol(s2.k) })).concat(cnFill ? [{ t: yfT('中国産迂回輸入分'), k: 'sw', c: cnFill }] : []).concat([{ t: yfT('需要'), k: 'dem' }, { t: yfT('悲観〜楽観の幅（点＝基本）'), k: 'bar' }]);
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
const yfFCRows = () => {
  if (window.yfFC.el === 'all') return null;
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  const s = window.yfFC;
  return d.data.filter((r) => r.element === s.el && r.scenario === yfFCSc).sort((a, b) => a.year - b.year);
};
dash.draw('fc-chart', (el) => {
  const d = dash.data('forecast');
  const rows = yfFCRows();
  if (!rows) {
    if (d.status !== 'loading') { el.classList.remove('dash-skeleton'); el.textContent = d.status === 'error' ? yfT('予測データを読み込めませんでした。') : '—'; }
    return;
  }
  el.classList.remove('dash-skeleton');
  const W = el.clientWidth || 700, m = { t: 22, r: 12, b: 30, l: 56 };
  // narrow screens: 7 bars leave about 40px each, so the 悲観 / 楽観 figures are left to the table and the tooltip
  const tight = (W - 68) / window.yfFCYears.length < 70;
  const demand = yfFCDemand();
  el.replaceChildren();
  const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', yfT('日本向け供給量の年別積み上げ予測（基本シナリオと悲観〜楽観の幅）'));
  svg.append('defs').append('pattern').attr('id', 'yf-fc-cnhatch').attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .call((pt) => { pt.append('rect').attr('width', 6).attr('height', 6).style('fill', yfFCCNCol).style('opacity', 0.35); pt.append('line').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 6).style('stroke', 'var(--color-bad)').style('stroke-width', 2); });
  const legH = yfFCLegend(svg, W, m.l, rows.some((r) => r.cn > 0) && 'url(#yf-fc-cnhatch)', (k) => rows.some((r) => r[k] > 0));
  m.t = legH + 26;
  if (demand) m.b += 28;
  const H = (tight ? 334 : 365) + legH + (demand ? 28 : 0);
  svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const x = d3.scaleBand().domain(rows.map((r) => r.year)).range([m.l, W - m.r]).padding(0.3);
  const rng = rows.map((r) => yfFCRange(window.yfFC.el, r.year) || { lo: r.total + (r.cn || 0), hi: r.total + (r.cn || 0) });
  const vmax = Math.max(10, d3.max(rows, (r) => r.total + (r.cn || 0)) || 0, d3.max(rng, (q) => q.hi) || 0, demand || 0);
  // broken axis (same as the 全体 chart): up to 150% of demand at full scale, a break mark, then the rest compressed
  const brk = demand && vmax * 1.14 > demand * 2 ? demand * 1.5 : null;
  const yTop = brk ? vmax * 1.14 : d3.scaleLinear().domain([0, vmax * 1.14]).nice().domain()[1];
  const plotH = H - m.b - m.t, gapH = 10, h1 = brk ? plotH * 0.72 : plotH, h2 = brk ? plotH - h1 - gapH : 0;
  const y = (v) => { const u = Math.max(0, Math.min(v, yTop)); return !brk || u <= brk ? H - m.b - u / (brk || yTop) * h1 : H - m.b - h1 - gapH - (u - brk) / (yTop - brk) * h2; };
  const yBrk = brk ? H - m.b - h1 - gapH / 2 : null;
  const ticks = brk ? d3.ticks(0, brk, 4).filter((t) => t <= brk) : d3.ticks(0, yTop, 5);
  if (brk) d3.ticks(brk * 1.25, yTop, 2).filter((t) => t > brk * 1.2 && t <= yTop).forEach((t) => ticks.push(t));
  ticks.forEach((t) => {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--cds-chart-grid)');
    svg.append('text').attr('x', m.l - 8).attr('y', y(t) + 4).attr('text-anchor', 'end').style('fill', 'var(--cds-text-secondary)').style('font-size', '10px').style('font-variant-numeric', 'tabular-nums').text(d3.format(',')(t));
  });
  // the break mark: a short gap with two slanted strokes, across a bar or on the axis
  const breakMark = (xl, xr, cover) => {
    if (!brk) return;
    const g2 = svg.append('g').style('pointer-events', 'none');
    if (cover) g2.append('polygon').attr('points', `${xl},${yBrk + 1} ${xr},${yBrk - 5} ${xr},${yBrk - 1} ${xl},${yBrk + 5}`).style('fill', 'var(--color-bg)');
    [-3, 3].forEach((dy) => g2.append('line').attr('x1', xl).attr('x2', xr).attr('y1', yBrk + dy + 2).attr('y2', yBrk + dy - 2).style('stroke', 'var(--color-fg-muted)').style('stroke-width', 1.2));
  };
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickFormat((v) => (tight ? v : yfTf('{y}年', { y: v }))))
    .call((g) => g.select('.domain').style('stroke', 'var(--cds-chart-axis)')).selectAll('text').attr('dy', '1.1em');
  const tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
  const today = new Date().getUTCFullYear();
  rows.forEach((r, ri) => {
    let acc = 0;
    const g = svg.append('g').attr('class','yf-hoverrow');
    g.append('rect').attr('class','yf-guide').attr('x',x(r.year)-3).attr('width',x.bandwidth()+6)
      .attr('y',m.t).attr('height',H-m.b-m.t).attr('rx',5);
    const q = rng[ri];
    yfFCSrc.forEach((s) => {
      const v = r[s.k] || 0;
      if (v > 0) g.append('rect').attr('x', x(r.year)).attr('width', x.bandwidth()).attr('y', y(acc + v)).attr('height', y(acc) - y(acc + v))
        .style('fill', yfFCCol(s.k)).style('opacity', Number(r.year) > today ? 0.75 : 1);
      acc += v;
    });
    // range line: 悲観 (bottom cap) to 楽観 (top cap), through the middle of the bar
    const cx = x(r.year) + x.bandwidth() / 2, cw = Math.min(14, x.bandwidth() / 3);
    const tot = r.total + (r.cn || 0), hasR = q.hi > q.lo;
    const halo = (t) => t.style('paint-order', 'stroke').style('stroke', 'var(--color-bg)').style('stroke-width', 3).style('stroke-linejoin', 'round');
    const fmt = (v) => window.yfTon(v) + 't';
    // 中国産の迂回輸入分: on top of the non-China stack, hatched, with its own figure inside. Where the range line runs
    // through it, the figure moves to the left of the line (on two lines when one does not fit)
    if (r.cn > 0) {
      const yt = y(acc + r.cn), yb = y(acc);
      g.append('rect').attr('x', x(r.year)).attr('width', x.bandwidth()).attr('y', yt).attr('height', yb - yt)
        .style('fill', 'url(#yf-fc-cnhatch)').style('stroke', 'var(--color-bad)').style('stroke-width', 1).style('opacity', Number(r.year) > today ? 0.75 : 1);
      const crossed = hasR && y(q.hi) < yb - 2 && y(q.lo) > yt + 2;
      const t1 = yfT('中国産'), t2 = window.yfTon(r.cn) + 't';
      const lt = (tx, ty, a, txt) => halo(g.append('text').attr('x', tx).attr('y', ty).attr('text-anchor', a).style('font-size', '10px').style('fill', 'var(--color-fg)').style('font-variant-numeric', 'tabular-nums').text(txt));
      const room = x.bandwidth() / 2 - cw / 2 - 4;
      if (tight) { if (!crossed && yb - yt >= 26) { lt(cx, (yt + yb) / 2 - 2, 'middle', t1); lt(cx, (yt + yb) / 2 + 10, 'middle', t2); } }
      else if (!crossed) { if (yb - yt >= 14) lt(cx, (yt + yb) / 2 + 4, 'middle', t1 + ' ' + t2); }
      else if (room >= 56 && yb - yt >= 14) lt(cx - cw / 2 - 3, (yt + yb) / 2 + 4, 'end', t1 + ' ' + t2);
      else if (room >= 28 && yb - yt >= 26) { lt(cx - cw / 2 - 3, (yt + yb) / 2 - 2, 'end', t1); lt(cx - cw / 2 - 3, (yt + yb) / 2 + 10, 'end', t2); }
    }
    g.append('rect').attr('x', x(r.year)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'transparent');
    if (hasR) {
      g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', y(q.lo)).attr('y2', y(q.hi)).style('stroke', 'var(--color-fg)').style('stroke-width', 1.5);
      [q.lo, q.hi].forEach((v) => g.append('line').attr('x1', cx - cw / 2).attr('x2', cx + cw / 2).attr('y1', y(v)).attr('y2', y(v)).style('stroke', 'var(--color-fg)').style('stroke-width', 1.5));
      g.append('circle').attr('cx', cx).attr('cy', y(tot)).attr('r', 3).style('fill', 'var(--color-fg)').style('stroke', 'var(--color-bg)').style('stroke-width', 1);
    }
    if (brk && tot > brk) breakMark(x(r.year) - 3, x(r.year) + x.bandwidth() + 3, true);
    else if (brk && q.hi > brk) breakMark(cx - cw / 2 - 3, cx + cw / 2 + 3, true);
    // numbers, kept off the range line: the chosen scenario above both the bar and the top cap, 楽観 above it,
    // 悲観 just below the bottom cap (the line ends at the cap)
    const topY = Math.min(y(tot), hasR ? y(q.hi) - 2 : y(tot));
    const midY = topY - 6;
    halo(g.append('text').attr('x', cx).attr('y', midY).attr('text-anchor', 'middle').style('fill', 'var(--color-fg)')
      .style('font-size', tight ? '9px' : 'var(--cds-font-size-caption)').style('font-weight', 'var(--cds-font-weight-medium)').style('font-variant-numeric', 'tabular-nums').text(tight ? window.yfTon(tot) : fmt(tot))); // Y: the whole bar, 中国産迂回輸入分 included
    if (hasR && !tight) {
      if (q.hi !== tot) {
        let hy = midY - 14;
        if (brk && Math.abs(hy - 4 - yBrk) < 10) hy = yBrk - 8;
        halo(g.append('text').attr('x', cx).attr('y', hy).attr('text-anchor', 'middle').style('fill', 'var(--color-fg-muted)').style('font-size', '10px')
          .style('font-variant-numeric', 'tabular-nums').text(yfT('楽観 ') + fmt(q.hi)));
      }
      if (q.lo !== tot) {
        let ly = y(q.lo) + 12;
        if (brk && Math.abs(ly - 4 - yBrk) < 10) ly = yBrk + 17;
        if (ly < H - m.b - 2) {
          const others = g.selectAll('text').nodes().map((n) => n.getBBox());
          const pl = halo(g.append('text').attr('x', cx).attr('y', ly).attr('text-anchor', 'middle').style('fill', 'var(--color-fg-muted)').style('font-size', '10px')
            .style('font-variant-numeric', 'tabular-nums').text(yfT('悲観 ') + fmt(q.lo)));
          // it runs into the 中国産 figure (Y, wide screens): slide it to the right of the line's end
          const over = () => { const b = pl.node().getBBox(); return others.some((o) => o.x < b.x + b.width && b.x < o.x + o.width && o.y < b.y + b.height && b.y < o.y + o.height); };
          if (over()) pl.attr('x', cx + 2).attr('text-anchor', 'start');
          if (over()) pl.attr('y', ly + 12);
        }
      }
    }
    g.on('pointermove', (ev) => {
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
    }).on('pointerleave', () => tip.style('display', 'none'));
  });
  if (demand) {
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
  }
  breakMark(m.l - 7, m.l + 7, true);
  if (demand) {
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
  }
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
  const range = (r) => yfFCRange(window.yfFC.el, r.year) || { lo: r.total + (r.cn || 0), hi: r.total + (r.cn || 0) };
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
    { label: yfT('悲観〜楽観'), v: (r) => { const q = range(r); return f(q.lo) + '〜' + f(q.hi); } },
    // 脱中国化の達成見込み judges the element by this line
    { label: yfT('需要比'), v: (r) => (demand ? window.yfPct(all(r) / demand) : '—'), ok: (r) => window.yfMet(all(r), demand) },
  ];
  lines.forEach((ln) => {
    const tr = tb.insertRow();
    const th = tr.insertCell(); th.textContent = ln.label;
    // the same swatch colours as the chart above
    if (ln.k) { const sw = document.createElement('i'); sw.style.cssText = 'display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px;background:' + (ln.k === 'cn' ? 'repeating-linear-gradient(45deg, var(--color-bad) 0 2px, transparent 2px 4px)' : yfFCCol(ln.k)); th.prepend(sw); }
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
  if (typeof yfADShow === 'function') yfADShow();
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
  if (typeof yfADShow === 'function') yfADShow();
}));
window.yfFCSpecSync();
document.querySelectorAll('#fc-demand').forEach((inp) => inp.addEventListener('input', () => {
  const v = inp.value.trim();
  window.yfFC.demand[window.yfFC.el] = v === '' ? null : Math.max(0, Number(v));
  if (v === '') delete window.yfFC.demand[window.yfFC.el];
  ['fc-chart', 'fc-table-head', 'fc-table', 'fc-tornado'].forEach((n) => dash.draw(n));
}));
dash.onData(() => {
  if (window.yfFC.inputInit) return;
  const f = dash.data('demand_jp');
  if (f.status !== 'ok') return;
  window.yfFC.inputInit = true;
  document.querySelectorAll('#fc-demand').forEach((inp) => { const v = yfFCDemand(); inp.value = v == null ? '' : String(v); });
});

// ---- demand coverage by element (stacked % of Japan demand) ----
// Gd is left out: no figure for Japan's demand could be found
const yfShEls = [['Y', yfT('Y（イットリウム）')], ['Dy', yfT('Dy（ジスプロシウム）')], ['Tb', yfT('Tb（テルビウム）')], ['Sm', yfT('Sm（サマリウム）')], ['NdPr', yfT('NdPr（ネオジム・プラセオジム）')]];
window.yfShDem = window.yfShDem || {};
const yfShDemand = (el) => {
  if (Object.prototype.hasOwnProperty.call(window.yfShDem, el)) return window.yfShDem[el];
  const d = dash.data('demand_jp');
  if (d.status === 'ok') { const r = d.data.find((x) => x.element === el); if (r) return Number(r.demand); }
  return null;
};
dash.draw('fc-share', (el) => {
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) {
    if (d.status !== 'loading') { el.classList.remove('dash-skeleton'); el.textContent = d.status === 'error' ? yfT('予測データを読み込めませんでした。') : '—'; }
    return;
  }
  el.classList.remove('dash-skeleton');
  const years = window.yfFCYears.map(String);
  const W = el.clientWidth || 800, narrow = W < 560;
  let lab = narrow ? 0 : 170; const yl = 40, m = { t: 18, r: 24, b: 30 };
  const barH = narrow ? 12 : 15, gap = 5, lblH = 15, rowH = lblH + barH + gap, groupGap = 22;
  const groups = yfShEls.map(([e, name]) => {
    const dem = yfShDemand(e);
    const rows = years.map((y) => d.data.find((r) => r.element === e && r.scenario === yfFCSc && r.year === y) || { year: y, lynas: 0, mp: 0, caremag: 0, other: 0, total: 0 });
    const rng = years.map((y) => yfFCRange(e, y));
    return { e, name, dem, rows, rng };
  });
  let maxPct = 1.2;
  groups.forEach((g) => { if (g.dem) g.rows.forEach((r, i) => { maxPct = Math.max(maxPct, (r.total + (r.cn || 0)) / g.dem, (g.rng[i] ? g.rng[i].hi : 0) / g.dem); }); });
  const anyCN = groups.some((g) => g.rows.some((r) => r.cn > 0));
  el.replaceChildren();
  const svg = d3.select(el).append('svg')
    .attr('role', 'img').attr('aria-label', yfTf('元素ごとの日本の年間需要に対する非中国供給の割合（{y0}〜{y1}年、基本シナリオの供給源別の積み上げと悲観〜楽観の幅）', { y0: window.yfFCYears[0], y1: window.yfFCYears[window.yfFCYears.length - 1] }));
  // its own hatch pattern: the one in the per-element chart sits in a hidden panel while 全体 is shown
  svg.append('defs').append('pattern').attr('id', 'yf-sh-cnhatch').attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .call((pt) => { pt.append('rect').attr('width', 6).attr('height', 6).style('fill', yfFCCNCol).style('opacity', 0.35); pt.append('line').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 6).style('stroke', 'var(--color-bad)').style('stroke-width', 2); });
  m.t = yfFCLegend(svg, W, 4, anyCN && 'url(#yf-sh-cnhatch)', (k) => groups.some((g) => g.rows.some((r) => r[k] > 0))) + (narrow ? 40 : 22); // narrow: room for 「需要100%」 above the first name line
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
  if (!narrow) lab = Math.max(170, 6 + 12 + Math.max(...groups.map((g) => Math.max(measure(g.name, true), measure(g.demTxt)))) + 8);
  let y = m.t; const pos = [];
  groups.forEach((g) => { pos.push(y); y += g.headH + years.length * rowH + groupGap; });
  const H = y + m.b - groupGap + 6;
  svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  // broken axis: 0–150% at full scale; beyond that a compressed segment after a break mark, so 400% or 1000% does not squash the rest
  const x0 = lab + yl, plotW = W - m.r - x0;
  const brk = maxPct * 1.05 > 2 ? 1.5 : null;
  const xMax = brk ? Math.ceil(maxPct * 1.05) : Math.max(1.2, maxPct * 1.05);
  const gapW = 12, w1 = brk ? plotW * 0.76 : plotW, w2 = brk ? plotW - w1 - gapW : 0;
  const x = (v) => { const u = Math.max(0, Math.min(v, xMax)); return !brk || u <= brk ? x0 + u / (brk || xMax) * w1 : x0 + w1 + gapW + (u - brk) / (xMax - brk) * w2; };
  const xBrk = brk ? x0 + w1 + gapW / 2 : null;
  // the break mark: a short gap with two slanted strokes, over a bar or on the axis
  const breakMark = (yTop, yBot, cover) => {
    if (!brk) return;
    const g2 = svg.append('g').style('pointer-events', 'none');
    if (cover) g2.append('polygon').attr('points', `${xBrk - 5},${yBot} ${xBrk - 1},${yTop} ${xBrk + 5},${yTop} ${xBrk + 1},${yBot}`).style('fill', 'var(--color-bg)');
    [-3, 3].forEach((dx) => g2.append('line').attr('x1', xBrk + dx - 2).attr('x2', xBrk + dx + 2).attr('y1', yBot).attr('y2', yTop).style('stroke', 'var(--color-fg-muted)').style('stroke-width', 1.2));
  };
  const tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
  const fmtP = window.yfPct;
  // grid + 100% line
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
  const srcs = yfFCSrcOn();
  groups.forEach((g, gi) => {
    const gy = pos[gi];
    const gH = g.headH + years.length * rowH - gap;
    svg.append('rect').attr('x', 0).attr('y', gy - 6).attr('width', W).attr('height', gH + 12)
      .attr('rx',8).attr('fill',window.yfElColor(g.e)).attr('opacity',0.045);
    if (!narrow) svg.append('rect').attr('x',0).attr('y',gy-6).attr('width',3).attr('height',gH+12).attr('fill',window.yfElColor(g.e));
    const lx = narrow ? 4 : 6, ly = narrow ? gy + 11 : gy + gH / 2;
    // element name with a dot in the element's theme colour; the demand line below / beside it starts at the same x as the dot
    svg.append('circle').attr('cx', lx + 4).attr('cy', (narrow ? ly : ly - 3) - 4).attr('r', 4).style('fill', window.yfElColor(g.e));
    svg.append('text').attr('x', lx + 12).attr('y', narrow ? ly : ly - 3).style('fill', 'var(--color-fg)').style('font-size', 'var(--cds-font-size-caption)').style('font-weight', 'var(--cds-font-weight-medium)').text(g.name);
    svg.append('text').attr('x', narrow ? (g.two ? lx : g.dx) : lx).attr('y', narrow ? (g.two ? ly + 14 : ly) : ly + 13).style('fill', 'var(--cds-text-secondary)').style('font-size', 'var(--cds-font-size-caption)')
      .text(g.demTxt);
    g.rows.forEach((r, i) => {
      const by = gy + g.headH + i * rowH + lblH;
      svg.append('text').attr('x', x0 - 6).attr('y', by + barH - 1).attr('text-anchor', 'end').style('fill', 'var(--cds-text-secondary)').style('font-size', '11px').style('font-weight',600).text(r.year);
      if (!g.dem) return;
      let acc = 0;
      const bar = svg.append('g').attr('class','yf-hoverrow');
      bar.append('rect').attr('class','yf-guide').attr('x',x0-37).attr('y',by-lblH)
        .attr('width',plotW+37).attr('height',barH+lblH+2).attr('rx',4);
      bar.append('rect').attr('x',x0).attr('y',by).attr('height',barH)
        .attr('width',x(1)-x0).attr('fill','var(--color-border-strong)').attr('opacity',.24);
      srcs.forEach((s) => {
        const v = r[s.k] || 0; if (!v) return;
        const a = acc / g.dem, b = (acc + v) / g.dem;
        bar.append('rect').attr('x', x(a)).attr('y', by).attr('height', barH).attr('width', Math.max(0, x(b) - x(a))).style('fill', yfFCCol(s.k));
        acc += v;
      });
      // 中国産の迂回輸入分 (Y): hatched, after the non-China stack
      const cn = r.cn || 0, pctAll = (r.total + cn) / g.dem;
      if (cn > 0) bar.append('rect').attr('x', x(acc / g.dem)).attr('y', by).attr('height', barH).attr('width', Math.max(0, x(pctAll) - x(acc / g.dem)))
        .style('fill', 'url(#yf-sh-cnhatch)').style('stroke', 'var(--color-bad)').style('stroke-width', 0.8);
      const pct = r.total / g.dem;
      // range line: 悲観 to 楽観 (caps), drawn across the bar of the chosen scenario
      const q = g.rng[i] || { lo: r.total, hi: r.total }, lo = q.lo / g.dem, hi = q.hi / g.dem, cy = by + barH / 2;
      if (hi > lo) {
        svg.append('line').attr('x1', x(lo)).attr('x2', x(hi)).attr('y1', cy).attr('y2', cy).style('stroke', 'var(--color-fg)').style('stroke-width', 1.3);
        [lo, hi].forEach((v) => { if (v <= xMax) svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', by - 1).attr('y2', by + barH + 1).style('stroke', 'var(--color-fg)').style('stroke-width', 1.3); });
      }
      if (pctAll > 0) svg.append('circle').attr('cx',x(pctAll)).attr('cy',cy).attr('r',3.5)
        .attr('fill','var(--color-fg)').attr('stroke','var(--color-bg)').attr('stroke-width',1.4).attr('pointer-events','none');
      if (brk && Math.max(pctAll, hi) > brk) breakMark(by - 1, by + barH + 1, pctAll > brk);
      // numbers above the bar: 悲観 at the left cap, the chosen scenario at the bar end, 楽観 at the right cap.
      // Y: the 中国産迂回輸入分 is one more stacked source, so the main figure and the caps include it (what 脱中国化の達成見込み judges)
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
          .style('fill', o.main ? (window.yfMet(r.total + cn, g.dem) ? 'var(--color-ok)' : 'var(--color-fg)') : 'var(--color-fg-muted)').text(o.t);
        const w = t.node().getComputedTextLength ? t.node().getComputedTextLength() || o.t.length * 5.5 : o.t.length * 5.5;
        let lx = Math.max(x(o.v) - w / 2, prevR + 4);
        placed.push({ t, lx, w }); prevR = lx + w;
      });
      // values near the right edge: pack the labels leftwards from the edge so they never overlap
      let lim = W - 2;
      for (let k = placed.length - 1; k >= 0; k--) { const o = placed[k]; o.lx = Math.min(o.lx, lim - o.w); lim = o.lx - 4; }
      placed.forEach((o) => o.t.attr('x', o.lx));
      bar.append('rect').attr('x', x0).attr('y', by - lblH).attr('width', W - m.r - x0).attr('height', barH + lblH + 2).style('fill', 'transparent')
        .on('pointermove', (ev) => {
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
        }).on('pointerleave', () => tip.style('display', 'none'));
    });
  });
  breakMark(H - m.b - 2, H - m.b + 8, true);
  // the 100% line; on narrow screens it stops short of each header line so it does not cross the names and demand
  const cuts = narrow ? groups.map((g, gi) => [pos[gi] - 4, pos[gi] + g.headH - 2]) : [];
  let segTop = m.t - 8;
  cuts.concat([[H - m.b + 4, H - m.b + 4]]).forEach(([a, b]) => {
    if (a > segTop) svg.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', segTop).attr('y2', a).style('stroke', 'var(--color-bad)').style('stroke-dasharray', '5 3').style('stroke-width', 1.5);
    segTop = Math.max(segTop, b);
  });
  svg.append('text').attr('x', x(1) + 4).attr('y', narrow ? m.t - 14 : m.t - 1).style('fill', 'var(--color-bad)').style('font-size', '10px').text(yfT('需要100%'));
});
document.querySelectorAll('#fc-share-dem [data-dem]').forEach((inp) => inp.addEventListener('input', () => {
  const v = inp.value.trim();
  if (v === '') delete window.yfShDem[inp.dataset.dem]; else window.yfShDem[inp.dataset.dem] = Math.max(0, Number(v)) || null;
  ['fc-cover', 'fc-share', 'fc-share-table', 'fc-tornado'].forEach((n) => dash.draw(n));
}));
dash.onData(() => {
  if (window.yfShInit) return;
  const d = dash.data('demand_jp');
  if (d.status !== 'ok') return;
  window.yfShInit = true;
  document.querySelectorAll('#fc-share-dem [data-dem]').forEach((inp) => { const v = yfShDemand(inp.dataset.dem); inp.value = v == null ? '' : String(v); });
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
  yfShEls.forEach(([e, name]) => {
    const dem = yfShDemand(e), tr = tb.append('tr');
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
const yfShYears = window.yfFCYears.map(String);
const yfShRows = (e) => {
  const d = dash.data('forecast');
  if (d.status !== 'ok' || !Array.isArray(d.data)) return null;
  return yfShYears.map((y) => d.data.find((r) => r.element === e && r.scenario === yfFCSc && r.year === y) || { year: y, total: 0 });
};
dash.draw('fc-share-table', (tb) => {
  tb.replaceChildren();
  if (!yfShRows('Y')) { const td = tb.insertRow().insertCell(); td.colSpan = window.yfFCYears.length + 2; td.textContent = '—'; return; }
  yfShEls.forEach(([e, name]) => {
    const dem = yfShDemand(e), rows = yfShRows(e);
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
dash.draw('fc-tornado', (el) => {
  el.classList.remove('dash-skeleton');
  el.replaceChildren();
  const single = window.yfFC.el !== 'all';
  const els = single ? [window.yfFC.el] : yfShEls.map(([e]) => e);
  const yrs = window.yfFCYears, yN = yrs[yrs.length - 1];
  const fmtP = window.yfPct, fmtT = d3.format(',');
  els.forEach((e) => {
    const S = yfTNSeries(e);
    if (!S) { el.textContent = yfT('前提データを読み込めませんでした。'); return; }
    const dem = single ? yfFCDemand() : yfShDemand(e);
    const name = (yfShEls.find(([k]) => k === e) || [e, e])[1];
    const unit = (t) => (dem ? t / dem : t);
    const lab = (t) => (dem ? fmtP(t / dem) : window.yfTon(t) + 't');
    const last = yrs.length - 1;
    // block header: ● element, demand and the 基本 result of the last year
    const box = document.createElement('div'); box.className = 'yf-tn-block'; box.dataset.el = e;
    const h = document.createElement('h3'); h.className = 'yf-tn-h';
    const dot = document.createElement('i'); dot.className = 'yf-eldot';
    h.append(dot, ' ' + name);
    const sub = document.createElement('span'); sub.className = 'yf-muted';
    sub.textContent = (dem ? yfTf('需要 {n} t/年', { n: fmtT(dem) }) + ' ／ ' : yfT('需要データなし') + ' ／ ') + yfTf('{y}年の基本 {p}（{t} t）', { y: yN, p: lab(S[0].base[last]), t: window.yfTon(S[0].base[last]) });
    h.append(' ', sub);
    box.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'yf-tn-grid';
    box.appendChild(grid);
    el.appendChild(box);
    // one y scale for the element, so the charts can be compared
    const maxV = Math.max(...S.flatMap((r) => r.pes.concat(r.opt, r.base).map(unit)), dem ? 1.05 : 0) * 1.06 || 1;
    S.forEach((r) => {
      const card = document.createElement('div'); card.className = 'yf-tn-card' + (r.ref ? ' ref' : '');
      const t = document.createElement('p'); t.className = 'yf-tn-t'; t.textContent = r.ref ? r.label : r.src + '｜' + r.label;
      const v = document.createElement('p'); v.className = 'yf-tn-v';
      v.textContent = yfTf('{y}年：悲観 {a}・基本 {b}・楽観 {c}', { y: yN, a: lab(r.pes[last]), b: lab(r.base[last]), c: lab(r.opt[last]) });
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
      const line = d3.line().x((d, i) => x(yrs[i])).y((d) => y(unit(d)));
      const series = [['pes', r.pes, 'var(--color-bad)', yfT('悲観に変えたとき')], ['opt', r.opt, 'var(--color-ok)', yfT('楽観に変えたとき')], ['base', r.base, 'var(--color-fg)', yfT('基本')]];
      series.forEach(([k, d, c, nm]) => {
        svg.append('path').datum(d).attr('d', line).style('fill', 'none').style('stroke', c).style('stroke-width', k === 'base' ? 1.6 : 2).style('stroke-dasharray', k === 'base' ? '3 2' : null);
        d.forEach((vv, i) => svg.append('circle').attr('cx', x(yrs[i])).attr('cy', y(unit(vv))).attr('r', k === 'base' ? 1.8 : 2.4).style('fill', c)
          .append('title').text(yfTf('{y}年 {nm}：{p}（{t} t）', { y: yrs[i], nm, p: lab(vv), t: window.yfTon(vv) })));
      });
    });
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
const yfADApply = () => { dash.recalc(); yfADMark(); if (typeof yfADShow === 'function') yfADShow(); };
// how many values differ from the data
const yfADCount = () => Object.values(window.yfFCAdj).reduce((n, o) => n + (o.capacity != null ? 1 : 0) + yfADScs.reduce((m, sc) => m + Object.keys(o[sc] || {}).length, 0), 0);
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
const yfADBuild = () => {
  const box = document.getElementById('fc-adj-body');
  const d = dash.data('forecast_assumptions');
  if (!box || box.dataset.built || d.status !== 'ok') return;
  box.dataset.built = '1';
  const els = yfShEls.filter(([e]) => d.data.some((a) => a.element === e));
  els.forEach(([e, name]) => {
    const wrap = document.createElement('div'); wrap.className = 'yf-adj-el'; wrap.dataset.adjEl = e;
    const h = document.createElement('div'); h.className = 'yf-adj-h'; h.dataset.el = e;
    const dot = document.createElement('i'); dot.className = 'yf-eldot';
    const nm = document.createElement('span'); nm.textContent = name;
    const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'yf-linkbtn yf-adj-elreset'; rb.textContent = yfT('この元素を元に戻す'); rb.disabled = true;
    rb.addEventListener('click', () => { wrap.querySelectorAll('input[data-adj]').forEach((inp) => { inp.value = inp.dataset.base; delete window.yfFCAdj[inp.dataset.key]; }); yfADApply(); });
    h.append(dot, nm, rb);
    const tw = document.createElement('div'); tw.className = 'yf-tablewrap';
    const tbl = document.createElement('table'); tbl.className = 'yf-table yf-adj-t'; tbl.dataset.el = e;
    const hr = tbl.createTHead().insertRow();
    [yfT('供給源'), yfT('能力（t/年）'), yfT('シナリオ')].concat(yfADFields.map((f) => f.short ? f.short : f.label)).forEach((t, i) => { const th = document.createElement('th'); th.textContent = t; if (i > 3) th.title = yfTf('{y}年の稼働率（%）', { y: t }); hr.appendChild(th); });
    const sub = tbl.tHead.insertRow(); sub.className = 'sub';
    ['', yfT('3シナリオ共通'), '', ''].concat(yfADYears.map((y, i) => (i === 0 ? yfT('← 各年の稼働率（%）') : ''))).forEach((t) => { const th = document.createElement('th'); th.textContent = t; sub.appendChild(th); });
    [...new Set(d.data.filter((a) => a.element === e).map((a) => a.source))].forEach((src) => {
      const get = (sc) => d.data.find((a) => a.element === e && a.source === src && a.scenario === sc);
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
    });
    tw.appendChild(tbl);
    wrap.append(h, tw);
    box.appendChild(wrap);
  });
  yfADMark();
  yfADShow();
};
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
    const items = Object.keys(window.yfFCAdj).map((k) => { const [e, src] = k.split('|'), o = window.yfFCAdj[k]; const n = (o.capacity != null ? 1 : 0) + yfADScs.reduce((m, sc) => m + Object.keys(o[sc] || {}).length, 0); return e + '｜' + yfT(src.replace('（日本向け）', '')) + '：' + yfTf('{n}項目', { n }); });
    list.textContent = items.length ? yfT('調整中：') + items.join(yfT('、')) : '';
    list.hidden = !items.length;
  }
};
document.getElementById('fc-adj-reset')?.addEventListener('click', () => {
  window.yfFCAdj = {};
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
