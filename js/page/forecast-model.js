// ---- the supply forecast for Japan: assumptions, switches, demand and the calculation. The tabs only draw it ----
// The user can override the assumptions per element and source in the 「前提の調整」 panel, each scenario on its own row:
// window.yfFCAdj['<element>|<source>'] = { capacity, 悲観: { share, r2026… }, 基本: {…}, 楽観: {…} }.
// capacity is the same in every scenario, so one value applies to all three; the share for Japan and the ramp-up rates are
// set per scenario. yfFCAssump() applies them; every calculation that reads the assumptions goes through it, so the stacked
// bars, the 悲観〜楽観 ranges, the coverage chart, the tables and the sensitivity analysis agree.
window.yfFCAdj = {};
window.yfFCAdjClear = () => { window.yfFCAdj = {}; };
// the forecast period (2026〜2032). Every year list on this tab and on 脱中国化の達成見込み reads it
window.yfFCYears = [2026, 2027, 2028, 2029, 2030, 2031, 2032];
window.yfFCAssump = (rows) => (rows || []).map((a) => {
  const o = window.yfFCAdj[a.element + '|' + a.source];
  if (!o) return a;
  const sc = o[a.scenario] || {};
  if (o.capacity == null && !Object.keys(sc).length) return a;
  return { ...a, ...(o.capacity != null ? { capacity: o.capacity } : {}), ...sc };
});
window.yfFCIsCN = (src) => String(src).startsWith('中国産');
// projects without a firm outlook (rows with spec = true) count only when the user chooses 「含む」: key, and how the source name begins
window.yfFCSpec = [['lofdal', 'Lofdal'], ['carina', 'Carina'], ['ef', 'Energy Fuels'], ['rockingham', 'Rockingham'], ['longonjo', 'Longonjo'], ['northstanmore', 'North Stanmore'], ['goschen', 'Goschen'], ['src', 'SRC']];
// source name → the column it is added to
window.yfFCKey = (src) => { const m = [['lynas', 'Lynas'], ['mp', 'MP'], ['caremag', 'Caremag'], ...window.yfFCSpec].find(([, n]) => String(src).startsWith(n)); return m ? m[0] : 'other'; };
// The choice lives in window.yfFC.spec; switching it calls dash.recalc, which clears the cached forecast and redraws every tab
// the same goes for the 中国産迂回輸入分 (window.yfFC.cn). Both boxes are ticked at first
window.yfFCOn = (rows) => (rows || []).filter((a) => (!a.spec || window.yfFC.spec) && (!window.yfFCIsCN(a.source) || window.yfFC.cn));
// tonnes for Japan in a year: capacity × share for Japan × utilization
window.yfFCVolume = (a, y) => Number(a.capacity) * Number(a.share) / 100 * Number(a['r' + y]) / 100;
dash.calc('forecast', {
  title: '日本向け供給の年別予測（元素・シナリオ・供給源別）',
  description: '能力 × 日本向け比率 × 各年の稼働率。total は非中国の合計。中国産の迂回輸入分（source が「中国産」で始まる行）は cn に分けて total には含めない',
  inputs: ['forecast_assumptions'],
  fn: (raw) => {
    const assumptions = window.yfFCOn(window.yfFCAssump(raw));
    const years = window.yfFCYears;
    const out = {};
    assumptions.forEach((a) => {
      years.forEach((y) => {
        const key = a.element + '|' + a.scenario + '|' + y;
        if (!out[key]) out[key] = { key, element: a.element, scenario: a.scenario, year: String(y), lynas: 0, mp: 0, caremag: 0, other: 0, ...Object.fromEntries(window.yfFCSpec.map(([k]) => [k, 0])), total: 0, cn: 0 };
        const v = window.yfFCVolume(a, y); // not rounded: only the display rounds (yfTon, yfPct)
        // Chinese-origin imports (via detour schemes) are supply, but not non-China supply: kept apart from total
        if (window.yfFCIsCN(a.source)) { out[key].cn += v; return; }
        const col = window.yfFCKey(a.source);
        out[key][col] += v;
        out[key].total += v;
      });
    });
    return Object.values(out);
  },
});
window.yfFC = { el: 'all', spec: true, cn: true };
// same colours as the timeline and world map: Lynas = blue, JOGMEC・商社 projects (MP Materials, Caremag) = orange shades, other = grey
// projects without a firm outlook: Lofdal and Carina take the fifth chart colour, Carina a lighter shade; Energy Fuels the colour
// of その他海外 on the timeline and the world map; the five projects added later have their own colours (--fc-… in css/tokens.css)
window.yfFCCol = (k) => (k === 'lynas' ? dash.colors[0] : k === 'caremag' ? dash.colors[1]
  : k === 'mp' ? 'color-mix(in srgb, ' + dash.colors[1] + ' 45%, var(--color-bg))'
  : k === 'lofdal' ? dash.colors[4] : k === 'carina' ? 'color-mix(in srgb, ' + dash.colors[4] + ' 50%, var(--color-bg))' : k === 'ef' ? dash.colors[5]
  : window.yfFCSpec.some(([s]) => s === k) ? `var(--fc-${k})` : 'var(--color-fg-muted)');
// Gd is left out: no figure for Japan's demand could be found
window.yfShEls = [['Y', yfT('Y（イットリウム）')], ['Dy', yfT('Dy（ジスプロシウム）')], ['Tb', yfT('Tb（テルビウム）')], ['Sm', yfT('Sm（サマリウム）')], ['NdPr', yfT('NdPr（ネオジム・プラセオジム）')]];
// Japan's demand by element: one setting for every view (the 全体 and per-element views here, 脱中国化の達成見込み, 必要在庫分析 and 供給経路のボトルネック)
window.yfShDem = window.yfShDem || {};
window.yfShDemand = (el) => {
  if (Object.prototype.hasOwnProperty.call(window.yfShDem, el)) return window.yfShDem[el];
  const d = dash.data('demand_jp');
  if (d.status === 'ok') { const r = d.data.find((x) => x.element === el); if (r) return Number(r.demand); }
  return null;
};
// an empty box goes back to the published figure
window.yfSetDemand = (el, text) => {
  const v = text.trim();
  if (v === '') delete window.yfShDem[el]; else window.yfShDem[el] = Math.max(0, Number(v)) || null;
  ['fc-chart', 'fc-table-head', 'fc-table', 'fc-tornado', 'fc-cover', 'fc-share', 'fc-share-table', 'mx-years', 'mx-time', 'inventory', 'routes'].forEach((n) => dash.draw(n));
};
// demand counts as met only when the supply before rounding is at least the demand (the margin is for floating-point sums only);
// the tables, the charts and 脱中国化の達成見込み all judge with this
window.yfMet = (total, dem) => !!dem && total >= dem * (1 - 1e-9);
// a demand ratio as a whole percent; a ratio just short of 100% keeps one decimal (99.8%), so it never shows as 100%
window.yfPct = (x) => (window.yfMet(x, 1) || Math.round(x * 100) < 100 ? Math.round(x * 100) : Math.floor(x * 1000) / 10) + '%';
// a supply in tonnes for display: the calculation keeps every decimal, the screen shows one below 200 t (demand of Dy and Tb has one too)
window.yfTon = (v) => d3.format(',')(Math.abs(v) < 200 ? Math.round(v * 10) / 10 : Math.round(v));
