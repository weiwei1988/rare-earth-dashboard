// ---- world map with project cards ----
window.yfMap = { grps: new Set(['Lynas', 'JOGMEC・商社', '日本国内', 'その他海外']), sts: new Set(['prod', 'prodplan', 'prodspec', 'other']), sel: null };
// the period is shared with the timeline: window.yfTL.range is the one setting for both tabs
// 期間 filter by production start: a project is shown when one of its production-start events
// (milestone 'production' — the timeline's ◉ actual / ◎ planned・target marks, including each element's first output)
// falls in the range. Projects with no production-start date (未定・探査中など) are shown only under 全期間.
const yfMapInRange = (pid) => {
  const rg = window.yfTL ? window.yfTL.range : 'all';
  const R = (window.yfTLRanges || {})[rg];
  if (!R || rg === 'all') return true;
  const [a, b] = R.map(window.yfParseDate);
  const J = dash.data('jp_events'), L = dash.data('lynas_events');
  const ev = [];
  if (J.status === 'ok') J.data.forEach((r) => { if (r.project === pid && r.milestone === 'production' && r.date) ev.push(r); });
  if (L.status === 'ok') L.data.forEach((r) => { if (r.milestone === 'production' && r.date && window.yfLynasSiteToProject && window.yfLynasSiteToProject(r.site) === pid) ev.push(r); });
  return ev.some((r) => { const d = window.yfParseDate(r.date), e = window.yfParseDate(r.end); return (e || d) >= a && d <= b; });
};
// the 状態 filter follows the map markers' legend: ◉ prod / ◎ prodplan / dashed ◎ prodspec / single dashed ○ other (探査・計画中など).
// a project whose status is unconfirmed but whose production start is on record as done on the timeline (◉) counts as
// 生産開始（実績あり）, the same rule as the element flags (window.yfElKind)
const yfMapKind = (p) => {
  if (p.prod_kind === 'actual') return 'prod';
  if (p.prod_kind === 'planned') return 'prodplan';
  if (p.prod_kind === 'speculative') return 'prodspec';
  const J = dash.data('jp_events');
  if (p.prod_kind === 'unknown' && J.status === 'ok' && J.data.some((r) => r.project === p.id && r.milestone === 'production' && r.status === 'done')) return 'prod';
  return 'other';
};
// Lynas = blue, JOGMEC・商社（海外） = orange, 日本国内 = green, その他海外 = pink-purple (same as the timeline)
const yfGrpColor = (g) => (g === 'Lynas' ? dash.colors[0] : g === '日本国内' ? dash.colors[2] : g === 'その他海外' ? dash.colors[5] : dash.colors[1]);
window.yfGrpColor = yfGrpColor;
const yfMapElName = { NdPr: 'NdPr', LaCe: yfT('La・Ce'), Dy: 'Dy', Tb: 'Tb', Sm: 'Sm', Gd: 'Gd', Y: 'Y', Lu: 'Lu', Sc: 'Sc', HRE: 'HRE', NdFeB: yfT('NdFeB磁石') };
// element flags, the same three kinds as on 元素ごとの案件: filled = 生産中・実績あり, solid outline = 生産開始の予定・目標あり,
// dashed outline = 計画段階（契約前・技術的課題あり）
const yfMapFlags = (p) => {
  const box = document.createElement('span'); box.className = 'yf-flags';
  const els = String(p.el_tags || '').split('|').filter(Boolean);
  if (!els.length) { const n = document.createElement('span'); n.className = 'yf-muted'; n.textContent = yfT(p.mx_tags ? '元素別の生産計画は未公表' : '対象元素は未定'); box.appendChild(n); return box; }
  els.forEach((e) => {
    box.appendChild(window.yfElFlag(e, yfMapElName[e] || e, window.yfElKindCls[window.yfElKind(p, e)]));
  });
  return box;
};
// a capacity row for the whole project rather than for one element
window.yfCapIsAgg = (r) => window.yfElKey(r.element) === 'other';
// `els` on such a row (「NdPr|Dy|Tb」) = the elements it covers, so an event about other elements leaves it out
window.yfCapEls = (r) => String(r.els || '').split('|').filter(Boolean);
// 「1,500 t/年」; a figure in another unit keeps its unit (「1,000超 t（2024年）」)
window.yfCapText = (r) => (typeof r.capacity === 'number' ? d3.format(',')(r.capacity) : String(r.capacity)) + ' ' + yfT(r.unit);
window.yfCapTable = (pid, onlyEls) => {
  const box = document.createElement('div'); box.className = 'yf-cap';
  const filt = Array.isArray(onlyEls) && onlyEls.length ? onlyEls : null;
  const hd = document.createElement('p'); hd.className = 'yf-cap-h'; hd.textContent = yfT(filt ? '関係する元素の計画能力' : '元素別の計画能力'); box.appendChild(hd);
  const d = dash.data('capacity');
  const note = (t) => { const q = document.createElement('p'); q.className = 'yf-muted'; q.style.margin = '0'; q.textContent = t; box.appendChild(q); return box; };
  if (d.status !== 'ok') return note(d.status === 'error' ? yfT('能力データを読み込めませんでした。') : '—');
  const heavy = ['Dy', 'Tb', 'Sm', 'Gd', 'Y', 'Lu'];
  const hit = (el) => String(el).split('+').some((t) => filt.includes(t) || (filt.includes('HRE') && heavy.includes(t)));
  // the flag's kind follows the card's element flags (window.yfElKind) when the element is one of the project's el_tags,
  // so the same element looks the same in both places; products that are not in el_tags (TREO…) follow the row's status
  const P = dash.data('jp_projects'); const proj = P.status === 'ok' ? P.data.find((x) => x.id === pid) : null;
  const tags = proj ? String(proj.el_tags || '').split('|').filter(Boolean) : [];
  const yfCapKind = (r) => {
    const k = window.yfElKey(r.element);
    const tag = k && k !== 'other' ? (tags.includes(k) ? k : heavy.includes(k) && tags.includes('HRE') ? 'HRE' : null) : null;
    if (proj && tag) return window.yfElKindCls[window.yfElKind(proj, tag)];
    return r.status === 'actual' ? '' : r.status === 'planned' ? 'sched' : 'spec';
  };
  // rows not tied to one element (TREO, REO, RE酸化物, RE（対日出荷）, 混合炭酸希土, レアアース泥…) are shown whatever the filter, unless `els` says which elements they cover,
  // so the timeline, the map card and 元素ごとの案件 list the same figures for a project
  const rows = d.data.filter((r) => r.project === pid && (!filt || (window.yfCapIsAgg(r) ? !r.els || window.yfCapEls(r).some(hit) : hit(r.element))));
  if (!rows.length) return note(yfT(filt ? '関係する元素の能力は、公表値を確認できていません。' : '元素別の能力は、公表値を確認できていません。'));
  // one line per element: the whole capacity, the part for Japan (rows with jp) beside it, then what each figure is based on
  const lines = [];
  rows.filter((r) => !r.jp).forEach((r) => lines.push({ el: r.element, all: r, jp: rows.find((q) => q.jp && q.element === r.element) }));
  rows.filter((r) => r.jp && !lines.some((ln) => ln.jp === r)).forEach((r) => lines.push({ el: r.element, jp: r }));
  const anyJp = lines.some((ln) => ln.jp);
  const basis = (cell, r) => {
    const d1 = document.createElement('div'); d1.append(r.basis + '　');
    const u = /^https?:\/\//.test(String(r.url || '')) ? r.url : null;
    if (u) { const l = document.createElement('a'); l.href = u; l.target = '_blank'; l.rel = 'noopener'; l.textContent = r.source; d1.appendChild(l); } else d1.append(r.source || '');
    cell.appendChild(d1);
  };
  const tbl = document.createElement('table'); tbl.className = 'yf-cap-t';
  lines.forEach((ln) => {
    const tr = tbl.insertRow();
    tr.insertCell().appendChild(window.yfElFlag(ln.el, yfMapElName[ln.el] || yfT(ln.el), yfCapKind(ln.all || ln.jp)));
    const v = tr.insertCell(); v.className = 'v'; v.textContent = ln.all ? window.yfCapText(ln.all) : '—';
    if (anyJp) {
      const q = tr.insertCell(); q.className = 'v jpv';
      if (ln.jp) { const t = document.createElement('span'); t.className = 'jp'; t.textContent = yfT('日本向け'); q.append(t, ' ' + window.yfCapText(ln.jp)); }
    }
    const b = tr.insertCell(); b.className = 'b';
    [ln.all, ln.jp].forEach((r) => { if (r) basis(b, r); });
  });
  box.appendChild(tbl);
  return box;
};
// one filter for the world map and 元素ごとの案件: 区分 (yfMap.grps), 状態 (yfMap.sts) and 生産開始 (the timeline's period, yfTL.range)
window.yfProjOk = (p) => window.yfMap.grps.has(p.group) && window.yfMap.sts.has(yfMapKind(p)) && yfMapInRange(p.id);
const yfMapVisible = () => {
  const d = dash.data('jp_projects');
  if (d.status !== 'ok') return [];
  return d.data.filter(window.yfProjOk);
};
// click a project to show it; click an empty part of the map to clear the selection (id = null)
const yfMapPick = (id) => {
  window.yfMap.sel = id;
  ['map-chart', 'map-detail', 'map-cards'].forEach((n) => dash.draw(n));
  if (!window.yfMap.sel) return;
  // bring the detail card into view (only when it is not already fully visible)
  window.yfScrollTo('map-detail'); // the same landing as the timeline: just below the sticky app bar
};
window.yfMapPick = yfMapPick;
['Lynas', 'JOGMEC・商社', '日本国内', 'その他海外'].forEach((g, i) => dash.draw('mk' + i, (el) => { el.style.background = yfGrpColor(g); el.style.borderColor = yfGrpColor(g); }));

