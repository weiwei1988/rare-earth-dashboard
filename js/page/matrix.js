// ---- 元素ごとの案件 (mx-table): which project can supply which element, by project (拠点別) or by process step (工程別) ----
const yfMXEls = ['Y', 'Dy', 'Tb', 'Sm', 'Gd', 'Lu', 'NdPr', 'LaCe', 'HRE', 'NdFeB'];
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
// → window.yfElKind (projects.js), as on the world map
// a project whose elements are undecided, put under a column for now; its cell says so (the map card keeps 「対象元素は未定」)
const yfMXAssumed = { sojitz_sea: ['HRE'] };
// a project's elements in this table: its el_tags, plus mx_tags — elements flagged only here (not on the map or the timeline),
// for a project whose published capacity covers the whole output (monazite, TREO) and is not split by element
const yfMXTags = (p) => [...yfEls(p.el_tags), ...yfEls(p.mx_tags), ...(yfMXAssumed[p.id] || [])];
const yfMXSmall = (text, cls, title) => { const s = document.createElement('small'); if (cls) s.className = cls; s.textContent = text; if (title) s.title = title; return s; };
// one capacity figure of an element's cell: 「日本向け 250t」「Dy+Tb 127t」; `label` stands in front of it
const yfMXCapLine = (r, label) => {
  const s = document.createElement('small'), v = document.createElement('span'); v.className = 'nw'; v.textContent = window.yfCapText(r).replace(' ' + yfT('t/年'), 't');
  s.append((r.jp ? yfT('日本向け ') : '') + (label ? label + ' ' : ''), v); if (r.jp) s.className = 'jp';
  s.title = r.basis + '（' + r.source + '）';
  return s;
};
const yfMXNameBtn = (p, name) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'yf-mx-link';
  b.textContent = window.yfFlag(p.country) + ' ' + name;
  b.title = (name === p.name ? '' : p.name + '｜') + yfT('世界地図でこの案件を表示');
  b.addEventListener('click', () => { window.yfShowTab('map'); window.scrollTo({ top: 0 }); window.yfMapPick(p.id); });
  return b;
};
// 工程別: a step's production starts for an element → [{ text, date, title }]; evs = [project id, event] of both timelines
const yfMXStepStarts = (evs, p, st, e) => {
  const line = (r, label) => ({ text: (label ? label + ' ' : '') + (r.status === 'done' ? '◉\u00a0' : '◎\u00a0') + r.date_label, date: r.date, title: r.title + '（' + r.source + '）' });
  const own = evs.filter(([id]) => id === p.id).map(([, r]) => r);
  if (st.ev) return st.ev.map(([d, label]) => { const r = own.find((x) => x.process === st.proc && x.date.startsWith(d)) || own.find((x) => x.date.startsWith(d) && x.milestone === 'production'); return r && line(r, label); }).filter(Boolean);
  if (!st.ym) {
    const hit = own.filter((r) => { const els = yfEls(r.elements); return r.milestone === 'production' && (els.includes(e) || (els.includes('HRE') && yfHeavyEls.includes(e))); }).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const r = hit.find((x) => x.process === st.proc) || hit[0];
    if (r) return [line(r)];
    if (p.prod_kind === 'actual') return []; // prod_ym is about the project's other elements
  }
  return [{ text: p.prod_ym || '—', date: '9999', title: st.note || p.prod_note }];
};
// 工程別: one project in the cell of a step and element: name, capacity, start
const yfMXStepItem = ({ p, st, caps: cs, kind, start }, e) => {
  const d = document.createElement('div'); d.className = 'yf-mx-it ' + kind;
  const b = yfMXNameBtn(p, window.yfShortName(p));
  if (window.yfNoFC.includes(p.id)) { b.append('\u2060※'); b.title += '｜' + window.yfNoFCNote; } // the word joiner keeps the mark on the name's line
  d.appendChild(b);
  const own = cs.filter((r) => st.tags || r.element === e || ((e === 'Dy' || e === 'Tb') && r.element === 'Dy+Tb'));
  const agg = cs.some((r) => !window.yfCapIsAgg(r)) ? [] : cs.filter(window.yfCapIsAgg);
  own.forEach((r) => d.appendChild(yfMXCapLine(r, st.capLabel || (r.element !== e ? yfT(r.element) : ''))));
  if (own.length && st.capNote) d.appendChild(yfMXSmall(st.capNote));
  if (!own.length && agg.length) d.append(...agg.map((r) => yfMXCapLine(r, yfT(r.element))), yfMXSmall(yfT('元素別は未公表')));
  if (!own.length && !agg.length) d.appendChild(yfMXSmall(yfT('能力 —')));
  if (yfMXAssumed[p.id]) d.appendChild(yfMXSmall(yfT('対象の元素は未定')));
  if (start.length) start.forEach((s) => d.appendChild(yfMXSmall(s.text, 'start', s.title)));
  else d.appendChild(yfMXSmall(yfT('時期 —'), 'start'));
  return d;
};
// 工程別: rows = process steps, columns = elements, each cell = the projects of that step and element with capacity and start
const yfMXByProcess = (tb, P, caps) => {
  const J = dash.data('jp_events'), L = dash.data('lynas_events');
  const evs = [...(L.status === 'ok' ? L.data : []).map((r) => [yfLynasSiteToProject(r.site), r]), ...(J.status === 'ok' ? J.data : []).map((r) => [r.project, r])];
  const rank = { done: 0, sched: 1, spec: 2 };
  window.yfProcOrder.forEach((proc) => {
    const its = P.flatMap((p) => (window.yfMXSteps[p.id] || []).filter((st) => st.proc === proc).map((st) => ({ p, st, tags: st.tags || yfMXTags(p).filter((e) => !st.els || st.els.includes(e)), caps: caps.filter((r) => r.project === p.id && (!st.cap || st.cap.includes(r.element))) })));
    if (!its.length) return;
    const tr = tb.insertRow(), c0 = tr.insertCell(); c0.className = 'yf-mx-name yf-mx-proc';
    const h = document.createElement('b'); h.textContent = yfT(proc);
    c0.append(h, yfMXSmall(yfTf('{n}案件', { n: new Set(its.map((x) => x.p.id)).size })));
    // what the element columns cannot show: projects without an element (whole-project figures are on 拠点別 and the map card)
    its.forEach(({ p, tags }) => {
      const nm = window.yfShortName(p);
      if (!tags.length) { const d = document.createElement('div'); d.className = 'yf-mx-it spec'; d.append(yfMXNameBtn(p, nm), yfMXSmall(yfT('対象の元素は未定')), yfMXSmall(p.prod_ym || '—', 'start', p.prod_note)); c0.appendChild(d); }
    });
    yfMXEls.forEach((e) => {
      const td = tr.insertCell(); td.className = 'yf-mx-c';
      const here = its.filter((x) => x.tags.includes(e)).map((x) => ({ ...x, kind: x.st.kind || window.yfElKind(x.p, e), start: yfMXStepStarts(evs, x.p, x.st, e) }))
        .sort((a, b) => rank[a.kind] - rank[b.kind] || String(a.start.length ? a.start[0].date : '9999').localeCompare(String(b.start.length ? b.start[0].date : '9999')));
      if (!here.length) { td.classList.add('empty'); td.textContent = '·'; return; }
      td.classList.add('on'); td.dataset.el = e;
      here.forEach((x) => td.appendChild(yfMXStepItem(x, e)));
    });
  });
};
// one heading: element symbol, and how many projects produce / plan it
const yfMXHeadCell = (e, PS, byProc) => {
  const th = document.createElement('th'); th.dataset.el = e; th.className = 'yf-mx-eh';
  const dot = document.createElement('i'); dot.className = 'yf-eldot';
  const nm = document.createElement('span'); nm.textContent = yfElSym(e);
  // 工程別 also counts a project under a column that only one of its steps has (st.tags), with that step's own stage
  const own = (p) => (byProc && !yfMXTags(p).includes(e) ? (window.yfMXSteps[p.id] || []).find((st) => st.tags && st.tags.includes(e)) : null);
  const has = PS.filter((p) => yfMXTags(p).includes(e) || own(p));
  const n = (k) => has.filter((p) => ((own(p) || {}).kind || window.yfElKind(p, e)) === k).length;
  const ct = document.createElement('small'); ct.textContent = yfTf('実績{a}・予定{b}・計画{c}', { a: n('done'), b: n('sched'), c: n('spec') });
  th.append(dot, nm, ct);
  th.style.setProperty('--el',window.yfElColor(e));
  const distribution = document.createElement('div');
  distribution.className = 'yf-mx-dist';
  distribution.setAttribute('aria-hidden','true');
  for(const status of ['done','sched','spec']){
    const segment = document.createElement('i');
    segment.className = status;
    segment.style.flexGrow = n(status);
    distribution.appendChild(segment);
  }
  th.appendChild(distribution);
  if (e === 'HRE') th.title = yfT('重希土類（全般）：元素を特定しない重希土類');
  if (e === 'NdFeB') th.title = yfT('NdFeB磁石・合金（NdPr金属を含む）。酸化物のNdPrとは分けて数える');
  return th;
};
// the column under the pointer is highlighted
const yfMXColumnHover = (tbl) => {
  let currentColumn = -1;
  const highlightColumn = (index) => {
    if(currentColumn === index) return;
    currentColumn = index;
    for(const row of tbl.rows){
      if(row.cells.length < 2) continue;
      for(const cell of row.cells) cell.classList.toggle('yf-mx-col', index > 0 && cell.cellIndex === index);
    }
  };
  tbl.onpointerover = event => highlightColumn(event.target.closest('td,th')?.cellIndex ?? -1);
  tbl.onpointerleave = () => highlightColumn(-1);
};
const yfMXGroupDot = (k) => { const gd = document.createElement('i'); gd.className = 'yf-mx-gdot'; gd.style.background = window.yfGrpColor(k); return gd; };
// 拠点別: a project's name cell; all = every project, also those the filter leaves out (for the folded sites)
const yfMXNameCell = (c0, p, g, caps, all) => {
  c0.className = 'yf-mx-name';
  const b = yfMXNameBtn(p, p.name);
  const st = document.createElement('small'); st.textContent = p.stage + (p.prod_ym ? '／' + yfT('生産開始 ') + p.prod_ym : '');
  if (!g) { const gd = yfMXGroupDot(p.group); gd.title = yfT(p.group); c0.append(gd); } // no group heading above these rows: a dot in the group's colour
  c0.append(b, st);
  const cap = (r, name) => { const a = document.createElement('small'); a.className = 'cap'; a.textContent = name + yfT(r.element) + '：' + window.yfCapText(r); a.title = r.basis + '（' + r.source + '）'; c0.appendChild(a); };
  // figures for the whole project (not split by element), as on the map card
  caps.filter((r) => r.project === p.id && window.yfCapIsAgg(r)).forEach((r) => cap(r, ''));
  const folded = Object.keys(yfMXFolded).filter((k) => yfMXFolded[k] === p.id).map((k) => all.find((x) => x.id === k)).filter(Boolean);
  if (!folded.length) return;
  const f = document.createElement('small'); f.className = 'fold'; f.textContent = yfTf('豪州の{names}の精鉱を、ここで分離・精製', { names: folded.map((x) => x.name).join(yfT('・')) }); c0.appendChild(f);
  // the folded sites' own figures, as on their map cards
  folded.forEach((x) => caps.filter((r) => r.project === x.id).forEach((r) => cap(r, x.name + '｜')));
};
// 拠点別: the cell of a project and an element; LE = the lynas_events dataset
const yfMXElCell = (td, p, e, caps, LE) => {
  td.className = 'yf-mx-c';
  if (!yfMXTags(p).includes(e)) { td.classList.add('empty'); td.textContent = '·'; return; }
  const kind = window.yfElKind(p, e);
  td.classList.add('on', kind); td.dataset.el = e;
  td.appendChild(window.yfElFlag(e, yfElSym(e), window.yfElKindCls[kind]));
  // capacity of this element at this project (combined Dy+Tb figures are shown under both, marked as combined)
  // every row the map card lists for this element: its own figure and a combined Dy+Tb figure are both shown
  const crs = caps.filter((r) => r.project === p.id && (r.element === e || ((e === 'Dy' || e === 'Tb') && r.element === 'Dy+Tb')));
  crs.forEach((cr) => td.appendChild(yfMXCapLine(cr, cr.element !== e ? yfT(cr.element) : '')));
  if (yfMXAssumed[p.id]) td.appendChild(yfMXSmall(yfT('対象の元素は未定')));
  // an element flagged through mx_tags: the project's whole capacity, marked as not split by element
  if (yfEls(p.mx_tags).includes(e)) caps.filter((r) => r.project === p.id && window.yfCapIsAgg(r)).forEach((r) => {
    const s = document.createElement('small'), v = document.createElement('span'); v.className = 'nw'; v.textContent = window.yfCapText(r).replace(' ' + yfT('t/年'), 't'); s.append(yfT(r.element) + ' ', v); s.title = r.basis + '（' + r.source + '）';
    const n = document.createElement('small'); n.textContent = yfT('内訳未公表'); n.title = yfT('重希土類だけの量は公表されていないため、全体の能力を記載'); td.append(s, n);
  });
  // Lynas Malaysia（Kuantan） starts each element at a different time: show each element's first production
  // (the timeline's ◉ / ◎ events for the Kuantan site, earliest one per element)
  if (p.id === 'kuantan' && LE.status === 'ok') {
    const ev = LE.data.filter((r) => r.milestone === 'production' && yfLynasSiteToProject(r.site) === 'kuantan' && String(r.elements || '').split('|').includes(e))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
    if (ev) { const s = document.createElement('small'); s.className = 'start'; s.textContent = (ev.status === 'done' ? '◉\u00a0' : '◎\u00a0') + ev.date_label; s.title = ev.title + '（' + ev.source + '）'; td.appendChild(s); }
  }
};
// 拠点別: rows = projects under their group, columns = elements
const yfMXBySite = (tb, PS, caps, all, LE) => {
  // the projects left out of the supply forecast come after 日本国内 and before その他海外, in a bracket with a note, as on the timeline
  const noFC = (p) => window.yfNoFC.includes(p.id);
  [...yfMXGroups.slice(0, 3), [null, window.yfNoFCNote], ...yfMXGroups.slice(3)].forEach(([g, gname]) => {
    // JOGMEC・商社: MP Materials → Caremag → Lofdal → Carina first, then the rest in data order
    const first = ['mountainpass', 'caremag', 'lofdal', 'aclara'], ord = (p) => { const i = first.indexOf(p.id); return i < 0 ? first.length : i; };
    const ps = !g ? window.yfNoFC.map((id) => PS.find((p) => p.id === id)).filter(Boolean) : PS.filter((p) => p.group === g && !noFC(p)).map((p, i) => [p, i]).sort((a, b) => ord(a[0]) - ord(b[0]) || a[1] - b[1]).map((x) => x[0]);
    if (!ps.length) return;
    const gr = tb.insertRow(); gr.className = 'yf-mx-g';
    const gc = gr.insertCell(); gc.colSpan = yfMXEls.length + 1;
    gc.append(...(g ? [yfMXGroupDot(g)] : []), gname);
    ps.forEach((p, i) => {
      const tr = tb.insertRow(); if (!g) tr.className = 'yf-mx-nofc' + (i === ps.length - 1 ? ' last' : '');
      yfMXNameCell(tr.insertCell(), p, g, caps, all);
      yfMXEls.forEach((e) => yfMXElCell(tr.insertCell(), p, e, caps, LE));
    });
  });
};
dash.draw('mx-table', (wrap) => {
  const P = dash.data('jp_projects'), C = dash.data('capacity'), LE = dash.data('lynas_events');
  wrap.classList.remove('dash-skeleton');
  wrap.replaceChildren();
  if (P.status !== 'ok') { wrap.textContent = yfT('案件データを読み込めませんでした。'); return; }
  const caps = C.status === 'ok' ? C.data : [];
  // the same 区分・状態・生産開始 filter as the world map (shared state)
  const ok = P.data.filter(window.yfProjOk);
  const byProc = window.yfMX.group === 'process';
  document.querySelectorAll('[data-mxgroup]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mxgroup === window.yfMX.group)));
  document.querySelectorAll('[data-mxshow]').forEach((x) => { x.hidden = x.dataset.mxshow !== window.yfMX.group; });
  // 工程別 has Mt Weld and Kalgoorlie at their own steps
  const PS = byProc ? ok : yfMXProjects(ok);
  if (!PS.length) { const m = document.createElement('p'); m.className = 'yf-muted'; m.textContent = yfT('この絞り込みに当てはまる案件はありません。'); wrap.appendChild(m); return; }
  const tbl = document.createElement('table'); tbl.className = 'yf-table yf-mx' + (byProc ? ' byproc' : '');
  const hr = tbl.createTHead().insertRow();
  const h0 = document.createElement('th'); h0.textContent = byProc ? yfT('工程') : yfT('案件'); hr.appendChild(h0);
  yfMXEls.forEach((e) => hr.appendChild(yfMXHeadCell(e, PS, byProc)));
  yfMXColumnHover(tbl);
  const tb = tbl.createTBody();
  if (byProc) yfMXByProcess(tb, PS, caps); else yfMXBySite(tb, PS, caps, P.data, LE);
  wrap.appendChild(tbl);
});
document.querySelectorAll('[data-mxgroup]').forEach((b) => b.addEventListener('click', () => { window.yfMX.group = b.dataset.mxgroup; dash.draw('mx-table'); }));
window.yfOn('projects', () => dash.draw('mx-table'));
