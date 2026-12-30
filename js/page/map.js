// ---- world map with project cards ----
// element flags, the same three kinds as on 元素ごとの案件: filled = 生産中・実績あり, solid outline = 生産開始の予定・目標あり,
// dashed outline = 計画段階（契約前・技術的課題あり）
const yfMapFlags = (p) => {
  const box = document.createElement('span'); box.className = 'yf-flags';
  const els = yfEls(p.el_tags);
  if (!els.length) { const n = document.createElement('span'); n.className = 'yf-muted'; n.textContent = yfT(p.mx_tags ? '元素別の生産計画は未公表' : '対象元素は未定'); box.appendChild(n); return box; }
  els.forEach((e) => {
    box.appendChild(window.yfElFlag(e, yfElSym(e), window.yfElKindCls[window.yfElKind(p, e)]));
  });
  return box;
};
const yfMapVisible = () => {
  const d = dash.data('jp_projects');
  if (d.status !== 'ok') return [];
  return d.data.filter(window.yfProjOk);
};
// click a project to show it; click an empty part of the map to clear the selection (id = null)
const yfPickProject = (id) => {
  window.yfMap.sel = id;
  ['map-chart', 'map-detail', 'map-cards'].forEach((n) => dash.draw(n));
  if (!window.yfMap.sel) return;
  // bring the detail card into view (only when it is not already fully visible)
  window.yfScrollTo('map-detail'); // the same landing as the timeline: just below the sticky app bar
};
window.yfOn('project', yfPickProject);
['Lynas', 'JOGMEC・商社', '日本国内', 'その他海外'].forEach((g, i) => dash.draw('mk' + i, (el) => { el.style.background = window.yfGrpColor(g); el.style.borderColor = window.yfGrpColor(g); }));

// the first production start of each group of elements, when the project's elements do not all start together; otherwise none
const yfSplitStarts = (p) => {
  const seen = new Set(), out = [];
  yfProdEvents(p.id).forEach((r) => {
    const els = String(r.elements || '').split('|').filter((e) => e && !seen.has(e));
    els.forEach((e) => seen.add(e));
    if (els.length) out.push({ els, r });
  });
  return new Set(out.map((o) => o.r.date)).size > 1 ? out : [];
};
// 「（一部）」 stays where the date is for some of the elements only, so it does not read as the start of all of them
const yfShortStart = (p) => {
  const t = String(p.prod_ym || '').replace(/\s*[（(].*?[）)]/g, '').replace(/\s*\/\s*(月不明|月份不明|month unknown)/, '').trim();
  return t && yfSplitStarts(p).length ? t + yfT('（一部）') : t;
};
// more notes than this on screen → short notes: flag, name, start of production and element flags; one line for a project without
// a start of production. The rest is in the note under the pointer, and zooming in or choosing a project brings the full note back
const yfMapMaxFull = 16;
// ---- always-on project notes, placed in screen space so they never overlap each other or the markers ----
// The functions below share one object, c = { W, H, hover, narrow, fs, lh, pad, vis, short }: the map's size, the text sizes, the
// markers on screen and whether the notes are the short ones. A note is { o: its marker, g, rect, bw, bh, cands, box }.

