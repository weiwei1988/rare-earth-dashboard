// ---- the elements: colours, names and flags, the same on every tab ----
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
window.yfElKindCls = { done: '', sched: 'sched', spec: 'spec' };
// the elements a record names:「Dy|Tb」→ ['Dy', 'Tb']
const yfEls = (v) => String(v || '').split('|').filter(Boolean);
// 「重希土類（全般）」 (HRE) in an event or a filter covers these
const yfHeavyEls = ['Dy', 'Tb', 'Sm', 'Gd', 'Y', 'Lu'];
// short names, for flags and column heads
const yfElShort = { NdPr: 'NdPr', LaCe: yfT('La・Ce'), Dy: 'Dy', Tb: 'Tb', Sm: 'Sm', Gd: 'Gd', Y: 'Y', Lu: 'Lu', Sc: 'Sc', HRE: 'HRE', NdFeB: yfT('NdFeB磁石') };
const yfElSym = (e) => yfElShort[e] || e;
// the name in a line of text, where there is room for what HRE means
const yfElText = (e) => (e === 'HRE' ? yfT('重希土類（全般）') : yfElSym(e));
const yfElLong = { RE: yfT('希土類の合計', 'names'), Y: yfT('イットリウム', 'names'), Dy: yfT('ジスプロシウム', 'names'), Tb: yfT('テルビウム', 'names'), Sm: yfT('サマリウム', 'names'), NdPr: yfT('ネオジム・プラセオジム', 'names'), Gd: yfT('ガドリニウム', 'names'), Lu: yfT('ルテチウム', 'names'), Eu: yfT('ユウロピウム', 'names'), 'Dy+Tb': yfT('合計値', 'names') };
// an element as its flag and full name; 「Dy+Tb」 becomes two flags
window.yfElNode = (e) => {
  const box = document.createElement('span');
  box.className = 'yf-elname';
  e.split('+').forEach((x) => box.append(window.yfElFlag(x, x, '')));
  const n = document.createElement('span'); n.textContent = yfElLong[e] || ''; box.append(n);
  return box;
};
