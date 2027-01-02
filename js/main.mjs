// Entry point: load the datasets, set up `dash`, then run the page scripts in order (as the artifact viewer did).
// Everything that can be fetched at the same time is, so a slow connection waits for as few round trips as possible.
import { createDash } from './dash-runtime.mjs';
import { initI18n, pickLang, translateData } from './i18n.mjs';

const root = document.getElementById('dash-root');
// paths below are from the project folder, whichever page is open (index.html, en/index.html, zh/index.html)
const at = (path) => new URL('../' + path, import.meta.url).href;

// errors are listed at the top of the page while developing
const errBox = document.createElement('div');
errBox.className = 'dash-errors';
errBox.hidden = true;
root.before(errBox);
const showError = (where, err) => {
  errBox.hidden = false;
  errBox.textContent += `${where}: ${err && err.message ? err.message : err}\n`;
};

// a figure window of the report (index.html?embed=…) uses what the page around it has loaded already: window.yfShared there.
// Opened on its own, it loads everything itself
const shared = (() => {
  if (!document.documentElement.classList.contains('yf-embed') || window.parent === window) return null;
  try { const s = window.parent.yfShared; return s && s.lang === pickLang() ? s : null; } catch { return null; }
})();

async function getJSON(url) {
  const res = await fetch(at(url));
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

// start downloading the page scripts; they run later, once the data is there
const preload = (order) => {
  order.forEach((src) => { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = at(src); document.head.append(l); });
  return order;
};

// page scripts are classic scripts that share `window`; with async = false they run in the order they are added
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.async = false;
    s.src = at(src);
    s.onload = resolve;
    s.onerror = () => reject(new Error(`could not load ${src}`));
    document.body.appendChild(s);
  });
}

function renderSources(manifest, failed) {
  const box = document.getElementById('sources');
  if (!box) return;
  const h = document.createElement('h2');
  h.textContent = window.t('データの出典');
  const ul = document.createElement('ul');
  // when a dataset was last changed (updated) and what its fields mean (fields) are for editing it and not shown.
  // internal: figures and notes kept by this project, whose sources are linked where they are shown
  Object.entries(manifest).filter(([, m]) => !m.internal).forEach(([id, m]) => {
    const li = document.createElement('li');
    li.append(`${m.title || id}`);
    if (m.description) li.append(` ― ${m.description}`);
    if (m.link && /^https?:\/\//.test(m.link)) {
      const a = document.createElement('a');
      a.href = m.link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = ' ' + window.t('元資料');
      li.append(a);
    }
    if (failed.includes(id)) {
      const e = document.createElement('span');
      e.className = 'err';
      e.textContent = window.t('（読み込めませんでした）');
      li.append(e);
    }
    ul.append(li);
  });
  box.replaceChildren(h, ul);
}

async function loadData() {
  const manifest = await getJSON('data/datasets.json');
  const datasets = {};
  const failed = [];
  await Promise.all(
    Object.entries(manifest).map(async ([id, m]) => {
      try {
        datasets[id] = await getJSON(m.file);
      } catch (e) {
        failed.push(id);
        showError(`dataset ${id}`, e);
      }
    }),
  );
  return { manifest, datasets, failed };
}

async function main() {
  if (!window.d3) throw new Error('d3 did not load (vendor/d3.v7.min.js)');
  const [{ lang, dict }, data, order] = await Promise.all([
    initI18n(shared && shared.dict),
    shared || loadData(),
    shared ? shared.order : getJSON('js/page/order.json').then(preload),
  ]);
  const { manifest, datasets, failed } = data;
  if (!shared) {
    translateData(datasets, manifest);
    window.yfShared = { lang, dict, manifest, datasets, failed, order }; // read-only, for the figure windows
  }
  // a figure window leaves some projects out (yfDropSkipped in js/page/report.js): it gets lists of its own, so the page around it keeps them all
  const own = shared ? Object.fromEntries(Object.entries(datasets).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v])) : datasets;
  window.dash = createDash({ datasets: own, failed, root, onError: showError });

  // a page script that throws at its top level shows up here
  window.addEventListener('error', (ev) => showError(ev.filename ? ev.filename.split('/').pop() : 'script', ev.error || ev.message));

  await Promise.all(order.map((src) => loadScript(src).catch((e) => showError('script', e))));
  if (window.yfEmbedSetup) window.yfEmbedSetup(); // a figure window: choose its part of the page before the first drawing
  window.dash.start();
  if (window.yfEmbedShow) window.yfEmbedShow();
  renderSources(manifest, failed);
}

main().catch((e) => showError('startup', e));
