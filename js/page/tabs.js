// ---- the tab bar, and what one tab asks of another ----
// A tab's file never calls a function of another tab's file. It asks here, and the tab concerned answers with window.yfOn:
//   'timeline'  redraw the timeline after a shared filter or its selection changed    'projects'  redraw what the project filters choose
//   'project'   show this project (id; null = none) on the world map                  'mapReset'  the world map at its first position
const yfAnswers = {};
window.yfOn = (what, fn) => { (yfAnswers[what] ||= []).push(fn); };
const yfAsk = (what, ...args) => (yfAnswers[what] || []).forEach((fn) => fn(...args));
window.yfProjRedraw = () => yfAsk('projects');
window.yfTLSync = () => { yfAsk('timeline'); window.yfProjRedraw(); }; // the world map and 元素ごとの案件 share the timeline's period
// a figure window of the report replaces yfMapPick and yfShowTab, to open the project or the tab in the page around it (report.js)
window.yfMapPick = (id) => yfAsk('project', id);
window.yfMapReset = () => yfAsk('mapReset');
// after picking, bring the detail card into view (only when it is not already fully visible): its top edge lands
// just below the sticky app bar, which would otherwise cover the card's first lines
window.yfScrollTo = (id) => requestAnimationFrame(() => {
  const el = document.getElementById(id); if (!el) return;
  const bar = document.querySelector('.yf-appbar');
  const top = (bar ? bar.getBoundingClientRect().bottom : 0) + 12;
  const r = el.getBoundingClientRect();
  if (r.top < top || r.bottom > window.innerHeight) window.scrollTo({ top: window.scrollY + r.top - top, behavior: 'smooth' });
});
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
