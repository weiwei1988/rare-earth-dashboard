// A small stand-in for the artifact viewer's `dash` runtime, so the page scripts run unchanged on a local server.
// It covers what the page uses: data, calc, recalc, onData, draw (function or {mount, update}), colors, setLink.

const COLOR_VARS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5', '--chart-6'];

export function createDash({ datasets, failed = [], root, onError }) {
  const calcs = new Map(); // id -> {inputs, fn}
  const calcCache = new Map(); // id -> result
  const draws = new Map(); // name -> {mount?, update}
  const mounted = new WeakMap(); // element -> state returned by mount
  const dataListeners = [];
  let started = false;
  let scheduled = null;

  const report = (where, err) => {
    console.error(`[dash] ${where}:`, err);
    if (onError) onError(where, err);
  };

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    return COLOR_VARS.map((v) => cs.getPropertyValue(v).trim()).filter(Boolean);
  };

  const dash = {
    colors: readColors(),

    // {status, data}: 'ok', 'error' (the file did not load, or a calc failed or lacks an input) or 'missing' (no such id)
    data(id) {
      if (Object.prototype.hasOwnProperty.call(datasets, id)) return { status: 'ok', data: datasets[id] };
      if (failed.includes(id)) return { status: 'error', data: [] };
      if (calcs.has(id)) {
        if (!calcCache.has(id)) {
          const c = calcs.get(id);
          const inputs = (c.inputs || []).map((i) => dash.data(i));
          if (inputs.some((r) => r.status !== 'ok')) return { status: 'error', data: [] };
          try {
            calcCache.set(id, c.fn(...inputs.map((r) => r.data)));
          } catch (e) {
            report(`calc ${id}`, e);
            return { status: 'error', data: [] };
          }
        }
        return { status: 'ok', data: calcCache.get(id) };
      }
      return { status: 'missing', data: [] };
    },

    calc(id, spec) {
      calcs.set(id, spec);
      calcCache.delete(id);
    },

    onData(fn) {
      dataListeners.push(fn);
      if (started) safe('onData', fn);
    },

    // dash.draw(name, fn | {mount, update}) registers a drawing; dash.draw(name) redraws it now.
    draw(name, spec) {
      if (spec === undefined) {
        renderDraw(name);
        return;
      }
      draws.set(name, typeof spec === 'function' ? { update: spec } : spec);
      if (started) renderDraw(name);
    },

    // something the calcs read has changed: work them out again and redraw everything
    recalc() {
      calcCache.clear();
      scheduleAll();
    },

    // the viewer kept a link to the open part; locally it is the address bar's hash
    setLink(name) {
      const h = name ? '#' + name : location.pathname + location.search;
      history.replaceState(null, '', h);
    },
  };

  function safe(where, fn) {
    try {
      fn();
    } catch (e) {
      report(where, e);
    }
  }

  function visible(el) {
    return !el.closest('[hidden]');
  }

  function renderDraw(name) {
    const d = draws.get(name);
    if (!d) return;
    root.querySelectorAll(`[data-draw="${CSS.escape(name)}"]`).forEach((el) => {
      if (!visible(el)) return; // drawn when it becomes visible (see the observer below)
      try {
        if (d.mount && !mounted.has(el)) mounted.set(el, d.mount(el) || {});
        if (d.update) d.update(el, mounted.get(el));
      } catch (e) {
        report(`draw ${name}`, e);
      }
    });
  }

  function renderAll() {
    clearTimeout(scheduled); // a redraw that was waiting is done now
    scheduled = null;
    dataListeners.forEach((fn) => safe('onData', fn));
    draws.forEach((_, name) => renderDraw(name));
  }

  function scheduleAll(delay = 0) {
    if (scheduled) clearTimeout(scheduled);
    scheduled = setTimeout(renderAll, delay);
  }

  dash.start = () => {
    started = true;
    renderAll();

    // a part that was hidden (a tab) is drawn when it is shown, at its real width. Only a part that was hidden before and is
    // shown now counts: a drawing that hides a part and shows it again must not start another redraw, or the page never rests
    new MutationObserver((records) => {
      const before = new Map(); // element -> was it hidden before these changes (its first record)
      records.forEach((r) => { if (!before.has(r.target)) before.set(r.target, r.oldValue !== null); });
      if ([...before].some(([el, was]) => was && !el.hidden)) scheduleAll();
    }).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });

    // redraw when the width changes
    let lastW = root.clientWidth;
    new ResizeObserver(() => {
      if (root.clientWidth !== lastW) {
        lastW = root.clientWidth;
        scheduleAll(150);
      }
    }).observe(root);

    // redraw when the light/dark theme changes, with that theme's series colours
    const themeChanged = () => {
      dash.colors = readColors();
      scheduleAll();
    };
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeChanged);
    new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  };

  return dash;
}
