// ---- interactive timeline: drawing, details, list and controls (lanes and positions: timeline-layout.js) ----
// click an event to show it; click an empty part of the chart to clear the selection (key = null)
window.yfTLPick = (key) => {
  const s = window.yfTL;
  s.sel = key;
  ['tl-chart', 'tl-detail', 'tl-list'].forEach((n) => dash.draw(n));
  if (s.sel) window.yfScrollTo('tl-detail');
};
// same colours as the world map: Lynas = blue, JOGMEC・商社（海外） = orange, 日本国内 = green, その他海外 = pink-purple
const yfTLColor = (it) => (it.track === 'lynas' ? window.yfGrpColor('Lynas') : it.track === 'jp' ? window.yfGrpColor(it.r.group) : (it.r.kind === '中国規制' ? 'var(--color-bad)' : dash.colors[3] || 'var(--color-fg-muted)'));
// colour keys in the legend (same colours as the markers)
[() => dash.colors[0], () => dash.colors[1], () => dash.colors[2], () => dash.colors[3] || 'var(--color-fg-muted)', () => 'var(--color-bad)', () => dash.colors[5]]
  .forEach((c, i) => dash.draw('tk' + i, (el) => { el.style.background = c(); el.style.borderColor = c(); }));
const yfTLStatus = (it) => (it.track === 'policy' ? 'done' : it.r.status);

