// ---- interactive timeline ----
window.yfTL = { range: 'all', group: 'site', showJp: true, showOth: true, showPol: true, sts: new Set(['prod', 'prodplan', 'prodspec', 'other']), sel: null, focusProject: null };
const yfTLRanges = { all: ['2006-07-01', '2032-12-31'], '2019': ['2019-01-01', '2029-12-31'], '2025': ['2025-01-01', '2032-12-31'] };
window.yfTLRanges = yfTLRanges; // the world map's 期間 filter uses the same ranges
const yfElName = { NdPr: 'NdPr', LaCe: yfT('La・Ce'), Dy: 'Dy', Tb: 'Tb', Sm: 'Sm', Gd: 'Gd', Y: 'Y', Lu: 'Lu', Sc: 'Sc', HRE: yfT('重希土類（全般）'), NdFeB: yfT('NdFeB磁石') };
const yfEls = (v) => String(v || '').split('|').filter(Boolean);
// Lynas site → [国名, プロジェクト名]; shown as 「国旗 プロジェクト名」
const yfSiteParts = (site) => {
  const s = String(site || '');
  const map = [['Mt Weld', 'オーストラリア', 'Mt Weld 鉱山'], ['Kalgoorlie', 'オーストラリア', 'Kalgoorlie 処理施設'], ['Kuantan', 'マレーシア', 'Lynas Malaysia（Kuantan）'],
    ['Kelantan', 'マレーシア', 'Kelantan州の鉱床開発'], ['Seadrift', '米国', 'Seadrift 工場（計画）'],
    ['Caldeira', 'ブラジル', 'Caldeira（Meteoric買収案件）'], ['Vietnam', 'ベトナム', 'LS Eco Energy 金属工場（計画）']];
  const hit = map.find(([k]) => s.startsWith(k));
  return hit ? [hit[1], yfT(hit[2])] : ['', yfT(s)];
};
window.yfSiteLabel = (site) => { const [c, n] = yfSiteParts(site); return c ? window.yfFlag(c) + ' ' + n : n; };
const yfProcOrder = ['探査・事業化調査', '採掘', '選鉱', '分解・浸出', '分離・精製', '金属・磁石', '契約・権益', '規制・許認可'];
window.yfProcOrder = yfProcOrder; // the table of 元素ごとの案件 has the same steps
window.yfParseDate = (s) => {
  if (!s) return null;
  const p = String(s).split('-').map(Number);
  return new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
};
// the 状態 filter follows the markers' legend: ◉ prod / ◎ prodplan / dotted ◎ prodspec / ● other (contracts, investment, construction, trial runs)
window.yfTLKind = (r) => (r.milestone !== 'production' ? 'other' : r.status === 'done' ? 'prod' : r.status === 'speculative' ? 'prodspec' : 'prodplan');
// uncertain projects that are not in the supply forecast: listed together after 日本国内 and before その他海外, in this order, inside a bracket with a note
// (the timeline's 拠点別 lanes and the table of 元素ごとの案件)
window.yfNoFC = ['ucore', 'phoenix', 'reelement', 'minamitorishima'];
window.yfNoFCNote = yfT('不確実性が高いため、供給予測に含めていない案件');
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
// after picking, bring the detail card into view (only when it is not already fully visible): its top edge lands
// just below the sticky app bar, which would otherwise cover the card's first lines
window.yfScrollTo = (id) => requestAnimationFrame(() => {
  const el = document.getElementById(id); if (!el) return;
  const bar = document.querySelector('.yf-appbar');
  const top = (bar ? bar.getBoundingClientRect().bottom : 0) + 12;
  const r = el.getBoundingClientRect();
  if (r.top < top || r.bottom > window.innerHeight) window.scrollTo({ top: window.scrollY + r.top - top, behavior: 'smooth' });
});
// click an event to show it; click an empty part of the chart to clear the selection (key = null)
window.yfTLPick = (key) => {
  const s = window.yfTL;
  s.sel = key;
  ['tl-chart', 'tl-detail', 'tl-list'].forEach((n) => dash.draw(n));
  if (s.sel) window.yfScrollTo('tl-detail');
};
// lanes for the three orderings. They apply to every project, Lynas and Japan's public-private projects alike:
//  拠点別 = one lane per Lynas site / project, countries kept together; 工程別 = one lane per process step;
//  元素別 = one lane per element. Lynas events are blue and project events take their group's colour in any lane.
const yfTLLanes = (items) => {
  const s = window.yfTL, lanes = [], add = (sec, id, label) => { if (!lanes.find((l) => l.id === id)) lanes.push({ sec, id, label, items: [] }); return lanes.find((l) => l.id === id); };
  const proj = items.filter((i) => i.track === 'lynas' || i.track === 'jp');
  const oth = proj.some((i) => i.track === 'jp' && yfIsOth(i.r)); // the section names say so when その他海外 is among the lanes
  if (s.group === 'process') {
    yfProcOrder.forEach((p) => { const its = proj.filter((i) => i.r.process === p); if (its.length) add(yfT(oth ? 'Lynas・官民案件・その他海外（工程別）' : 'Lynas・官民案件（工程別）'), 'p:' + p, yfT(p)).items.push(...its); });
    const rest = proj.filter((i) => !yfProcOrder.includes(i.r.process));
    if (rest.length) add(yfT(oth ? 'Lynas・官民案件・その他海外（工程別）' : 'Lynas・官民案件（工程別）'), 'p:-', yfT('工程の区分なし')).items.push(...rest);
  } else if (s.group === 'element') {
    ['NdPr', 'LaCe', 'Dy', 'Tb', 'Sm', 'Gd', 'Y', 'Lu', 'HRE', 'NdFeB'].forEach((el) => {
      const its = proj.filter((i) => String(i.r.elements).split('|').includes(el));
      if (its.length) add(yfT(oth ? 'Lynas・官民案件・その他海外（元素別）' : 'Lynas・官民案件（元素別）'), 'e:' + el, yfElName[el]).items.push(...its);
    });
    const none = proj.filter((i) => !yfEls(i.r.elements).length);
    if (none.length) add(yfT(oth ? 'Lynas・官民案件・その他海外（元素別）' : 'Lynas・官民案件（元素別）'), 'e:-', yfT('元素の特定なし')).items.push(...none);
  } else {
    // a key per lane: 's:<site>' for Lynas sites, 'j:<project>' for the other projects
    const keyOf = (i) => (i.track === 'lynas' ? 's:' + i.r.site : 'j:' + i.r.project);
    const keys = [];
    proj.slice().sort((a, b) => a.d - b.d).forEach((i) => { const k = keyOf(i); if (!keys.includes(k)) keys.push(k); });
    const its = (k) => proj.filter((i) => keyOf(i) === k);
    const first = (k) => Math.min(...its(k).map((i) => +i.d));
    const country = (k) => { const i = its(k)[0]; return i.track === 'lynas' ? yfSiteParts(i.r.site)[0] : i.r.country; };
    // Lynas sites and JOGMEC・商社 projects say so in the left column, in their group colour
    // JOGMEC・商社 projects name the Japanese side (JOGMEC, trading houses, companies) from jp_projects.jp_actors,
    // which is taken from each project's 「日本の関与」; a project without it falls back to 「JOGMEC・商社」
    const PJ = dash.data('jp_projects'), actors = (pid) => { const p = PJ.status === 'ok' ? PJ.data.find((x) => x.id === pid) : null; return p && p.jp_actors ? p.jp_actors : yfT('JOGMEC・商社'); };
    // 日本国内 projects name who is behind them too (e.g. 南鳥島 → 内閣府SIP・JAMSTEC), in green; when the project name begins with it
    // (信越化学 福井の新精製工場) the name drops it, so the row reads 「信越化学 🇯🇵 福井の新精製工場」
    const domActors = (i) => { const p = PJ.status === 'ok' ? PJ.data.find((x) => x.id === i.r.project) : null; return p && p.jp_actors ? p.jp_actors : null; };
    const domTag = (i) => { const a = domActors(i); return a ? [a, dash.colors[2]] : null; };
    const label = (k) => {
      const i = its(k)[0];
      if (i.track === 'lynas') return window.yfSiteLabel(i.r.site);
      const a = i.r.group === '日本国内' ? domActors(i) : null, nm = String(i.r.name);
      return window.yfFlag(i.r.country) + ' ' + (a && nm.startsWith(a + ' ') ? nm.slice(a.length + 1) : nm);
    };
    const tag = (k) => { const i = its(k)[0]; return i.track === 'lynas' ? ['Lynas', dash.colors[0]] : i.r.group === 'JOGMEC・商社' ? [actors(i.r.project), dash.colors[1]] : i.r.group === '日本国内' ? domTag(i) : yfIsOth(i.r) ? [yfT('その他海外'), dash.colors[5]] : null; };
    // in the legend's order: Lynas first, then JOGMEC・商社, then 日本国内, and その他海外 last in a section of its own; within each, countries kept together as before
    const rank = (k) => { const i = its(k)[0]; return i.track === 'lynas' ? 0 : window.yfNoFC.includes(i.r.project) ? 4 : i.r.group === '日本国内' ? 2 : yfIsOth(i.r) ? 3 : 1; };
    const addRank = (g) => yfByCountry(keys.filter((k) => rank(k) === g), country, first)
      .forEach((k) => { const ln = add(yfT(g === 3 ? 'その他海外（日本の出資・購入契約の発表なし）' : 'Lynas・官民案件（拠点別）'), k, label(k)); ln.tag = tag(k); ln.items.push(...its(k)); });
    [0, 1, 2].forEach(addRank);
    window.yfNoFC.map((p) => 'j:' + p).filter((k) => keys.includes(k))
      .forEach((k) => { const ln = add(window.yfNoFCNote, k, label(k)); ln.tag = tag(k); ln.noFC = true; ln.items.push(...its(k)); });
    addRank(3); // その他海外 stays last
  }
  const pol = items.filter((i) => i.track === 'policy');
  if (pol.length) add(yfT('政策・規制'), 'pol', yfT('🇯🇵 政策・🇨🇳 規制')).items.push(...pol);
  return lanes;
};
// same colours as the world map: Lynas = blue, JOGMEC・商社（海外） = orange, 日本国内 = green, その他海外 = pink-purple
const yfTLColor = (it) => (it.track === 'lynas' ? dash.colors[0] : it.track === 'jp' ? (it.r.group === '日本国内' ? dash.colors[2] : yfIsOth(it.r) ? dash.colors[5] : dash.colors[1]) : (it.r.kind === '中国規制' ? 'var(--color-bad)' : dash.colors[3] || 'var(--color-fg-muted)'));
// colour keys in the legend (same colours as the markers)
[() => dash.colors[0], () => dash.colors[1], () => dash.colors[2], () => dash.colors[3] || 'var(--color-fg-muted)', () => 'var(--color-bad)', () => dash.colors[5]]
  .forEach((c, i) => dash.draw('tk' + i, (el) => { el.style.background = c(); el.style.borderColor = c(); }));
