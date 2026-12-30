// ---- the projects: who, where, which stage, which capacity — what several tabs say about a project ----
// country names shown as flag emoji on the timeline and world map tabs; several countries joined with 「・」 become several flags
const yfFlags = { 'オーストラリア': '🇦🇺', 'マレーシア': '🇲🇾', '米国': '🇺🇸', 'ブラジル': '🇧🇷', 'ベトナム': '🇻🇳', 'フランス': '🇫🇷', 'ナミビア': '🇳🇦', '日本': '🇯🇵', 'インド': '🇮🇳', 'カザフスタン': '🇰🇿', 'アンゴラ': '🇦🇴', 'カナダ': '🇨🇦', 'ラオス': '🇱🇦', 'カンボジア': '🇰🇭', '中国': '🇨🇳' };
window.yfFlag = (country) => String(country || '').split('・').map((c) => yfFlags[c] || c).join('');
// Lynas = blue, JOGMEC・商社（海外） = orange, 日本国内 = green, その他海外 = pink-purple (same as the timeline)
window.yfGrpColor = (g) => (g === 'Lynas' ? dash.colors[0] : g === '日本国内' ? dash.colors[2] : g === 'その他海外' ? dash.colors[5] : dash.colors[1]);
// who is behind a project, for the map's notes and cards: Lynas sites say Lynas (plus the Japanese side, JARE = 双日・JOGMEC,
// where the project's 「日本の関与」 names it); other projects name the Japanese side from jp_projects.jp_actors
window.yfWho = (p) => {
  if (!p) return '';
  if (p.group === 'Lynas') return 'Lynas' + (p.jp_actors ? '＋' + p.jp_actors : '');
  return p.jp_actors || yfT(p.group);
};
// Lynas site (as in lynas_events) → [begins with, jp_projects.id, 国名, プロジェクト名]
const yfLynasSites = [
  ['Mt Weld', 'mtweld', 'オーストラリア', 'Mt Weld 鉱山'], ['Kalgoorlie', 'kalgoorlie', 'オーストラリア', 'Kalgoorlie 処理施設'],
  ['Kuantan', 'kuantan', 'マレーシア', 'Lynas Malaysia（Kuantan）'], ['Kelantan', 'kuantan', 'マレーシア', 'Kelantan州の鉱床開発'],
  ['Seadrift', 'seadrift', '米国', 'Seadrift 工場（計画）'], ['Caldeira', 'caldeira', 'ブラジル', 'Caldeira（Meteoric買収案件）'],
  ['Vietnam', 'vietnam_ls', 'ベトナム', 'LS Eco Energy 金属工場（計画）'],
];
const yfLynasSite = (site) => yfLynasSites.find(([k]) => String(site || '').startsWith(k));
const yfLynasSiteToProject = (site) => (yfLynasSite(site) || [])[1] || null;
const yfSiteCountry = (site) => (yfLynasSite(site) || [])[2] || '';
// shown as 「国旗 プロジェクト名」
window.yfSiteLabel = (site) => { const at = yfLynasSite(site); return at ? window.yfFlag(at[2]) + ' ' + yfT(at[3]) : yfT(String(site || '')); };
// a project's name without the bracketed part
window.yfShortName = (p) => p.name.replace(/\s*[（(].*?[）)]/g, '');
// uncertain projects that are not in the supply forecast: listed together after 日本国内 and before その他海外, in this order, inside a bracket with a note
// (the timeline's 拠点別 lanes and the table of 元素ごとの案件)
window.yfNoFC = ['ucore', 'phoenix', 'reelement', 'minamitorishima'];
window.yfNoFCNote = yfT('不確実性が高いため、供給予測に含めていない案件');

