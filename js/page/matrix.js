// ---- 元素ごとの案件 (mx-table) and 脱中国化の達成見込み (mx-time): (1) which project can supply which element, (2) when each non-China source starts and when demand is met ----
const yfMXEls = ['Y', 'Dy', 'Tb', 'Sm', 'Gd', 'Lu', 'NdPr', 'LaCe', 'HRE', 'NdFeB'];
const yfMXElName = { Y: 'Y', Dy: 'Dy', Tb: 'Tb', Sm: 'Sm', Gd: 'Gd', Lu: 'Lu', NdPr: 'NdPr', LaCe: yfT('La・Ce'), HRE: 'HRE', NdFeB: yfT('NdFeB磁石') };
const yfMXGroups = [['Lynas', 'Lynas'], ['JOGMEC・商社', yfT('JOGMEC・商社（海外）')], ['日本国内', yfT('日本国内')], ['その他海外', yfT('その他海外')]];
// Lynas's Australian mine and plant only become products through Kuantan's separation and refining, so they are
// folded into Kuantan's row here (their elements are Kuantan's own anyway)
const yfMXFolded = { mtweld: 'kuantan', kalgoorlie: 'kuantan' };
const yfMXProjects = (P) => P.filter((p) => !yfMXFolded[p.id]);
// the same three kinds as the timeline's production markers:
//  'done'  ◉ 生産中・実績あり              — production has started (element not listed as planned)
//  'sched' ◎ 生産開始の予定・目標あり        — a planned / target production start (or an element still planned at a producing site)
//  'spec'  計画段階（契約前・技術的課題あり） — speculative, or no production date / status unconfirmed;
//          a project whose status is unconfirmed but whose production start is on record (timeline ◉) counts as 'done'
const yfMXKind = (p, e) => window.yfElKind(p, e); // shared with the world map (js/page/tabs.js)
const yfMXFlagCls = window.yfElKindCls;
// a project's elements in this table: its el_tags, plus mx_tags — elements flagged only here (not on the map or the timeline),
// for a project whose published capacity covers the whole output (monazite, TREO) and is not split by element
const yfMXSplit = (v) => String(v || '').split('|').filter(Boolean);
const yfMXTags = (p) => [...yfMXSplit(p.el_tags), ...yfMXSplit(p.mx_tags)];
dash.draw('mx-table', (wrap) => {
  const P = dash.data('jp_projects'), C = dash.data('capacity'), LE = dash.data('lynas_events');
  wrap.classList.remove('dash-skeleton');
  wrap.replaceChildren();
  if (P.status !== 'ok') { wrap.textContent = yfT('案件データを読み込めませんでした。'); return; }
  const caps = C.status === 'ok' ? C.data : [];
  // the same 区分・状態・生産開始 filter as the world map (shared state)
  const PS = yfMXProjects(P.data).filter((p) => !window.yfProjOk || window.yfProjOk(p));
  if (!PS.length) { const m = document.createElement('p'); m.className = 'yf-muted'; m.textContent = yfT('この絞り込みに当てはまる案件はありません。'); wrap.appendChild(m); return; }
  const tbl = document.createElement('table'); tbl.className = 'yf-table yf-mx';
  // header: element symbol, and how many projects produce / plan it
  const thead = tbl.createTHead(), hr = thead.insertRow();
  const h0 = document.createElement('th'); h0.textContent = yfT('案件'); hr.appendChild(h0);
  yfMXEls.forEach((e) => {
    const th = document.createElement('th'); th.dataset.el = e; th.className = 'yf-mx-eh';
    const dot = document.createElement('i'); dot.className = 'yf-eldot';
    const nm = document.createElement('span'); nm.textContent = yfMXElName[e];
    const has = PS.filter((p) => yfMXTags(p).includes(e));
    const n = (k) => has.filter((p) => yfMXKind(p, e) === k).length;
    const ct = document.createElement('small'); ct.textContent = yfTf('実績{a}・予定{b}・計画{c}', { a: n('done'), b: n('sched'), c: n('spec') });
    th.append(dot, nm, ct);
    if (e === 'HRE') th.title = yfT('重希土類（全般）：元素を特定しない重希土類');
    if (e === 'NdFeB') th.title = yfT('NdFeB磁石・合金（NdPr金属を含む）。酸化物のNdPrとは分けて数える');
    hr.appendChild(th);
  });
  const tb = tbl.createTBody();
  // the projects left out of the supply forecast come after 日本国内 and before その他海外, in a bracket with a note, as on the timeline
  const noFC = (p) => window.yfNoFC.includes(p.id);
  [...yfMXGroups.slice(0, 3), [null, window.yfNoFCNote], ...yfMXGroups.slice(3)].forEach(([g, gname]) => {
    // JOGMEC・商社: MP Materials → Caremag → Lofdal → Carina first, then the rest in data order
    const first = ['mountainpass', 'caremag', 'lofdal', 'aclara'], ord = (p) => { const i = first.indexOf(p.id); return i < 0 ? first.length : i; };
    const ps = !g ? window.yfNoFC.map((id) => PS.find((p) => p.id === id)).filter(Boolean) : PS.filter((p) => p.group === g && !noFC(p)).map((p, i) => [p, i]).sort((a, b) => ord(a[0]) - ord(b[0]) || a[1] - b[1]).map((x) => x[0]);
    if (!ps.length) return;
    const gr = tb.insertRow(); gr.className = 'yf-mx-g';
    const gc = gr.insertCell(); gc.colSpan = yfMXEls.length + 1;
    const gdot = (k) => { const gd = document.createElement('i'); gd.className = 'yf-mx-gdot'; gd.style.background = window.yfGrpColor(k); return gd; };
    gc.append(...(g ? [gdot(g)] : []), gname);
    ps.forEach((p, i) => {
      const tr = tb.insertRow(); if (!g) tr.className = 'yf-mx-nofc' + (i === ps.length - 1 ? ' last' : '');
      const c0 = tr.insertCell(); c0.className = 'yf-mx-name';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'yf-mx-link';
      b.textContent = window.yfFlag(p.country) + ' ' + p.name;
      b.title = yfT('世界地図でこの案件を表示');
      b.addEventListener('click', () => { window.yfShowTab('map'); window.scrollTo({ top: 0 }); window.yfMapPick(p.id); });
      const st = document.createElement('small'); st.textContent = p.stage + (p.prod_ym ? '／' + yfT('生産開始 ') + p.prod_ym : '');
      if (!g) { const gd = gdot(p.group); gd.title = yfT(p.group); c0.append(gd); } // no group heading above these rows: a dot in the group's colour
      c0.append(b, st);
      // figures for the whole project (not split by element), as on the map card
      caps.filter((r) => r.project === p.id && window.yfCapIsAgg(r)).forEach((r) => {
        const a = document.createElement('small'); a.className = 'cap'; a.textContent = yfT(r.element) + '：' + window.yfCapText(r); a.title = r.basis + '（' + r.source + '）'; c0.appendChild(a);
      });
      const folded = Object.keys(yfMXFolded).filter((k) => yfMXFolded[k] === p.id).map((k) => P.data.find((x) => x.id === k)).filter(Boolean);
      if (folded.length) { const f = document.createElement('small'); f.className = 'fold'; f.textContent = yfTf('豪州の{names}の精鉱を、ここで分離・精製', { names: folded.map((x) => x.name).join(yfT('・')) }); c0.appendChild(f);
        // the folded sites' own figures, as on their map cards
        folded.forEach((x) => caps.filter((r) => r.project === x.id).forEach((r) => {
          const a = document.createElement('small'); a.className = 'cap'; a.textContent = x.name + '｜' + yfT(r.element) + '：' + window.yfCapText(r); a.title = r.basis + '（' + r.source + '）'; c0.appendChild(a);
        })); }
      const tags = yfMXTags(p);
      yfMXEls.forEach((e) => {
        const td = tr.insertCell(); td.className = 'yf-mx-c';
        if (!tags.includes(e)) { td.classList.add('empty'); td.textContent = '·'; return; }
        const kind = yfMXKind(p, e);
        td.classList.add('on', kind); td.dataset.el = e;
        td.appendChild(window.yfElFlag(e, yfMXElName[e], yfMXFlagCls[kind]));
        // capacity of this element at this project (combined Dy+Tb figures are shown under both, marked as combined)
        // every row the map card lists for this element: its own figure and a combined Dy+Tb figure are both shown
        const crs = caps.filter((r) => r.project === p.id && (r.element === e || ((e === 'Dy' || e === 'Tb') && r.element === 'Dy+Tb')));
        crs.forEach((cr) => { const s = document.createElement('small'); const v = document.createElement('span'); v.className = 'nw'; v.textContent = window.yfCapText(cr).replace(' ' + yfT('t/年'), 't'); s.append((cr.jp ? yfT('日本向け ') : '') + (cr.element !== e ? yfT(cr.element) + ' ' : ''), v); if (cr.jp) s.className = 'jp'; s.title = cr.basis + '（' + cr.source + '）'; td.appendChild(s); });
        // an element flagged through mx_tags: the project's whole capacity, marked as not split by element
        if (yfMXSplit(p.mx_tags).includes(e)) caps.filter((r) => r.project === p.id && window.yfCapIsAgg(r)).forEach((r) => {
          const s = document.createElement('small'), v = document.createElement('span'); v.className = 'nw'; v.textContent = window.yfCapText(r).replace(' ' + yfT('t/年'), 't'); s.append(yfT(r.element) + ' ', v); s.title = r.basis + '（' + r.source + '）';
          const n = document.createElement('small'); n.textContent = yfT('内訳未公表'); n.title = yfT('重希土類だけの量は公表されていないため、全体の能力を記載'); td.append(s, n);
        });
        // Lynas Malaysia（Kuantan） starts each element at a different time: show each element's first production
        // (the timeline's ◉ / ◎ events for the Kuantan site, earliest one per element)
        if (p.id === 'kuantan' && LE.status === 'ok') {
          const ev = LE.data.filter((r) => r.milestone === 'production' && window.yfLynasSiteToProject && window.yfLynasSiteToProject(r.site) === 'kuantan' && String(r.elements || '').split('|').includes(e))
            .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
          if (ev) { const s = document.createElement('small'); s.className = 'start'; s.textContent = (ev.status === 'done' ? '◉\u00a0' : '◎\u00a0') + ev.date_label; s.title = ev.title + '（' + ev.source + '）'; td.appendChild(s); }
        }
      });
    });
  });
  wrap.appendChild(tbl);
});