const yfTLStatus = (it) => (it.track === 'policy' ? 'done' : it.r.status);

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
      if (L.status !== 'loading') { el.classList.remove('dash-skeleton'); m.svg.selectAll('*').remove(); m.svg.attr('height', 40).append('text').attr('x', 8).attr('y', 24).style('fill', 'var(--color-fg-muted)').text(L.status === 'error' ? yfT('タイムラインのデータを読み込めませんでした。') : '—'); }
      return;
    }
    el.classList.remove('dash-skeleton');
    const s = window.yfTL;
    const items = window.yfTLItems();
    const [ra, rb] = yfTLRanges[s.range].map(window.yfParseDate);
    const lanes = yfTLLanes(items).filter((ln) => ln.items.some((i) => (i.e || i.d) >= ra && i.d <= rb));
    const W = el.clientWidth || 800;
    const narrow = W < 560;
    const noFCPad = 8; // the bracketed lanes' names move right to make room for the bracket
    // left label column sized to the longest lane name (capped at 45% of the width)
    // narrow (phone): a slim column beside the chart, so a name and its markers share one row like on wider screens
    let labelW = Math.round(Math.min(110, W * 0.3));
    if (!narrow) {
      const tmp = m.svg.append('text').attr('class', 'lane-label').style('visibility', 'hidden');
      let mx = 0;
      lanes.forEach((ln) => { tmp.text((ln.tag ? ln.tag[0] + '　' : '') + ln.label); mx = Math.max(mx, (tmp.node().getComputedTextLength ? tmp.node().getComputedTextLength() : 0) + (ln.noFC ? noFCPad : 0)); });
      tmp.remove();
      labelW = Math.min(Math.max(130, mx + 20), W * 0.45);
    }
    const laneH = narrow ? 30 : 34, secH = 31, top = 34, bottom = 26, stepY = 18;
    // the x scale as it will be drawn (same zoom), to find production markers that would sit on top of each other
    const xPre = ((m.lastRange !== s.range || m.lastW !== W) ? d3.zoomIdentity : m.t)
      .rescaleX(d3.scaleUtc().domain(yfTLRanges[s.range].map(window.yfParseDate)).range([labelW + 8, W - 12]));
    // element flags above the production markers: each group (one marker's flags) goes on the lowest row where it fits
    // without touching the group before it or running off the right edge, otherwise on a new row above. Narrow screens
    // need the extra rows; without them the groups were pushed into one another at the right edge.
    const flagText = (e) => (e === 'HRE' ? 'HRE' : e === 'NdFeB' ? yfT('NdFeB磁石') : (yfElName[e] || e));
    const flagLen = new Map();
    const measureFlag = (e) => {
      if (!flagLen.has(e)) { const t = m.svg.append('text').style('font-size', '10px').style('font-weight', 'var(--cds-font-weight-medium)').style('visibility', 'hidden').text(flagText(e)); flagLen.set(e, ((t.node().getComputedTextLength && t.node().getComputedTextLength()) || 10) + 16); t.remove(); }
      return flagLen.get(e);
    };
    const flagRowH = 15;
    const placeFlags = (ln, xf) => {
      const ends = [], out = new Map();
      ln.items.filter((i) => i.r.milestone === 'production' && yfEls(i.r.elements).length).sort((a, b) => a.d - b.d).forEach((it) => {
        const px = xf(it.d);
        if (px < labelW + 4 || px > W - 2) return;
        const ws = yfEls(it.r.elements).map(measureFlag), total = ws.reduce((a, w) => a + w + 2, 0) - 2;
        const want = Math.max(px - total / 2, labelW + 6);
        let k = ends.findIndex((end) => Math.max(want, end + 3) + total <= W - 4);
        let fx;
        if (k < 0) { k = ends.length; fx = Math.min(want, W - 4 - total); } else fx = Math.max(want, ends[k] + 3);
        ends[k] = fx + total;
        out.set(it.key, { fx, k, total });
      });
      return { out, rows: Math.max(1, ends.length) };
    };
    // 工程別 puts many projects in one lane, so its flags stand beside their marker instead of above the lane: to the right, or to the
    // left where the right edge is too near, on as many lines as the room needs. A marker and its flags are one block; blocks that
    // would touch go on the next free level, and the small ● fill what is left. No leader lines are needed.
    const beside = s.group === 'process', gapF = 13, gapB = 12;
    const wrapFlags = (els, room) => {
      const lines = [];
      els.forEach((e) => { const w = measureFlag(e), l = lines[lines.length - 1]; if (l && l.w + 2 + w <= room) { l.els.push(e); l.w += 2 + w; } else lines.push({ els: [e], w }); });
      return lines;
    };
    const placeBeside = (ln, xf) => {
      const lv = new Map(), side = new Map(), taken = []; // taken[k] = blocks [from, to] and ● [x] of a level
      const free = (k, a, b) => !(taken[k] || []).some((q) => (q.length === 2 ? a < q[1] + gapB && q[0] < b + gapB : false));
      let prodLv = 0;
      ln.items.filter((i) => i.r.milestone === 'production').sort((a, b) => a.d - b.d).forEach((it) => {
        const px = xf(it.d), end = it.e && it.e > it.d ? Math.max(px, xf(it.e)) : px, els = yfEls(it.r.elements);
        let a = px - 9, b = Math.max(px + 9, end), n = 1;
        if (els.length && px >= labelW + 4 && px <= W - 2) {
          const from = Math.max(px + gapF, end + 4), R = wrapFlags(els, W - 4 - from), Lf = wrapFlags(els, px - gapF - labelW - 6);
          const ok = (ls, room) => ls.every((l) => l.w <= room);
          const right = ok(R, W - 4 - from) && (R.length <= Lf.length || !ok(Lf, px - gapF - labelW - 6));
          const lines = right ? R : Lf, w = Math.max(...lines.map((l) => l.w)); n = lines.length;
          if (right) b = from + w; else a = px - gapF - w;
          side.set(it.key, lines.map((l) => ({ els: l.els, fx: right ? from : px - gapF - l.w })));
        }
        let k = 0; while (d3.range(k, k + n).some((j) => !free(j, a, b))) k++;
        d3.range(k, k + n).forEach((j) => (taken[j] ||= []).push([a, b]));
        lv.set(it.key, k); prodLv = Math.max(prodLv, k + n);
      });
      ln.items.filter((i) => i.r.milestone !== 'production').sort((a, b) => a.d - b.d).forEach((it) => {
        const px = xf(it.d), end = it.e && it.e > it.d ? Math.max(px, xf(it.e)) : px; let k = 0;
        while (taken[k] && taken[k].some((q) => (q.length === 2 ? px - 7 < q[1] && q[0] < end + 7 : Math.abs(px - q[0]) < 6))) k++;
        (taken[k] ||= []).push([px]); lv.set(it.key, k);
      });
      return { lv, side, levels: taken.length, prodLv };
    };
    let y = top; const rows = [];
    let lastSec = null;
    lanes.forEach((ln) => {
      if (ln.sec !== lastSec) { rows.push({ type: 'sec', y, label: ln.sec }); y += secH; lastSec = ln.sec; }
      // same height for every lane, with room above the markers for the element flags
      // room above the markers for the element flags; 元素別 has no flags (the lane already says the element)
      const bs = beside ? placeBeside(ln, xPre) : null;
      const ex = s.group === 'element' || beside ? 0 : 16 + (placeFlags(ln, xPre).rows - 1) * flagRowH;
      // production markers (◉ / ◎) closer than a marker's width go on extra levels below, so none hides another;
      // the lane grows by one step per extra level.
      const lv = bs ? bs.lv : new Map(), lastX = [], taken = [];
      if (!bs) ln.items.filter((i) => i.r.milestone === 'production').sort((a, b) => a.d - b.d).forEach((it) => {
        const px = xPre(it.d); let k = 0;
        while (lastX[k] != null && px - lastX[k] < 19) k++;
        lastX[k] = px; lv.set(it.key, k);
      });
      // the other events (small ●) then take the highest level where they stay at least half in sight: 11px from a production
      // marker's centre, 6px from another ●. Without this, events close in time lay exactly on each other and could not be clicked.
      if (!bs) ln.items.forEach((it) => { if (lv.has(it.key)) (taken[lv.get(it.key)] ||= []).push([xPre(it.d), 11]); });
      if (!bs) ln.items.filter((i) => i.r.milestone !== 'production').sort((a, b) => a.d - b.d).forEach((it) => {
        const px = xPre(it.d); let k = 0;
        while (taken[k] && taken[k].some(([q, gap]) => Math.abs(px - q) < gap)) k++;
        (taken[k] ||= []).push([px, 6]); lv.set(it.key, k);
      });
      // levels → px below the first one: levels of small ● only sit closer together than levels with a ◉ / ◎
      const nLv = bs ? bs.levels : taken.length, nProd = bs ? bs.prodLv : lastX.length;
      const rad = d3.range(nLv).map((k) => (k < nProd ? 9 : 5)), off = [0];
      for (let k = 1; k < nLv; k++) off[k] = off[k - 1] + (rad[k - 1] + rad[k] === 18 ? stepY : rad[k - 1] + rad[k] + 1);
      lv.forEach((k, key) => lv.set(key, off[k]));
      const exB = off[off.length - 1];
      rows.push({ type: 'lane', y, ln, ex, exB, lv, side: bs && bs.side }); y += laneH + ex + exB;
    });
    const H = y + bottom;
    const svg = m.svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    svg.selectAll('*').remove();
    const x0 = d3.scaleUtc().domain(yfTLRanges[s.range].map(window.yfParseDate)).range([labelW + 8, W - 12]);
    if (m.lastRange !== s.range || m.lastW !== W) { m.t = d3.zoomIdentity; m.lastRange = s.range; m.lastW = W; }
    const x = m.t.rescaleX(x0);
    svg.append('defs').append('clipPath').attr('id', 'yf-tl-clip').append('rect').attr('x', labelW + 4).attr('y', 0).attr('width', W - labelW - 8).attr('height', H);
    const guide = svg.append('rect').attr('width',W).attr('fill','var(--color-accent-soft)').attr('pointer-events','none').attr('visibility','hidden');
    svg.on('pointermove.lane', event => {
      const py = d3.pointer(event, svg.node())[1];
      const row = rows.find(r => r.type === 'lane' && py >= r.y && py < r.y + laneH + r.ex + r.exB);
      guide.attr('visibility',row ? 'visible':'hidden');
      if (row) guide.attr('y',row.y).attr('height',laneH + row.ex + row.exB);
    }).on('pointerleave.lane',()=>guide.attr('visibility','hidden'));
    // lane backgrounds and labels
    rows.forEach((r, i) => {
      if (r.type === 'sec') {
        svg.append('rect').attr('x',0).attr('y',r.y+2).attr('width',W).attr('height',secH-3).attr('rx',4).attr('fill','var(--color-accent-soft)');
        svg.append('rect').attr('x',0).attr('y',r.y+5).attr('width',3).attr('height',secH-9).attr('fill','var(--color-accent)');
        svg.append('text').attr('class', 'sec-label').attr('x', 9).attr('y', r.y + 21).text(r.label); svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', r.y + 2).attr('y2', r.y + 2).style('stroke', 'var(--color-border-line)'); }
      if (r.type === 'lane') {
        svg.append('rect').attr('x', 0).attr('y', r.y).attr('width', W).attr('height', laneH + r.ex + r.exB).style('fill', i % 2 ? 'transparent' : 'var(--color-panel)').style('opacity', 0.6);
        if (narrow) {
          // phone: the name only, in its group's colour (the group name itself is left out for room); cut with 「…」 to fit
          const elLane = r.ln.id.startsWith('e:') ? r.ln.id.slice(2) : null, cy = r.y + r.ex + laneH / 2;
          if (elLane) svg.append('circle').attr('cx', 9).attr('cy', cy).attr('r', 3.5).style('fill', window.yfElColor(elLane));
          const lx = elLane ? 16 : r.ln.noFC ? 4 + noFCPad : 4;
          // up to two lines: the first breaks before a bracket or at a space where it can, otherwise at any character;
          // the second is cut with 「…」 when the name is still longer
          const t = svg.append('text').attr('class', 'lane-label').attr('x', lx).style('font-size', '10.5px')
            .style('fill', r.ln.tag ? r.ln.tag[1] : 'var(--color-fg-muted)').text(r.ln.label);
          const room = labelW - lx - 2, len = () => (t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0);
          if (len() > room) {
            const full = r.ln.label;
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
          } else t.attr('y', cy + 4);
          if (s.focusProject && r.ln.id === 'j:' + s.focusProject) t.style('font-weight', 'var(--cds-font-weight-medium)');
        } else {
          const elLane = r.ln.id.startsWith('e:') ? r.ln.id.slice(2) : null;
          if (elLane) svg.append('circle').attr('cx', 12).attr('cy', r.y + r.ex + laneH / 2).attr('r', 4).style('fill', window.yfElColor(elLane));
          // group tag (Lynas / JOGMEC・商社) first, in the group colour, then the project name
          let lx = elLane ? 20 : r.ln.noFC ? 8 + noFCPad : 8;
          if (r.ln.tag) {
            const tg = svg.append('text').attr('class', 'lane-label').attr('x', lx).attr('y', r.y + r.ex + laneH / 2 + 4)
              .style('fill', r.ln.tag[1]).style('font-weight', 'var(--cds-font-weight-medium)').text(r.ln.tag[0]);
            lx += (tg.node().getComputedTextLength ? tg.node().getComputedTextLength() : r.ln.tag[0].length * 7) + 6;
          }
          const t = svg.append('text').attr('class', 'lane-label').attr('x', lx).attr('y', r.y + r.ex + laneH / 2 + 4).text(r.ln.label);
          const node = t.node(), room = labelW - lx;
          if (node.getComputedTextLength && node.getComputedTextLength() > room) {
            let txt = r.ln.label; while (txt.length > 2 && node.getComputedTextLength() > room - 6) { txt = txt.slice(0, -1); t.text(txt + '…'); }
            t.append('title').text(r.ln.label);
          }
          if (s.focusProject && r.ln.id === 'j:' + s.focusProject) t.style('font-weight', 'var(--cds-font-weight-medium)').style('fill', dash.colors[1]);
        }
      }
    });
    // the bracket around the projects left out of the supply forecast (its note is the section name above them)
    const nf = rows.filter((r) => r.type === 'lane' && r.ln.noFC);
    if (nf.length) {
      const z = nf[nf.length - 1], y1 = nf[0].y + 3, y2 = z.y + laneH + z.ex + z.exB - 3;
      svg.append('path').attr('class', 'nofc-bracket').attr('d', `M9,${y1}H3V${y2}H9`).style('fill', 'none').style('stroke', 'var(--color-fg-2)').style('stroke-width', 1.6);
    }
    // axes
    const ticks = Math.max(3, Math.floor((W - labelW) / 90));
    const tks = x.ticks(ticks);
    const sub = tks.some((t, i) => i > 0 && t.getUTCFullYear() === tks[i - 1].getUTCFullYear());
    const fmt = (d) => (sub ? d3.utcFormat('%Y/%m')(d) : d3.utcFormat('%Y')(d));
    svg.append('g').attr('transform', `translate(0,${top - 6})`).call(d3.axisTop(x).ticks(ticks).tickFormat(fmt).tickSize(0)).call((g) => g.select('.domain').remove());
    const grid = svg.append('g').attr('clip-path', 'url(#yf-tl-clip)');
    x.ticks(ticks).forEach((t) => grid.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', top).attr('y2', H - bottom).style('stroke', 'var(--cds-chart-grid)'));
    svg.append('g').attr('transform', `translate(0,${H - bottom + 4})`).call(d3.axisBottom(x).ticks(ticks).tickFormat(fmt).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('line').attr('x1',labelW).attr('x2',labelW).attr('y1',top).attr('y2',H-bottom).attr('stroke','var(--color-border-strong)').attr('pointer-events','none');
    const today = new Date();
    const future = Math.min(W,Math.max(labelW+4,x(today)));
    grid.append('rect').attr('x',future).attr('y',top).attr('width',W-future).attr('height',H-bottom-top)
      .attr('fill','var(--color-accent)').attr('opacity',.047).attr('pointer-events','none');
    if (x(today) > labelW && x(today) < W) {
      grid.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', top - 2).attr('y2', H - bottom).style('stroke', 'var(--color-accent)').style('stroke-dasharray', '5 3').style('stroke-width', 1.5);
      const tt = grid.append('text').attr('class','yf-today').attr('x', x(today) + 4).attr('y', top + 20).style('fill', 'var(--color-accent)').style('font-size', 'var(--cds-font-size-caption)').text(yfT('今日'));
      // 「今日」 moves to the left of its line when it would sit on a section name (narrow screens put those across the chart)
      const hits = () => { const b = tt.node().getBBox(); return svg.selectAll('.sec-label').nodes().some((n) => { const o = n.getBBox(); return b.x < o.x + o.width && o.x < b.x + b.width && b.y < o.y + o.height && o.y < b.y + b.height; }); };
      if (tt.node().getBBox && hits()) { tt.attr('x', x(today) - 4).attr('text-anchor', 'end'); if (hits()) tt.attr('x', x(today) + 4).attr('text-anchor', 'start').attr('y', top - 16); }
    }
    // events
    // the bands (a planned span) go in a layer of their own behind every marker: drawn with their own event,
    // they covered the markers of the events that follow, which then could not be clicked
    const bands = svg.append('g').attr('clip-path', 'url(#yf-tl-clip)');
    const g = svg.append('g').attr('clip-path', 'url(#yf-tl-clip)');
    rows.filter((r) => r.type === 'lane').forEach((r) => {
      const cy0 = r.y + r.ex + laneH / 2;
      // other events first, production markers last, so a small dot never covers a ◉ / ◎
      r.ln.items.slice().sort((a, b) => (a.r.milestone === 'production') - (b.r.milestone === 'production')).forEach((it) => {
        const cy = cy0 + (r.lv.get(it.key) || 0);
        const col = yfTLColor(it), st = yfTLStatus(it), selected = s.sel === it.key;
        const grp = g.append('g').attr('class', 'ev').attr('tabindex', 0).attr('role', 'button').attr('aria-label', (it.r.date_label || '') + ' ' + it.r.title);
        const band = bands.append('g').attr('class', 'ev band');
        if (it.e && it.e > it.d) {
          band.append('rect').attr('x', x(it.d)).attr('y', cy - 5).attr('width', Math.max(4, x(it.e) - x(it.d))).attr('height', 10).attr('rx', 3)
            .style('fill', col).style('opacity', st === 'done' ? 0.8 : 0.35).style('stroke', col).style('stroke-dasharray', (st === 'uncertain' || st === 'speculative') ? '3 2' : null);
        }
        const isProd = it.r.milestone === 'production';
        const cx0 = x(it.d);
        if (isProd) {
          // ◉ = production started, ◎ = planned / target production start
          grp.append('circle').attr('cx', cx0).attr('cy', cy).attr('r', 8.5).style('fill', 'var(--color-bg)').style('stroke', col).style('stroke-width', 2)
            .style('stroke-dasharray', (st === 'uncertain' || st === 'speculative') ? '2.5 2' : null);
          if (st === 'done') grp.append('circle').attr('cx', cx0).attr('cy', cy).attr('r', 4.5).style('fill', col);
          else grp.append('circle').attr('cx', cx0).attr('cy', cy).attr('r', 4).style('fill', 'none').style('stroke', col).style('stroke-width', 1.6)
            .style('stroke-dasharray', st === 'speculative' ? '2 1.6' : null);
        } else {
          // small ● = other events (contracts, investment, construction, trial runs)
          grp.append('circle').attr('cx', cx0).attr('cy', cy).attr('r', 4).style('stroke', col).style('stroke-width', 1.6).style('fill', col);
        }
        if (selected) grp.append('circle').attr('cx', cx0).attr('cy', cy).attr('r', isProd ? 13 : 9).style('pointer-events', 'none').style('fill', 'none').style('stroke', 'var(--color-fg)').style('stroke-width', 1.5);
        const pick = () => window.yfTLPick(it.key);
        // a click or hover on the band means its own event, like on the marker
        [grp, band].forEach((n) => n.on('click', (ev) => { ev.stopPropagation(); pick(); }));
        grp.on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } });
        [grp, band].forEach((n) => n.on('pointermove', () => {
          m.tip.style('display', null).html('');
          m.tip.append('div').style('font-weight', 'var(--cds-font-weight-medium)').text(it.r.title);
          m.tip.append('div').text(it.r.date_label || it.r.date);
          if (it.r.milestone === 'production') m.tip.append('div').text((st === 'done' ? '◉ ' : '◎ ') + (it.r.milestone_label || yfT('生産開始')));
          // place the note beside the marker (right, or left near the edge) so it never covers the circle
          const tw = m.tip.node().offsetWidth, th = m.tip.node().offsetHeight, rr = isProd ? 15 : 11;
          let tx = cx0 + rr + 6;
          if (tx + tw > el.clientWidth) tx = cx0 - rr - 6 - tw;
          m.tip.style('left', Math.max(0, tx) + 'px').style('top', Math.max(0, cy - th / 2) + 'px');
        }).on('pointerleave', () => m.tip.style('display', 'none')));
      });
    });
    // element flags on the selected event
    const selPos = (() => {
      for (const r of rows) {
        if (r.type !== 'lane') continue;
        const it = r.ln.items.find((i) => i.key === s.sel);
        if (it) return { x: x(it.d), y: r.y + r.ex + laneH / 2 + (r.lv.get(it.key) || 0), it };
      }
      return null;
    })();
    // always-on element flags for production-start events (filled = started, outlined dashed = planned)
    const pf = svg.append('g').attr('clip-path', 'url(#yf-tl-clip)').style('pointer-events', 'none');
    // a row of flags from fx: in each element's theme colour, filled tint + dot = started, dashed outline + ring = planned
    const drawFlags = (g2, els, fx, fy, it) => {
      const done = it.r.status === 'done', sel = s.sel === it.key;
      els.forEach((e) => {
        const ec = window.yfElColor(e), w = measureFlag(e);
        g2.append('rect').attr('x', fx).attr('y', fy).attr('width', w).attr('height', 13).attr('rx', 6.5)
          .style('fill', done ? `color-mix(in srgb, ${ec} 18%, var(--color-bg))` : 'var(--color-bg)').style('stroke', ec).style('stroke-width', sel ? 1.8 : 1)
          .style('stroke-dasharray', done ? null : '2 1.5');
        g2.append('circle').attr('cx', fx + 6).attr('cy', fy + 6.5).attr('r', done ? 2.8 : 2.2)
          .style('fill', done ? ec : 'none').style('stroke', done ? null : ec).style('stroke-width', done ? null : 1.2);
        g2.append('text').style('font-size', '10px').style('font-weight', 'var(--cds-font-weight-medium)').attr('x', fx + 11).attr('y', fy + 10).style('fill', 'var(--color-fg)').text(flagText(e));
        fx += w + 2;
      });
    };
    rows.filter((r) => r.type === 'lane' && r.side).forEach((r) => {
      r.ln.items.filter((i) => r.side.has(i.key)).forEach((it) => {
        const g2 = pf.append('g'), cy = r.y + r.ex + laneH / 2 + r.lv.get(it.key);
        r.side.get(it.key).forEach((l, j) => drawFlags(g2, l.els, l.fx, cy - 6.5 + j * stepY, it));
      });
    });
    rows.filter((r) => r.type === 'lane' && r.ex).forEach((r) => {
      const cy = r.y + r.ex + laneH / 2;
      const maxK = Math.round((r.ex - 16) / flagRowH), placed = placeFlags(r.ln, x).out;
      r.ln.items.filter((i) => placed.has(i.key)).forEach((it) => {
        const px = x(it.d), pl = placed.get(it.key), total = pl.total, fx = pl.fx;
        const fy = cy - 25 - Math.min(pl.k, maxK) * flagRowH;
        const g2 = pf.append('g');
        // a marker on a lower level, or flags moved aside or up a row, get a leader line up to the flags
        if (Math.abs(fx - (px - total / 2)) > 1 || pl.k > 0 || (r.lv.get(it.key) || 0) > 0) g2.append('line').attr('x1', px).attr('x2', Math.min(Math.max(px, fx + 4), fx + total - 4)).attr('y1', cy + (r.lv.get(it.key) || 0) - 9).attr('y2', fy + 13)
          .style('stroke', 'var(--color-fg-muted)').style('stroke-width', 1);
        drawFlags(g2, yfEls(it.r.elements), fx, fy, it);
      });
    });
    if (s.group !== 'element' && selPos && selPos.it.r.milestone !== 'production' && selPos.x > labelW && selPos.x < W) {
      const els = yfEls(selPos.it.r.elements);
      const tags = els.length ? els.map((e) => ({ e, tg: yfElName[e] || e })) : [{ e: null, tg: yfT('元素の特定なし') }];
      const fg = svg.append('g').style('pointer-events', 'none');
      const parts = tags.map(({ e, tg }) => {
        const t = fg.append('text').style('font-size', '11px').style('font-weight', 'var(--cds-font-weight-medium)').style('fill', e ? 'var(--color-fg)' : 'var(--color-fg-muted)').text(tg);
        const len = t.node().getComputedTextLength ? t.node().getComputedTextLength() : 0;
        return { t, e, w: (len || tg.length * 7) + (e ? 20 : 12) };
      });
      const total = parts.reduce((a, p) => a + p.w + 4, 0) - 4;
      const right = selPos.x + 14 + total <= W - 4;
      let fx = right ? selPos.x + 14 : Math.max(labelW + 4, selPos.x - 14 - total);
      const fy = selPos.y - 30 < 2 ? selPos.y + 14 : selPos.y - 30;
      const midY = fy + 7.5;
      fg.insert('line', ':first-child').attr('x1', selPos.x).attr('x2', selPos.x).attr('y1', selPos.y + (fy < selPos.y ? -9 : 9)).attr('y2', midY)
        .style('stroke', 'var(--color-fg)').style('stroke-width', 1.2);
      fg.insert('line', ':first-child').attr('x1', selPos.x).attr('x2', right ? fx : fx + total).attr('y1', midY).attr('y2', midY)
        .style('stroke', 'var(--color-fg)').style('stroke-width', 1.2);
      parts.forEach((p) => {
        // flags of the selected event, in each element's theme colour (same look as the element flags elsewhere)
        const ec = p.e ? window.yfElColor(p.e) : 'var(--color-border-strong)';
        fg.insert('rect', () => p.t.node()).attr('x', fx).attr('y', fy).attr('width', p.w).attr('height', 15).attr('rx', 7.5)
          .style('fill', p.e ? `color-mix(in srgb, ${ec} 18%, var(--color-bg))` : 'var(--color-bg)').style('stroke', ec).style('stroke-width', 1.2);
        if (p.e) fg.insert('circle', () => p.t.node()).attr('cx', fx + 7.5).attr('cy', fy + 7.5).attr('r', 3).style('fill', ec);
        p.t.attr('x', fx + (p.e ? 14 : 6)).attr('y', fy + 11.5);
        fx += p.w + 4;
      });
    }
    // zoom & pan on x (bound once; the svg element persists between draws)
    if (!m.zoom) {
      m.zoom = d3.zoom().scaleExtent([0.5, 12]).on('zoom', (ev) => { m.t = ev.transform; dash.draw('tl-chart'); });
      svg.call(m.zoom);
      // a click on an empty part of the chart clears the selection (d3.zoom swallows the click that ends a drag)
      svg.on('click.clear', () => { if (window.yfTL.sel) window.yfTLPick(null); });
      svg.on('wheel.zoom', null).on('dblclick.zoom', null);
      window.yfTLZoomBy = (f) => { m.zoom.scaleBy(svg, f, [(m.labelW + m.W) / 2, m.H / 2]); };
      window.yfTLZoomReset = () => { m.t = d3.zoomIdentity; svg.property('__zoom', d3.zoomIdentity); dash.draw('tl-chart'); };
    }
    m.W = W; m.H = H; m.labelW = labelW;
    if (m.t === d3.zoomIdentity) svg.property('__zoom', d3.zoomIdentity);
    m.zoom.extent([[labelW, 0], [W, H]]);
  },
});

