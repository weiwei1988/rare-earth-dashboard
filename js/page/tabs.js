// ---- tabs ----
// country names shown as flag emoji on the timeline and world map tabs; several countries joined with 「・」 become several flags
const yfFlags = { 'オーストラリア': '🇦🇺', 'マレーシア': '🇲🇾', '米国': '🇺🇸', 'ブラジル': '🇧🇷', 'ベトナム': '🇻🇳', 'フランス': '🇫🇷', 'ナミビア': '🇳🇦', '日本': '🇯🇵', 'インド': '🇮🇳', 'カザフスタン': '🇰🇿', 'アンゴラ': '🇦🇴', 'カナダ': '🇨🇦', 'ラオス': '🇱🇦', 'カンボジア': '🇰🇭', '中国': '🇨🇳' };
window.yfFlag = (country) => String(country || '').split('・').map((c) => yfFlags[c] || c).join('');
// element theme colours (css/tokens.css --el-*). Keys as in the data: Y, Dy, Tb, Sm, Sc, NdPr, LaCe, Gd, Lu, HRE, and NdFeB
// (NdFeB磁石・合金: magnets, alloy and NdPr metal, kept apart from NdPr oxide); 'Dy+Tb' takes its first element; anything else is 'other'
const yfElKeys = ['Y', 'Dy', 'Tb', 'Sm', 'Sc', 'NdPr', 'LaCe', 'Gd', 'Lu', 'HRE', 'NdFeB'];
window.yfElKey = (e) => { const t = String(e || '').split('+')[0]; return yfElKeys.includes(t) ? t : 'other'; };
window.yfElColor = (e) => 'var(--el-' + window.yfElKey(e) + ')';
// element flag「● Dy」: kind '' = 生産中・実績あり, 'sched' = 予定・目標あり, 'spec' = 計画段階 (window.yfElKindCls)
window.yfElFlag = (e, label, kind) => {
  const f = document.createElement('span');
  f.className = 'yf-flag' + (kind ? ' ' + kind : '');
  f.dataset.el = window.yfElKey(e);
  f.textContent = label;
  return f;
};
// who is behind a project, for the map's notes and cards: Lynas sites say Lynas (plus the Japanese side, JARE = 双日・JOGMEC,
// where the project's 「日本の関与」 names it); other projects name the Japanese side from jp_projects.jp_actors
window.yfWho = (p) => {
  if (!p) return '';
  if (p.group === 'Lynas') return 'Lynas' + (p.jp_actors ? '＋' + p.jp_actors : '');
  return p.jp_actors || yfT(p.group);
};
// production stage of an element at a project, the same three kinds as the timeline's production markers:
//  'done'  生産中・実績あり / 'sched' 生産開始の予定・目標あり / 'spec' 計画段階（契約前・技術的課題あり）
// (an element still listed as planned at a producing site is 'sched'; an unconfirmed project whose production start is on
// record as done on the timeline counts as 'done'). Used by the element flags on 元素ごとの案件 and the world map.
window.yfElKind = (p, e) => {
  const planned = String(p.el_planned || '').split('|').filter(Boolean);
  if (p.prod_kind === 'actual') return planned.includes(e) ? 'sched' : 'done';
  if (p.prod_kind === 'planned') return 'sched';
  const J = dash.data('jp_events');
  if (p.prod_kind === 'unknown' && J.status === 'ok' && J.data.some((r) => r.project === p.id && r.milestone === 'production' && r.status === 'done')) return 'done';
  return 'spec';
};
// demand counts as met only when the supply before rounding is at least the demand (the margin is for floating-point sums only);
// the tables, the charts and 脱中国化の達成見込み all judge with this
window.yfMet = (total, dem) => !!dem && total >= dem * (1 - 1e-9);
// a demand ratio as a whole percent; a ratio just short of 100% keeps one decimal (99.8%), so it never shows as 100%
window.yfPct = (x) => (window.yfMet(x, 1) || Math.round(x * 100) < 100 ? Math.round(x * 100) : Math.floor(x * 1000) / 10) + '%';
// a supply in tonnes for display: the calculation keeps every decimal, the screen shows one below 200 t (demand of Dy and Tb has one too)
window.yfTon = (v) => d3.format(',')(Math.abs(v) < 200 ? Math.round(v * 10) / 10 : Math.round(v));
window.yfElKindCls = { done: '', sched: 'sched', spec: 'spec' };
// the state of a production start as a tag「◉ 生産開始（実績あり）」, on the project cards and the timeline's detail: the mark and the
// words are copied from the 状態 filter buttons, so the two always agree. kind: prod / prodplan / prodspec / other (yfMapKind)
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
// policy_events.kind → flag label
window.yfKindLabel = (kind) => yfT({ '日本政策': '🇯🇵 政策', '中国規制': '🇨🇳 規制' }[kind] || kind);
window.yfTabs = window.yfTabs || {};
window.yfShowTab = (name) => {
  const secs = document.querySelectorAll('.yf section[data-tab]');
  if (!secs.length) return;
  let found = false;
  secs.forEach((s) => { if (s.dataset.tab === name) found = true; });
  if (!found) name = 'report';
  secs.forEach((s) => { s.hidden = s.dataset.tab !== name; });
  document.querySelectorAll('.yf [data-tab-btn]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tabBtn === name)));
  // the row of tabs scrolls sideways on narrow screens: keep the open one in view
  const on = document.querySelector('.yf-tabs [aria-selected="true"]'), bar = on && on.parentElement;
  if (bar) bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
  window.yfTabs.current = name;
  dash.setLink(name);
};
document.querySelectorAll('.yf [data-tab-btn]').forEach((b) => {
  b.addEventListener('click', () => { window.yfShowTab(b.dataset.tabBtn); window.scrollTo({ top: 0 }); });
});
(() => {
  const h = (location.hash || '').replace('#', '');
  if (['report', 'timeline', 'elements', 'map', 'forecast', 'decouple', 'progress', 'inventory', 'routes'].includes(h)) window.yfShowTab(h);
})();
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('.yf section[data-tab]').forEach((s) => { s.hidden = false; });
});
window.addEventListener('afterprint', () => { window.yfShowTab(window.yfTabs.current || 'report'); });