// ---- parts of tl-chart, in the order they are drawn; c = the chart being drawn (see timeline-layout.js) ----
const yfTLNoData = (m, status) => {
  m.svg.selectAll('*').remove();
  m.svg.attr('height', 40).append('text').attr('x', 8).attr('y', 24).style('fill', 'var(--color-fg-muted)').text(status === 'error' ? yfT('タイムラインのデータを読み込めませんでした。') : '—');
};
// the x scale with the zoom kept in m.t; another period or width starts without zoom
const yfTLScaleX = (m, range, W, labelW) => {
  if (m.lastRange !== range || m.lastW !== W) { m.t = d3.zoomIdentity; m.lastRange = range; m.lastW = W; }
  return m.t.rescaleX(d3.scaleUtc().domain(yfTLRanges[range].map(window.yfParseDate)).range([labelW + 8, W - 12]));
};
// the lane under the pointer is tinted
const yfTLDrawGuide = ({ svg, W, rows }) => {
  const guide = svg.append('rect').attr('width',W).attr('fill','var(--color-accent-soft)').attr('pointer-events','none').attr('visibility','hidden');
  svg.on('pointermove.lane', event => {
    const py = d3.pointer(event, svg.node())[1];
    const row = rows.find(r => r.type === 'lane' && py >= r.y && py < r.y + r.h);
    guide.attr('visibility',row ? 'visible':'hidden');
    if (row) guide.attr('y',row.y).attr('height',row.h);
  }).on('pointerleave.lane',()=>guide.attr('visibility','hidden'));
};
const yfTLDrawSection = ({ svg, W }, r) => {
  const { secH } = yfTLPx;
  svg.append('rect').attr('x',0).attr('y',r.y+2).attr('width',W).attr('height',secH-3).attr('rx',4).attr('fill','var(--color-accent-soft)');
  svg.append('rect').attr('x',0).attr('y',r.y+5).attr('width',3).attr('height',secH-9).attr('fill','var(--color-accent)');
  svg.append('text').attr('class', 'sec-label').attr('x', 9).attr('y', r.y + 21).text(r.label);
  svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', r.y + 2).attr('y2', r.y + 2).style('stroke', 'var(--color-border-line)');
};
const yfTLLaneElement = (ln) => (ln.id.startsWith('e:') ? ln.id.slice(2) : null);
const yfTLIsFocus = (c, ln) => c.s.focusProject && ln.id === 'j:' + c.s.focusProject;
// a lane name t too long for the room, on two lines: the first breaks before a bracket or at a space where it can, otherwise at any
// character; the second is cut with 「…」 when the name is still longer
const yfTLTwoLines = (t, full, lx, cy, room, len) => {
  let n = full.length;
  do { n--; t.text(full.slice(0, n)); } while (n > 1 && len() > room);
  // break before an opening bracket or after a space when one is near the end of the first line
  const br = Math.max(full.lastIndexOf('（', n), full.lastIndexOf('(', n), full.lastIndexOf(' ', n));
  if (br > 3) n = br;
  t.text(null);
  t.append('tspan').attr('x', lx).attr('y', cy - 2).text(full.slice(0, n).trim());
  const t2 = t.append('tspan').attr('x', lx).attr('y', cy + 10).text(full.slice(n).trim());
  let rest = full.slice(n).trim();
  while (t2.node().getComputedTextLength() > room && rest.length > 1) { rest = rest.slice(0, -1); t2.text(rest + '…'); }
  if (rest !== full.slice(n).trim()) t.append('title').text(full);
};
// phone: the name only, in its group's colour (the group name itself is left out for room), on up to two lines
const yfTLLabelNarrow = (c, { ln, cy }) => {
  const { svg } = c, elLane = yfTLLaneElement(ln);
  if (elLane) svg.append('circle').attr('cx', 9).attr('cy', cy).attr('r', 3.5).style('fill', window.yfElColor(elLane));
  const lx = elLane ? 16 : ln.noFC ? 4 + yfTLPx.noFCPad : 4;
  const t = svg.append('text').attr('class', 'lane-label').attr('x', lx).style('font-size', '10.5px')
    .style('fill', ln.tag ? ln.tag[1] : 'var(--color-fg-muted)').text(ln.label);
  const room = c.labelW - lx - 2, len = () => (t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0);
  if (len() > room) yfTLTwoLines(t, ln.label, lx, cy, room, len);
  else t.attr('y', cy + 4);
  if (yfTLIsFocus(c, ln)) t.style('font-weight', 'var(--cds-font-weight-medium)');
};
// group tag (Lynas / JOGMEC・商社) first, in the group colour, then the project name
const yfTLLabelWide = (c, { ln, cy }) => {
  const { svg } = c, elLane = yfTLLaneElement(ln);
  if (elLane) svg.append('circle').attr('cx', 12).attr('cy', cy).attr('r', 4).style('fill', window.yfElColor(elLane));
  let lx = elLane ? 20 : ln.noFC ? 8 + yfTLPx.noFCPad : 8;
  if (ln.tag) {
    const tg = svg.append('text').attr('class', 'lane-label').attr('x', lx).attr('y', cy + 4)
      .style('fill', ln.tag[1]).style('font-weight', 'var(--cds-font-weight-medium)').text(ln.tag[0]);
    lx += (tg.node().getComputedTextLength ? tg.node().getComputedTextLength() : ln.tag[0].length * 7) + 6;
  }
  const t = svg.append('text').attr('class', 'lane-label').attr('x', lx).attr('y', cy + 4).text(ln.label);
  const node = t.node(), room = c.labelW - lx;
  if (node.getComputedTextLength && node.getComputedTextLength() > room) {
    let txt = ln.label; while (txt.length > 2 && node.getComputedTextLength() > room - 6) { txt = txt.slice(0, -1); t.text(txt + '…'); }
    t.append('title').text(ln.label);
  }
  if (yfTLIsFocus(c, ln)) t.style('font-weight', 'var(--cds-font-weight-medium)').style('fill', dash.colors[1]);
};
const yfTLDrawRows = (c) => c.rows.forEach((r, i) => {
  if (r.type === 'sec') { yfTLDrawSection(c, r); return; }
  c.svg.append('rect').attr('x', 0).attr('y', r.y).attr('width', c.W).attr('height', r.h).style('fill', i % 2 ? 'transparent' : 'var(--color-panel)').style('opacity', 0.6);
  (c.narrow ? yfTLLabelNarrow : yfTLLabelWide)(c, r);
});
// the bracket around the projects left out of the supply forecast (its note is the section name above them)
const yfTLDrawBracket = ({ svg, rows }) => {
  const nf = rows.filter((r) => r.type === 'lane' && r.ln.noFC);
  if (!nf.length) return;
  const z = nf[nf.length - 1], y1 = nf[0].y + 3, y2 = z.y + z.h - 3;
  svg.append('path').attr('class', 'nofc-bracket').attr('d', `M9,${y1}H3V${y2}H9`).style('fill', 'none').style('stroke', 'var(--color-fg-2)').style('stroke-width', 1.6);
};
// dates above and below, and the grid; returns the grid's layer for the today line
const yfTLDrawAxes = ({ svg, x, W, H, labelW }) => {
  const { top, bottom } = yfTLPx;
  const ticks = Math.max(3, Math.floor((W - labelW) / 90));
  const tks = x.ticks(ticks);
  const sub = tks.some((t, i) => i > 0 && t.getUTCFullYear() === tks[i - 1].getUTCFullYear());
  const fmt = (d) => (sub ? d3.utcFormat('%Y/%m')(d) : d3.utcFormat('%Y')(d));
  svg.append('g').attr('transform', `translate(0,${top - 6})`).call(d3.axisTop(x).ticks(ticks).tickFormat(fmt).tickSize(0)).call((g) => g.select('.domain').remove());
  const grid = svg.append('g').attr('clip-path', 'url(#yf-tl-clip)');
  tks.forEach((t) => grid.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', top).attr('y2', H - bottom).style('stroke', 'var(--cds-chart-grid)'));
  svg.append('g').attr('transform', `translate(0,${H - bottom + 4})`).call(d3.axisBottom(x).ticks(ticks).tickFormat(fmt).tickSize(0)).call((g) => g.select('.domain').remove());
  svg.append('line').attr('x1',labelW).attr('x2',labelW).attr('y1',top).attr('y2',H-bottom).attr('stroke','var(--color-border-strong)').attr('pointer-events','none');
  return grid;
};
// the tinted future and the line 「今日」
const yfTLDrawToday = ({ svg, x, W, H, labelW }, grid) => {
  const { top, bottom } = yfTLPx, now = x(new Date());
  const future = Math.min(W,Math.max(labelW+4,now));
  grid.append('rect').attr('x',future).attr('y',top).attr('width',W-future).attr('height',H-bottom-top)
    .attr('fill','var(--color-accent)').attr('opacity',.047).attr('pointer-events','none');
  if (now <= labelW || now >= W) return;
  grid.append('line').attr('x1', now).attr('x2', now).attr('y1', top - 2).attr('y2', H - bottom).style('stroke', 'var(--color-accent)').style('stroke-dasharray', '5 3').style('stroke-width', 1.5);
  const tt = grid.append('text').attr('class','yf-today').attr('x', now + 4).attr('y', top + 20).style('fill', 'var(--color-accent)').style('font-size', 'var(--cds-font-size-caption)').text(yfT('今日'));
  // 「今日」 moves to the left of its line when it would sit on a section name (narrow screens put those across the chart)
  const hits = () => { const b = tt.node().getBBox(); return svg.selectAll('.sec-label').nodes().some((n) => { const o = n.getBBox(); return b.x < o.x + o.width && o.x < b.x + b.width && b.y < o.y + o.height && o.y < b.y + b.height; }); };
  if (tt.node().getBBox && hits()) { tt.attr('x', now - 4).attr('text-anchor', 'end'); if (hits()) tt.attr('x', now + 4).attr('text-anchor', 'start').attr('y', top - 16); }
};
// the planned span of an event that has an end
const yfTLDrawBand = ({ x }, band, it, cy) => {
  if (!(it.e && it.e > it.d)) return;
  const col = yfTLColor(it), st = yfTLStatus(it);
  band.append('rect').attr('x', x(it.d)).attr('y', cy - 5).attr('width', Math.max(4, x(it.e) - x(it.d))).attr('height', 10).attr('rx', 3)
    .style('fill', col).style('opacity', st === 'done' ? 0.8 : 0.35).style('stroke', col).style('stroke-dasharray', (st === 'uncertain' || st === 'speculative') ? '3 2' : null);
};
const yfTLDrawMarker = (c, grp, it, cx, cy) => {
  const col = yfTLColor(it), st = yfTLStatus(it), isProd = yfTLIsProd(it);
  if (isProd) {
    // ◉ = production started, ◎ = planned / target production start
    grp.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 8.5).style('fill', 'var(--color-bg)').style('stroke', col).style('stroke-width', 2)
      .style('stroke-dasharray', (st === 'uncertain' || st === 'speculative') ? '2.5 2' : null);
    if (st === 'done') grp.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4.5).style('fill', col);
    else grp.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4).style('fill', 'none').style('stroke', col).style('stroke-width', 1.6)
      .style('stroke-dasharray', st === 'speculative' ? '2 1.6' : null);
  } else {
    // small ● = other events (contracts, investment, construction, trial runs)
    grp.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4).style('stroke', col).style('stroke-width', 1.6).style('fill', col);
  }
  if (c.s.sel === it.key) grp.append('circle').attr('cx', cx).attr('cy', cy).attr('r', isProd ? 13 : 9).style('pointer-events', 'none').style('fill', 'none').style('stroke', 'var(--color-fg)').style('stroke-width', 1.5);
};
const yfTLShowTip = ({ el, m }, it, cx, cy) => {
  const isProd = yfTLIsProd(it);
  m.tip.style('display', null).html('');
  m.tip.append('div').style('font-weight', 'var(--cds-font-weight-medium)').text(it.r.title);
  m.tip.append('div').text(it.r.date_label || it.r.date);
  if (isProd) m.tip.append('div').text((yfTLStatus(it) === 'done' ? '◉ ' : '◎ ') + (it.r.milestone_label || yfT('生産開始')));
  // place the note beside the marker (right, or left near the edge) so it never covers the circle
  const tw = m.tip.node().offsetWidth, th = m.tip.node().offsetHeight, rr = isProd ? 15 : 11;
  let tx = cx + rr + 6;
  if (tx + tw > el.clientWidth) tx = cx - rr - 6 - tw;
  m.tip.style('left', Math.max(0, tx) + 'px').style('top', Math.max(0, cy - th / 2) + 'px');
};
const yfTLDrawEvents = (c) => {
  // the bands (a planned span) go in a layer of their own behind every marker: drawn with their own event,
  // they covered the markers of the events that follow, which then could not be clicked
  const bands = c.svg.append('g').attr('clip-path', 'url(#yf-tl-clip)');
  const g = c.svg.append('g').attr('clip-path', 'url(#yf-tl-clip)');
  c.rows.filter((r) => r.type === 'lane').forEach((r) => {
    // other events first, production markers last, so a small dot never covers a ◉ / ◎
    r.ln.items.slice().sort((a, b) => yfTLIsProd(a) - yfTLIsProd(b)).forEach((it) => {
      const cx = c.x(it.d), cy = r.cy + r.lv.get(it.key);
      const grp = g.append('g').attr('class', 'ev').attr('tabindex', 0).attr('role', 'button').attr('aria-label', (it.r.date_label || '') + ' ' + it.r.title);
      const band = bands.append('g').attr('class', 'ev band');
      yfTLDrawBand(c, band, it, cy);
      yfTLDrawMarker(c, grp, it, cx, cy);
      const pick = () => window.yfTLPick(it.key);
      // a click or hover on the band means its own event, like on the marker
      [grp, band].forEach((n) => n.on('click', (ev) => { ev.stopPropagation(); pick(); })
        .on('pointermove', () => yfTLShowTip(c, it, cx, cy)).on('pointerleave', () => c.m.tip.style('display', 'none')));
      grp.on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } });
    });
  });
};
// a row of flags from fx: in each element's theme colour, filled tint + dot = started, dashed outline + ring = planned
const yfTLFlagRow = (c, g2, els, fx, fy, it) => {
  const done = it.r.status === 'done', sel = c.s.sel === it.key;
  els.forEach((e) => {
    const ec = window.yfElColor(e), w = yfTLFlagW(c, e);
    g2.append('rect').attr('x', fx).attr('y', fy).attr('width', w).attr('height', 13).attr('rx', 6.5)
      .style('fill', done ? `color-mix(in srgb, ${ec} 18%, var(--color-bg))` : 'var(--color-bg)').style('stroke', ec).style('stroke-width', sel ? 1.8 : 1)
      .style('stroke-dasharray', done ? null : '2 1.5');
    g2.append('circle').attr('cx', fx + 6).attr('cy', fy + 6.5).attr('r', done ? 2.8 : 2.2)
      .style('fill', done ? ec : 'none').style('stroke', done ? null : ec).style('stroke-width', done ? null : 1.2);
    g2.append('text').style('font-size', '10px').style('font-weight', 'var(--cds-font-weight-medium)').attr('x', fx + 11).attr('y', fy + 10).style('fill', 'var(--color-fg)').text(yfElSym(e));
    fx += w + 2;
  });
};
// always-on element flags for production-start events (filled = started, outlined dashed = planned)
const yfTLDrawFlags = (c) => {
  const pf = c.svg.append('g').attr('clip-path', 'url(#yf-tl-clip)').style('pointer-events', 'none');
  c.rows.filter((r) => r.side).forEach((r) => {
    r.ln.items.filter((i) => r.side.has(i.key)).forEach((it) => {
      const g2 = pf.append('g'), cy = r.cy + r.lv.get(it.key);
      r.side.get(it.key).forEach((l, j) => yfTLFlagRow(c, g2, l.els, l.fx, cy - 6.5 + j * yfTLPx.stepY, it));
    });
  });
  c.rows.filter((r) => r.flags).forEach((r) => {
    r.ln.items.filter((i) => r.flags.has(i.key)).forEach((it) => {
      const px = c.x(it.d), { fx, k, total } = r.flags.get(it.key), down = r.lv.get(it.key);
      const fy = r.cy - 25 - k * yfTLPx.flagRowH;
      const g2 = pf.append('g');
      // a marker on a lower level, or flags moved aside or up a row, get a leader line up to the flags
      if (Math.abs(fx - (px - total / 2)) > 1 || k > 0 || down > 0) g2.append('line').attr('x1', px).attr('x2', Math.min(Math.max(px, fx + 4), fx + total - 4)).attr('y1', r.cy + down - 9).attr('y2', fy + 13)
        .style('stroke', 'var(--color-fg-muted)').style('stroke-width', 1);
      yfTLFlagRow(c, g2, yfEls(it.r.elements), fx, fy, it);
    });
  });
};
// element flags on the selected event, in each element's theme colour (same look as the element flags elsewhere);
// a production start has its flags already, and 元素別 needs none
const yfTLDrawSelFlags = ({ s, svg, x, W, labelW, rows }) => {
  if (s.group === 'element') return;
  const isSel = (i) => i.key === s.sel, row = rows.find((r) => r.type === 'lane' && r.ln.items.some(isSel));
  if (!row) return;
  const it = row.ln.items.find(isSel), sx = x(it.d), sy = row.cy + row.lv.get(it.key);
  if (yfTLIsProd(it) || sx <= labelW || sx >= W) return;
  const els = yfEls(it.r.elements);
  const tags = els.length ? els.map((e) => ({ e, tg: yfElText(e) })) : [{ e: null, tg: yfT('元素の特定なし') }];
  const fg = svg.append('g').style('pointer-events', 'none');
  const parts = tags.map(({ e, tg }) => {
    const t = fg.append('text').style('font-size', '11px').style('font-weight', 'var(--cds-font-weight-medium)').style('fill', e ? 'var(--color-fg)' : 'var(--color-fg-muted)').text(tg);
    const len = t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0;
    return { t, e, w: (len || tg.length * 7) + (e ? 20 : 12) };
  });
  const total = parts.reduce((a, p) => a + p.w + 4, 0) - 4;
  const right = sx + 14 + total <= W - 4;
  let fx = right ? sx + 14 : Math.max(labelW + 4, sx - 14 - total);
  const fy = sy - 30 < 2 ? sy + 14 : sy - 30;
  const midY = fy + 7.5;
  fg.insert('line', ':first-child').attr('x1', sx).attr('x2', sx).attr('y1', sy + (fy < sy ? -9 : 9)).attr('y2', midY)
    .style('stroke', 'var(--color-fg)').style('stroke-width', 1.2);
  fg.insert('line', ':first-child').attr('x1', sx).attr('x2', right ? fx : fx + total).attr('y1', midY).attr('y2', midY)
    .style('stroke', 'var(--color-fg)').style('stroke-width', 1.2);
  parts.forEach((p) => {
    const ec = p.e ? window.yfElColor(p.e) : 'var(--color-border-strong)';
    fg.insert('rect', () => p.t.node()).attr('x', fx).attr('y', fy).attr('width', p.w).attr('height', 15).attr('rx', 7.5)
      .style('fill', p.e ? `color-mix(in srgb, ${ec} 18%, var(--color-bg))` : 'var(--color-bg)').style('stroke', ec).style('stroke-width', 1.2);
    if (p.e) fg.insert('circle', () => p.t.node()).attr('cx', fx + 7.5).attr('cy', fy + 7.5).attr('r', 3).style('fill', ec);
    p.t.attr('x', fx + (p.e ? 14 : 6)).attr('y', fy + 11.5);
    fx += p.w + 4;
  });
};
// zoom & pan on x (bound once; the svg element persists between draws)
const yfTLBindZoom = (m) => {
  const { svg } = m;
  m.zoom = d3.zoom().scaleExtent([0.5, 12]).on('zoom', (ev) => { m.t = ev.transform; dash.draw('tl-chart'); });
  svg.call(m.zoom);
  // a click on an empty part of the chart clears the selection (d3.zoom swallows the click that ends a drag)
  svg.on('click.clear', () => { if (window.yfTL.sel) window.yfTLPick(null); });
  svg.on('wheel.zoom', null).on('dblclick.zoom', null);
  window.yfTLZoomBy = (f) => { m.zoom.scaleBy(svg, f, [(m.labelW + m.W) / 2, m.H / 2]); };
  window.yfTLZoomReset = () => { m.t = d3.zoomIdentity; svg.property('__zoom', d3.zoomIdentity); dash.draw('tl-chart'); };
};