// the lines of a note: a string, [name, start of production] (short notes) or [country・stage, who is behind it]
const yfMapNoteRows = (o, brief, minor, narrow) => {
  const p = o.p;
  // wide: name / country・stage｜who is behind it (Lynas, JOGMEC, trading houses…) / production start — three rows,
  // so the notes are no taller than before
  return brief ? [[window.yfFlag(p.country) + ' ' + window.yfShortName(p), minor ? '' : yfShortStart(p)]] : narrow ? [p.name.replace(/[（(].*?[）)]/g, '') + '｜' + (yfShortStart(p) || '—')] : [p.name, [window.yfFlag(p.country) + ' ' + p.stage, window.yfWho(p)], yfT('生産開始 ') + (p.prod_ym || '—')];
};
const yfMapNoteText = (g, o, rows, brief, minor, c) => {
  const { W, narrow, fs, lh, pad } = c;
  rows.forEach((t, r) => {
    const tx = g.append('text').attr('x', pad).attr('y', pad + fs - 1 + r * lh)
      .style('font-size', fs + 'px').style('fill', r ? 'var(--color-fg-muted)' : 'var(--color-fg)')
      .style('font-weight', r ? null : 'var(--cds-font-weight-medium)').style('font-variant-numeric', 'tabular-nums');
    if (brief) {
      const nm = tx.append('tspan').style('fill', minor ? 'var(--color-fg-muted)' : null).text(t[0]);
      // a long name is cut with 「…」 (the whole name is in the note under the pointer)
      let s = t[0]; while (s.length > 6 && nm.node().getComputedTextLength && nm.node().getComputedTextLength() > (narrow ? 92 : W < 900 ? 125 : 176)) { s = s.slice(0, -1).trimEnd(); nm.text(s + '…'); }
      if (t[1]) tx.append('tspan').attr('dx', 6).style('fill', 'var(--color-fg-muted)').style('font-weight', 'normal').text(t[1]);
    } else if (Array.isArray(t)) { // country・stage, then who is behind it in the group's colour (like the timeline's group tags)
      tx.append('tspan').text(t[0]);
      tx.append('tspan').style('fill', o.col).style('font-weight', 'var(--cds-font-weight-medium)').text('｜' + t[1]);
    } else tx.text(t);
  });
};
// element flags (wide notes): which elements the project produces, in the same three kinds as on 元素ごとの案件 —
// filled = 生産中・実績あり, solid outline = 生産開始の予定・目標あり, dashed outline = 計画段階. Returns the x where the next flag would start
const yfMapNoteFlags = (g, p, els, fy, c) => {
  const { fs, pad } = c, fh = fs + 3, ffs = fs - 1;
  let fx = pad;
  els.forEach((e) => {
    const k = window.yfElKind(p, e), col = window.yfElColor(e);
    const fg = g.append('g');
    const r = fg.append('rect').attr('x', fx).attr('y', fy).attr('height', fh).attr('rx', fh / 2)
      .style('fill', k === 'done' ? `color-mix(in srgb, ${col} 18%, var(--color-bg))` : 'var(--color-bg)')
      .style('stroke', col).style('stroke-width', 1).style('stroke-dasharray', k === 'spec' ? '2.5 1.8' : null).style('opacity', k === 'spec' ? 0.85 : 1);
    fg.append('circle').attr('cx', fx + 6).attr('cy', fy + fh / 2).attr('r', 2.6)
      .style('fill', k === 'done' ? col : 'none').style('stroke', k === 'done' ? null : col).style('stroke-width', k === 'done' ? null : 1.1);
    const t = fg.append('text').attr('x', fx + 11).attr('y', fy + fh / 2 + ffs * 0.36).style('font-size', ffs + 'px').style('fill', 'var(--color-fg)')
      .style('font-weight', 'var(--cds-font-weight-medium)').text(yfElSym(e));
    const tw = (t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0) || String(yfElSym(e)).length * ffs * 0.6;
    r.attr('width', tw + 16);
    fx += tw + 16 + 3;
  });
  return fx;
};
// draws one note at the origin and measures it; its place comes later
const yfMapNote = (boxes, o, c) => {
  const { W, hover, narrow, fs, lh, pad, short } = c, p = o.p;
  const brief = short && !o.sel, minor = brief && window.yfProjKind(p) === 'other';
  const rows = yfMapNoteRows(o, brief, minor, narrow);
  const g = boxes.append('g').style('cursor', 'pointer').on('click', (ev) => { ev.stopPropagation(); yfPickProject(p.id); });
  g.attr('class','yf-maplabel');
  const rect = g.append('rect').attr('rx', 5).style('fill', 'var(--color-bg)').style('fill-opacity', 0.94)
    .style('stroke', o.sel ? 'var(--color-fg)' : o.col).style('stroke-width', o.sel ? 1.8 : 1);
  if (brief) hover(g, o);
  yfMapNoteText(g, o, rows, brief, minor, c);
  let w = 0; g.selectAll('text').each(function () { w = Math.max(w, this.getComputedTextLength ? this.getComputedTextLength() : String(this.textContent).length * fs * 0.6); });
  if (!w) w = Math.max(...rows.map((t) => (Array.isArray(t) ? t.join('｜') : t).length)) * fs * 0.95;
  if (brief && rows[0][1]) w += 6; // the gap (dx) before the start of production is not in the text length
  // the flags are drawn when the map is at least 1100px wide; on narrower maps the notes are already crowded, and the cards below show them
  const els = W < 1100 || minor ? [] : yfEls(p.el_tags);
  let extra = 0;
  if (els.length) {
    w = Math.max(w, yfMapNoteFlags(g, p, els, pad + rows.length * lh + 1, c) - 3 - pad);
    extra = fs + 6; // a flag's height (fs + 3) and a gap of 3
  }
  const bw = Math.ceil(w) + pad * 2, bh = rows.length * lh + pad * 2 - 3 + extra;
  rect.attr('width', bw).attr('height', bh);
  return { o, g, rect, bw, bh };
};