window.yfTLFind = (key) => {
  if (!key) return null;
  const [t, id] = key.split(':');
  if (t === 'L') { const d = dash.data('lynas_events'); return d.status === 'ok' ? { track: 'lynas', r: d.data.find((r) => r.id === id) } : null; }
  if (t === 'J') { const d = dash.data('jp_events'); return d.status === 'ok' ? { track: 'jp', r: d.data[Number(id)] } : null; }
  if (t === 'P') { const d = dash.data('policy_events'); return d.status === 'ok' ? { track: 'policy', r: d.data[Number(id)] } : null; }
  return null;
};
const yfSafeUrl = (u) => (/^https?:\/\//.test(String(u || '')) ? String(u) : null);
dash.draw('tl-detail', (el) => {
  const f = window.yfTLFind(window.yfTL.sel);
  el.replaceChildren();
  if (!f || !f.r) {
    const p = document.createElement('p'); p.className = 'yf-muted'; p.textContent = yfT('図の点、または下の一覧の行をクリックすると、ここに詳細と出典を表示します。'); el.appendChild(p); return;
  }
  const r = f.r;
  const h = document.createElement('h3'); h.textContent = r.title;
  const st = f.track === 'policy' ? null : r.status;
  // one tag: a production start is marked as on the 状態 filter, any other event by whether it has happened
  if (r.milestone === 'production') h.appendChild(window.yfKindTag(window.yfTLKind(r)));
  else if (st) { const b = document.createElement('span'); b.className = 'yf-st ' + st; b.textContent = yfT({ done: '実績', planned: '予定・目標', uncertain: '不確実・未確認' }[st] || st); h.appendChild(b); }
  const meta = document.createElement('p'); meta.className = 'meta';
  const parts = [r.date_label || r.date];
  if (f.track === 'lynas') parts.push(window.yfSiteLabel(r.site), yfT('工程：') + yfT(r.process));
  if (f.track === 'jp') parts.push(window.yfFlag(r.country) + ' ' + r.name, yfT('工程：') + (r.process ? yfT(r.process) : '—'));
  if (f.track === 'policy') parts.push(window.yfKindLabel(r.kind));
  meta.textContent = parts.join(' ／ ');
  el.append(h, meta);
  if (r.slip) { const sl = document.createElement('p'); sl.className = 'yf-slip-note'; sl.textContent = yfT('見通し：') + r.slip; el.appendChild(sl); }
  const fl = document.createElement('div'); fl.className = 'yf-flags';
  const fll = document.createElement('span'); fll.className = 'lbl'; fll.textContent = yfT('関連する元素'); fl.appendChild(fll);
  const els = yfEls(r.elements);
  if (els.length) els.forEach((e) => fl.appendChild(window.yfElFlag(e, yfElName[e] || e, '')));
  else { const fe = document.createElement('span'); fe.className = 'yf-muted'; fe.textContent = yfT('特定の元素に限らない'); fl.appendChild(fe); }
  el.appendChild(fl);
  // capacity by element: only for Lynas production-start events (◉/◎), and only the related elements
  if ((f.track === 'lynas' || f.track === 'jp') && r.milestone === 'production' && window.yfCapTable && window.yfLynasSiteToProject) {
    const capPid = f.track === 'jp' ? r.project : window.yfLynasSiteToProject(r.site);
    if (capPid) el.appendChild(window.yfCapTable(capPid, yfEls(r.elements)));
  }
  if (r.detail) { const p = document.createElement('p'); p.textContent = r.detail; el.appendChild(p); }
  const src = document.createElement('p'); src.className = 'meta';
  src.append(yfT('出典：'));
  const u = yfSafeUrl(r.url);
  if (u) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.source; src.appendChild(a); } else src.append(r.source || '');
  el.appendChild(src);
  // show the clicked event as a single card
  const card = document.createElement('div'); card.className = 'yf-evcard';
  card.append(...Array.from(el.childNodes));
  el.appendChild(card);
});
dash.draw('tl-list', (ol) => {
  const L = dash.data('lynas_events');
  ol.replaceChildren();
  if (L.status !== 'ok') { const li = document.createElement('li'); li.textContent = L.status === 'error' ? yfT('一覧を読み込めませんでした。') : '—'; ol.appendChild(li); return; }
  const s = window.yfTL;
  const [a, b] = yfTLRanges[s.range].map(window.yfParseDate);
  const items = window.yfTLItems().filter((i) => (i.e || i.d) >= a && i.d <= b).sort((p, q) => p.d - q.d);
  items.forEach((it) => {
    const li = document.createElement('li');
    li.setAttribute('aria-current', String(s.sel === it.key));
    const d = document.createElement('span'); d.className = 'm'; d.textContent = it.r.date_label || it.r.date;
    const t = document.createElement('span'); t.className = 't';
    const who = it.track === 'lynas' ? 'Lynas｜' + yfT(it.r.process) : it.track === 'jp' ? window.yfFlag(it.r.country) + ' ' + it.r.name + (it.r.process ? '｜' + yfT(it.r.process) : '') : window.yfKindLabel(it.r.kind);
    t.textContent = (it.r.milestone === 'production' ? (it.r.status === 'done' ? '◉ ' : '◎ ') : '') + it.r.title;
    const w = document.createElement('span'); w.className = 'm'; w.textContent = '　' + who;
    t.appendChild(w);
    const els2 = yfEls(it.r.elements);
    if (els2.length) { const e2 = document.createElement('span'); e2.className = 'm'; e2.textContent = '　' + yfT('［') + els2.map((e) => yfElName[e] || e).join(yfT('・')) + yfT('］'); t.appendChild(e2); }
    if (it.r.milestone === 'production') li.classList.add('prod');
    if (it.track === 'policy' && it.r.kind === '中国規制') li.classList.add('cn');
    li.append(d, t);
    li.addEventListener('click', () => window.yfTLPick(it.key));
    ol.appendChild(li);
  });
});