dash.draw('tl-chart', {
  mount: (el) => {
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', yfT('Lynasの工程・元素別の進捗と、日本の官民レアアース案件、政策・規制の出来事を並べた時系列図'));
    const tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
    return { svg, tip, zoom: null, t: d3.zoomIdentity, lastRange: null };
  },
  update: (el, m) => {
    const L = dash.data('lynas_events');
    if (L.status !== 'ok') {
      if (L.status !== 'loading') { el.classList.remove('dash-skeleton'); yfTLNoData(m, L.status); }
      return;
    }
    el.classList.remove('dash-skeleton');
    const s = window.yfTL, { svg } = m;
    const [ra, rb] = yfTLRanges[s.range].map(window.yfParseDate);
    const lanes = yfTLLanes(window.yfTLItems()).filter((ln) => ln.items.some((i) => (i.e || i.d) >= ra && i.d <= rb));
    const W = el.clientWidth || 800, narrow = W < 560;
    const labelW = yfTLLabelW(svg, lanes, W, narrow), x = yfTLScaleX(m, s.range, W, labelW);
    const c = { el, m, s, svg, W, narrow, labelW, laneH: narrow ? 30 : 34, x, flagLen: new Map() };
    Object.assign(c, yfTLRows(c, lanes));
    const { H } = c;
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    svg.selectAll('*').remove();
    svg.append('defs').append('clipPath').attr('id', 'yf-tl-clip').append('rect').attr('x', labelW + 4).attr('y', 0).attr('width', W - labelW - 8).attr('height', H);
    yfTLDrawGuide(c);
    yfTLDrawRows(c);
    yfTLDrawBracket(c);
    yfTLDrawToday(c, yfTLDrawAxes(c));
    yfTLDrawEvents(c);
    yfTLDrawFlags(c);
    yfTLDrawSelFlags(c);
    if (!m.zoom) yfTLBindZoom(m);
    m.W = W; m.H = H; m.labelW = labelW;
    if (m.t === d3.zoomIdentity) svg.property('__zoom', d3.zoomIdentity);
    m.zoom.extent([[labelW, 0], [W, H]]);
  },
});