// geometry: boxes are { x, y, w, h }, points [x, y]
const yfMapHit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const yfMapOvl = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
// does the segment p→q pass through box b (shrunk by e so touching an edge does not count)? exact slab test
const yfMapSegBox = (p, q, b, e = 0.5) => {
  const x0 = b.x + e, x1 = b.x + b.w - e, y0 = b.y + e, y1 = b.y + b.h - e;
  if (x1 <= x0 || y1 <= y0) return false;
  let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
  const clip = (pp, qq) => { if (pp === 0) return qq >= 0; const r = qq / pp; if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  return clip(-dx, p[0] - x0) && clip(dx, x1 - p[0]) && clip(-dy, p[1] - y0) && clip(dy, y1 - p[1]) && t0 < t1;
};
// distance from point m to segment p→q
const yfMapSegDist = (p, q, m) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((m[0] - p[0]) * dx + (m[1] - p[1]) * dy) / L)) : 0; return Math.hypot(p[0] + t * dx - m[0], p[1] + t * dy - m[1]); };
// do the segments a→b and c→d cross?
const yfMapCross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
// the line from marker o to the nearest point of box b
const yfMapLeader = (o, b) => [[o.x, o.y], [Math.max(b.x, Math.min(o.x, b.x + b.w)), Math.max(b.y, Math.min(o.y, b.y + b.h))]];

