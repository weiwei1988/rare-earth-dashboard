// ---- filters and selections shared by the timeline, the world map and 元素ごとの案件 (the report's figures set them too) ----
window.yfTL = { range: 'all', group: 'site', showJp: true, showOth: true, showPol: true, sts: new Set(['prod', 'prodplan', 'prodspec', 'other']), sel: null, focusProject: null };
window.yfTLRanges = { all: ['2006-07-01', '2032-12-31'], '2019': ['2019-01-01', '2029-12-31'], '2025': ['2025-01-01', '2032-12-31'] };
window.yfMap = { grps: new Set(['Lynas', 'JOGMEC・商社', '日本国内', 'その他海外']), sts: new Set(['prod', 'prodplan', 'prodspec', 'other']), sel: null };
// 並べ方: 'site' = one row per project (拠点別), 'process' = one row per process step (工程別), with the steps of the timeline's 工程別 lanes
window.yfMX = { group: 'site' };
// the period is shared: window.yfTL.range is the one setting for the three tabs
// 期間 filter by production start: a project is shown when one of its production-start events
// (milestone 'production' — the timeline's ◉ actual / ◎ planned・target marks, including each element's first output)
// falls in the range. Projects with no production-start date (未定・探査中など) are shown only under 全期間.
const yfInRange = (pid) => {
  if (window.yfTL.range === 'all') return true;
  const [a, b] = window.yfTLRanges[window.yfTL.range].map(window.yfParseDate);
  return yfProdEvents(pid).some((r) => { const d = window.yfParseDate(r.date), e = window.yfParseDate(r.end); return (e || d) >= a && d <= b; });
};
// one filter for the world map and 元素ごとの案件: 区分 (yfMap.grps), 状態 (yfMap.sts) and 生産開始 (the timeline's period, yfTL.range)
window.yfProjOk = (p) => window.yfMap.grps.has(p.group) && window.yfMap.sts.has(window.yfProjKind(p)) && yfInRange(p.id);