// ---- the selected event ----
// title with one tag: a production start is marked as on the 状態 filter, any other event by whether it has happened
const yfTLDetailTitle = (f) => {
  const r = f.r, st = f.track === 'policy' ? null : r.status;
  const h = document.createElement('h3'); h.textContent = r.title;
  if (r.milestone === 'production') h.appendChild(window.yfKindTag(window.yfTLKind(r)));
  else if (st) { const b = document.createElement('span'); b.className = 'yf-st ' + st; b.textContent = yfT({ done: '実績', planned: '予定・目標', uncertain: '不確実・未確認' }[st] || st); h.appendChild(b); }
  return h;
};
const yfTLDetailMeta = (f) => {
  const r = f.r, parts = [r.date_label || r.date];
  if (f.track === 'lynas') parts.push(window.yfSiteLabel(r.site), yfT('工程：') + yfT(r.process));
  if (f.track === 'jp') parts.push(window.yfFlag(r.country) + ' ' + r.name, yfT('工程：') + (r.process ? yfT(r.process) : '—'));
  if (f.track === 'policy') parts.push(window.yfKindLabel(r.kind));
  const meta = document.createElement('p'); meta.className = 'meta'; meta.textContent = parts.join(' ／ ');
  return meta;
};
const yfTLDetailFlags = (r) => {
  const fl = document.createElement('div'); fl.className = 'yf-flags';
  const fll = document.createElement('span'); fll.className = 'lbl'; fll.textContent = yfT('関連する元素'); fl.appendChild(fll);
  const els = yfEls(r.elements);
  if (els.length) els.forEach((e) => fl.appendChild(window.yfElFlag(e, yfElText(e), '')));
  else { const fe = document.createElement('span'); fe.className = 'yf-muted'; fe.textContent = yfT('特定の元素に限らない'); fl.appendChild(fe); }
  return fl;
};
const yfTLDetailSource = (r) => {
  const src = document.createElement('p'); src.className = 'meta';
  src.append(yfT('出典：'));
  const u = yfSafeUrl(r.url);
  if (u) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.source; src.appendChild(a); } else src.append(r.source || '');
  return src;
};
dash.draw('tl-detail', (el) => {
  const f = window.yfTLFind(window.yfTL.sel);
  el.replaceChildren();
  if (!f || !f.r) {
    const p = document.createElement('p'); p.className = 'yf-muted'; p.textContent = yfT('図の点、または下の一覧の行をクリックすると、ここに詳細と出典を表示します。'); el.appendChild(p); return;
  }
  const r = f.r;
  // the clicked event is shown as a single card
  const card = document.createElement('div'); card.className = 'yf-evcard';
  card.append(yfTLDetailTitle(f), yfTLDetailMeta(f));
  if (r.slip) { const sl = document.createElement('p'); sl.className = 'yf-slip-note'; sl.textContent = yfT('見通し：') + r.slip; card.appendChild(sl); }
  card.appendChild(yfTLDetailFlags(r));
  // capacity by element: only for Lynas production-start events (◉/◎), and only the related elements
  if ((f.track === 'lynas' || f.track === 'jp') && r.milestone === 'production') {
    const capPid = f.track === 'jp' ? r.project : yfLynasSiteToProject(r.site);
    if (capPid) card.appendChild(window.yfCapTable(capPid, yfEls(r.elements)));
  }
  if (r.detail) { const p = document.createElement('p'); p.textContent = r.detail; card.appendChild(p); }
  card.appendChild(yfTLDetailSource(r));
  el.appendChild(card);
});

