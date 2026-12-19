// Entry point: load the datasets, set up `dash`, then run the page scripts in order (as the artifact viewer did).
import { createDash } from './dash-runtime.mjs';
import { initI18n, translateData } from './i18n.mjs';

const root = document.getElementById('dash-root');

// errors are listed at the top of the page while developing
const errBox = document.createElement('div');
errBox.className = 'dash-errors';
errBox.hidden = true;
root.before(errBox);
const showError = (where, err) => {
  errBox.hidden = false;
  errBox.textContent += `${where}: ${err && err.message ? err.message : err}\n`;
};

async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

// load page scripts one after another; they are classic scripts and share `window`
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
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
  Object.entries(manifest).forEach(([id, m]) => {
    const li = document.createElement('li');
    li.append(`${m.title || id}`);
    if (m.description) li.append(` ― ${m.description}`);
    if (m.updated && m.updated.at) li.append(window.tf('（更新 {d}）', { d: m.updated.at.slice(0, 10) }));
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

async function main() {
  if (!window.d3) throw new Error('d3 did not load (vendor/d3.v7.min.js)');
  await initI18n();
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

  translateData(datasets, manifest);
  window.dash = createDash({ datasets, failed, root, onError: showError });

  // a page script that throws at its top level shows up here
  window.addEventListener('error', (ev) => showError(ev.filename ? ev.filename.split('/').pop() : 'script', ev.error || ev.message));

  const order = await getJSON('js/page/order.json');
  for (const src of order) {
    try {
      await loadScript(src);
    } catch (e) {
      showError('script', e);
    }
  }
  window.dash.start();
  renderSources(manifest, failed);
}

main().catch((e) => showError('startup', e));
