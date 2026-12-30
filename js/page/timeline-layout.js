// ---- timeline: the events shown, their lanes, and where everything goes (timeline.js draws it) ----
// policy_events.kind → flag label
window.yfKindLabel = (kind) => yfT({ '日本政策': '🇯🇵 政策', '中国規制': '🇨🇳 規制' }[kind] || kind);
const yfIsOth = (r) => r.group === 'その他海外';
window.yfTLItems = () => {
  const s = window.yfTL;
  const L = dash.data('lynas_events'), J = dash.data('jp_events'), P = dash.data('policy_events');
  const out = [];
  if (L.status === 'ok') L.data.forEach((r) => {
    if (!s.sts.has(window.yfTLKind(r))) return;
    out.push({ key: 'L:' + r.id, track: 'lynas', d: window.yfParseDate(r.date), e: window.yfParseDate(r.end), r });
  });
  // jp_events holds the Japanese public-private projects and, as a group of its own, その他海外 (no Japanese stake or supply contract)
  if (J.status === 'ok') J.data.forEach((r, i) => {
    if (!(yfIsOth(r) ? s.showOth : s.showJp)) return;
    if (!s.sts.has(window.yfTLKind(r))) return;
    out.push({ key: 'J:' + i, track: 'jp', d: window.yfParseDate(r.date), e: window.yfParseDate(r.end), r });
  });
  // the 状態 filter narrows the project events only; policy and regulation events follow their own 「政策・規制」 switch
  if (s.showPol && P.status === 'ok') P.data.forEach((r, i) => {
    out.push({ key: 'P:' + i, track: 'policy', d: window.yfParseDate(r.date), e: null, r });
  });
  return out;
};
// keep lanes of the same country together: countries in order of their first event, lanes within a country by first event
const yfByCountry = (keys, ctry, first) => {
  const firstOf = {};
  keys.forEach((k) => { const c = ctry(k); if (firstOf[c] == null || first(k) < firstOf[c]) firstOf[c] = first(k); });
  return keys.slice().sort((a, b) => (firstOf[ctry(a)] - firstOf[ctry(b)]) || ctry(a).localeCompare(ctry(b), 'ja') || (first(a) - first(b)));
};