// ---- the list of the events in the period ----
const yfTLWho = ({ track, r }) => (track === 'lynas' ? 'Lynas｜' + yfT(r.process) : track === 'jp' ? window.yfFlag(r.country) + ' ' + r.name + (r.process ? '｜' + yfT(r.process) : '') : window.yfKindLabel(r.kind));
const yfTLListItem = (it) => {
  const li = document.createElement('li');
  li.setAttribute('aria-current', String(window.yfTL.sel === it.key));
  const d = document.createElement('span'); d.className = 'm'; d.textContent = it.r.date_label || it.r.date;
  const t = document.createElement('span'); t.className = 't';
  t.textContent = (yfTLIsProd(it) ? (it.r.status === 'done' ? '◉ ' : '◎ ') : '') + it.r.title;
  const w = document.createElement('span'); w.className = 'm'; w.textContent = '　' + yfTLWho(it);
  t.appendChild(w);
  const els2 = yfEls(it.r.elements);
  if (els2.length) { const e2 = document.createElement('span'); e2.className = 'm'; e2.textContent = '　' + yfT('［') + els2.map((e) => yfElText(e)).join(yfT('・')) + yfT('］'); t.appendChild(e2); }
  if (yfTLIsProd(it)) li.classList.add('prod');
  if (it.track === 'policy' && it.r.kind === '中国規制') li.classList.add('cn');
  li.append(d, t);
  li.addEventListener('click', () => window.yfTLPick(it.key));
  return li;
};
dash.draw('tl-list', (ol) => {
  const L = dash.data('lynas_events');
  ol.replaceChildren();
  if (L.status !== 'ok') { const li = document.createElement('li'); li.textContent = L.status === 'error' ? yfT('一覧を読み込めませんでした。') : '—'; ol.appendChild(li); return; }
  const [a, b] = yfTLRanges[window.yfTL.range].map(window.yfParseDate);
  window.yfTLItems().filter((i) => (i.e || i.d) >= a && i.d <= b).sort((p, q) => p.d - q.d).forEach((it) => ol.appendChild(yfTLListItem(it)));
});

