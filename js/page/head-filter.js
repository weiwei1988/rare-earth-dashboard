// ---- a filter in a table's header: the column title opens a list of check boxes ----
// items: [value, () => node, text, class]; chosen: a Set the caller keeps (empty = everything is shown).
// sort: the list holds orders for the rows instead, one at a time; its value is the first order, to which the top button returns.
window.yfHeadFilter = (parent, title, items, chosen, onchange, sort = '') => {
  const make = (tag, cls, to, text) => { const n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; to.append(n); return n; };
  const box = make('div', 'yf-hf', parent), btn = make('button', 'yf-hf-btn', box);
  make('span', '', btn, title);
  btn.insertAdjacentHTML('beforeend', '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="' + (sort ? 'M3 1v9.5M.8 8.2 3 10.5l2.2-2.3M7 2h4.5M7 5.5h3M7 9h1.5' : 'M1 1.5h10L7.2 6.2v4.3L4.8 9.2v-3z') + '" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>');
  const badge = make('span', 'n', btn), list = make('div', 'yf-hf-list', box);
  btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  list.setAttribute('role', 'dialog'); list.setAttribute('aria-label', yfTf(sort ? '{title}の並べ替え' : '{title}の絞り込み', { title }, 'filter'));
  const clear = make('button', 'yf-hf-clear', list, yfT(sort ? '元の並び順' : 'すべて表示', 'filter'));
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
    const n = items.filter(([v]) => v !== sort && chosen.has(v)).length; // what differs from the first state
    checks.forEach((c) => { c.checked = chosen.has(c.value); });
    badge.textContent = sort ? '' : n || ''; btn.classList.toggle('on', n > 0); clear.disabled = !n;
    if (sort) btn.setAttribute('aria-label', yfTf('{title}：並べ替え（{order}）', { title, order: items.find(([v]) => chosen.has(v))[2] }, 'filter'));
    else btn.setAttribute('aria-label', yfTf(n ? '{title}：絞り込み（{n}件選択中）' : '{title}：絞り込み', { title, n }, 'filter'));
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
  clear.onclick = () => { items.forEach(([v]) => chosen.delete(v)); if (sort) chosen.add(sort); show(); onchange(); checks[0]?.focus(); };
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