// ---- lanes for the three orderings. They apply to every project, Lynas and Japan's public-private projects alike:
//  拠点別 = one lane per Lynas site / project, countries kept together; 工程別 = one lane per process step;
//  元素別 = one lane per element. Lynas events are blue and project events take their group's colour in any lane.
// the lane with this id, added when it is not there yet
const yfTLLane = (lanes, sec, id, label) => {
  if (!lanes.find((l) => l.id === id)) lanes.push({ sec, id, label, items: [] });
  return lanes.find((l) => l.id === id);
};
// oth: the section names say so when その他海外 is among the lanes
const yfTLLanesByProcess = (lanes, proj, oth) => {
  const sec = yfT(oth ? 'Lynas・官民案件・その他海外（工程別）' : 'Lynas・官民案件（工程別）');
  yfProcOrder.forEach((p) => { const its = proj.filter((i) => i.r.process === p); if (its.length) yfTLLane(lanes, sec, 'p:' + p, yfT(p)).items.push(...its); });
  const rest = proj.filter((i) => !yfProcOrder.includes(i.r.process));
  if (rest.length) yfTLLane(lanes, sec, 'p:-', yfT('工程の区分なし')).items.push(...rest);
};
const yfTLLanesByElement = (lanes, proj, oth) => {
  const sec = yfT(oth ? 'Lynas・官民案件・その他海外（元素別）' : 'Lynas・官民案件（元素別）');
  ['NdPr', 'LaCe', 'Dy', 'Tb', 'Sm', 'Gd', 'Y', 'Lu', 'HRE', 'NdFeB'].forEach((el) => {
    const its = proj.filter((i) => String(i.r.elements).split('|').includes(el));
    if (its.length) yfTLLane(lanes, sec, 'e:' + el, yfElText(el)).items.push(...its);
  });
  const none = proj.filter((i) => !yfEls(i.r.elements).length);
  if (none.length) yfTLLane(lanes, sec, 'e:-', yfT('元素の特定なし')).items.push(...none);
};
// the Japanese side of a project (JOGMEC, trading houses, companies) from jp_projects.jp_actors, which is taken from each
// project's 「日本の関与」; null when it has none
const yfTLActors = (pid) => { const PJ = dash.data('jp_projects'), p = PJ.status === 'ok' ? PJ.data.find((x) => x.id === pid) : null; return (p && p.jp_actors) || null; };
// name and tag of a 拠点別 lane, from its first event i
// 日本国内 projects name who is behind them in the tag; when the project name begins with it
// (信越化学 福井の新精製工場) the name drops it, so the row reads 「信越化学 🇯🇵 福井の新精製工場」
const yfTLSiteName = (i) => {
  if (i.track === 'lynas') return window.yfSiteLabel(i.r.site);
  const a = i.r.group === '日本国内' ? yfTLActors(i.r.project) : null, nm = String(i.r.name);
  return window.yfFlag(i.r.country) + ' ' + (a && nm.startsWith(a + ' ') ? nm.slice(a.length + 1) : nm);
};
// [text, colour] before the name, in the group's colour: Lynas; the Japanese side of JOGMEC・商社 projects, or 「JOGMEC・商社」 without one;
// who is behind a 日本国内 project (e.g. 南鳥島 → 内閣府SIP・JAMSTEC), or no tag without one
const yfTLSiteTag = (i) => {
  if (i.track === 'lynas') return ['Lynas', dash.colors[0]];
  if (i.r.group === 'JOGMEC・商社') return [yfTLActors(i.r.project) || yfT('JOGMEC・商社'), dash.colors[1]];
  if (i.r.group === '日本国内') { const a = yfTLActors(i.r.project); return a ? [a, dash.colors[2]] : null; }
  return yfIsOth(i.r) ? [yfT('その他海外'), dash.colors[5]] : null;
};
const yfTLLanesBySite = (lanes, proj) => {
  // a key per lane: 's:<site>' for Lynas sites, 'j:<project>' for the other projects
  const keyOf = (i) => (i.track === 'lynas' ? 's:' + i.r.site : 'j:' + i.r.project);
  const keys = [];
  proj.slice().sort((a, b) => a.d - b.d).forEach((i) => { const k = keyOf(i); if (!keys.includes(k)) keys.push(k); });
  const its = (k) => proj.filter((i) => keyOf(i) === k);
  const first = (k) => Math.min(...its(k).map((i) => +i.d));
  const country = (k) => { const i = its(k)[0]; return i.track === 'lynas' ? yfSiteCountry(i.r.site) : i.r.country; };
  const add = (sec, k) => { const i = its(k)[0], ln = yfTLLane(lanes, sec, k, yfTLSiteName(i)); ln.tag = yfTLSiteTag(i); ln.items.push(...its(k)); return ln; };
  // in the legend's order: Lynas first, then JOGMEC・商社, then 日本国内, and その他海外 last in a section of its own; within each, countries kept together as before
  const rank = (k) => { const i = its(k)[0]; return i.track === 'lynas' ? 0 : window.yfNoFC.includes(i.r.project) ? 4 : i.r.group === '日本国内' ? 2 : yfIsOth(i.r) ? 3 : 1; };
  const addRank = (g) => yfByCountry(keys.filter((k) => rank(k) === g), country, first)
    .forEach((k) => add(yfT(g === 3 ? 'その他海外（日本の出資・購入契約の発表なし）' : 'Lynas・官民案件（拠点別）'), k));
  [0, 1, 2].forEach(addRank);
  window.yfNoFC.map((p) => 'j:' + p).filter((k) => keys.includes(k)).forEach((k) => { add(window.yfNoFCNote, k).noFC = true; });
  addRank(3); // その他海外 stays last
};
const yfTLLanes = (items) => {
  const group = window.yfTL.group, lanes = [];
  const proj = items.filter((i) => i.track === 'lynas' || i.track === 'jp');
  const oth = proj.some((i) => i.track === 'jp' && yfIsOth(i.r));
  if (group === 'process') yfTLLanesByProcess(lanes, proj, oth);
  else if (group === 'element') yfTLLanesByElement(lanes, proj, oth);
  else yfTLLanesBySite(lanes, proj);
  const pol = items.filter((i) => i.track === 'policy');
  if (pol.length) yfTLLane(lanes, yfT('政策・規制'), 'pol', yfT('🇯🇵 政策・🇨🇳 規制')).items.push(...pol);
  return lanes;
};