// controls (listen and set pressed state only); window.yfTLSync (tabs.js) also redraws the tabs that share the period
const yfTLRedraw = () => {
  const s = window.yfTL;
  document.querySelectorAll('#tl-controls [data-range]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.range === s.range)));
  document.querySelectorAll('#tl-controls [data-group]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === s.group)));
  document.querySelectorAll('[data-tl-flagnote]').forEach((n) => { n.hidden = s.group === 'element'; });
  document.querySelectorAll('#tl-controls [data-show]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.show === 'jp' ? s.showJp : b.dataset.show === 'oth' ? s.showOth : s.showPol)));
  document.querySelectorAll('#tl-controls [data-tlst]').forEach((b) => b.setAttribute('aria-pressed', String(s.sts.has(b.dataset.tlst))));
  ['tl-chart', 'tl-detail', 'tl-list'].forEach((n) => dash.draw(n));
};
window.yfOn('timeline', yfTLRedraw);
document.querySelectorAll('#tl-controls [data-range]').forEach((b) => b.addEventListener('click', () => { window.yfTL.range = b.dataset.range; window.yfTLSync(); }));
document.querySelectorAll('#tl-controls [data-group]').forEach((b) => b.addEventListener('click', () => { window.yfTL.group = b.dataset.group; window.yfTLSync(); }));
document.querySelectorAll('#tl-controls [data-show]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.show === 'jp') window.yfTL.showJp = !window.yfTL.showJp; else if (b.dataset.show === 'oth') window.yfTL.showOth = !window.yfTL.showOth; else window.yfTL.showPol = !window.yfTL.showPol; window.yfTLSync();
}));
// as on the world map, the last 状態 left on stays on
document.querySelectorAll('#tl-controls [data-tlst]').forEach((b) => b.addEventListener('click', () => {
  const s = window.yfTL.sts, k = b.dataset.tlst;
  if (s.has(k)) { if (s.size > 1) s.delete(k); } else s.add(k);
  window.yfTLSync();
}));
document.querySelectorAll('.yf-zoom [data-tlzoom]').forEach((b) => b.addEventListener('click', () => {
  const z = b.dataset.tlzoom;
  if (z === 'reset') { if (window.yfTLZoomReset) window.yfTLZoomReset(); } else if (window.yfTLZoomBy) window.yfTLZoomBy(z === 'in' ? 1.5 : 1 / 1.5);
}));