// ---- (2) いつから届くか: when each new source starts producing for Japan, and when demand is first met, per scenario ----
// Half-year steps (上期 = Jan–Jun, 下期 = Jul–Dec). The ramp-up assumptions are yearly, so a year is narrowed to a half
// only when a disclosed production start (the timeline's ◉ / ◎ events) of that source and element falls in that year;
// otherwise the whole year (上期〜下期) is shown.
const yfMXYears = window.yfFCYears; // the forecast period (forecast.js)
const yfMXY0 = yfMXYears[0], yfMXY1 = yfMXYears[yfMXYears.length - 1];
// Gd is left out: there is no figure for Japan's demand, as on the forecast tab
const yfMXTimeEls = ['Y', 'Dy', 'Tb', 'Sm', 'NdPr'];
const yfMXHalf = (y, h) => (y - yfMXY0) * 2 + h; // slot index: first year 上 = 0
const yfMXLabel = (t) => (!t ? yfTf('{y}年までに届かない', { y: yfMXY1 }) : t.running ? yfTf('生産中（{y}年より前から）', { y: yfMXY0 }) : t.h == null ? yfTf('{y}年', { y: t.y }) : yfTf(t.h ? '{y}年下期' : '{y}年上期', { y: t.y }));
const yfMXTimeRows = () => {
  const A = dash.data('forecast_assumptions'), F = dash.data('forecast'), D = dash.data('demand_jp');
  const LE = dash.data('lynas_events'), JE = dash.data('jp_events');
  if (A.status !== 'ok' || F.status !== 'ok') return null;
  const AD = window.yfFCOn(window.yfFCAssump ? window.yfFCAssump(A.data) : A.data); // the user's adjustments to 基本 and the 見通し未確定 switch, as on the forecast tab
  const dem = (e) => { if (D.status !== 'ok') return null; const r = D.data.find((x) => x.element === e); return r ? Number(r.demand) : null; };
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
    const d = dem(e);
    if (d) {
      // the judgement includes the Chinese-origin detour imports where the forecast has them (Y; the user's decision, 2026-12-14)
      const fr = F.data.filter((x) => x.element === e);
      const withCN = fr.some((x) => x.cn > 0);
      const when = (sc) => { const y = yfMXYears.find((yy) => { const r = fr.find((x) => x.scenario === sc && x.year === String(yy)); return r && window.yfMet(r.total + (r.cn || 0), d); }); return y ? { y, h: null } : null; };
      rows.push({ label: yfT(withCN ? '供給（中国産迂回分を含む）が需要の100%に届く' : '非中国の供給が需要の100%に届く'), short: yfT('需要100%'), k: 'dem', opt: when('楽観'), mid: when('基本'), pes: when('悲観') });
    }
    out.push({ e, dem: d, rows });
  });
  return out;
};
// elements whose project rows are hidden (the −／＋ button at each element's name); the 需要の100% row always stays
window.yfMXFold = new Set();
const yfMXToggle = (e) => {
  const f = window.yfMXFold;
  if (f.has(e)) f.delete(e); else f.add(e);
  dash.draw('mx-time');
  const b = document.querySelector(`#mx-time .yf-mx-fold[data-e="${e}"]`); // the chart was drawn anew: keep the keyboard focus on the button
  if (b) b.focus({ preventScroll: true });
};
dash.draw('mx-time', (el) => {
  const data = yfMXTimeRows();
  el.classList.remove('dash-skeleton');
  el.replaceChildren();
  if (!data) { el.textContent = yfT('前提データを読み込めませんでした。'); return; }
  const W = el.clientWidth || 800, narrow = W < 860; // below this the 280px name column leaves too little room for the years
  const nSlots = yfMXYears.length * 2 + 1; // the half-years + "not by the last year"
  // narrow (phone): a slim name column beside the chart, like on wider screens; each row is only the band and the dot,
  // and the exact half-years come up when the row is tapped. The last slot (「届かない」) is wider there, for its heading.
  const labW = narrow ? Math.round(Math.min(96, W * 0.27)) : 280, x0 = labW + 8, x1 = W - 6;
  const lastW = narrow ? 34 : 0, sw = (x1 - x0 - lastW) / (nSlots - (narrow ? 1 : 0));
  const sx = (i) => x0 + i * sw;
  const sEnd = (i) => (narrow && i === nSlots - 1 ? x1 : sx(i) + sw);
  // a timing → [first slot, last slot] (a whole year covers both halves; "not by 2032" is the last slot)
  const span = (t) => (!t ? [nSlots - 1, nSlots - 1] : t.h == null ? [yfMXHalf(t.y, 0), yfMXHalf(t.y, 1)] : [yfMXHalf(t.y, t.h), yfMXHalf(t.y, t.h)]);
  const rowH = narrow ? 24 : 40, headH = 22, gapH = 12, axisH = 34;
  const shown = (g) => (window.yfMXFold.has(g.e) ? g.rows.filter((r) => r.k === 'dem') : g.rows);
  let H = axisH;
  data.forEach((g) => { H += headH + shown(g).length * rowH + gapH; });
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H)
    // a group, so the focusable parts inside stay reachable for screen readers (an img hides its children)
    .attr('role', 'group').attr('aria-label', yfT('元素ごとの、日本向け非中国供給の生産開始時期と、需要の100%に届く時期（楽観・基本・悲観、半期単位）'));
  // axis: years on top, 上 / 下 below; alternate shading per year
  yfMXYears.forEach((yy, i) => {
    svg.append('rect').attr('x', sx(i * 2)).attr('y', axisH - 4).attr('width', sw * 2).attr('height', H - axisH + 4).style('fill', i % 2 ? 'transparent' : 'var(--color-panel)').style('opacity', 0.6);
    // narrow: the years as 「'26」 (four digits do not fit two half-year slots)
    svg.append('text').attr('x', sx(i * 2) + sw).attr('y', 12).attr('text-anchor', 'middle').style('font-size', narrow ? '10.5px' : 'var(--cds-font-size-caption)').style('fill', 'var(--color-fg)').style('font-weight', 'var(--cds-font-weight-medium)').text(narrow ? "'" + String(yy).slice(2) : yy);
    if (!narrow) ['上', '下'].forEach((hh, h) => svg.append('text').attr('x', sx(i * 2 + h) + sw / 2).attr('y', 26).attr('text-anchor', 'middle').style('font-size', '10px').style('fill', 'var(--cds-text-secondary)').text(yfT(hh)));
    svg.append('line').attr('x1', sx(i * 2 + 1)).attr('x2', sx(i * 2 + 1)).attr('y1', axisH - 4).attr('y2', H).style('stroke', 'var(--cds-chart-grid)').style('stroke-dasharray', '2 3');
  });
  if (narrow) {
    // 「届かない」 over the wide last slot, on two lines when it does not fit on one (Not / reached)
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
  const col = (k) => (k === 'dem' || k === 'other' ? 'var(--color-ok)' : window.yfFCCol(k));
  const ink = (k) => (k === 'mp' ? 'color-mix(in srgb, ' + dash.colors[1] + ' 80%, var(--color-fg))' : k === 'carina' ? 'color-mix(in srgb, ' + dash.colors[4] + ' 80%, var(--color-fg))'
    : col(k).startsWith('var(--fc-') ? 'color-mix(in srgb, ' + col(k) + ' 70%, var(--color-fg))' : col(k));
  const tip = narrow ? d3.select(el).append('div').attr('class', 'yf-tip').style('display', 'none') : null;
  let tipFor = null, byPointer = false;
  let y = axisH;
  data.forEach((g) => {
    const nProj = g.rows.filter((r) => r.k !== 'dem').length, fold = window.yfMXFold.has(g.e), yHead = y;
    svg.append('circle').attr('cx', 26).attr('cy', y + 11).attr('r', 4.5).style('fill', window.yfElColor(g.e));
    const hd = svg.append('text').attr('x', 36).attr('y', y + 15).style('font-weight', 'var(--cds-font-weight-medium)').style('font-size', '13px').style('fill', 'var(--color-fg)')
      .text(g.e + (g.dem ? '　' + yfTf('需要 {n} t/年', { n: d3.format(',')(g.dem) }) : '　' + yfT('需要データなし')));
    if (fold) hd.append('tspan').attr('dx', 10).style('font-size', '11px').style('font-weight', 400).style('fill', 'var(--color-fg-muted)').text(yfTf('{n}案件を非表示', { n: nProj }));
    if (nProj) {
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
    }
    y += headH;
    shown(g).forEach((r) => {
      if (r.k === 'dem' && !fold && nProj) svg.append('path').attr('d', `M8,${yHead + 19}V${y - 8}H12`).style('fill', 'none').style('stroke', 'var(--color-border-strong)'); // the group the button hides
      // the row that answers the tab's question (需要の100%に届く) stands out: a filled band instead of a line, and highlighted text
      const dem = r.k === 'dem';
      const by = narrow ? y + 5 : y + 3, bh = 13, ty = by + bh + (dem ? 13 : 11);
      const mark = dem ? svg.append('rect').attr('rx', 4).style('fill', 'color-mix(in srgb, var(--color-ok) 24%, transparent)') : null;
      const name = svg.append('text').attr('x', narrow ? 16 : labW).attr('y', by + 10).attr('text-anchor', narrow ? 'start' : 'end')
        .style('font-size', narrow ? '11px' : 'var(--cds-font-size-caption)').style('fill', dem ? 'var(--color-fg)' : 'var(--color-fg-2)')
        .style('font-weight', dem ? 700 : null).text(narrow ? r.short : r.label)
        .call((t) => { window.yfFitText(t, narrow ? labW - 16 : labW - 8); });
      if (dem && name.node().getBBox) { const b = name.node().getBBox(); mark.attr('x', b.x - 5).attr('y', b.y - 2).attr('width', b.width + 10).attr('height', b.height + 4); }
      const so = span(r.opt), sm = span(r.mid), sp = span(r.pes);
      // range from the optimistic start to the pessimistic end: a line with an arrowhead at each end (←→);
      // the line is dashed when the pessimistic scenario does not get there by 2032
      const bx0 = sx(so[0]) + 2, bx1 = sEnd(sp[1]) - 2, cy = by + bh / 2, ah = 7, aw = 4.5;
      if (dem) {
        // the band keeps the arrow-shaped ends; a dashed outline and a paler fill when the pessimistic scenario does not get there
        const bt = 6, tip2 = Math.min(ah, (bx1 - bx0) / 2);
        svg.append('path').attr('d', `M${bx0},${cy}L${bx0 + tip2},${cy - bt}H${bx1 - tip2}L${bx1},${cy}L${bx1 - tip2},${cy + bt}H${bx0 + tip2}Z`)
          .style('fill', col(r.k)).style('fill-opacity', r.pes ? 0.5 : 0.28).style('stroke', col(r.k)).style('stroke-width', 1.4).style('stroke-dasharray', r.pes ? null : '4 3');
      } else {
        svg.append('line').attr('x1', bx0 + ah - 1).attr('x2', Math.max(bx0 + ah - 1, bx1 - ah + 1)).attr('y1', cy).attr('y2', cy)
          .style('stroke', col(r.k)).style('stroke-width', 2).style('stroke-dasharray', r.pes ? null : '4 3');
        svg.append('path').attr('d', `M${bx0},${cy}L${bx0 + ah},${cy - aw}L${bx0 + ah},${cy + aw}Z`).style('fill', col(r.k));
        svg.append('path').attr('d', `M${bx1},${cy}L${bx1 - ah},${cy - aw}L${bx1 - ah},${cy + aw}Z`).style('fill', col(r.k));
      }
      // 基本: a dot in the middle of its span
      const mx = (sx(sm[0]) + sEnd(sm[1])) / 2;
      svg.append('circle').attr('cx', mx).attr('cy', by + bh / 2).attr('r', 5).style('fill', r.mid ? col(r.k) : 'var(--color-bg)').style('stroke', col(r.k)).style('stroke-width', 1.5);
      // labels under the band: 楽観 at the left end, 基本 under the dot, 悲観 at the right end (merged when they are the same)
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
      // keep the labels from running into each other or off the chart: a label that would collide drops one line
      if (narrow) {
        // phone: no text under the band; a tap, hover or keyboard focus on the row shows the three scenarios.
        // The row is a focusable button whose label is the same text, so a keyboard or screen reader gets it too.
        const lines = [r.label, ...parts.map((p) => p.t)];
        const show = () => {
          tipFor = r; tip.style('display', null).html('');
          lines.forEach((t, i) => tip.append('div').style('font-weight', i ? null : 'var(--cds-font-weight-medium)').style('white-space', 'normal').text(t));
          const tw = Math.min(tip.node().offsetWidth, W);
          tip.style('left', Math.max(0, Math.min(mx - tw / 2, W - tw)) + 'px').style('top', (by + bh + 6) + 'px');
        };
        const hide = () => tip.style('display', 'none');
        const shown = () => tipFor === r && tip.style('display') !== 'none';
        svg.append('rect').attr('class', 'yf-mx-row').attr('x', 0).attr('y', y).attr('width', W).attr('height', rowH).style('fill', 'transparent').style('cursor', 'pointer')
          .attr('tabindex', 0).attr('role', 'button').attr('aria-label', lines.join('、'))
          .on('pointerenter', (ev) => { if (ev.pointerType === 'mouse') show(); }) // a touch shows it on the click that follows
          // a tap or click also focuses the row: that focus must not show it, or the click right after would hide it again
          .on('pointerdown', () => { byPointer = true; })
          .on('click', () => { byPointer = false; if (shown()) hide(); else show(); })
          .on('focus', () => { if (!byPointer) show(); }).on('blur', () => { byPointer = false; hide(); })
          .on('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (shown()) hide(); else show(); }
            else if (ev.key === 'Escape') hide();
          })
          .on('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && document.activeElement !== ev.currentTarget) hide(); });
        y += rowH;
        return;
      }
      const placed = [];
      parts.forEach((p) => {
        const t = svg.append('text').attr('y', ty).attr('text-anchor', p.a).style('font-size', dem ? '11.5px' : '10.5px').style('font-variant-numeric', 'tabular-nums')
          .style('fill', p.main ? ink(r.k) : dem ? 'var(--color-fg)' : 'var(--color-fg-2)').style('font-weight', dem ? 700 : p.main ? 'var(--cds-font-weight-medium)' : null).text(p.t);
        const w = t.node().getComputedTextLength ? t.node().getComputedTextLength() : p.t.length * 10;
        let L = p.a === 'start' ? p.x : p.a === 'end' ? p.x - w : p.x - w / 2;
        L = Math.max(narrow ? 2 : labW + 4, Math.min(L, W - 2 - w));
        let line = 0;
        while (placed.some((q) => q.line === line && L < q.R + 6 && q.L < L + w + 6)) line++;
        placed.push({ L, R: L + w, line });
        t.attr('text-anchor', 'start').attr('x', L).attr('y', ty + line * 12);
      });
      y += rowH + Math.max(0, ...placed.map((q) => q.line)) * 12;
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