// ---- layout of tl-chart. c is the chart being drawn, built in its update (timeline.js):
//  { el, m, s, svg, W, narrow, labelW, laneH, x, flagLen } and, from yfTLRows, { rows, H }
// px: section row, first and last lane edge, step between marker levels, row of flags, room for the bracket beside the bracketed lanes' names
const yfTLPx = { secH: 31, top: 34, bottom: 26, stepY: 18, flagRowH: 15, noFCPad: 8 };
const yfTLIsProd = (it) => it.r.milestone === 'production';
// the production starts of a lane, or its other events, by date
const yfTLByDate = (ln, prod) => ln.items.filter((i) => yfTLIsProd(i) === prod).sort((a, b) => a.d - b.d);
// left label column sized to the longest lane name (capped at 45% of the width)
// narrow (phone): a slim column beside the chart, so a name and its markers share one row like on wider screens
const yfTLLabelW = (svg, lanes, W, narrow) => {
  if (narrow) return Math.round(Math.min(110, W * 0.3));
  const tmp = svg.append('text').attr('class', 'lane-label').style('visibility', 'hidden');
  let mx = 0;
  lanes.forEach((ln) => { tmp.text((ln.tag ? ln.tag[0] + '　' : '') + ln.label); mx = Math.max(mx, (tmp.node().getComputedTextLength ? tmp.node().getComputedTextLength() : 0) + (ln.noFC ? yfTLPx.noFCPad : 0)); });
  tmp.remove();
  return Math.min(Math.max(130, mx + 20), W * 0.45);
};
// width of an element flag, measured once per draw
const yfTLFlagW = (c, e) => {
  if (!c.flagLen.has(e)) { const t = c.svg.append('text').style('font-size', '10px').style('font-weight', 'var(--cds-font-weight-medium)').style('visibility', 'hidden').text(yfElSym(e)); c.flagLen.set(e, ((t.node().getComputedTextLength && t.node().getComputedTextLength()) || 10) + 16); t.remove(); }
  return c.flagLen.get(e);
};
// element flags above the production markers: each group (one marker's flags) goes on the lowest row where it fits
// without touching the group before it or running off the right edge, otherwise on a new row above. Narrow screens
// need the extra rows; without them the groups were pushed into one another at the right edge.
const yfTLPlaceFlags = (c, ln) => {
  const { W, labelW } = c, ends = [], out = new Map();
  yfTLByDate(ln, true).filter((i) => yfEls(i.r.elements).length).forEach((it) => {
    const px = c.x(it.d);
    if (px < labelW + 4 || px > W - 2) return;
    const ws = yfEls(it.r.elements).map((e) => yfTLFlagW(c, e)), total = ws.reduce((a, w) => a + w + 2, 0) - 2;
    const want = Math.max(px - total / 2, labelW + 6);
    let k = ends.findIndex((end) => Math.max(want, end + 3) + total <= W - 4);
    let fx;
    if (k < 0) { k = ends.length; fx = Math.min(want, W - 4 - total); } else fx = Math.max(want, ends[k] + 3);
    ends[k] = fx + total;
    out.set(it.key, { fx, k, total });
  });
  return { out, rows: Math.max(1, ends.length) };
};
// lane levels: production markers (◉ / ◎) closer than a marker's width go on extra levels below, so none hides another
const yfTLPlaceBelow = (c, ln) => {
  const lv = new Map(), lastX = [], taken = [];
  yfTLByDate(ln, true).forEach((it) => {
    const px = c.x(it.d); let k = 0;
    while (lastX[k] != null && px - lastX[k] < 19) k++;
    lastX[k] = px; lv.set(it.key, k);
    (taken[k] ||= []).push([px, 11]);
  });
  // the other events (small ●) then take the highest level where they stay at least half in sight: 11px from a production
  // marker's centre, 6px from another ●. Without this, events close in time lay exactly on each other and could not be clicked.
  yfTLByDate(ln, false).forEach((it) => {
    const px = c.x(it.d); let k = 0;
    while (taken[k] && taken[k].some(([q, gap]) => Math.abs(px - q) < gap)) k++;
    (taken[k] ||= []).push([px, 6]); lv.set(it.key, k);
  });
  return { lv, levels: taken.length, prodLv: lastX.length };
};
// 工程別 puts many projects in one lane, so its flags stand beside their marker instead of above the lane: to the right, or to the
// left where the right edge is too near, on as many lines as the room needs. A marker and its flags are one block; blocks that
// would touch go on the next free level, and the small ● fill what is left. No leader lines are needed.
const yfTLWrapFlags = (c, els, room) => {
  const lines = [];
  els.forEach((e) => { const w = yfTLFlagW(c, e), l = lines[lines.length - 1]; if (l && l.w + 2 + w <= room) { l.els.push(e); l.w += 2 + w; } else lines.push({ els: [e], w }); });
  return lines;
};
// the lines of flags of a marker at px whose band ends at end, and the block [a, b] they take on that side
const yfTLBesideFlags = (c, els, px, end) => {
  const gapF = 13, from = Math.max(px + gapF, end + 4), roomR = c.W - 4 - from, roomL = px - gapF - c.labelW - 6;
  const R = yfTLWrapFlags(c, els, roomR), Lf = yfTLWrapFlags(c, els, roomL);
  const ok = (ls, room) => ls.every((l) => l.w <= room);
  const right = ok(R, roomR) && (R.length <= Lf.length || !ok(Lf, roomL));
  const lines = right ? R : Lf, w = Math.max(...lines.map((l) => l.w));
  return { lines: lines.map((l) => ({ els: l.els, fx: right ? from : px - gapF - l.w })), ...(right ? { b: from + w } : { a: px - gapF - w }) };
};
const yfTLPlaceBeside = (c, ln) => {
  const gapB = 12, lv = new Map(), side = new Map(), taken = []; // taken[k] = blocks [from, to] and ● [x] of a level
  const free = (k, a, b) => !(taken[k] || []).some((q) => (q.length === 2 ? a < q[1] + gapB && q[0] < b + gapB : false));
  const endOf = (it, px) => (it.e && it.e > it.d ? Math.max(px, c.x(it.e)) : px);
  let prodLv = 0;
  yfTLByDate(ln, true).forEach((it) => {
    const px = c.x(it.d), end = endOf(it, px), els = yfEls(it.r.elements);
    let a = px - 9, b = Math.max(px + 9, end), n = 1;
    if (els.length && px >= c.labelW + 4 && px <= c.W - 2) {
      const fl = yfTLBesideFlags(c, els, px, end);
      n = fl.lines.length; a = fl.a ?? a; b = fl.b ?? b;
      side.set(it.key, fl.lines);
    }
    let k = 0; while (d3.range(k, k + n).some((j) => !free(j, a, b))) k++;
    d3.range(k, k + n).forEach((j) => (taken[j] ||= []).push([a, b]));
    lv.set(it.key, k); prodLv = Math.max(prodLv, k + n);
  });
  yfTLByDate(ln, false).forEach((it) => {
    const px = c.x(it.d), end = endOf(it, px); let k = 0;
    while (taken[k] && taken[k].some((q) => (q.length === 2 ? px - 7 < q[1] && q[0] < end + 7 : Math.abs(px - q[0]) < 6))) k++;
    (taken[k] ||= []).push([px]); lv.set(it.key, k);
  });
  return { lv, side, levels: taken.length, prodLv };
};
// levels → px below the first one: levels of small ● only sit closer together than levels with a ◉ / ◎
const yfTLLevelPx = (levels, prodLv) => {
  const rad = d3.range(levels).map((k) => (k < prodLv ? 9 : 5)), off = [0];
  for (let k = 1; k < levels; k++) off[k] = off[k - 1] + (rad[k - 1] + rad[k] === 18 ? yfTLPx.stepY : rad[k - 1] + rad[k] + 1);
  return off;
};
// the rows from top to bottom: section names, and lanes { y, h, cy = middle of the first marker level, lv = px below cy by event,
//  flags = places above the markers, side = lines of flags beside them }. A lane has the same height as the others, plus room above
// for its flags and one step per extra level below.
const yfTLRows = (c, lanes) => {
  const beside = c.s.group === 'process', rows = [];
  let y = yfTLPx.top, lastSec = null;
  lanes.forEach((ln) => {
    if (ln.sec !== lastSec) { rows.push({ type: 'sec', y, label: ln.sec }); y += yfTLPx.secH; lastSec = ln.sec; }
    const { lv, side, levels, prodLv } = beside ? yfTLPlaceBeside(c, ln) : yfTLPlaceBelow(c, ln);
    // 元素別 has no flags (the lane already says the element)
    const flags = beside || c.s.group === 'element' ? null : yfTLPlaceFlags(c, ln);
    const above = flags ? 16 + (flags.rows - 1) * yfTLPx.flagRowH : 0, off = yfTLLevelPx(levels, prodLv);
    lv.forEach((k, key) => lv.set(key, off[k]));
    const h = c.laneH + above + off[off.length - 1];
    rows.push({ type: 'lane', y, h, cy: y + above + c.laneH / 2, ln, lv, side, flags: flags && flags.out }); y += h;
  });
  return { rows, H: y + yfTLPx.bottom };
};
