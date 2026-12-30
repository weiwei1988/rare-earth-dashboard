// ---- one way to name a project on the added tabs: 国旗 / 会社名 / 拠点名・鉱山名 / 元素フラグ ----
// The flag, the group colour of the company and the element flags are the ones of the timeline and the world map.
(() => {
  const T = (s) => yfT(s, 'names');
  const plant = (name) => yfTf('{name} 工場', { name }, 'names'), mine = (name) => yfTf('{name} 鉱山', { name }, 'names');
  // jp_projects.id → [who runs the site, site]. The Japanese partners are on the map's cards (jp_projects.jp_actors)
  const names = {
    mtweld: ['Lynas', mine('Mt Weld')],
    kalgoorlie: ['Lynas', T('Kalgoorlie 処理施設')],
    kuantan: ['Lynas Malaysia', plant('Kuantan')],
    seadrift: ['Lynas', T('Seadrift 工場（計画）')],
    caldeira: [T('Meteoric（Lynasが買収手続き中）'), T('Caldeira 鉱床')],
    vietnam_ls: ['LS Eco Energy', T('金属工場（計画）')],
    caremag: ['Caremag', plant('Lacq')],
    lofdal: ['Namibia Critical Metals', T('Lofdal 鉱床')],
    aclara: ['Aclara', T('Carina 鉱床')],
    aclara_jv: [T('Aclara・JOGMEC'), T('探査JV')],
    reelement: ['ReElement', plant('Marion')],
    mountainpass: ['MP Materials', T('Mountain Pass 鉱山・分離設備')],
    minamitorishima: [T('内閣府SIP・JAMSTEC'), T('南鳥島沖 レアアース泥')],
    shinetsu: [T('信越化学'), T('福井の新精製工場')],
    trei: ['Toyotsu Rare Earths India', T('APSEZ 工場（TREI）')],
    sareco: ['SARECO', T('ステプノゴルスク工場')],
    dongpao: [T('豊田通商・双日'), T('ドンパオ鉱床')],
    ecer: ['JOGMEC', T('東海岸（ECER）共同探査')],
    sojitz_sea: [T('双日'), T('東南アジアの調達先探索')],
    whitemesa: ['Energy Fuels', 'White Mesa Mill'],
    copi: ['RZ Resources', mine('Copi')],
    ucore: ['Ucore', T('ルイジアナ工場')],
    rockingham: ['Tronox', plant('Rockingham')],
    longonjo: ['Pensana', mine('Longonjo')],
    northstanmore: ['Victory Metals', T('North Stanmore 鉱床')],
    goschen: ['VHM', mine('Goschen')],
    phoenix: ['Phoenix Tailings', plant('Freedom')],
    src: ['SRC', T('レアアース処理施設')],
  };
  // places on a supply route that are not projects of their own: [country, company, site, the project they belong to]
  const places = {
    irel: ['インド', 'IREL', T('モナザイト由来の原料'), 'trei'],
    caremag_feed: ['フランス', 'Caremag', T('磁石・鉱石の原料'), 'caremag'],
    whitemesa_feed: ['米国', 'Energy Fuels', T('モナザイト原料'), 'whitemesa'],
    vinton: ['米国', 'Aclara', T('ルイジアナ分離工場（計画）'), 'aclara'],
    mississippi: ['米国', 'Tronox', T('ミシシッピ州の精製工場'), 'rockingham'],
    eneabba: ['オーストラリア', 'Iluka', T('Eneabba 精製所'), 'goschen'],
  };
  const elName = { RE: T('希土類合計'), LaCe: 'La・Ce' }; // the others as everywhere
  const project = (id) => (dash.data('jp_projects').data || []).find((p) => p.id === id);
  window.yfSiteInfo = (id) => {
    const at = places[id], p = project(at ? at[3] : id);
    const [company, site] = at ? [at[1], at[2]] : names[id] || [p ? p.name : id, ''];
    return { p, company, site, flag: window.yfFlag(at ? at[0] : p && p.country), text: [company, site].filter(Boolean).join(T('／')) };
  };
  window.yfSiteText = (id) => { const s = window.yfSiteInfo(id); return (s.flag + ' ' + s.text).trim(); };
  // element flags of a project: filled = in production, solid outline = scheduled, dashed = planning stage (window.yfElKind).
  // An element the project's own list leaves out has not been produced, so it is never shown as filled. done: this row is about output on record
  window.yfSiteFlags = (id, els, done) => {
    const { p } = window.yfSiteInfo(id), own = yfEls(p && p.el_tags), list = els || own;
    const box = document.createElement('span');
    box.className = 'yf-flags';
    if (!list.length) { const n = document.createElement('span'); n.className = 'yf-muted'; n.textContent = T('元素別の計画は未公表'); box.append(n); }
    for (const e of list) {
      let kind = done || !p ? 'done' : window.yfElKind(p, e);
      if (!done && kind === 'done' && !own.includes(e)) kind = 'sched';
      box.append(window.yfElFlag(e, elName[e] || yfElSym(e), window.yfElKindCls[kind]));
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
})();