// candidate spots around a note's marker (rings × 24 directions), the box anchored by the corner/edge nearest the marker.
// Each spot has its fixed cost, `base`: what does not depend on where the other notes are
const yfMapSpots = (it, marks, c) => {
  const { W, H, vis, narrow, short } = c, cands = [];
  const radii = short ? [14, 22, 32, 45, 60, 80, 105, 135, 170, 210, 270, 340] : [14, 30, 55, 85, 120, 160, 210, 270, 340];
  const near = short ? 6 : narrow ? 10 : 26; // how close another marker may come to a note
  radii.forEach((r, ri) => {
    for (let a = 0; a < 24; a++) {
      const th = a / 24 * Math.PI * 2, cx = it.o.x + Math.cos(th) * r, cy = it.o.y + Math.sin(th) * r;
      const side = Math.cos(th) > 0.3 ? 0 : Math.cos(th) < -0.3 ? 1 : 0.5;
      const y = Math.sin(th) > 0.3 ? cy : Math.sin(th) < -0.3 ? cy - it.bh : cy - it.bh / 2;
      // straight above or below its marker a short note may also stand shifted sideways: more ways round the others
      (short && side === 0.5 ? [0.5, 0.15, 0.85] : [side]).forEach((sh) => {
        const x = cx - it.bw * sh;
        if (x < 2 || y < 2 || x + it.bw > W - 2 || y + it.bh > H - 2) return;
        const b = { x, y, w: it.bw, h: it.bh };
        b.seg = yfMapLeader(it.o, b); b.base = short ? r * 3 + r * r / 12 : ri * 60 + r * 1.2; // short notes fit near their markers, so long lines cost much more
        // fixed costs: zoom buttons and markers under the box, other markers next to the box or on its line
        marks.forEach((q) => { if (yfMapHit(b, q)) b.base += 3000 + yfMapOvl(b, q) * 4; });
        vis.forEach((q) => {
          if (q === it.o) return;
          if (yfMapHit({ x: x - near, y: y - near, w: it.bw + near * 2, h: it.bh + near * 2 }, { x: q.x, y: q.y, w: 0.1, h: 0.1 })) b.base += 700;
          if (yfMapSegDist(b.seg[0], b.seg[1], [q.x, q.y]) < 9) b.base += 900;
        });
        cands.push(b);
      });
    }
  });
  // cheapest first, so yfMapSpot can stop as soon as a spot's fixed cost alone is above the best total
  if (short) cands.sort((a, b) => a.base - b.base);
  return cands;
};
// what a clash costs. A leader line running through another note (either way round) is the worst after notes overlapping
// each other, so a line never reads as pointing at the wrong note.
// The farthest spot of a short note costs about 11,000 by its distance alone, so its clashes must cost more than that:
// otherwise two notes on top of each other are cheaper than one long line.
// `note` is raised when full notes still overlap, and stays so for the starting orders after that one (yfMapSolve)
const yfMapWeights = ({ short, narrow }) => ({ line: short ? 25000 : narrow ? 4000 : 9000, cross: short ? 5000 : 1500, note: short ? 40000 : 5000 });
// cost of putting a note at box b, given where the other notes are now
const yfMapCost = (b, others, wt) => {
  let cost = b.base;
  others.forEach((q) => {
    const ob = q.box;
    if (yfMapHit(b, ob)) cost += wt.note + yfMapOvl(b, ob) * 4;
    // a line through another note weighs more than two notes touching on wide maps; on narrow maps (one-line notes,
    // little room) notes overlapping each other is the worse of the two, so the line weighs less there
    if (yfMapSegBox(b.seg[0], b.seg[1], ob)) cost += wt.line;
    if (yfMapSegBox(ob.seg[0], ob.seg[1], b)) cost += wt.line;
    if (yfMapCross(b.seg[0], b.seg[1], ob.seg[0], ob.seg[1])) cost += wt.cross;
  });
  return cost;
};
// the cheapest spot of a note; when it has none, right beside its marker
const yfMapSpot = (it, others, wt, c) => {
  let best = null, bc = Infinity;
  for (const b of it.cands) { if (c.short && b.base >= bc) break; const cost = yfMapCost(b, others, wt); if (cost < bc) { bc = cost; best = b; } }
  if (best) return best;
  const b = { x: Math.min(Math.max(2, it.o.x + 12), c.W - it.bw - 2), y: Math.min(Math.max(2, it.o.y - it.bh / 2), c.H - it.bh - 2), w: it.bw, h: it.bh, base: 0 };
  b.seg = yfMapLeader(it.o, b);
  return b;
};
// moving one note at a time can get stuck with a clash: take a clashing note out together with the notes around it and
// put them back in turn, the clashing one first; keep the result when the group as a whole costs less
const yfMapUntangle = (order, wt, c) => {
  const pairs = (it, others) => yfMapCost(it.box, others, wt) - it.box.base;
  const sum = () => { let t = 0; order.forEach((it, i) => { t += it.box.base + pairs(it, order.slice(i + 1)); }); return t; };
  for (let round = 0; round < 3; round++) {
    const bad = order.filter((it) => pairs(it, order.filter((q) => q !== it)) > 0);
    if (!bad.length) break;
    let better = false;
    bad.forEach((it) => {
      if (pairs(it, order.filter((q) => q !== it)) === 0) return;
      const before = sum(), old = order.map((q) => q.box);
      const grp = order.filter((q) => q !== it).sort((p, q) => Math.hypot(p.o.x - it.o.x, p.o.y - it.o.y) - Math.hypot(q.o.x - it.o.x, q.o.y - it.o.y)).slice(0, 5);
      const kept = order.filter((q) => q !== it && !grp.includes(q));
      [it, ...grp].forEach((q) => { q.box = yfMapSpot(q, kept, wt, c); kept.push(q); });
      [it, ...grp].forEach((q) => { q.box = yfMapSpot(q, order.filter((s) => s !== q), wt, c); });
      if (sum() < before - 1) better = true; else order.forEach((q, i) => { q.box = old[i]; });
    });
    if (!better) break;
  }
};
// greedy placement in a given order, then rounds of re-placing each note against all the others until nothing improves
const yfMapSolve = (order, wt, c) => {
  const done = [];
  order.forEach((it) => { it.box = yfMapSpot(it, done, wt, c); done.push(it); });
  for (let round = 0; round < 8; round++) {
    let moved = false;
    order.forEach((it) => {
      const others = order.filter((q) => q !== it);
      const nb = yfMapSpot(it, others, wt, c);
      if (nb !== it.box && yfMapCost(nb, others, wt) < yfMapCost(it.box, others, wt) - 1) { it.box = nb; moved = true; }
    });
    if (!moved) break;
  }
  // full notes: only when two of them still overlap, and then an overlap weighs as much as between short notes
  const clash = !c.short && order.some((it, i) => order.slice(i + 1).some((q) => yfMapOvl(it.box, q.box) > 0));
  if (clash) wt.note = 40000;
  if (c.short || clash) yfMapUntangle(order, wt, c);
  // total: each note's own cost plus each pair counted once
  let total = 0;
  order.forEach((it, i) => { total += it.box.base; order.slice(i + 1).forEach((q) => { total += yfMapCost(Object.assign({}, it.box, { base: 0 }), [q], wt); }); });
  return { total, boxes: order.map((it) => [it, it.box]) };
};
// gives every note its box
const yfMapPlace = (items, c) => {
  const { vis, W } = c;
  const marks = vis.map((o) => ({ x: o.x - 10, y: o.y - 10, w: 20, h: 20 }));
  marks.push({ x: W - 56, y: 0, w: 56, h: 122 }); // zoom buttons
  // crowded markers first: they have the fewest good spots
  const crowd = (it) => vis.filter((q) => Math.hypot(q.x - it.o.x, q.y - it.o.y) < 140).length;
  items.sort((a, b) => (b.o.sel - a.o.sel) || crowd(b) - crowd(a));
  items.forEach((it) => { it.cands = yfMapSpots(it, marks, c); });
  const wt = yfMapWeights(c);
  // a few starting orders (crowded first, left to right, top to bottom); keep the layout with the lowest total cost
  const orders = [items.slice(), items.slice().sort((a, b) => a.o.x - b.o.x), items.slice().sort((a, b) => a.o.y - b.o.y)];
  let bestRun = null;
  orders.forEach((ord) => { const r = yfMapSolve(ord, wt, c); if (!bestRun || r.total < bestRun.total) bestRun = r; });
  bestRun.boxes.forEach(([it, box]) => { it.box = box; });
};
// moves a note to its box, draws its leader line and ties note, line and marker together under the pointer
const yfMapJoin = (it, lines, short) => {
  const best = it.box;
  it.g.attr('transform', `translate(${best.x},${best.y})`);
  // leader line from the marker to the nearest point of the box
  const [[x1, y1], [nx, ny]] = best.seg;
  const ln = Math.hypot(nx - x1, ny - y1) > 9 ? lines.append('line').attr('x1', x1).attr('y1', y1).attr('x2', nx).attr('y2', ny)
    .style('stroke', it.o.col).style('stroke-width', 1).style('opacity', 0.8) : null;
  // Keep the point, its leader and its label visually connected.
  const emphasize = (active) => {
    it.g.classed('yf-linked', active);
    it.o.g.classed('yf-linked', active);
    if (ln) ln.classed('yf-leader', active);
  };
  for (const node of [it.g, it.o.g]) {
    node.on('pointerenter.link focus.link', () => emphasize(true))
        .on('pointerleave.link blur.link', () => emphasize(false));
  }
  // the note under the pointer and its line stand out, so the marker it belongs to is easy to find
  if (short) it.g.on('pointerenter.line', () => { it.rect.style('stroke-width', 2); if (ln) ln.style('stroke-width', 2.2).style('opacity', 1); })
    .on('pointerleave.line', () => { it.rect.style('stroke-width', it.o.sel ? 1.8 : 1); if (ln) ln.style('stroke-width', 1).style('opacity', 0.8); });
};
const yfMapLabels = (svg, pts, W, H, hover) => {
  const narrow = W < 700, fs = narrow ? 9.5 : W < 1100 ? 10 : 11; // a size smaller on mid-width maps, where the notes are crowded
  // vis: every marker on screen; the notes keep clear of all of them. On a phone the map is too small for every
  // project's note, so only the chosen project gets one (the cards below list them all)
  const vis = pts.filter((o) => o.x >= -4 && o.x <= W + 4 && o.y >= -4 && o.y <= H + 4);
  const noted = W >= 560 ? vis : vis.filter((o) => o.sel);
  const short = noted.length > (W < 1000 ? 6 : yfMapMaxFull); // full notes need room: below 1000px only a few of them fit
  document.querySelectorAll('[data-map-short]').forEach((n) => { n.hidden = !short; });
  document.querySelectorAll('[data-map-full]').forEach((n) => { n.hidden = short; });
  const layer = svg.append('g').attr('class', 'yf-map-notes');
  const lines = layer.append('g'), boxes = layer.append('g');
  const c = { W, H, hover, narrow, fs, lh: fs + 3, pad: 4, vis, short };
  const items = noted.map((o) => yfMapNote(boxes, o, c));
  yfMapPlace(items, c);
  items.forEach((it) => yfMapJoin(it, lines, short));
};