// controls (listen and set pressed state only)
const yfTLSync = () => {
  const s = window.yfTL;
  document.querySelectorAll('#tl-controls [data-range]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.range === s.range)));
  document.querySelectorAll('#tl-controls [data-group]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === s.group)));
  document.querySelectorAll('[data-tl-flagnote]').forEach((n) => { n.hidden = s.group === 'element'; });
  document.querySelectorAll('#tl-controls [data-show]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.show === 'jp' ? s.showJp : b.dataset.show === 'oth' ? s.showOth : s.showPol)));
  document.querySelectorAll('#tl-controls [data-tlst]').forEach((b) => b.setAttribute('aria-pressed', String(s.sts.has(b.dataset.tlst))));
  ['tl-chart', 'tl-detail', 'tl-list'].forEach((n) => dash.draw(n));
  if (window.yfProjRedraw) window.yfProjRedraw(); // the world map and 元素ごとの案件 share this period
};
window.yfTLSync = yfTLSync;
document.querySelectorAll('#tl-controls [data-range]').forEach((b) => b.addEventListener('click', () => { window.yfTL.range = b.dataset.range; yfTLSync(); }));
document.querySelectorAll('#tl-controls [data-group]').forEach((b) => b.addEventListener('click', () => { window.yfTL.group = b.dataset.group; yfTLSync(); }));
document.querySelectorAll('#tl-controls [data-show]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.show === 'jp') window.yfTL.showJp = !window.yfTL.showJp; else if (b.dataset.show === 'oth') window.yfTL.showOth = !window.yfTL.showOth; else window.yfTL.showPol = !window.yfTL.showPol; yfTLSync();
}));
// as on the world map, the last 状態 left on stays on
document.querySelectorAll('#tl-controls [data-tlst]').forEach((b) => b.addEventListener('click', () => {
  const s = window.yfTL.sts, k = b.dataset.tlst;
  if (s.has(k)) { if (s.size > 1) s.delete(k); } else s.add(k);
  yfTLSync();
}));
document.querySelectorAll('.yf-zoom [data-tlzoom]').forEach((b) => b.addEventListener('click', () => {
  const z = b.dataset.tlzoom;
  if (z === 'reset') { if (window.yfTLZoomReset) window.yfTLZoomReset(); } else if (window.yfTLZoomBy) window.yfTLZoomBy(z === 'in' ? 1.5 : 1 / 1.5);
}));
