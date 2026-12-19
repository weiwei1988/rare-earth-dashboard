// A small stand-in for the artifact viewer's `dash` runtime, so the page scripts run unchanged on a local server.
// It covers what the page uses: data, calc, onData, draw (function or {mount, update}), colors, params, setLink.

const COLOR_VARS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'];

export function createDash({ datasets, root, onError }) {
  const calcs = new Map(); // id -> {inputs, fn}
  const calcCache = new Map(); // id -> result
  const draws = new Map(); // name -> {mount?, update}
  const mounted = new WeakMap(); // element -> state returned by mount
  const dataListeners = [];
  let params = {};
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

    data(id) {
      if (Object.prototype.hasOwnProperty.call(datasets, id)) {
        const rows = datasets[id];
        const columns = Array.isArray(rows) && rows.length && typeof rows[0] === 'object' ? Object.keys(rows[0]) : [];
        return { status: 'ok', data: rows, columns, message: '', refreshing: false, truncated: false, meta: null };
      }
      if (calcs.has(id)) {
        if (!calcCache.has(id)) {
          const c = calcs.get(id);
          try {
            const args = (c.inputs || []).map((i) => dash.data(i).data);
            calcCache.set(id, c.fn(...args));
          } catch (e) {
            report(`calc ${id}`, e);
            return { status: 'error', data: null, message: String(e), refreshing: false, truncated: false, meta: null };
          }
        }
        return { status: 'ok', data: calcCache.get(id), message: '', refreshing: false, truncated: false, meta: null };
      }
      return { status: 'missing', data: [], message: `no dataset or calc named "${id}"`, refreshing: false, truncated: false, meta: null };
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

    params: () => ({ ...params }),
    setParams(next) {
      params = { ...params, ...next };
      calcCache.clear();
      scheduleAll();
    },
    resetParams() {
      params = {};
      calcCache.clear();
      scheduleAll();
    },

    // the viewer kept a link to the open part; locally it is the address bar's hash
    setLink(name) {
      const h = name ? '#' + name : location.pathname + location.search;
      history.replaceState(null, '', h);
    },

    // data is read once from files, so there is nothing to refresh
    refresh() {},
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

    // a part that was hidden (a tab) is drawn when it is shown, at its real width
    new MutationObserver((records) => {
      if (records.some((r) => r.attributeName === 'hidden' && !r.target.hidden)) scheduleAll();
    }).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden'] });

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