// ---- the map itself; m is the state kept between redraws: { svg, tip, zoom, t (the zoom), features, proj, W, H, lastW } ----
const yfMapNoData = (el, m, B, P) => {
  const bad = [B, P].find((d) => d.status === 'error');
  if (bad || (B.status !== 'loading' && P.status !== 'loading')) { el.classList.remove('dash-skeleton'); m.svg.selectAll('*').remove(); m.svg.attr('height', 40).append('text').attr('x', 8).attr('y', 24).style('fill', 'var(--color-fg-muted)').text(bad ? yfT('地図のデータを読み込めませんでした。') : '—'); }
};
// sea, grid and countries
const yfMapLand = (root, path, m, vis) => {
  const { W, H } = m;
  root.append('rect').attr('x', -W * 4).attr('y', -H * 4).attr('width', W * 9).attr('height', H * 9).style('fill', 'var(--map-sea)');
  root.append('path').attr('d',path(d3.geoGraticule().step([20,20])()))
    .attr('fill','none').attr('stroke','var(--map-grid)').attr('stroke-width',0.6/m.t.k);
  // the countries of the projects shown (after the filters) are tinted; country names in jp_projects → names in the base map
  const countries = { 'オーストラリア':'Australia','マレーシア':'Malaysia','米国':'United States of America','ブラジル':'Brazil','ベトナム':'Vietnam','フランス':'France','ナミビア':'Namibia','日本':'Japan','インド':'India','カザフスタン':'Kazakhstan','ラオス':'Laos','カンボジア':'Cambodia','アンゴラ':'Angola','カナダ':'Canada' };
  const hosts = new Set(vis.flatMap(p => p.country.split('・').map(c => countries[c])));
  root.append('g').selectAll('path').data(m.features).join('path').attr('d', path)
    .style('fill', f => hosts.has(f.properties.name) ? 'var(--map-host)' : 'var(--map-land)')
    .style('stroke', 'var(--map-coast)').style('stroke-width', 0.65 / m.t.k);
};
// one project's marker → { p, g, x, y (on screen), col, sel }
const yfMapMarker = (mk, p, m) => {
  const k = m.t.k, [px, py] = m.proj([Number(p.lon), Number(p.lat)]);
  const col = window.yfGrpColor(p.group), sel = window.yfMap.sel === p.id;
  const g = mk.append('g').attr('transform', `translate(${px},${py})`).style('cursor', 'pointer').attr('tabindex', 0).attr('role', 'button').attr('aria-label', p.name);
  // ◉ production started, ◎ production start planned; otherwise small ● / ○ / dashed ○ by status
  const mkind = window.yfProjKind(p); // the same kinds as the 状態 filter
  g.append('circle').attr('class','yf-halo').attr('r', 14/k).attr('fill',col).attr('opacity',sel ? .26 : .10);
  if (sel) g.append('circle').attr('r', 14 / k).style('fill', 'none').style('stroke', 'var(--color-fg)').style('stroke-width', 2 / k);
  if (mkind === 'prod' || mkind === 'prodplan' || mkind === 'prodspec') {
    g.append('circle').attr('r', 8.5 / k).style('fill', 'var(--color-bg)').style('stroke', col).style('stroke-width', 2.2 / k)
      .style('stroke-dasharray', mkind === 'prodspec' ? `${3 / k} ${2.2 / k}` : null);
    if (mkind === 'prod') g.append('circle').attr('r', 4.5 / k).style('fill', col);
    else g.append('circle').attr('r', 4 / k).style('fill', 'none').style('stroke', col).style('stroke-width', 1.8 / k)
      .style('stroke-dasharray', mkind === 'prodspec' ? `${2.2 / k} ${1.8 / k}` : null);
  } else {
    // single circle = exploration, planning etc.: always an open dashed circle (same as the legend)
    g.append('circle').attr('r', 5 / k).style('fill', 'var(--color-bg)').style('stroke', col).style('stroke-width', 1.8 / k)
      .style('stroke-dasharray', `${2.4 / k} ${1.9 / k}`);
  }
  g.on('click', (ev) => { ev.stopPropagation(); yfPickProject(p.id); })
    .on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); yfPickProject(p.id); } });
  return { p, g, x: m.t.applyX(px), y: m.t.applyY(py), col, sel };
};
// what the short notes leave out, in a note beside the pointer's marker or note
const yfMapHover = (el, m) => (g, o) => g.on('pointermove.tip', (ev) => {
  const p = o.p, add = (t, st) => { const d = m.tip.append('div').text(t); if (st) d.style('font-weight', 'var(--cds-font-weight-medium)'); return d; };
  m.tip.style('display', null).html('');
  add(p.name, true); add(window.yfFlag(p.country) + ' ' + p.stage); add(window.yfWho(p)).style('color', o.col); add(yfT('生産開始 ') + (p.prod_ym || '—'));
  const els = yfEls(p.el_tags); const nm = (es) => es.map(yfElSym).join(yfT('・')), sp = yfSplitStarts(p);
  if (sp.length) sp.forEach(({ els: es, r }) => add((r.status === 'done' ? '◉ ' : '◎ ') + nm(es) + '　' + r.date_label)); // each group of elements with its own start
  else if (els.length) add(nm(els));
  const [x, y] = d3.pointer(ev, el), tw = m.tip.node().offsetWidth, th = m.tip.node().offsetHeight;
  m.tip.style('left', Math.max(0, x + 16 + tw > el.clientWidth ? x - 16 - tw : x + 16) + 'px').style('top', Math.max(0, Math.min(y + 14, el.clientHeight - th)) + 'px');
}).on('pointerleave.tip', () => m.tip.style('display', 'none'));
// zooming, set up once: dragging, the buttons, the reset and 「地図でこの場所に寄る」
const yfMapZoomSetup = (svg, m) => {
  m.zoom = d3.zoom().scaleExtent([1, 12]).on('zoom', (ev) => { m.t = ev.transform; dash.draw('map-chart'); });
  svg.call(m.zoom);
  // a click on an empty part of the map clears the selection (d3.zoom swallows the click that ends a drag)
  svg.on('click.clear', () => { if (window.yfMap.sel) yfPickProject(null); });
  svg.on('wheel.zoom', null).on('dblclick.zoom', null);
  window.yfOn('mapReset', () => { m.t = d3.zoomIdentity; svg.property('__zoom', d3.zoomIdentity); dash.draw('map-chart'); });
  window.yfMapZoomBy = (f) => { m.zoom.scaleBy(svg, f, [m.W / 2, m.H / 2]); };
  window.yfMapFocus = (lon, lat, kk) => {
    const [x, y] = m.proj([lon, lat]);
    const t = d3.zoomIdentity.translate(m.W / 2 - x * kk, m.H / 2 - y * kk).scale(kk);
    m.t = t; svg.property('__zoom', t); dash.draw('map-chart');
  };
};