// a project's name / start of production without the bracketed part
window.yfShortName = (p) => p.name.replace(/\s*[（(].*?[）)]/g, '');
// a project's production-start events (the timeline's ◉ / ◎), in date order
const yfProdEvents = (pid) => {
  const J = dash.data('jp_events'), L = dash.data('lynas_events');
  return [...(J.status === 'ok' ? J.data.filter((r) => r.project === pid) : []), ...(L.status === 'ok' ? L.data.filter((r) => window.yfLynasSiteToProject(r.site) === pid) : [])]
    .filter((r) => r.milestone === 'production' && r.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
};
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
// always-on project notes, placed in screen space so they never overlap each other or the markers
const yfMapLabels = (svg, pts, W, H, hover) => {
  const narrow = W < 700, fs = narrow ? 9.5 : W < 1100 ? 10 : 11, lh = fs + 3, pad = 4; // a size smaller on mid-width maps, where the notes are crowded
  // vis: every marker on screen; the notes keep clear of all of them. On a phone the map is too small for every
  // project's note, so only the chosen project gets one (the cards below list them all)
  const vis = pts.filter((o) => o.x >= -4 && o.x <= W + 4 && o.y >= -4 && o.y <= H + 4);
  const noted = W >= 560 ? vis : vis.filter((o) => o.sel);
  const short = noted.length > (W < 1000 ? 6 : yfMapMaxFull); // full notes need room: below 1000px only a few of them fit
  document.querySelectorAll('[data-map-short]').forEach((n) => { n.hidden = !short; });
  document.querySelectorAll('[data-map-full]').forEach((n) => { n.hidden = short; });
  const layer = svg.append('g').attr('class', 'yf-map-notes');
  const lines = layer.append('g'), boxes = layer.append('g');
  const items = noted.map((o) => {
    const p = o.p;
    // wide: name / country・stage｜who is behind it (Lynas, JOGMEC, trading houses…) / production start — three rows,
    // so the notes are no taller than before
    const brief = short && !o.sel, minor = brief && yfMapKind(p) === 'other';
    const rows = brief ? [[window.yfFlag(p.country) + ' ' + window.yfShortName(p), minor ? '' : yfShortStart(p)]] : narrow ? [p.name.replace(/[（(].*?[）)]/g, '') + '｜' + (yfShortStart(p) || '—')] : [p.name, [window.yfFlag(p.country) + ' ' + p.stage, window.yfWho(p)], yfT('生産開始 ') + (p.prod_ym || '—')];
    const g = boxes.append('g').style('cursor', 'pointer').on('click', (ev) => { ev.stopPropagation(); yfMapPick(p.id); });
    g.attr('class','yf-maplabel');
    const rect = g.append('rect').attr('rx', 5).style('fill', 'var(--color-bg)').style('fill-opacity', 0.94)
      .style('stroke', o.sel ? 'var(--color-fg)' : o.col).style('stroke-width', o.sel ? 1.8 : 1);
    if (brief) hover(g, o);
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
    let w = 0; g.selectAll('text').each(function () { w = Math.max(w, this.getComputedTextLength ? this.getComputedTextLength() : String(this.textContent).length * fs * 0.6); });
    if (!w) w = Math.max(...rows.map((t) => (Array.isArray(t) ? t.join('｜') : t).length)) * fs * 0.95;
    if (brief && rows[0][1]) w += 6; // the gap (dx) before the start of production is not in the text length
    // element flags (wide notes): which elements the project produces, in the same three kinds as on 元素ごとの案件 —
    // filled = 生産中・実績あり, solid outline = 生産開始の予定・目標あり, dashed outline = 計画段階
    // drawn when the map is at least 1100px wide; on narrower maps the notes are already crowded, and the cards below show the flags
    const els = W < 1100 || minor ? [] : String(p.el_tags || '').split('|').filter(Boolean);
    let extra = 0;
    if (els.length) {
      const fy = pad + rows.length * lh + 1, fh = fs + 3, ffs = fs - 1;
      let fx = pad;
      els.forEach((e) => {
        const k = window.yfElKind(p, e), c = window.yfElColor(e);
        const fg = g.append('g');
        const r = fg.append('rect').attr('x', fx).attr('y', fy).attr('height', fh).attr('rx', fh / 2)
          .style('fill', k === 'done' ? `color-mix(in srgb, ${c} 18%, var(--color-bg))` : 'var(--color-bg)')
          .style('stroke', c).style('stroke-width', 1).style('stroke-dasharray', k === 'spec' ? '2.5 1.8' : null).style('opacity', k === 'spec' ? 0.85 : 1);
        fg.append('circle').attr('cx', fx + 6).attr('cy', fy + fh / 2).attr('r', 2.6)
          .style('fill', k === 'done' ? c : 'none').style('stroke', k === 'done' ? null : c).style('stroke-width', k === 'done' ? null : 1.1);
        const t = fg.append('text').attr('x', fx + 11).attr('y', fy + fh / 2 + ffs * 0.36).style('font-size', ffs + 'px').style('fill', 'var(--color-fg)')
          .style('font-weight', 'var(--cds-font-weight-medium)').text(yfMapElName[e] || e);
        const tw = (t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0) || String(yfMapElName[e] || e).length * ffs * 0.6;
        r.attr('width', tw + 16);
        fx += tw + 16 + 3;
      });
      w = Math.max(w, fx - 3 - pad);
      extra = fh + 3;
    }
    const bw = Math.ceil(w) + pad * 2, bh = rows.length * lh + pad * 2 - 3 + extra;
    rect.attr('width', bw).attr('height', bh);
    return { o, g, rect, bw, bh };
  });
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const ovl = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const marks = vis.map((o) => ({ x: o.x - 10, y: o.y - 10, w: 20, h: 20 }));
  marks.push({ x: W - 56, y: 0, w: 56, h: 122 }); // zoom buttons
  // does the segment p→q pass through box b (shrunk by e so touching an edge does not count)? exact slab test
  const segBox = (p, q, b, e = 0.5) => {
    const x0 = b.x + e, x1 = b.x + b.w - e, y0 = b.y + e, y1 = b.y + b.h - e;
    if (x1 <= x0 || y1 <= y0) return false;
    let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
    const clip = (pp, qq) => { if (pp === 0) return qq >= 0; const r = qq / pp; if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
    return clip(-dx, p[0] - x0) && clip(dx, x1 - p[0]) && clip(-dy, p[1] - y0) && clip(dy, y1 - p[1]) && t0 < t1;
  };
  // distance from point m to segment p→q
  const segDist = (p, q, m) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy; const t = L ? Math.max(0, Math.min(1, ((m[0] - p[0]) * dx + (m[1] - p[1]) * dy) / L)) : 0; return Math.hypot(p[0] + t * dx - m[0], p[1] + t * dy - m[1]); };
  const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  const leader = (o, b) => [[o.x, o.y], [Math.max(b.x, Math.min(o.x, b.x + b.w)), Math.max(b.y, Math.min(o.y, b.y + b.h))]];
  // crowded markers first: they have the fewest good spots
  const crowd = (it) => vis.filter((q) => Math.hypot(q.x - it.o.x, q.y - it.o.y) < 140).length;
  items.sort((a, b) => (b.o.sel - a.o.sel) || crowd(b) - crowd(a));
  const radii = short ? [14, 22, 32, 45, 60, 80, 105, 135, 170, 210, 270, 340] : [14, 30, 55, 85, 120, 160, 210, 270, 340];
  const near = short ? 6 : narrow ? 10 : 26; // how close another marker may come to a note
  // candidate spots around each marker (rings × 24 directions), the box anchored by the corner/edge nearest the marker
  items.forEach((it) => {
    it.cands = [];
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
        b.seg = leader(it.o, b); b.base = short ? r * 3 + r * r / 12 : ri * 60 + r * 1.2; // short notes fit near their markers, so long lines cost much more
        // fixed costs: zoom buttons and markers under the box, other markers next to the box or on its line
        marks.forEach((q) => { if (hit(b, q)) b.base += 3000 + ovl(b, q) * 4; });
        vis.forEach((q) => {
          if (q === it.o) return;
          if (hit({ x: x - near, y: y - near, w: it.bw + near * 2, h: it.bh + near * 2 }, { x: q.x, y: q.y, w: 0.1, h: 0.1 })) b.base += 700;
          if (segDist(b.seg[0], b.seg[1], [q.x, q.y]) < 9) b.base += 900;
        });
        it.cands.push(b);
        });
      }
    });
  });
  // cheapest first, so pick() can stop as soon as a spot's fixed cost alone is above the best total
  if (short) items.forEach((it) => it.cands.sort((a, b) => a.base - b.base));
  // cost of putting `it` at box b, given where the other notes are now. A leader line running through another note
  // (either way round) is the worst after notes overlapping each other, so a line never reads as pointing at the wrong note.
  // The farthest spot of a short note costs about 11,000 by its distance alone, so its clashes must cost more than that:
  // otherwise two notes on top of each other are cheaper than one long line.
  const lineW = short ? 25000 : narrow ? 4000 : 9000, crossW = short ? 5000 : 1500;
  let noteW = short ? 40000 : 5000;
  const cost = (it, b, others) => {
    let c = b.base;
    others.forEach((q) => {
      const ob = q.box;
      if (hit(b, ob)) c += noteW + ovl(b, ob) * 4;
      // a line through another note weighs more than two notes touching on wide maps; on narrow maps (one-line notes,
      // little room) notes overlapping each other is the worse of the two, so the line weighs less there
      if (segBox(b.seg[0], b.seg[1], ob)) c += lineW;
      if (segBox(ob.seg[0], ob.seg[1], b)) c += lineW;
      if (cross(b.seg[0], b.seg[1], ob.seg[0], ob.seg[1])) c += crossW;
    });
    return c;
  };
  const fallback = (it) => { const b = { x: Math.min(Math.max(2, it.o.x + 12), W - it.bw - 2), y: Math.min(Math.max(2, it.o.y - it.bh / 2), H - it.bh - 2), w: it.bw, h: it.bh, base: 0 }; b.seg = leader(it.o, b); return b; };
  const pick = (it, others) => { let best = null, bc = Infinity; for (const b of it.cands) { if (short && b.base >= bc) break; const c = cost(it, b, others); if (c < bc) { bc = c; best = b; } } return best || fallback(it); };
  // greedy placement in a given order, then rounds of re-placing each note against all the others until nothing improves
  const solve = (order) => {
    const done = [];
    order.forEach((it) => { it.box = pick(it, done); done.push(it); });
    for (let round = 0; round < 8; round++) {
      let moved = false;
      order.forEach((it) => {
        const others = order.filter((q) => q !== it);
        const nb = pick(it, others);
        if (nb !== it.box && cost(it, nb, others) < cost(it, it.box, others) - 1) { it.box = nb; moved = true; }
      });
      if (!moved) break;
    }
    // moving one note at a time can get stuck with a clash: take a clashing note out together with the notes around it and
    // put them back in turn, the clashing one first; keep the result when the group as a whole costs less
    const sum = () => { let c = 0; order.forEach((it, i) => { c += it.box.base + pairs(it, order.slice(i + 1)); }); return c; };
    const pairs = (it, others) => cost(it, it.box, others) - it.box.base;
    // full notes: only when two of them still overlap, and then an overlap weighs as much as between short notes
    const clash = !short && order.some((it, i) => order.slice(i + 1).some((q) => ovl(it.box, q.box) > 0));
    if (clash) noteW = 40000;
    if (short || clash) for (let round = 0; round < 3; round++) {
      const bad = order.filter((it) => pairs(it, order.filter((q) => q !== it)) > 0);
      if (!bad.length) break;
      let better = false;
      bad.forEach((it) => {
        if (pairs(it, order.filter((q) => q !== it)) === 0) return;
        const before = sum(), old = order.map((q) => q.box);
        const grp = order.filter((q) => q !== it).sort((p, q) => Math.hypot(p.o.x - it.o.x, p.o.y - it.o.y) - Math.hypot(q.o.x - it.o.x, q.o.y - it.o.y)).slice(0, 5);
        const kept = order.filter((q) => q !== it && !grp.includes(q));
        [it, ...grp].forEach((q) => { q.box = pick(q, kept); kept.push(q); });
        [it, ...grp].forEach((q) => { q.box = pick(q, order.filter((s) => s !== q)); });
        if (sum() < before - 1) better = true; else order.forEach((q, i) => { q.box = old[i]; });
      });
      if (!better) break;
    }
    // total: each note's own cost plus each pair counted once
    let total = 0;
    order.forEach((it, i) => { total += it.box.base; order.slice(i + 1).forEach((q) => { total += cost({}, Object.assign({}, it.box, { base: 0 }), [q]); }); });
    return { total, boxes: order.map((it) => [it, it.box]) };
  };
  // a few starting orders (crowded first, left to right, top to bottom); keep the layout with the lowest total cost
  const orders = [items.slice(), items.slice().sort((a, b) => a.o.x - b.o.x), items.slice().sort((a, b) => a.o.y - b.o.y)];
  let bestRun = null;
  orders.forEach((ord) => { const r = solve(ord); if (!bestRun || r.total < bestRun.total) bestRun = r; });
  bestRun.boxes.forEach(([it, box]) => { it.box = box; });
  items.forEach((it) => {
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
  });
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
    if (B.status !== 'ok' || P.status !== 'ok') {
      const bad = [B, P].find((d) => d.status === 'error');
      if (bad || (B.status !== 'loading' && P.status !== 'loading')) { el.classList.remove('dash-skeleton'); m.svg.selectAll('*').remove(); m.svg.attr('height', 40).append('text').attr('x', 8).attr('y', 24).style('fill', 'var(--color-fg-muted)').text(bad ? yfT('地図のデータを読み込めませんでした。') : '—'); }
      return;
    }
    el.classList.remove('dash-skeleton');
    const W = el.clientWidth || 800;
    const H = Math.max(300, Math.round(W * (W < 700 ? 0.75 : 0.56)));
    const svg = m.svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    svg.selectAll('*').remove();
    if (!m.features || m.featSrc !== B.data) {
      m.features = B.data.map((r) => ({ type: 'Feature', properties: { name: r.name }, geometry: typeof r.geometry === 'string' ? JSON.parse(r.geometry) : r.geometry }));
      m.featSrc = B.data;
    }
    const fc = { type: 'FeatureCollection', features: m.features };
    const proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], fc);
    const path = d3.geoPath(proj);
    m.proj = proj; m.W = W; m.H = H;
    const root = svg.append('g').attr('transform', m.t);
    root.append('rect').attr('x', -W * 4).attr('y', -H * 4).attr('width', W * 9).attr('height', H * 9).style('fill', 'var(--map-sea)');
    root.append('path').attr('d',path(d3.geoGraticule().step([20,20])()))
      .attr('fill','none').attr('stroke','var(--map-grid)').attr('stroke-width',0.6/m.t.k);
    const vis = yfMapVisible();
    // the countries of the projects shown (after the filters) are tinted; country names in jp_projects → names in the base map
    const countries = { 'オーストラリア':'Australia','マレーシア':'Malaysia','米国':'United States of America','ブラジル':'Brazil','ベトナム':'Vietnam','フランス':'France','ナミビア':'Namibia','日本':'Japan','インド':'India','カザフスタン':'Kazakhstan','ラオス':'Laos','カンボジア':'Cambodia','アンゴラ':'Angola','カナダ':'Canada' };
    const hosts = new Set(vis.flatMap(p => p.country.split('・').map(c => countries[c])));
    root.append('g').selectAll('path').data(m.features).join('path').attr('d', path)
      .style('fill', f => hosts.has(f.properties.name) ? 'var(--map-host)' : 'var(--map-land)')
      .style('stroke', 'var(--map-coast)').style('stroke-width', 0.65 / m.t.k);
    const k = m.t.k, s = window.yfMap;
    const mk = root.append('g');
    const pts = [];
    vis.slice().sort((a, b) => (a.id === s.sel) - (b.id === s.sel)).forEach((p) => {
      const [px, py] = proj([Number(p.lon), Number(p.lat)]);
      const col = yfGrpColor(p.group), sel = s.sel === p.id;
      const g = mk.append('g').attr('transform', `translate(${px},${py})`).style('cursor', 'pointer').attr('tabindex', 0).attr('role', 'button').attr('aria-label', p.name);
      // ◉ production started, ◎ production start planned; otherwise small ● / ○ / dashed ○ by status
      const mkind = yfMapKind(p); // the same kinds as the 状態 filter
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
      g.on('click', (ev) => { ev.stopPropagation(); yfMapPick(p.id); })
        .on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); yfMapPick(p.id); } });
      pts.push({ p, g, x: m.t.applyX(px), y: m.t.applyY(py), col, sel });
    });
    // what the short notes leave out, in a note beside the pointer's marker or note
    const hover = (g, o) => g.on('pointermove.tip', (ev) => {
      const p = o.p, add = (t, st) => { const d = m.tip.append('div').text(t); if (st) d.style('font-weight', 'var(--cds-font-weight-medium)'); return d; };
      m.tip.style('display', null).html('');
      add(p.name, true); add(window.yfFlag(p.country) + ' ' + p.stage); add(window.yfWho(p)).style('color', o.col); add(yfT('生産開始 ') + (p.prod_ym || '—'));
      const els = String(p.el_tags || '').split('|').filter(Boolean); const nm = (es) => es.map((e) => (e === 'HRE' ? 'HRE' : yfMapElName[e] || e)).join(yfT('・')), sp = yfSplitStarts(p);
      if (sp.length) sp.forEach(({ els: es, r }) => add((r.status === 'done' ? '◉ ' : '◎ ') + nm(es) + '　' + r.date_label)); // each group of elements with its own start
      else if (els.length) add(nm(els));
      const [x, y] = d3.pointer(ev, el), tw = m.tip.node().offsetWidth, th = m.tip.node().offsetHeight;
      m.tip.style('left', Math.max(0, x + 16 + tw > el.clientWidth ? x - 16 - tw : x + 16) + 'px').style('top', Math.max(0, Math.min(y + 14, el.clientHeight - th)) + 'px');
    }).on('pointerleave.tip', () => m.tip.style('display', 'none'));
    m.tip.style('display', 'none');
    pts.forEach((o) => hover(o.g, o));
    yfMapLabels(svg, pts, W, H, hover);
    if (!m.zoom) {
      m.zoom = d3.zoom().scaleExtent([1, 12]).on('zoom', (ev) => { m.t = ev.transform; dash.draw('map-chart'); });
      svg.call(m.zoom);
      // a click on an empty part of the map clears the selection (d3.zoom swallows the click that ends a drag)
      svg.on('click.clear', () => { if (window.yfMap.sel) yfMapPick(null); });
      svg.on('wheel.zoom', null).on('dblclick.zoom', null);
      window.yfMapReset = () => { m.t = d3.zoomIdentity; svg.property('__zoom', d3.zoomIdentity); dash.draw('map-chart'); };
      window.yfMapZoomBy = (f) => { m.zoom.scaleBy(svg, f, [m.W / 2, m.H / 2]); };
      window.yfMapFocus = (lon, lat, kk) => {
        const [x, y] = m.proj([lon, lat]);
        const t = d3.zoomIdentity.translate(m.W / 2 - x * kk, m.H / 2 - y * kk).scale(kk);
        m.t = t; svg.property('__zoom', t); dash.draw('map-chart');
      };
    }
    m.zoom.extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]]);
    if (m.lastW && m.lastW !== W) { m.t = d3.zoomIdentity; svg.property('__zoom', d3.zoomIdentity); }
    m.lastW = W;
  },
});

