// ---- 脱中国化の達成見込み (mx-years, mx-time): when each new source starts producing for Japan, and when demand is first met, per scenario ----
// Half-year steps (上期 = Jan–Jun, 下期 = Jul–Dec). The ramp-up assumptions are yearly, so a year is narrowed to a half
// only when a disclosed production start (the timeline's ◉ / ◎ events) of that source and element falls in that year;
// otherwise the whole year (上期〜下期) is shown.
const yfMXYears = window.yfFCYears; // the forecast period (forecast-model.js)
const yfMXY0 = yfMXYears[0], yfMXY1 = yfMXYears[yfMXYears.length - 1];
// Gd is left out: there is no figure for Japan's demand, as on the forecast tab
const yfMXTimeEls = ['Y', 'Dy', 'Tb', 'Sm', 'NdPr'];
const yfMXHalf = (y, h) => (y - yfMXY0) * 2 + h; // slot index: first year 上 = 0
const yfMXLabel = (t) => (!t ? yfTf('{y}年までに届かない', { y: yfMXY1 }) : t.running ? yfTf('生産中（{y}年より前から）', { y: yfMXY0 }) : t.h == null ? yfTf('{y}年', { y: t.y }) : yfTf(t.h ? '{y}年下期' : '{y}年上期', { y: t.y }));
const yfMXTimeRows = () => {
  const A = dash.data('forecast_assumptions'), F = dash.data('forecast');
  const LE = dash.data('lynas_events'), JE = dash.data('jp_events');
  if (A.status !== 'ok' || F.status !== 'ok') return null;
  const AD = window.yfFCOn(window.yfFCAssump(A.data)); // the user's adjustments to 基本 and the 見通し未確定 switch, as on the forecast tab
  // disclosed production starts of a source for an element
  const events = (src, e) => {
    // a magnet plant starting up is not the start of oxide supply, so those events do not count here
    const has = (r) => r.milestone === 'production' && String(r.elements || '').split('|').includes(e) && !String(r.elements || '').split('|').includes('NdFeB'); // magnet events (NdFeB) are not oxide production
    if (src.startsWith('Lynas')) return LE.status === 'ok' ? LE.data.filter(has) : [];
    const pid = src.startsWith('Caremag') ? 'caremag' : src.startsWith('MP') ? 'mountainpass' : null;
    return pid && JE.status === 'ok' ? JE.data.filter((r) => r.project === pid && has(r)) : [];
  };
  const out = [];
  yfMXTimeEls.forEach((e) => {
    const rows = [];
    const srcs = [...new Set(AD.filter((a) => a.element === e && !a.source.startsWith('その他') && !window.yfFCIsCN(a.source)).map((a) => a.source))];
    srcs.forEach((src) => {
      const evs = events(src, e);
      const when = (sc) => {
        const a = AD.find((x) => x.element === e && x.source === src && x.scenario === sc);
        if (!a || !(Number(a.share) > 0)) return null;
        // an assumed start (projects without a firm outlook: year and half set per scenario) wins over the ramp and the events
        if (a.start_y != null) return { y: Number(a.start_y), h: Number(a.start_h) || 0 };
        const y = yfMXYears.find((yy) => Number(a['r' + yy]) > 0);
        if (!y) return null;
        const ev = evs.find((r) => Number(String(r.date).slice(0, 4)) === y);
        if (ev) return { y, h: Number(String(ev.date).slice(5, 7) || 1) > 6 ? 1 : 0 };
        if (y === yfMXY0 && evs.some((r) => Number(String(r.date).slice(0, 4)) < yfMXY0)) return { y, h: 0, running: true };
        if (y === yfMXY0 && !evs.length) return { y, h: 0, running: true };
        return { y, h: null };
      };
      const k = window.yfFCKey(src);
      rows.push({ label: yfT(src.replace('（日本向け）', '')) + yfT('：日本向けの生産開始'), short: yfT(src.replace('（日本向け）', '')), k, opt: when('楽観'), mid: when('基本'), pes: when('悲観') });
    });
    const d = window.yfShDemand(e); // the demand set on 供給予測, as in every other tab
    if (d) {
      // the judgement includes the Chinese-origin detour imports where the forecast has them (Y; the user's decision, 2026-12-14)
      const fr = F.data.filter((x) => x.element === e);
      const withCN = fr.some((x) => x.cn > 0);
      const met = (sc, cn) => { const y = yfMXYears.find((yy) => { const r = fr.find((x) => x.scenario === sc && x.year === String(yy)); return r && window.yfMet(r.total + (cn ? r.cn || 0 : 0), d); }); return y ? { y, h: null } : null; };
      const when = (sc) => met(sc, true);
      rows.push({ label: yfT(withCN ? '供給（中国産迂回分を含む）が需要の100%に届く' : '非中国の供給が需要の100%に届く'), short: yfT('需要100%'), k: 'dem', withCN, alone: withCN && ['楽観', '基本', '悲観'].map((sc) => met(sc, false)), opt: when('楽観'), mid: when('基本'), pes: when('悲観') });
    }
    out.push({ e, dem: d, rows });
  });
  return out;
};
// 国内需要の100%に初めて届く年: the timeline's 需要の100% rows as a table (the same inputs and threshold)
dash.draw('mx-years', (el) => {
  const data = yfMXTimeRows(), note = document.getElementById('mx-years-note');
  const t = d3.select(el).html('');
  if (!data) { note.hidden = true; t.append('tbody').append('tr').append('td').text(yfT('前提データを読み込めませんでした。')); return; }
  const scs = [['opt', '楽観'], ['mid', '基本'], ['pes', '悲観']];
  const hr = t.append('thead').append('tr');
  hr.append('th').attr('scope', 'col').text(yfT('元素'));
  scs.forEach(([k, l]) => hr.append('th').attr('scope', 'col').attr('class', k).text(yfT(l)));
  const tb = t.append('tbody'), notes = new Set();
  data.forEach((g) => {
    const r = g.rows.find((x) => x.k === 'dem'), tr = tb.append('tr');
    const th = tr.append('th').attr('scope', 'row');
    th.append('i').attr('class', 'yf-eldot').attr('data-el', g.e);
    th.append('b').text(g.e + (r && r.withCN ? '*' : ''));
    th.append('small').text((window.yfShEls.find(([e]) => e === g.e) || ['', ''])[1].slice(g.e.length).replace(/[（）()]/g, '').trim());
    // what the years would be by non-Chinese supply alone
    if (r && r.withCN) { const [opt, mid, pes] = r.alone.map((t) => (t ? String(t.y) : yfT('未達'))); notes.add('* ' + yfTf('Yは中国産迂回輸入分を含む（非中国産だけなら 楽観 {opt}／基本 {mid}／悲観 {pes}）', { opt, mid, pes })); }
    scs.forEach(([k]) => {
      const td = tr.append('td').attr('class', k);
      if (!r) { td.text('—').attr('title', yfT('需要データなし')); return; }
      td.attr('title', yfMXLabel(r[k]));
      if (!r[k]) { td.append('span').attr('class', 'cov-below').text(yfT('未達')); notes.add(yfTf('未達＝{y}年までに国内需要の100%に届かない', { y: yfMXY1 })); return; }
      td.append('strong').text(r[k].y);
      const sc = td.append('span').attr('class', 'cov-scale').attr('aria-hidden', 'true'); // where the year falls in the forecast period
      yfMXYears.forEach((y) => sc.append('i').classed('hit', y === r[k].y));
    });
  });
  if (Object.keys(window.yfShDem).length) notes.add(yfTf('供給予測タブで変えた需要で計算：{list}', { list: data.filter((g) => g.e in window.yfShDem).map((g) => g.e + ' ' + (g.dem ? d3.format(',')(g.dem) + ' t' : '—')).join(yfT('、')) }));
  note.textContent = [...notes].join(' ／ ');
  note.hidden = !notes.size; // set once, at the end: hiding and showing it again would ask for another redraw (js/dash-runtime.mjs)
});
// elements whose project rows are hidden (the −／＋ button at each element's name): all of them at first; the 需要の100% row always stays
window.yfMXFold = new Set(yfMXTimeEls);
const yfMXToggle = (e) => {
  const f = window.yfMXFold;
  if (f.has(e)) f.delete(e); else f.add(e);
  dash.draw('mx-time');
  const b = document.querySelector(`#mx-time .yf-mx-fold[data-e="${e}"]`); // the chart was drawn anew: keep the keyboard focus on the button
  if (b) b.focus({ preventScroll: true });
};
// an svg text that would run past maxW: first a smaller font (down to minPx), then the end cut with 「…」; the full text stays
// as a tooltip. For the one-line labels of the narrow (phone) charts
window.yfFitText = (t, maxW, minPx = 9.5) => {
  const n = t.node(), len = () => (n.getComputedTextLength ? n.getComputedTextLength() : 0);
  if (!len() || len() <= maxW) return;
  const full = n.textContent;
  let px = parseFloat(getComputedStyle(n).fontSize) || 12;
  while (len() > maxW && px > minPx) { px = Math.max(minPx, px - 0.5); t.style('font-size', px + 'px'); }
  const last = n.lastChild && n.lastChild.nodeType === 1 ? d3.select(n.lastChild) : t; // the tspan with the name, when there is one
  let s = last.text();
  while (len() > maxW && s.length > 2) { s = s.slice(0, -1); last.text(s + '…'); }
  if (len() > 0 && s !== full) t.append('title').text(full);
};
// ---- mx-time: a row per source and per element's demand, over the half-years ----
// The functions below share one object, c = { svg, tip, W, H, narrow, …the measures of yfMXTimeScale, tap }.
const yfMXCol = (k) => (k === 'dem' || k === 'other' ? 'var(--color-ok)' : window.yfFCCol(k));
const yfMXInk = (k) => (k === 'mp' ? 'color-mix(in srgb, ' + dash.colors[1] + ' 80%, var(--color-fg))' : k === 'carina' ? 'color-mix(in srgb, ' + dash.colors[4] + ' 80%, var(--color-fg))'
  : yfMXCol(k).startsWith('var(--fc-') ? 'color-mix(in srgb, ' + yfMXCol(k) + ' 70%, var(--color-fg))' : yfMXCol(k));