dash.draw('map-chart', {
  mount: (el) => {
    el.replaceChildren();
    const svg = d3.select(el).append('svg').attr('role', 'img').attr('aria-label', yfT('Lynasと日本の官民レアアース案件の所在地を示す世界地図'));
    const tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
    return { svg, tip, zoom: null, t: d3.zoomIdentity };
  },
  update: (el, m) => {
    const B = dash.data('basemap'), P = dash.data('jp_projects');
    if (B.status !== 'ok' || P.status !== 'ok') { yfMapNoData(el, m, B, P); return; }
    el.classList.remove('dash-skeleton');
    const W = el.clientWidth || 800;
    const H = Math.max(300, Math.round(W * (W < 700 ? 0.75 : 0.56)));
    const svg = m.svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    svg.selectAll('*').remove();
    if (!m.features || m.featSrc !== B.data) {
      m.features = B.data.map((r) => ({ type: 'Feature', properties: { name: r.name }, geometry: typeof r.geometry === 'string' ? JSON.parse(r.geometry) : r.geometry }));
      m.featSrc = B.data;
    }
    m.proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'FeatureCollection', features: m.features });
    m.W = W; m.H = H;
    const root = svg.append('g').attr('transform', m.t);
    const vis = yfMapVisible(), s = window.yfMap;
    yfMapLand(root, d3.geoPath(m.proj), m, vis);
    const mk = root.append('g');
    // the chosen project last, on top of the others
    const pts = vis.slice().sort((a, b) => (a.id === s.sel) - (b.id === s.sel)).map((p) => yfMapMarker(mk, p, m));
    const hover = yfMapHover(el, m);
    m.tip.style('display', 'none');
    pts.forEach((o) => hover(o.g, o));
    yfMapLabels(svg, pts, W, H, hover);
    if (!m.zoom) yfMapZoomSetup(svg, m);
    m.zoom.extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]]);
    if (m.lastW && m.lastW !== W) { m.t = d3.zoomIdentity; svg.property('__zoom', d3.zoomIdentity); }
    m.lastW = W;
  },
});

