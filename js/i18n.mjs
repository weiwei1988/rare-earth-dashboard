// Language switching: 日本語 (the source text), English and 简体中文.
// The page is written in Japanese. For another language, i18n/<lang>/*.json map each Japanese string to its translation:
//   ui.json     text in index.html and in the page scripts (window.t / window.tf)
//   data.json   the free-text fields of the datasets (titles, details, sources, notes…)
// The 全体報告書 tab is a whole translated article, already in en/index.html and zh/index.html (made by i18n/pages.py).
// Category values that the scripts compare (country, group, process, kind, scenario, forecast source, Lynas site…) stay
// Japanese in the data; the scripts show them through window.t.
export const LANGS = { ja: '日本語', en: 'English', zh: '中文' };
const HTML_LANG = { ja: 'ja', en: 'en', zh: 'zh-Hans' };

// the page's own language (en/, zh/); a figure window is told its language by ?lang=
export function pickLang() {
  const page = document.documentElement.dataset.pageLang;
  if (page) return page;
  const q = new URLSearchParams(location.search).get('lang');
  if (q && LANGS[q]) return q;
  return 'ja';
}

// fields of each dataset that are free text (translated when the data is loaded)
const DATA_FIELDS = {
  lynas_events: ['title', 'detail', 'source', 'date_label', 'milestone_label'],
  jp_events: ['title', 'detail', 'source', 'date_label', 'milestone_label', 'name', 'slip'],
  policy_events: ['title', 'detail', 'source', 'date_label'],
  jp_projects: ['name', 'region', 'japan', 'elements', 'stage', 'summary', 'detail', 'source', 'prod_ym', 'prod_note', 'jp_actors', 'prod_sub'],
  capacity: ['basis', 'source', 'capacity'],
  demand_jp: ['basis', 'source', 'year'],
  forecast_assumptions: ['basis'],
};

// dates written in Japanese (「2025年5月」「2026年3月10日」「2027年後半」…) are put into English by pattern, so the
// dictionaries need not list every date; Chinese writes dates the same way
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateEn(s) {
  let m;
  if ((m = s.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/))) return `${MONTHS[m[2] - 1]} ${Number(m[3])}, ${m[1]}`;
  if ((m = s.match(/^(\d{4})年(\d{1,2})月$/))) return `${MONTHS[m[2] - 1]} ${m[1]}`;
  if ((m = s.match(/^(\d{4})年$/))) return m[1];
  return null;
}

const getPart = async (url, kind) => { try { const r = await fetch(new URL('../' + url, import.meta.url)); return r.ok ? await r[kind]() : null; } catch { return null; } };

// sharedDict: the dictionary of the report page around a figure window (js/main.mjs)
export async function initI18n(sharedDict) {
  const lang = pickLang();
  const dict = sharedDict || {};
  if (lang !== 'ja' && !sharedDict) Object.assign(dict, ...await Promise.all(['ui', 'data'].map((part) => getPart(`i18n/${lang}/${part}.json`, 'json'))));
  // where: the same Japanese words can need another translation in one place; its dictionary key is 「where::日本語」
  const t = (s, where) => {
    if (lang === 'ja' || s == null) return s;
    const k = String(s);
    if (where && Object.prototype.hasOwnProperty.call(dict, `${where}::${k}`)) return dict[`${where}::${k}`];
    if (Object.prototype.hasOwnProperty.call(dict, k)) return dict[k];
    const tr = k.trim();
    if (tr !== k && Object.prototype.hasOwnProperty.call(dict, tr)) return k.replace(tr, dict[tr]);
    if (lang === 'en') { const d = dateEn(tr); if (d) return k.replace(tr, d); }
    return k;
  };
  // a sentence with values in it: tf('{y}年', { y: 2026 }); the translation may move the {…} around
  const tf = (tpl, vars = {}, where) => String(t(tpl, where)).replace(/\{(\w+)\}/g, (_, n) => (vars[n] == null ? '' : vars[n]));
  window.yfLang = lang;
  // page scripts use yfT / yfTf (some have a local `t`)
  window.t = window.yfT = t;
  window.tf = window.yfTf = tf;
  document.documentElement.lang = HTML_LANG[lang];
  document.querySelectorAll('[lang="ja"]').forEach((e) => { e.lang = HTML_LANG[lang]; });

  // ---- the language switch in the app bar ----
  const bar = document.querySelector('.yf-appbar');
  if (bar) {
    const sw = document.createElement('div');
    sw.className = 'yf-lang';
    sw.setAttribute('role', 'group');
    sw.setAttribute('aria-label', 'Language / 言語 / 语言');
    Object.entries(LANGS).forEach(([k, name]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.lang = HTML_LANG[k];
      b.setAttribute('aria-pressed', String(k === lang));
      b.addEventListener('click', () => {
        if (k === lang) return;
        try { localStorage.setItem('yfLang', k); } catch {}
        const u = new URL(k === 'ja' ? '../' : `../${k}/`, import.meta.url); // each language has its own address
        const q = new URLSearchParams(location.search);
        q.delete('lang');
        u.search = q.toString();
        u.hash = location.hash;
        location.href = u.href;
      });
      sw.appendChild(b);
    });
    bar.appendChild(sw);
  }
  if (lang === 'ja') return { lang, dict };

  // ---- text written in index.html (the report is in the page's language already) ----
  const rep = document.getElementById('report');
  const skip = rep ? (n) => rep.contains(n) : () => false;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walk.nextNode()) texts.push(walk.currentNode);
  texts.forEach((n) => {
    if (!n.nodeValue.trim() || skip(n) || n.parentElement.closest('script, style')) return;
    const v = t(n.nodeValue);
    if (v !== n.nodeValue) n.nodeValue = v;
  });
  document.querySelectorAll('[aria-label], [title], [placeholder], [alt]').forEach((e) => {
    if (skip(e)) return;
    ['aria-label', 'title', 'placeholder', 'alt'].forEach((a) => { if (e.hasAttribute(a)) e.setAttribute(a, t(e.getAttribute(a))); });
  });
  document.title = t(document.title);
  return { lang, dict };
}

// the free-text fields of the datasets, and the titles in datasets.json
export function translateData(datasets, manifest) {
  const t = window.t;
  if (window.yfLang === 'ja') return;
  Object.entries(DATA_FIELDS).forEach(([id, fields]) => {
    const rows = datasets[id];
    if (!Array.isArray(rows)) return;
    rows.forEach((r) => fields.forEach((f) => { if (typeof r[f] === 'string') r[f] = t(r[f]); }));
  });
  // a dataset with nested records names its free-text fields in datasets.json ("texts"); they are translated at any depth
  const deep = (v, fields, where) => {
    if (Array.isArray(v)) v.forEach((x) => deep(x, fields, where));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (typeof x === 'string') { if (fields.includes(k)) v[k] = t(x, where); }
        else if (Array.isArray(x) && fields.includes(k)) v[k] = x.map((y) => (typeof y === 'string' ? t(y, where) : (deep(y, fields, where), y)));
        else deep(x, fields, where);
      }
    }
  };
  Object.entries(manifest).forEach(([id, m]) => { if (m.texts && datasets[id]) deep(datasets[id], m.texts, id); });
  Object.values(manifest).forEach((m) => { if (m.title) m.title = t(m.title); if (m.description) m.description = t(m.description); });
}