const yfLynasSiteToProject = (site) => {
  const s = String(site || '');
  if (s.startsWith('Mt Weld')) return 'mtweld';
  if (s.startsWith('Kalgoorlie')) return 'kalgoorlie';
  if (s.startsWith('Kuantan') || s.startsWith('Kelantan')) return 'kuantan';
  if (s.startsWith('Seadrift')) return 'seadrift';
  if (s.startsWith('Caldeira')) return 'caldeira';
  if (s.startsWith('Vietnam')) return 'vietnam_ls';
  return null;
};
window.yfLynasSiteToProject = yfLynasSiteToProject;
dash.draw('map-detail', (el) => {
  const P = dash.data('jp_projects');
  el.replaceChildren();
  const p = P.status === 'ok' ? P.data.find((r) => r.id === window.yfMap.sel) : null;
  if (!p) { const q = document.createElement('p'); q.className = 'yf-muted'; q.style.margin = '0'; q.textContent = yfT('地図の印か下のカードを選ぶと、ここに詳細と関連する出来事を表示します。'); el.appendChild(q); return; }
  const h = document.createElement('h3'); h.style.margin = '0'; h.textContent = p.name;
  h.append(...window.yfProjTags(p, yfMapKind(p)));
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
      a.addEventListener('click', (ev) => { ev.preventDefault(); window.yfTL.sel = e.key; window.yfTL.focusProject = p.group === 'Lynas' ? null : p.id; window.yfTL.range = 'all'; const f = window.yfTLFind(e.key); if (f && f.r) window.yfTL.sts.add(window.yfTLKind(f.r)); if (window.yfTLSync) window.yfTLSync(); window.yfShowTab('timeline'); });
      li.appendChild(a);
      // the elements each event concerns, as in the timeline's list
      const els = String(e.els || '').split('|').filter(Boolean);
      if (els.length) { const f = document.createElement('span'); f.className = 'yf-muted'; f.textContent = '　' + yfT('［') + els.map((x) => (x === 'HRE' ? yfT('重希土類（全般）') : yfMapElName[x] || x)).join(yfT('・')) + yfT('］'); li.appendChild(f); }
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
    const dot = document.createElement('i'); dot.style.background = yfGrpColor(p.group);
    grp.append(dot, yfT(p.group));
    gp.append(...window.yfProjTags(p, yfMapKind(p)), grp);
    const whoTxt = window.yfWho(p);
    if (whoTxt && whoTxt !== yfT(p.group)) { const who = document.createElement('span'); who.className = 'who'; who.style.color = yfGrpColor(p.group); who.textContent = whoTxt; gp.appendChild(who); }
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
    c.addEventListener('click', () => yfMapPick(p.id));
    el.appendChild(c);
  });
});
// the 区分・状態・生産開始 buttons exist on the world map and on 元素ごとの案件: one state, every copy of a button kept in step
window.yfMapRangeSync = () => {
  const rg = window.yfTL ? window.yfTL.range : 'all', s = window.yfMap;
  document.querySelectorAll('[data-mrange]').forEach((q) => q.setAttribute('aria-pressed', String(q.dataset.mrange === rg)));
  document.querySelectorAll('[data-grp]').forEach((q) => q.setAttribute('aria-pressed', String(s.grps.has(q.dataset.grp))));
  document.querySelectorAll('[data-st]').forEach((q) => q.setAttribute('aria-pressed', String(s.sts.has(q.dataset.st))));
};
const yfProjRedraw = () => { window.yfMapRangeSync(); ['map-chart', 'map-cards', 'mx-table'].forEach((n) => dash.draw(n)); };
window.yfProjRedraw = yfProjRedraw;
document.querySelectorAll('[data-grp]').forEach((b) => b.addEventListener('click', () => {
  const s = window.yfMap.grps, g = b.dataset.grp;
  if (s.has(g)) { if (s.size > 1) s.delete(g); } else s.add(g);
  yfProjRedraw();
}));
document.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
  const s = window.yfMap.sts, g = b.dataset.st;
  if (s.has(g)) { if (s.size > 1) s.delete(g); } else s.add(g);
  yfProjRedraw();
}));
document.querySelectorAll('[data-mrange]').forEach((b) => b.addEventListener('click', () => {
  window.yfTL.range = b.dataset.mrange;
  if (window.yfTLSync) window.yfTLSync(); // redraws the timeline and, through it, the map and 元素ごとの案件
}));
window.yfMapRangeSync();
document.querySelectorAll('#map-reset').forEach((b) => b.addEventListener('click', () => { if (window.yfMapReset) window.yfMapReset(); }));
document.querySelectorAll('.yf-zoom [data-zoom]').forEach((b) => b.addEventListener('click', () => {
  const z = b.dataset.zoom;
  if (z === 'reset') { if (window.yfMapReset) window.yfMapReset(); } else if (window.yfMapZoomBy) window.yfMapZoomBy(z === 'in' ? 1.6 : 1 / 1.6);
}));
