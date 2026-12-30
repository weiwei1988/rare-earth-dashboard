// ---- one way to name a project on the added tabs: 国旗 / 会社名 / 拠点名・鉱山名 / 元素フラグ ----
// The flag, the group colour of the company and the element flags are the ones of the timeline and the world map.
(() => {
  const T = (ja, en, zh) => ({ ja, en, zh })[window.yfLang] || ja;
  const plant = (s, zh = s) => T(s + ' 工場', s + ' plant', zh + ' 工厂'), mine = (s) => T(s + ' 鉱山', s + ' mine', s + ' 矿山');
  // jp_projects.id → [who runs the site, site]. The Japanese partners are on the map's cards (jp_projects.jp_actors)
  const names = {
    mtweld: ['Lynas', mine('Mt Weld')],
    kalgoorlie: ['Lynas', T('Kalgoorlie 処理施設', 'Kalgoorlie processing plant', 'Kalgoorlie 处理设施')],
    kuantan: ['Lynas Malaysia', plant('Kuantan')],
    seadrift: ['Lynas', T('Seadrift 工場（計画）', 'Seadrift plant (planned)', 'Seadrift 工厂（计划）')],
    caldeira: [T('Meteoric（Lynasが買収手続き中）', 'Meteoric (being acquired by Lynas)', 'Meteoric（Lynas 收购中）'), T('Caldeira 鉱床', 'Caldeira deposit', 'Caldeira 矿床')],
    vietnam_ls: ['LS Eco Energy', T('金属工場（計画）', 'Metal plant (planned)', '金属工厂（计划）')],
    caremag: ['Caremag', plant('Lacq')],
    lofdal: ['Namibia Critical Metals', T('Lofdal 鉱床', 'Lofdal deposit', 'Lofdal 矿床')],
    aclara: ['Aclara', T('Carina 鉱床', 'Carina deposit', 'Carina 矿床')],
    aclara_jv: [T('Aclara・JOGMEC', 'Aclara, JOGMEC', 'Aclara・JOGMEC'), T('探査JV','Exploration joint venture','勘探合资项目')],
    reelement: ['ReElement', plant('Marion')],
    mountainpass: ['MP Materials', T('Mountain Pass 鉱山・分離設備', 'Mountain Pass mine and separation plant', 'Mountain Pass 矿山及分离设施')],
    minamitorishima: [T('内閣府SIP・JAMSTEC', 'Cabinet Office SIP, JAMSTEC', '内阁府SIP、JAMSTEC'), T('南鳥島沖 レアアース泥','Rare earth mud off Minamitorishima','南鸟岛海域稀土泥')],
    shinetsu: [T('信越化学', 'Shin-Etsu Chemical', '信越化学'), T('福井の新精製工場', 'New refinery in Fukui', '福井新精炼厂')],
    trei: ['Toyotsu Rare Earths India', T('APSEZ 工場（TREI）', 'APSEZ plant (TREI)', 'APSEZ 工厂（TREI）')],
    sareco: ['SARECO', T('ステプノゴルスク工場', 'Stepnogorsk plant', '斯捷普诺戈尔斯克工厂')],
    dongpao: [T('豊田通商・双日', 'Toyota Tsusho, Sojitz', '丰田通商、双日'), T('ドンパオ鉱床', 'Dong Pao deposit', 'Dong Pao 矿床')],
    ecer: ['JOGMEC', T('東海岸（ECER）共同探査','Joint exploration, east coast (ECER)','东海岸（ECER）共同勘探')],
    sojitz_sea: [T('双日', 'Sojitz', '双日'), T('東南アジアの調達先探索', 'Search for suppliers in Southeast Asia', '在东南亚寻找采购来源')],
    whitemesa: ['Energy Fuels', 'White Mesa Mill'],
    copi: ['RZ Resources', mine('Copi')],
    ucore: ['Ucore', T('ルイジアナ工場', 'Louisiana plant', '路易斯安那工厂')],
    rockingham: ['Tronox', plant('Rockingham')],
    longonjo: ['Pensana', mine('Longonjo')],
    northstanmore: ['Victory Metals', T('North Stanmore 鉱床', 'North Stanmore deposit', 'North Stanmore 矿床')],
    goschen: ['VHM', mine('Goschen')],
    phoenix: ['Phoenix Tailings', plant('Freedom')],
    src: ['SRC', T('レアアース処理施設', 'Rare Earth Processing Facility', '稀土加工设施')],
  };
  // places on a supply route that are not projects of their own: [country, company, site, the project they belong to]
  const places = {
    irel: ['インド', 'IREL', T('モナザイト由来の原料', 'Monazite feedstock', '独居石原料'), 'trei'],
    caremag_feed: ['フランス', 'Caremag', T('磁石・鉱石の原料', 'Magnet and ore feedstock', '磁体与矿石原料'), 'caremag'],
    whitemesa_feed: ['米国', 'Energy Fuels', T('モナザイト原料', 'Monazite feedstock', '独居石原料'), 'whitemesa'],
    vinton: ['米国', 'Aclara', T('ルイジアナ分離工場（計画）', 'Louisiana separation plant (planned)', '路易斯安那分离厂（计划）'), 'aclara'],
    mississippi: ['米国', 'Tronox', T('ミシシッピ州の精製工場', 'Mississippi refinery', '密西西比州精炼厂'), 'rockingham'],
    eneabba: ['オーストラリア', 'Iluka', T('Eneabba 精製所', 'Eneabba refinery', 'Eneabba 精炼厂'), 'goschen'],
  };
  const elName = { RE: T('希土類合計', 'All REEs', '稀土合计'), LaCe: 'La・Ce', NdFeB: T('NdFeB磁石', 'NdFeB magnets', 'NdFeB磁体') };
  const project = (id) => (dash.data('jp_projects').data || []).find((p) => p.id === id);
  const tags = (p) => String((p && p.el_tags) || '').split('|').filter(Boolean);
  window.yfSiteInfo = (id) => {
    const at = places[id], p = project(at ? at[3] : id);
    const [company, site] = at ? [at[1], at[2]] : names[id] || [p ? p.name : id, ''];
    return { p, company, site, flag: window.yfFlag(at ? at[0] : p && p.country), text: [company, site].filter(Boolean).join(T('／', ' / ', '／')) };
  };
  window.yfSiteText = (id) => { const s = window.yfSiteInfo(id); return (s.flag + ' ' + s.text).trim(); };
  // element flags of a project: filled = in production, solid outline = scheduled, dashed = planning stage (window.yfElKind).
  // An element the project's own list leaves out has not been produced, so it is never shown as filled. done: this row is about output on record
  window.yfSiteFlags = (id, els, done) => {
    const { p } = window.yfSiteInfo(id), own = tags(p), list = els || own;
    const box = document.createElement('span');
    box.className = 'yf-flags';
    if (!list.length) { const n = document.createElement('span'); n.className = 'yf-muted'; n.textContent = T('元素別の計画は未公表','Plan by element not published','各元素计划未公布'); box.append(n); }
    for (const e of list) {
      let kind = done || !p ? 'done' : window.yfElKind(p, e);
      if (!done && kind === 'done' && !own.includes(e)) kind = 'sched';
      box.append(window.yfElFlag(e, elName[e] || e, window.yfElKindCls[kind]));
    }
    return box;
  };
  // els: undefined = the project's own elements, an array = these, null = no flags
  window.yfSiteNode = (id, els, done) => {
    const s = window.yfSiteInfo(id), box = document.createElement('span'), hd = document.createElement('span');
    box.className = 'yf-site'; hd.className = 'hd';
    const part = (cls, text) => { const n = document.createElement('span'); n.className = cls; n.textContent = text; hd.append(n, ' '); return n; }; // the space lets a line break there
    part('fl', s.flag);
    part('co', s.company).style.setProperty('--grp', s.p ? window.yfGrpColor(s.p.group) : 'var(--color-fg)');
    if (s.site) part('st', s.site);
    box.append(hd);
    if (els !== null) box.append(window.yfSiteFlags(id, els, done));
    return box;
  };
  const elLong = { RE: T('希土類の合計', 'Rare earths combined', '稀土合计'), Y: T('イットリウム', 'Yttrium', '钇'), Dy: T('ジスプロシウム', 'Dysprosium', '镝'), Tb: T('テルビウム', 'Terbium', '铽'), Sm: T('サマリウム', 'Samarium', '钐'), NdPr: T('ネオジム・プラセオジム', 'Neodymium–praseodymium', '钕镨'), Gd: T('ガドリニウム', 'Gadolinium', '钆'), Lu: T('ルテチウム', 'Lutetium', '镥'), Eu: T('ユウロピウム', 'Europium', '铕'), 'Dy+Tb': T('合計値', 'Combined', '合计') };
  // an element as its flag and full name; 「Dy+Tb」 becomes two flags
  window.yfElNode = (e) => {
    const box = document.createElement('span');
    box.className = 'yf-elname';
    e.split('+').forEach((x) => box.append(window.yfElFlag(x, x, '')));
    const n = document.createElement('span'); n.textContent = elLong[e] || ''; box.append(n);
    return box;
  };
  // ---- a filter in a table's header: the column title opens a list of check boxes ----
  // items: [value, () => node, text, class]; chosen: a Set the caller keeps (empty = everything is shown).
  // sort: the list holds orders for the rows instead, one at a time (empty = the table's own order).
  window.yfHeadFilter = (parent, title, items, chosen, onchange, sort = false) => {
    const make = (tag, cls, to, text) => { const n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; to.append(n); return n; };
    const box = make('div', 'yf-hf', parent), btn = make('button', 'yf-hf-btn', box);
    make('span', '', btn, title);
    btn.insertAdjacentHTML('beforeend', '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="' + (sort ? 'M3 1v9.5M.8 8.2 3 10.5l2.2-2.3M7 2h4.5M7 5.5h3M7 9h1.5' : 'M1 1.5h10L7.2 6.2v4.3L4.8 9.2v-3z') + '" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>');
    const badge = make('span', 'n', btn), list = make('div', 'yf-hf-list', box);
    btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
    list.setAttribute('role', 'dialog'); list.setAttribute('aria-label', title + (sort ? T('の並べ替え', ' order', '排序') : T('の絞り込み', ' filter', '筛选')));
    const clear = make('button', 'yf-hf-clear', list, sort ? T('元の並び順', 'Default order', '默认顺序') : T('すべて表示', 'Show all', '全部显示'));
    clear.type = 'button';
    const checks = items.map(([value, node, , cls]) => {
      const row = make('label', 'yf-hf-opt ' + (cls || ''), list), input = make('input', '', row);
      input.type = sort ? 'radio' : 'checkbox'; input.value = value; row.append(node());
      input.onchange = () => {
        if (sort) chosen.clear();
        chosen[input.checked ? 'add' : 'delete'](value); show(); onchange();
      };
      return input;
    });
    const show = () => {
      const n = items.filter(([v]) => chosen.has(v)).length;
      checks.forEach((c) => { c.checked = chosen.has(c.value); });
      badge.textContent = sort ? '' : n || ''; btn.classList.toggle('on', n > 0); clear.disabled = !n;
      if (sort) btn.setAttribute('aria-label', title + T('：並べ替え', ': order', '：排序') + (n ? T('（', ' (', '（') + items.find(([v]) => chosen.has(v))[2] + T('）', ')', '）') : ''));
      else btn.setAttribute('aria-label', title + T('：絞り込み', ': filter', '：筛选') + (n ? T('（' + n + '件選択中）', ' (' + n + ' selected)', '（已选' + n + '项）') : ''));
    };
    const outside = (ev) => { if (!box.contains(ev.target)) open(false); };
    const open = (on) => {
      box.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on));
      document[on ? 'addEventListener' : 'removeEventListener']('pointerdown', outside);
      if (!on) return;
      list.style.left = '0'; // then moved left as far as the window's right edge asks for
      const at = list.getBoundingClientRect(), over = at.right - document.documentElement.clientWidth + 8;
      if (over > 0) list.style.left = -Math.min(over, at.left - 8) + 'px';
    };
    btn.onclick = () => open(!box.classList.contains('open'));
    clear.onclick = () => { items.forEach(([v]) => chosen.delete(v)); show(); onchange(); checks[0]?.focus(); };
    box.addEventListener('keydown', (ev) => {
      if (!box.classList.contains('open')) return;
      const i = checks.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
      if (ev.key === 'Escape') { open(false); btn.focus({ preventScroll: true }); }
      else if (step) { ev.preventDefault(); checks[Math.max(0, Math.min(checks.length - 1, i + step))]?.focus(); }
    });
    box.addEventListener('focusout', (ev) => { if (ev.relatedTarget && !box.contains(ev.relatedTarget)) open(false); });
    show();
    return box;
  };
})();
