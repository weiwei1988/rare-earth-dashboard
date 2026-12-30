// The style sheets: each one is linked, in the same order on every page (the order decides which rule wins), and none is broken.
//   node --test tests/css.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"\n]*"/g, '""'); // without comments and quoted text
const files = fs.readdirSync(new URL('css/', root)).filter((f) => f.endsWith('.css')).sort();
const links = (page) => [...read(page).matchAll(/<link rel="stylesheet" href="(?:\.\.\/)?css\/([\w-]+\.css)">/g)].map((m) => m[1]);

test('every css file is linked once, in the same order on all three pages', () => {
  const order = links('index.html');
  assert.deepEqual([...order].sort(), files);
  assert.deepEqual(links('en/index.html'), order);
  assert.deepEqual(links('zh/index.html'), order);
});

test('comments are closed and braces balance', () => {
  for (const f of files) {
    const css = bare(read('css/' + f));
    assert.ok(!/\/\*|\*\//.test(css), `${f}: a comment is not closed`);
    let depth = 0;
    for (const c of css) {
      if (c === '{') depth++;
      if (c === '}') depth--;
      assert.ok(depth >= 0, `${f}: one } too many`);
    }
    assert.equal(depth, 0, `${f}: a } is missing`);
  }
});

test('every var(--x) without a fallback is defined in the css or set by the page', () => {
  const css = files.map((f) => bare(read('css/' + f))).join('\n');
  const code = ['index.html', ...fs.readdirSync(new URL('js/', root), { recursive: true }).filter((f) => /\.m?js$/.test(f)).map((f) => 'js/' + f)].map(read).join('\n');
  const defined = new Set([...css.matchAll(/(?<![\w-])(--[\w-]+)\s*:/g)].map((m) => m[1]));
  // set in the page: style="--x: …", setProperty('--x', …), .style('--x', …)
  for (const m of code.matchAll(/(?<![\w-])(--[\w-]+)\s*:|(?:setProperty|style|attr)\(\s*['"`](--[\w-]+)['"`]/g)) defined.add(m[1] || m[2]);
  const missing = new Set([...css.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map((m) => m[1]).filter((x) => !defined.has(x)));
  assert.deepEqual([...missing], []);
});
