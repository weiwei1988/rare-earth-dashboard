// Which page script needs which: the scripts share one global scope, so nothing else stops a tab from reaching into another
// tab's file. Run: node --test tests/deps.test.mjs (no browser, no dependencies). DEPS_ROOT=<folder> checks another copy, DEPS_SHOW=1 lists who needs what.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.DEPS_ROOT || fileURLToPath(new URL('..', import.meta.url));

// what every tab may use; any other script in order.json is a tab's own file
const SHARED = ['ui', 'elements', 'projects', 'names', 'head-filter', 'forecast-model', 'filters', 'tabs'];
// one tab in several files: a file may read what the files of the same group define
const GROUPS = [
  ['timeline', 'timeline-layout'],
  ['forecast', 'forecast-share', 'forecast-adjust'], // 供給予測
  ['progress', 'cases'], // 開発案件の計画と実績, and its appendix
  ['stock-model', 'inventory'], // 必要在庫分析: the calculation and the drawing
];
// names defined a second time on purpose: a figure window of the report opens tabs and projects in the page around it
const OVERRIDES = { report: ['yfShowTab', 'yfMapPick'] };

// the code with comments and the words in strings and regular expressions blanked out; the ${…} parts of a template stay
function bare(src) {
  let out = '', i = 0;
  const depth = []; // open braces inside each ${…}
  const quoted = (q) => { // from the opening quote to the closing one, or to a ${ of a template
    for (i++; i < src.length; i++) {
      if (src[i] === '\\') i++;
      else if (src[i] === q) { i++; out += '""'; return; }
      else if (q === '`' && src.startsWith('${', i)) { i += 2; out += '"" + ('; depth.push(0); return; }
    }
  };
  while (i < src.length) {
    const c = src[i];
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; }
    else if (src.startsWith('/*', i)) { i = src.indexOf('*/', i) + 2; }
    else if (c === "'" || c === '"' || c === '`') quoted(c);
    else if (c === '/' && /(^|[(,=:[!&|?{};+>]|\breturn)\s*$/.test(out.slice(-20))) {
      let set = false;
      for (i++; i < src.length && (set || src[i] !== '/'); i++) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; }
      i++; out += '/x/';
    } else if (c === '}' && depth.length && depth[depth.length - 1] === 0) { depth.pop(); out += ')'; i--; quotedRest(); }
    else {
      if (depth.length && c === '{') depth[depth.length - 1]++;
      if (depth.length && c === '}') depth[depth.length - 1]--;
      out += c; i++;
    }
  }
  function quotedRest() { quoted('`'); } // the template goes on after its ${…}
  return out;
}

const files = JSON.parse(readFileSync(path.join(root, 'js/page/order.json'), 'utf8')).map((src) => {
  const code = bare(readFileSync(path.join(root, src), 'utf8'));
  const defines = new Set();
  for (const m of code.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?![=>])/g)) defines.add(m[1]);
  // top level = at the start of a line, as everywhere in these files
  for (const m of code.matchAll(/^(?:const|let|var|class|(?:async )?function\*?)\s+([A-Za-z_$][\w$]*)/gm)) defines.add(m[1]);
  // names used: window.x, or x on its own (not the property of something else, not a key)
  const reads = new Set();
  for (const m of code.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)/g)) reads.add(m[1]);
  for (const m of code.matchAll(/(?<![\w$]|(?<!\.\.)\.)([A-Za-z_$][\w$]*)(?!\s*:(?!:))/g)) reads.add(m[1]);
  // the x of `a ? x : y` looks like a key; a name that begins with yf never is one
  for (const m of code.matchAll(/(?<![\w$]|(?<!\.\.)\.)(yf[A-Z][\w$]*)/g)) reads.add(m[1]);
  return { name: path.basename(src, '.js'), defines, reads, code };
});

const overrides = (f, n) => (OVERRIDES[f.name] || []).includes(n);
const owners = new Map(); // name → the files that define it
for (const f of files) for (const n of f.defines) if (!overrides(f, n)) owners.set(n, [...(owners.get(n) || []), f.name]);
// a name that a file declares inside a function hides the shared one (never one that begins with yf)
const hidden = (f, n) => !n.startsWith('yf') && !f.defines.has(n) && !new RegExp(`window\\.${n.replace(/\$/g, '\\$')}\\b`).test(f.code)
  && new RegExp(`(?:const|let|var|function)\\s+${n.replace(/\$/g, '\\$')}\\b|[,(]\\s*${n.replace(/\$/g, '\\$')}\\s*(?:,[^()]*)?\\)\\s*=>|[,{]\\s*${n.replace(/\$/g, '\\$')}\\s*[,}]`).test(f.code);
const uses = new Map(files.map((f) => [f.name, new Map()])); // file → file it needs → names
for (const f of files) {
  for (const n of f.reads) {
    if (!owners.has(n) || (f.defines.has(n) && !overrides(f, n)) || hidden(f, n)) continue;
    for (const o of owners.get(n)) if (o !== f.name) uses.get(f.name).set(o, [...(uses.get(f.name).get(o) || []), n]);
  }
}
const isShared = (name) => SHARED.includes(name);
const together = (a, b) => GROUPS.some((g) => g.includes(a) && g.includes(b));

test('no name is defined in two files', () => {
  const twice = [...owners].filter(([, o]) => o.length > 1).map(([n, o]) => `${n}: ${o.join(', ')}`);
  assert.deepEqual(twice, []);
});

test("a tab's file reads nothing that another tab's file defines, and a shared file nothing of a tab's", () => {
  const bad = [];
  for (const [f, needs] of uses) for (const [o, names] of needs) if (!isShared(o) && !together(f, o)) bad.push(`${f}.js reads ${names.join(', ')} of ${o}.js`);
  assert.deepEqual(bad, []);
});

test('no cycle between files', () => {
  const state = new Map(), cycles = [];
  const visit = (f, way) => {
    if (state.get(f) === 'done') return;
    if (state.get(f) === 'open') { cycles.push([...way.slice(way.indexOf(f)), f].join(' → ')); return; }
    state.set(f, 'open');
    for (const o of uses.get(f).keys()) visit(o, [...way, f]);
    state.set(f, 'done');
  };
  for (const f of files) visit(f.name, []);
  assert.deepEqual(cycles, []);
});

test('the shared files are loaded before the tabs', () => {
  const names = files.map((f) => f.name), first = names.findIndex((n) => !isShared(n));
  assert.deepEqual(names.slice(first).filter(isShared), []);
  assert.deepEqual(SHARED.filter((n) => !names.includes(n)), []);
});

if (process.env.DEPS_SHOW) for (const [f, needs] of uses) console.log(f, '→', [...needs].map(([o, n]) => `${o} (${n.join(' ')})`).join('; ') || '—');