const yfMXShown = (g) => (window.yfMXFold.has(g.e) ? g.rows.filter((r) => r.k === 'dem') : g.rows);
// the measures of the chart at width W; sx / sEnd = where a half-year slot starts / ends
const yfMXTimeScale = (W) => {
  const narrow = W < 860; // below this the 280px name column leaves too little room for the years
  const nSlots = yfMXYears.length * 2 + 1; // the half-years + "not by the last year"
  // narrow (phone): a slim name column beside the chart, like on wider screens; each row is only the band and the dot,
  // and the exact half-years come up when the row is tapped. The last slot (「届かない」) is wider there, for its heading.
  const labW = narrow ? Math.round(Math.min(96, W * 0.27)) : 280, x0 = labW + 8, x1 = W - 6;
  const lastW = narrow ? 34 : 0, sw = (x1 - x0 - lastW) / (nSlots - (narrow ? 1 : 0));
  const sx = (i) => x0 + i * sw;
  const sEnd = (i) => (narrow && i === nSlots - 1 ? x1 : sx(i) + sw);
  // a timing → [first slot, last slot] (a whole year covers both halves; "not by 2032" is the last slot)
  const span = (t) => (!t ? [nSlots - 1, nSlots - 1] : t.h == null ? [yfMXHalf(t.y, 0), yfMXHalf(t.y, 1)] : [yfMXHalf(t.y, t.h), yfMXHalf(t.y, t.h)]);
  return { W, narrow, nSlots, labW, x1, lastW, sw, sx, sEnd, span, rowH: narrow ? 24 : 40, headH: 22, gapH: 12, axisH: 34 };
};
// axis: years on top, 上 / 下 below; alternate shading per year
const yfMXTimeAxis = (c) => {
  const { svg, H, narrow, sx, sw, axisH } = c;
  yfMXYears.forEach((yy, i) => {
    svg.append('rect').attr('x', sx(i * 2)).attr('y', axisH - 4).attr('width', sw * 2).attr('height', H - axisH + 4).style('fill', i % 2 ? 'transparent' : 'var(--color-panel)').style('opacity', 0.6);
    // narrow: the years as 「'26」 (four digits do not fit two half-year slots)
    svg.append('text').attr('x', sx(i * 2) + sw).attr('y', 12).attr('text-anchor', 'middle').style('font-size', narrow ? '10.5px' : 'var(--cds-font-size-caption)').style('fill', 'var(--color-fg)').style('font-weight', 'var(--cds-font-weight-medium)').text(narrow ? "'" + String(yy).slice(2) : yy);
    if (!narrow) ['上', '下'].forEach((hh, h) => svg.append('text').attr('x', sx(i * 2 + h) + sw / 2).attr('y', 26).attr('text-anchor', 'middle').style('font-size', '10px').style('fill', 'var(--cds-text-secondary)').text(yfT(hh)));
    svg.append('line').attr('x1', sx(i * 2 + 1)).attr('x2', sx(i * 2 + 1)).attr('y1', axisH - 4).attr('y2', H).style('stroke', 'var(--cds-chart-grid)').style('stroke-dasharray', '2 3');
  });
};
// the heading of the last slot, 「届かない」
const yfMXTimeNever = (c) => {
  const { svg, W, H, narrow, nSlots, x1, lastW, sx, sw, axisH } = c;
  if (narrow) {
    // over the wide last slot, on two lines when it does not fit on one (Not / reached)
    const nr = yfT('届かない'), cx = (sx(nSlots - 1) + x1) / 2;
    const t = svg.append('text').attr('x', cx).attr('y', 12).attr('text-anchor', 'middle').style('font-size', '9.5px').style('fill', 'var(--color-bad)').text(nr);
    if (t.node().getComputedTextLength && t.node().getComputedTextLength() > lastW + 4 && nr.includes(' ')) {
      const [a, ...b] = nr.split(' '); t.text(a); svg.append('text').attr('x', cx).attr('y', 23).attr('text-anchor', 'middle').style('font-size', '9.5px').style('fill', 'var(--color-bad)').text(b.join(' '));
    }
    svg.append('line').attr('x1', sx(nSlots - 1)).attr('x2', sx(nSlots - 1)).attr('y1', axisH - 4).attr('y2', H).style('stroke', 'var(--cds-chart-grid)');
  } else {
    // centred over the last slot, but kept inside the chart where the slot is narrow
    [[yfTf('{y}年まで', { y: yfMXY1 }), 19], [yfT('届かない'), 31]].forEach(([txt, ty]) => {
      const t = svg.append('text').attr('x', sx(nSlots - 1) + sw / 2).attr('y', ty).attr('text-anchor', 'middle').style('font-size', '10px').style('fill', 'var(--color-bad)').text(txt);
      const w = t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0;
      if (sx(nSlots - 1) + sw / 2 + w / 2 > W - 2) t.attr('x', W - 2).attr('text-anchor', 'end');
    });
  }
};
// an element's heading at height y, with the button that folds its nProj project rows
const yfMXTimeHead = (c, g, y, nProj, fold) => {
  const { svg } = c;
  svg.append('circle').attr('cx', 26).attr('cy', y + 11).attr('r', 4.5).style('fill', window.yfElColor(g.e));
  const hd = svg.append('text').attr('x', 36).attr('y', y + 15).style('font-weight', 'var(--cds-font-weight-medium)').style('font-size', '13px').style('fill', 'var(--color-fg)')
    .text(g.e + (g.dem ? '　' + yfTf('需要 {n} t/年', { n: d3.format(',')(g.dem) }) : '　' + yfT('需要データなし')));
  if (fold) hd.append('tspan').attr('dx', 10).style('font-size', '11px').style('font-weight', 400).style('fill', 'var(--color-fg-muted)').text(yfTf('{n}案件を非表示', { n: nProj }));
  if (!nProj) return;
  // − hides the element's project rows, ＋ shows them again; the element's name is part of the button
  const act = yfTf(fold ? '{e}の案件を表示' : '{e}の案件を隠す', { e: g.e });
  const b = svg.append('g').attr('class', 'yf-mx-fold').attr('data-e', g.e).attr('tabindex', 0).attr('role', 'button').attr('aria-expanded', String(!fold)).attr('aria-label', act)
    .on('click', () => yfMXToggle(g.e))
    .on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); yfMXToggle(g.e); } });
  b.append('title').text(act);
  const hw = hd.node().getComputedTextLength ? hd.node().getComputedTextLength() : 160;
  b.append('rect').attr('class', 'hit').attr('x', 0).attr('y', y - 1).attr('width', 36 + hw + 6).attr('height', 24).attr('rx', 5);
  b.append('rect').attr('class', 'box').attr('x', 1).attr('y', y + 4).attr('width', 14).attr('height', 14).attr('rx', 3);
  b.append('path').attr('class', 'sign').attr('d', `M4.5,${y + 11}H11.5` + (fold ? `M8,${y + 7.5}V${y + 14.5}` : ''));
};
// range from the optimistic start to the pessimistic end, centred on cy: a line with an arrowhead at each end (←→);
// the line is dashed when the pessimistic scenario does not get there by 2032. → its ends and the x of 基本
const yfMXTimeBand = (c, r, cy) => {
  const { svg, sx, sEnd, span } = c, color = yfMXCol(r.k);
  const so = span(r.opt), sm = span(r.mid), sp = span(r.pes);
  const bx0 = sx(so[0]) + 2, bx1 = sEnd(sp[1]) - 2, ah = 7, aw = 4.5;
  if (r.k === 'dem') {
    // the band keeps the arrow-shaped ends; a dashed outline and a paler fill when the pessimistic scenario does not get there
    const bt = 6, tip2 = Math.min(ah, (bx1 - bx0) / 2);
    svg.append('path').attr('d', `M${bx0},${cy}L${bx0 + tip2},${cy - bt}H${bx1 - tip2}L${bx1},${cy}L${bx1 - tip2},${cy + bt}H${bx0 + tip2}Z`)
      .style('fill', color).style('fill-opacity', r.pes ? 0.5 : 0.28).style('stroke', color).style('stroke-width', 1.4).style('stroke-dasharray', r.pes ? null : '4 3');
  } else {
    svg.append('line').attr('x1', bx0 + ah - 1).attr('x2', Math.max(bx0 + ah - 1, bx1 - ah + 1)).attr('y1', cy).attr('y2', cy)
      .style('stroke', color).style('stroke-width', 2).style('stroke-dasharray', r.pes ? null : '4 3');
    svg.append('path').attr('d', `M${bx0},${cy}L${bx0 + ah},${cy - aw}L${bx0 + ah},${cy + aw}Z`).style('fill', color);
    svg.append('path').attr('d', `M${bx1},${cy}L${bx1 - ah},${cy - aw}L${bx1 - ah},${cy + aw}Z`).style('fill', color);
  }
  // 基本: a dot in the middle of its span
  const mx = (sx(sm[0]) + sEnd(sm[1])) / 2;
  svg.append('circle').attr('cx', mx).attr('cy', cy).attr('r', 5).style('fill', r.mid ? color : 'var(--color-bg)').style('stroke', color).style('stroke-width', 1.5);
  return { bx0, bx1, mx };
};
// the scenarios' texts: 楽観 at the left end, 基本 under the dot, 悲観 at the right end (merged when they are the same)
const yfMXTimeParts = (r, { bx0, bx1, mx }) => {
  const lab = (k, t) => yfT(k) + ' ' + yfMXLabel(t);
  const same = (a, b) => yfMXLabel(a) === yfMXLabel(b);
  const parts = [];
  if (same(r.opt, r.mid) && same(r.mid, r.pes)) parts.push({ x: mx, a: 'middle', t: yfT('3シナリオとも ') + yfMXLabel(r.mid), main: true });
  else {
    if (same(r.opt, r.mid)) parts.push({ x: bx0, a: 'start', t: lab('楽観・基本', r.mid), main: true });
    else { parts.push({ x: bx0, a: 'start', t: lab('楽観', r.opt) }); }
    if (same(r.pes, r.mid) && !same(r.opt, r.mid)) parts.push({ x: bx1, a: 'end', t: lab('基本・悲観', r.mid), main: true });
    else { if (!same(r.opt, r.mid)) parts.push({ x: mx, a: 'middle', t: lab('基本', r.mid), main: true }); parts.push({ x: bx1, a: 'end', t: lab('悲観', r.pes) }); }
  }
  return parts;
};
// phone: no text under the band; a tap, hover or keyboard focus on the row (at height y) shows the three scenarios, at tipY.
// The row is a focusable button whose label is the same text, so a keyboard or screen reader gets it too.
const yfMXTimeTap = (c, r, y, lines, mx, tipY) => {
  const { svg, tip, tap, W, rowH } = c;
  const show = () => {
    tap.row = r; tip.style('display', null).html('');
    lines.forEach((t, i) => tip.append('div').style('font-weight', i ? null : 'var(--cds-font-weight-medium)').style('white-space', 'normal').text(t));
    const tw = Math.min(tip.node().offsetWidth, W);
    tip.style('left', Math.max(0, Math.min(mx - tw / 2, W - tw)) + 'px').style('top', tipY + 'px');
  };
  const hide = () => tip.style('display', 'none');
  const shown = () => tap.row === r && tip.style('display') !== 'none';
  svg.append('rect').attr('class', 'yf-mx-row').attr('x', 0).attr('y', y).attr('width', W).attr('height', rowH).style('fill', 'transparent').style('cursor', 'pointer')
    .attr('tabindex', 0).attr('role', 'button').attr('aria-label', lines.join('、'))
    .on('pointerenter', (ev) => { if (ev.pointerType === 'mouse') show(); }) // a touch shows it on the click that follows
    // a tap or click also focuses the row: that focus must not show it, or the click right after would hide it again
    .on('pointerdown', () => { tap.byPointer = true; })
    .on('click', () => { tap.byPointer = false; if (shown()) hide(); else show(); })
    .on('focus', () => { if (!tap.byPointer) show(); }).on('blur', () => { tap.byPointer = false; hide(); })
    .on('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (shown()) hide(); else show(); }
      else if (ev.key === 'Escape') hide();
    })
    .on('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && document.activeElement !== ev.currentTarget) hide(); });
};
// wide: the texts under the band, kept from running into each other or off the chart: a label that would collide drops one line.
// → how many lines were added
const yfMXTimeLabels = (c, r, parts, ty) => {
  const { svg, W, labW } = c, dem = r.k === 'dem', placed = [];
  parts.forEach((p) => {
    const t = svg.append('text').attr('y', ty).attr('text-anchor', p.a).style('font-size', dem ? '11.5px' : '10.5px').style('font-variant-numeric', 'tabular-nums')
      .style('fill', p.main ? yfMXInk(r.k) : dem ? 'var(--color-fg)' : 'var(--color-fg-2)').style('font-weight', dem ? 700 : p.main ? 'var(--cds-font-weight-medium)' : null).text(p.t);
    const w = t.node().getComputedTextLength ? t.node().getComputedTextLength() : p.t.length * 10;
    let L = p.a === 'start' ? p.x : p.a === 'end' ? p.x - w : p.x - w / 2;
    L = Math.max(labW + 4, Math.min(L, W - 2 - w));
    let line = 0;
    while (placed.some((q) => q.line === line && L < q.R + 6 && q.L < L + w + 6)) line++;
    placed.push({ L, R: L + w, line });
    t.attr('text-anchor', 'start').attr('x', L).attr('y', ty + line * 12);
  });
  return Math.max(0, ...placed.map((q) => q.line));
};
// one row at height y → its height
const yfMXTimeRow = (c, r, y) => {
  const { svg, narrow, labW, rowH } = c;
  // the row that answers the tab's question (需要の100%に届く) stands out: a filled band instead of a line, and bold text
  const dem = r.k === 'dem';
  const by = narrow ? y + 5 : y + 3, bh = 13;
  svg.append('text').attr('x', narrow ? 16 : labW).attr('y', by + 10).attr('text-anchor', narrow ? 'start' : 'end')
    .style('font-size', narrow ? '11px' : 'var(--cds-font-size-caption)').style('fill', dem ? 'var(--color-fg)' : 'var(--color-fg-2)')
    .style('font-weight', dem ? 700 : null).text(narrow ? r.short : r.label)
    .call((t) => { window.yfFitText(t, narrow ? labW - 16 : labW - 8); });
  const band = yfMXTimeBand(c, r, by + bh / 2), parts = yfMXTimeParts(r, band);
  if (narrow) { yfMXTimeTap(c, r, y, [r.label, ...parts.map((p) => p.t)], band.mx, by + bh + 6); return rowH; }
  return rowH + yfMXTimeLabels(c, r, parts, by + bh + (dem ? 13 : 11)) * 12;
};
dash.draw('mx-time', (el) => {
  const data = yfMXTimeRows();
  el.classList.remove('dash-skeleton');
  el.replaceChildren();
  if (!data) { el.textContent = yfT('前提データを読み込めませんでした。'); return; }
  const scale = yfMXTimeScale(el.clientWidth || 800), { W, narrow, rowH, headH, gapH, axisH } = scale;
  let H = axisH;
  data.forEach((g) => { H += headH + yfMXShown(g).length * rowH + gapH; });
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H)
    // a group, so the focusable parts inside stay reachable for screen readers (an img hides its children)
    .attr('role', 'group').attr('aria-label', yfT('元素ごとの、日本向け非中国供給の生産開始時期と、需要の100%に届く時期（楽観・基本・悲観、半期単位）'));
  // tap: the row whose note is open, and whether a pointer is about to focus a row (phone)
  const c = { ...scale, svg, H, tip: null, tap: { row: null, byPointer: false } };
  yfMXTimeAxis(c);
  yfMXTimeNever(c);
  if (narrow) c.tip = d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none');
  let y = axisH;
  data.forEach((g) => {
    const nProj = g.rows.filter((r) => r.k !== 'dem').length, fold = window.yfMXFold.has(g.e), yHead = y;
    yfMXTimeHead(c, g, y, nProj, fold);
    y += headH;
    yfMXShown(g).forEach((r) => {
      if (r.k === 'dem' && !fold && nProj) svg.append('path').attr('d', `M8,${yHead + 19}V${y - 8}H12`).style('fill', 'none').style('stroke', 'var(--color-border-strong)'); // the group the button hides
      y += yfMXTimeRow(c, r, y);
    });
    y += gapH;
  });
  if (narrow) {
    // phone: how to read a row, since the scenario labels are left out
    const nt = svg.append('text').attr('x', 2).attr('y', y + 4).style('font-size', '10.5px').style('fill', 'var(--cds-text-secondary)').text(yfT('●＝基本、両端の矢印＝楽観〜悲観。行をタップすると時期を表示'));
    window.yfFitText(nt, W - 4, 9);
    y += 14;
  }
  // the svg height follows the rows (labels may have taken an extra line)
  svg.attr('viewBox', `0 0 ${W} ${y}`).attr('height', y);
  svg.selectAll('rect').filter(function () { return +this.getAttribute('height') === H - axisH + 4; }).attr('height', y - axisH + 4);
  svg.selectAll('line').filter(function () { return +this.getAttribute('y2') === H; }).attr('y2', y);
});
['lynas', 'mp', 'caremag', ...window.yfFCSpec.map(([k]) => k)].forEach((k, i) => dash.draw('mxsw' + i, (el) => { el.style.background = window.yfFCCol(k); }));