dash.draw('map-detail', (el) => {
  const P = dash.data('jp_projects');
  el.replaceChildren();
  const p = P.status === 'ok' ? P.data.find((r) => r.id === window.yfMap.sel) : null;
  if (!p) { const q = document.createElement('p'); q.className = 'yf-muted'; q.style.margin = '0'; q.textContent = yfT('地図の印か下のカードを選ぶと、ここに詳細と関連する出来事を表示します。'); el.appendChild(q); return; }
  const h = document.createElement('h3'); h.style.margin = '0'; h.textContent = p.name;
  h.append(...window.yfProjTags(p, window.yfProjKind(p)));
  const sm = document.createElement('p'); sm.style.margin = 'var(--cds-gap-xs) 0'; sm.textContent = p.summary;
  const dl = document.createElement('dl');
  [['所在地', window.yfFlag(p.country) + ' ' + p.region], ['区分', yfT(p.group)], ['日本の関与', p.japan], ['対象元素', p.elements], ['段階', p.stage], ['生産開始', (p.prod_ym || '—') + (p.prod_note ? '　' + p.prod_note : '')], ['詳細', p.detail]].forEach(([k, v]) => {
    const dt = document.createElement('dt'); dt.textContent = yfT(k); const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd);
  });
  const dt = document.createElement('dt'); dt.textContent = yfT('出典'); const dd = document.createElement('dd');
  const u = /^https?:\/\//.test(String(p.url || '')) ? p.url : null;
  if (u) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = p.source; dd.appendChild(a); } else dd.textContent = p.source;
  dl.append(dt, dd);
  el.append(h, yfMapFlags(p), sm, window.yfCapTable(p.id), dl);
  // related events
  const evs = [];
  const J = dash.data('jp_events'), L = dash.data('lynas_events');
  if (J.status === 'ok') J.data.forEach((r, i) => { if (r.project === p.id) evs.push({ key: 'J:' + i, d: r.date, label: r.date_label, title: r.title, els: r.elements }); });
  if (L.status === 'ok') L.data.forEach((r) => { if (yfLynasSiteToProject(r.site) === p.id) evs.push({ key: 'L:' + r.id, d: r.date, label: r.date_label, title: r.title, els: r.elements }); });
  evs.sort((a, c) => (a.d < c.d ? -1 : 1));
  if (evs.length) {
    const hh = document.createElement('p'); hh.className = 'yf-muted'; hh.style.margin = 'var(--cds-gap-sm) 0 0'; hh.textContent = yfT('関連する出来事（クリックでタイムラインへ）');
    const ol = document.createElement('ol');
    evs.forEach((e) => {
      const li = document.createElement('li'); const a = document.createElement('a'); a.href = '#timeline'; a.textContent = e.label + '　' + e.title;
      a.addEventListener('click', (ev) => { ev.preventDefault(); window.yfTL.sel = e.key; window.yfTL.focusProject = p.group === 'Lynas' ? null : p.id; window.yfTL.range = 'all'; const f = window.yfTLFind(e.key); if (f && f.r) window.yfTL.sts.add(window.yfTLKind(f.r)); window.yfTLSync(); window.yfShowTab('timeline'); });
      li.appendChild(a);
      // the elements each event concerns, as in the timeline's list
      const els = yfEls(e.els);
      if (els.length) { const f = document.createElement('span'); f.className = 'yf-muted'; f.textContent = '　' + yfT('［') + els.map(yfElText).join(yfT('・')) + yfT('］'); li.appendChild(f); }
      ol.appendChild(li);
    });
    el.append(hh, ol);
  }
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'yf-linkbtn'; btn.textContent = yfT('地図でこの場所に寄る');
  btn.addEventListener('click', () => { if (window.yfMapFocus) window.yfMapFocus(Number(p.lon), Number(p.lat), 5); });
  el.appendChild(btn);
});
dash.draw('map-cards', (el) => {
  const P = dash.data('jp_projects');
  el.replaceChildren();
  if (P.status !== 'ok') { const q = document.createElement('p'); q.textContent = P.status === 'error' ? yfT('案件一覧を読み込めませんでした。') : '—'; el.appendChild(q); return; }
  const vis = yfMapVisible();
  if (!vis.length) { const q = document.createElement('p'); q.className = 'yf-muted'; q.textContent = yfT('絞り込みに当てはまる案件はありません。'); el.appendChild(q); return; }
  vis.forEach((p) => {
    const c = document.createElement('button'); c.type = 'button'; c.className = 'yf-pcard'; c.setAttribute('aria-pressed', String(window.yfMap.sel === p.id));
    // header: the state of production (and a tag when the present situation is uncertain), then ● group, then who is behind the project (Lynas, JOGMEC, trading houses…)
    const gp = document.createElement('span'); gp.className = 'gp';
    const grp = document.createElement('span'); grp.className = 'grp';
    const dot = document.createElement('i'); dot.style.background = window.yfGrpColor(p.group);
    grp.append(dot, yfT(p.group));
    gp.append(...window.yfProjTags(p, window.yfProjKind(p)), grp);
    const whoTxt = window.yfWho(p);
    if (whoTxt && whoTxt !== yfT(p.group)) { const who = document.createElement('span'); who.className = 'who'; who.style.color = window.yfGrpColor(p.group); who.textContent = whoTxt; gp.appendChild(who); }
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = p.name;
    const ct = document.createElement('span'); ct.className = 'ct'; ct.textContent = window.yfFlag(p.country) + ' ' + p.region + '／' + p.stage;
    const el2 = yfMapFlags(p);
    const sm = document.createElement('span'); sm.className = 'sm'; sm.textContent = p.summary;
    const pd = document.createElement('span'); pd.className = 'pd';
    pd.append(yfT('生産開始：'));
    const pb = document.createElement('b'); pb.textContent = p.prod_ym || '—'; pd.appendChild(pb);
    c.append(gp, nm, ct, pd);
    if (p.prod_sub) { const ps = document.createElement('span'); ps.className = 'ct'; ps.textContent = p.prod_sub; c.appendChild(ps); }
    c.append(el2, sm);
    c.addEventListener('click', () => yfPickProject(p.id));
    el.appendChild(c);
  });
});
// the 区分・状態・生産開始 buttons exist on the world map and on 元素ごとの案件: one state, every copy of a button kept in step
window.yfMapRangeSync = () => {
  const rg = window.yfTL.range, s = window.yfMap;
  document.querySelectorAll('[data-mrange]').forEach((q) => q.setAttribute('aria-pressed', String(q.dataset.mrange === rg)));
  document.querySelectorAll('[data-grp]').forEach((q) => q.setAttribute('aria-pressed', String(s.grps.has(q.dataset.grp))));
  document.querySelectorAll('[data-st]').forEach((q) => q.setAttribute('aria-pressed', String(s.sts.has(q.dataset.st))));
};
window.yfOn('projects', () => { window.yfMapRangeSync(); ['map-chart', 'map-cards'].forEach((n) => dash.draw(n)); });
document.querySelectorAll('[data-grp]').forEach((b) => b.addEventListener('click', () => {
  const s = window.yfMap.grps, g = b.dataset.grp;
  if (s.has(g)) { if (s.size > 1) s.delete(g); } else s.add(g);
  window.yfProjRedraw();
}));
document.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
  const s = window.yfMap.sts, g = b.dataset.st;
  if (s.has(g)) { if (s.size > 1) s.delete(g); } else s.add(g);
  window.yfProjRedraw();
}));
document.querySelectorAll('[data-mrange]').forEach((b) => b.addEventListener('click', () => {
  window.yfTL.range = b.dataset.mrange;
  window.yfTLSync(); // redraws the timeline and, through it, the map and 元素ごとの案件
}));
window.yfMapRangeSync();
document.querySelectorAll('#map-reset').forEach((b) => b.addEventListener('click', () => { window.yfMapReset(); }));
document.querySelectorAll('.yf-zoom [data-zoom]').forEach((b) => b.addEventListener('click', () => {
  const z = b.dataset.zoom;
  if (z === 'reset') { window.yfMapReset(); } else if (window.yfMapZoomBy) window.yfMapZoomBy(z === 'in' ? 1.6 : 1 / 1.6);
}));