// ---- dates and events ----
window.yfParseDate = (s) => {
  if (!s) return null;
  const p = String(s).split('-').map(Number);
  return new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
};
const yfSafeUrl = (u) => (/^https?:\/\//.test(String(u || '')) ? String(u) : null);
// the 状態 filter follows the markers' legend: ◉ prod / ◎ prodplan / dotted ◎ prodspec / ● other (contracts, investment, construction, trial runs)
window.yfTLKind = (r) => (r.milestone !== 'production' ? 'other' : r.status === 'done' ? 'prod' : r.status === 'speculative' ? 'prodspec' : 'prodplan');
// an event by its key on the timeline: 'L:<id>' Lynas, 'J:<row>' projects, 'P:<row>' policy
window.yfTLFind = (key) => {
  if (!key) return null;
  const [t, id] = key.split(':');
  if (t === 'L') { const d = dash.data('lynas_events'); return d.status === 'ok' ? { track: 'lynas', r: d.data.find((r) => r.id === id) } : null; }
  if (t === 'J') { const d = dash.data('jp_events'); return d.status === 'ok' ? { track: 'jp', r: d.data[Number(id)] } : null; }
  if (t === 'P') { const d = dash.data('policy_events'); return d.status === 'ok' ? { track: 'policy', r: d.data[Number(id)] } : null; }
  return null;
};
// a project's production-start events (the timeline's ◉ / ◎), in date order
const yfProdEvents = (pid) => {
  const J = dash.data('jp_events'), L = dash.data('lynas_events');
  return [...(J.status === 'ok' ? J.data.filter((r) => r.project === pid) : []), ...(L.status === 'ok' ? L.data.filter((r) => yfLynasSiteToProject(r.site) === pid) : [])]
    .filter((r) => r.milestone === 'production' && r.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
};

// ---- the stage of a project's production ----
// unconfirmed today, but its production start is on record as done
const yfStartOnRecord = (p) => {
  const J = dash.data('jp_events');
  return p.prod_kind === 'unknown' && J.status === 'ok' && J.data.some((r) => r.project === p.id && r.milestone === 'production' && r.status === 'done');
};
// the 状態 filter follows the map markers' legend: ◉ prod / ◎ prodplan / dashed ◎ prodspec / single dashed ○ other (探査・計画中など).
// a project whose status is unconfirmed but whose production start is on record as done on the timeline (◉) counts as
// 生産開始（実績あり）, the same rule as the element flags (window.yfElKind)
window.yfProjKind = (p) => {
  if (p.prod_kind === 'actual') return 'prod';
  if (p.prod_kind === 'planned') return 'prodplan';
  if (p.prod_kind === 'speculative') return 'prodspec';
  return yfStartOnRecord(p) ? 'prod' : 'other';
};
// production stage of an element at a project, the same three kinds as the timeline's production markers:
//  'done'  生産中・実績あり / 'sched' 生産開始の予定・目標あり / 'spec' 計画段階（契約前・技術的課題あり）
// (an element still listed as planned at a producing site is 'sched'; an unconfirmed project whose production start is on
// record as done on the timeline counts as 'done'). Used by the element flags on 元素ごとの案件 and the world map.
window.yfElKind = (p, e) => {
  const planned = String(p.el_planned || '').split('|').filter(Boolean);
  if (p.prod_kind === 'actual') return planned.includes(e) ? 'sched' : 'done';
  if (p.prod_kind === 'planned') return 'sched';
  return yfStartOnRecord(p) ? 'done' : 'spec';
};
// the state of a production start as a tag「◉ 生産開始（実績あり）」, on the project cards and the timeline's detail: the mark and the
// words are copied from the 状態 filter buttons, so the two always agree. kind: prod / prodplan / prodspec / other (window.yfProjKind)
window.yfKindTag = (kind) => {
  const t = document.createElement('span'), b = document.querySelector(`[data-st="${kind}"]`);
  t.className = 'yf-st kind ' + kind;
  if (b) t.append(...b.cloneNode(true).childNodes);
  return t;
};
// a project's tags: the state of its production start, and a second one when its present situation is uncertain
// (jp_projects.status) — a plant that did start producing may still be at risk today (TREI, SARECO), so the first must not hide it
window.yfProjTags = (p, kind) => {
  const tags = [window.yfKindTag(kind)];
  if (p.status === 'uncertain') { const t = document.createElement('span'); t.className = 'yf-st risk'; t.textContent = yfT('現状：不確実・未確認'); tags.push(t); }
  return tags;
};

// ---- capacity ----
// a capacity row for the whole project rather than for one element
window.yfCapIsAgg = (r) => window.yfElKey(r.element) === 'other';
// `els` on such a row (「NdPr|Dy|Tb」) = the elements it covers, so an event about other elements leaves it out
window.yfCapEls = (r) => yfEls(r.els);
// 「1,500 t/年」; a figure in another unit keeps its unit (「1,000超 t（2024年）」)
window.yfCapText = (r) => (typeof r.capacity === 'number' ? d3.format(',')(r.capacity) : String(r.capacity)) + ' ' + yfT(r.unit);
window.yfCapTable = (pid, onlyEls) => {
  const box = document.createElement('div'); box.className = 'yf-cap';
  const filt = Array.isArray(onlyEls) && onlyEls.length ? onlyEls : null;
  const hd = document.createElement('p'); hd.className = 'yf-cap-h'; hd.textContent = yfT(filt ? '関係する元素の計画能力' : '元素別の計画能力'); box.appendChild(hd);
  const d = dash.data('capacity');
  const note = (t) => { const q = document.createElement('p'); q.className = 'yf-muted'; q.style.margin = '0'; q.textContent = t; box.appendChild(q); return box; };
  if (d.status !== 'ok') return note(d.status === 'error' ? yfT('能力データを読み込めませんでした。') : '—');
  const hit = (el) => String(el).split('+').some((t) => filt.includes(t) || (filt.includes('HRE') && yfHeavyEls.includes(t)));
  // the flag's kind follows the card's element flags (window.yfElKind) when the element is one of the project's el_tags,
  // so the same element looks the same in both places; products that are not in el_tags (TREO…) follow the row's status
  const P = dash.data('jp_projects'); const proj = P.status === 'ok' ? P.data.find((x) => x.id === pid) : null;
  const tags = proj ? yfEls(proj.el_tags) : [];
  const yfCapKind = (r) => {
    const k = window.yfElKey(r.element);
    const tag = k && k !== 'other' ? (tags.includes(k) ? k : yfHeavyEls.includes(k) && tags.includes('HRE') ? 'HRE' : null) : null;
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
    const u = yfSafeUrl(r.url);
    if (u) { const l = document.createElement('a'); l.href = u; l.target = '_blank'; l.rel = 'noopener'; l.textContent = r.source; d1.appendChild(l); } else d1.append(r.source || '');
    cell.appendChild(d1);
  };
  const tbl = document.createElement('table'); tbl.className = 'yf-cap-t';
  lines.forEach((ln) => {
    const tr = tbl.insertRow();
    tr.insertCell().appendChild(window.yfElFlag(ln.el, yfElShort[ln.el] || yfT(ln.el), yfCapKind(ln.all || ln.jp)));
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

// ---- process steps ----
window.yfProcOrder = ['探査・事業化調査', '採掘', '選鉱', '分解・浸出', '分離・精製', '金属・磁石', '契約・権益', '規制・許認可'];
// 工程別: which step(s) each project belongs to. The step is the `process` of the project's production-start events in the timeline
// data; projects without one go to the step their products come from (stage / summary in jp_projects.json).
//   els = only these elements (default: all of the project's); cap = the capacity rows that belong to this step, by element (default: all);
//   ev  = [[event date, label]] start dates to use instead of the production events found by element; ym = use the project's prod_ym;
//   capNote = a line under the capacity figures;
//   tags = the step's columns where they are not among the project's own elements; the step's capacity rows then stand there, whatever their element;
//   kind = the step's own stage, where it differs from the element's at the project ('done' / 'sched' / 'spec'); note = tooltip of the start line
const yfMXSegNote = yfT('自社の鉱石から、Dy・Tbを約4%（希土類酸化物換算）含む中間品SEG+を生産・備蓄中。Dy・Tbの分離設備は試運転中で生産実績は未確認、採掘・選鉱段階の量は未公表（MP Materials製品ページ）');
window.yfMXSteps = {
  // the published NdPr figure is what the concentrate contains, so it stands under 選鉱
  mtweld: [{ proc: '採掘', cap: [] }, { proc: '選鉱', ev: [['2025-12', yfT('拡張設備')]] }],
  kalgoorlie: [{ proc: '分解・浸出' }],
  kuantan: [{ proc: '分解・浸出', els: ['NdPr', 'LaCe'], cap: [] }, { proc: '分離・精製', els: ['NdPr', 'LaCe', 'Dy', 'Tb', 'Sm', 'Gd', 'Y', 'Lu'] }, { proc: '金属・磁石', els: ['NdFeB'] }],
  seadrift: [{ proc: '分離・精製' }],
  caldeira: [{ proc: '採掘' }],
  vietnam_ls: [{ proc: '金属・磁石' }],
  caremag: [{ proc: '分離・精製' }],
  lofdal: [{ proc: '採掘' }],
  aclara: [{ proc: '採掘' }],
  aclara_jv: [{ proc: '探査・事業化調査' }],
  reelement: [{ proc: '分離・精製' }],
  // REO = in concentrate. Dy and Tb are in the ore and the concentrate too: the separation circuit is still being commissioned, but they are recovered from them as SEG+
  // (an oxalate / oxide powder, so a product of the chemical steps, not of 選鉱)
  mountainpass: [{ proc: '採掘', els: ['NdPr'], cap: [], ym: true }, { proc: '採掘', els: ['Dy', 'Tb'], cap: [], ym: true, kind: 'done', note: yfMXSegNote },
    { proc: '選鉱', els: ['NdPr'], cap: ['REO'], ym: true }, { proc: '選鉱', els: ['Dy', 'Tb'], cap: [], ym: true, kind: 'done', note: yfMXSegNote }, { proc: '分離・精製', els: ['NdPr', 'Dy', 'Tb'], cap: ['NdPr', 'Dy+Tb'] },
    { proc: '金属・磁石', els: ['NdFeB'], cap: ['NdFeB'], capLabel: '10X', ev: [['2025-12', 'Independence'], ['2028-01', '10X']] }],
  minamitorishima: [{ proc: '採掘' }],
  shinetsu: [{ proc: '分離・精製' }],
  trei: [{ proc: '分離・精製' }],
  sareco: [{ proc: '分解・浸出' }], // its product is mixed rare earth carbonate, as at Kalgoorlie: the elements are not separated there
  dongpao: [{ proc: '採掘' }],
  ecer: [{ proc: '探査・事業化調査' }],
  sojitz_sea: [{ proc: '探査・事業化調査' }],
  whitemesa: [{ proc: '分離・精製' }],
  copi: [{ proc: '採掘' }],
  ucore: [{ proc: '分離・精製' }],
  // mixed carbonate too; the oxides are separated at the planned US refinery, and the published figures are for the two plants together
  rockingham: [{ proc: '分解・浸出', capNote: yfT('豪・米2工場の合計') }],
  longonjo: [{ proc: '採掘' }],
  northstanmore: [{ proc: '採掘' }],
  goschen: [{ proc: '採掘' }],
  phoenix: [{ proc: '分離・精製' }],
  // its NdPr figure is metal, which belongs in the NdFeB column (as its heading says); its Dy and Tb figures are oxides.
  // Metal is already produced commercially, while the whole facility is still planned
  src: [{ proc: '分離・精製', cap: ['Dy', 'Tb'] }, { proc: '金属・磁石', tags: ['NdFeB'], cap: ['NdPr'], capLabel: yfT('NdPr金属'), capNote: yfT('増強後の計画'), kind: 'done', ev: [['2024-07', yfT('金属の商業生産')], ['2027-12', yfT('全体稼働')]] }],
};
