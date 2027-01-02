// Tests of the calculation behind 必要在庫分析 (js/page/stock-model.js):  node --test tests/stock-model.test.mjs
// The model is compared with a second, plain simulation written here, over the page's own data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const page = { window: {} };
vm.runInNewContext(read('js/page/stock-model.js'), page);
const { run, tradeoff, written } = page.window.yfStock;

const ROWS = JSON.parse(read('data/forecast_assumptions.json'));
const DEMAND = Object.fromEntries(JSON.parse(read('data/demand_jp.json')).map((r) => [r.element, r.demand]));
const YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032];
const SCENARIOS = ['悲観', '基本', '楽観'];
const volume = (a, y) => a.capacity * a.share / 100 * a['r' + y] / 100;
const isCN = (source) => source.startsWith('中国産');
const START = { year: 2027, month: 1, spec: true, cn: true, step: 12, months: 8, cut: 0, rate: 100 };

const rowsOf = (element, scenario) => ROWS.filter((a) => a.element === element && a.scenario === scenario);
const input = (element, scenario, state = {}, rows = rowsOf(element, scenario), demand = DEMAND[element]) =>
  ({ demand, rows, years: YEARS, volume, isCN, state: { ...START, ...state } });
const model = (...args) => run(input(...args));
const near = (got, want, what, tolerance = 1e-6) => assert.ok(Math.abs(got - want) <= tolerance, `${what}: ${got}, expected ${want}`);

// the second simulation: a calendar walked month by month, each month's supply added up from the rows
function simulate({ demand, rows, state: s }, stock = demand * s.months / 12) {
  const months = [];
  for (let y = s.year, m = s.month; y <= YEARS.at(-1); m === 12 ? (y++, m = 1) : m++) {
    let supply = 0;
    for (const a of rows) {
      if (a.spec && !s.spec) continue;
      if (isCN(a.source)) { if (s.cn) supply += volume(a, y) * s.rate / 100 / 12; } else supply += volume(a, y) / 12;
    }
    const want = demand * (100 - s.cut) / 100 / 12, have = stock + supply;
    stock = Math.max(0, have - want);
    months.push({ y, m, supply, want, stock, unmet: Math.max(0, want - have) });
  }
  return { months, unmet: months.reduce((t, v) => t + v.unmet, 0) };
}
const enough = (given, change, stock) => simulate({ ...given, state: { ...given.state, ...change } }, stock).unmet < 1e-6;

// every element and scenario, from several months, with and without the optional sources
function* cases() {
  for (const element of Object.keys(DEMAND)) for (const scenario of SCENARIOS)
    for (const [year, month] of [[2026, 1], [2027, 1], [2027, 5], [2028, 7], [2031, 12], [2032, 12]])
      for (const [spec, cn] of [[true, true], [false, true], [true, false], [false, false]])
        for (const [months, cut, rate] of [[0, 0, 100], [8, 0, 100], [20, 15, 40], [3, 40, 254]])
          yield [element, scenario, { year, month, spec, cn, months, cut, rate }];
}
const name = ([element, scenario, s]) => `${element} ${scenario} ${JSON.stringify(s)}`;

test('Y in 基本 from 2027 with 8 months of stock', () => {
  const r = model('Y', '基本');
  near(r.periods[0].supply, 391, 'supply in 2027', .5);
  near(r.periods[0].use, 1400, 'demand in 2027');
  near(r.short, 2299, 'shortfall', .5);
  near(r.drawn, 933, 'drawn from stock', .5);
  near(r.unmet, 1366, 'unmet', .5);
  near(r.required, 2299, 'starting stock needed', .5);
  assert.equal(r.date(r.first), '2027/12');
  assert.deepEqual({ ...r.needed }, { cut: 32, rate: 254 });
});

test('without stock the whole shortfall is unmet', () => {
  const r = model('Y', '基本', { months: 0 });
  near(r.periods[0].loss, r.periods[0].use - r.periods[0].supply, 'unmet in 2027');
  assert.equal(r.first, 0);
  assert.ok(r.drawn < r.short);
});

test('the same months as the second simulation', () => {
  for (const c of cases()) {
    const given = input(...c), r = run(given), other = simulate(given);
    assert.equal(r.count, other.months.length, name(c));
    other.months.forEach((v, i) => {
      assert.deepEqual({ ...r.at(i) }, { year: v.y, m: v.m }, name(c));
      for (const [got, want, what] of [[r.monthly[i].supply, v.supply, 'supply'], [r.monthly[i].stock, v.stock, 'stock'], [r.monthly[i].loss, v.unmet, 'unmet']])
        near(got, want, `${name(c)} ${what} ${v.y}/${v.m}`);
    });
    near(r.unmet, other.unmet, name(c) + ' unmet', 1e-5);
    const first = other.months.findIndex((v) => v.unmet > 1e-6);
    assert.equal(r.first, first < 0 ? null : first, name(c));
    near(r.drawn + r.unmet, r.short, name(c) + ' drawn and unmet', 1e-5);
  }
});

test('periods add up to the months, for each interval', () => {
  for (const c of cases()) for (const step of [12, 3, 1]) {
    const r = model(c[0], c[1], { ...c[2], step }), what = `${name(c)} step ${step}`;
    r.periods.forEach((p, k) => {
      assert.equal(p.i, k ? r.periods[k - 1].end : 0, what);
      assert.ok(p.end > p.i && p.end - p.i <= step, what);
      assert.ok(p.end === r.count || r.at(p.end).m % step === 1 % step, what + ': periods end with the calendar');
    });
    assert.equal(r.periods.at(-1).end, r.count, what);
    const total = (key) => r.periods.reduce((t, p) => t + p[key], 0);
    near(total('loss'), r.unmet, what + ' unmet', 1e-5);
    near(total('use'), r.use * r.count, what + ' demand', 1e-5);
    near(total('supply'), r.monthly.reduce((t, v) => t + v.supply, 0), what + ' supply', 1e-5);
  }
});

test('what is needed is enough, and one step less is not', () => {
  for (const c of cases()) {
    const given = input(...c), { needed, required } = run(given), what = name(c);
    // the smallest whole percent, searched for from below
    let cut = 0;
    while (cut < 100 && !enough(given, { cut })) cut++;
    assert.equal(needed.cut, cut, what + ' cut');
    if (needed.rate !== null) {
      assert.ok(enough(given, { rate: needed.rate }), what + ' rate is enough');
      assert.ok(!needed.rate || !enough(given, { rate: needed.rate - 1 }), what + ' a lower rate is not');
    } else assert.ok(!given.state.cn || !given.rows.some((a) => isCN(a.source)), what + ' no rate');
    assert.ok(enough(given, {}, required), what + ' starting stock is enough');
    assert.ok(!required || !enough(given, {}, required - .01), what + ' less stock is not');
  }
});

test('a start in the middle of a year', () => {
  const names = (state) => Array.from(model('Y', '基本', state).periods, (p) => p.name);
  assert.deepEqual(names({ year: 2028, month: 7 }), ['2028/07–12', '2029', '2030', '2031', '2032']);
  assert.deepEqual(names({ year: 2032, month: 5, step: 3 }), ['2032/05–06', '2032 Q3', '2032 Q4']);
  assert.deepEqual(names({ year: 2032, month: 11, step: 1 }), ['2032/11', '2032/12']);
  assert.deepEqual(names({ year: 2032, month: 12 }), ['2032/12']);
  const half = model('Y', '基本', { year: 2028, month: 7 }), whole = model('Y', '基本', { year: 2028 });
  near(half.periods[0].use, 700, 'demand of half a year');
  near(half.periods[0].supply * 2, whole.periods[0].supply, 'supply of half a year');
});

test('no shortage: nothing is needed and stock grows', () => {
  const rows = [{ source: 'A', capacity: 120, share: 100, ...Object.fromEntries(YEARS.map((y) => ['r' + y, 100])) }];
  const r = model('Y', '基本', { months: 0 }, rows, 60);
  assert.deepEqual({ ...r.needed }, { cut: 0, rate: null });
  assert.deepEqual([r.required, r.peak, r.unmet, r.first, r.short, r.drawn, r.level], [0, null, 0, null, 0, 0, 0]);
  near(r.monthly.at(-1).stock, 360, 'surplus carried forward');
});

test('stock that is never exhausted covers the whole shortfall', () => {
  const r = model('Y', '基本', { months: 84 });
  assert.equal(r.unmet, 0);
  assert.equal(r.first, null);
  near(r.drawn, r.short, 'drawn');
  assert.ok(r.short > 0 && r.monthly.every((v) => v.stock > 0));
});

test('no supply at all', () => {
  const r = model('Y', '基本', { months: 12 }, [], 1200);
  near(r.required, 7200, 'six years of demand');
  near(r.unmet, 6000, 'unmet after a year of stock');
  assert.equal(r.date(r.first), '2028/01');
  assert.equal(r.peak, 2032);
  assert.equal(r.needed.cut, 84); // one year of stock for six years: 5/6
});

test('a demand reduction of 0 leaves the demand; the months of stock always refer to the demand before it', () => {
  assert.equal(model('Y', '基本', { cut: 0 }).demand, 1400);
  const r = model('Y', '基本', { cut: 50 });
  assert.equal(r.demand, 700);
  near(r.initial, 1400 * 8 / 12, 'starting stock');
  assert.equal(r.needed.cut, 32);
});

test('the balance below zero: the stock line without its floor, and its lowest point', () => {
  for (const c of cases()) {
    const r = run(input(...c)), what = name(c);
    let sum = r.initial;
    r.monthly.forEach((v, i) => { sum += v.supply - r.use; near(v.balance, sum, `${what} month ${i}`, 1e-5); });
    // the lowest point says how much more stock would have been needed at the start
    near(Math.min(r.initial, ...r.monthly.map((v) => v.balance)), r.initial - r.required, what + ' lowest', 1e-5);
    if (r.first === null) r.monthly.forEach((v) => near(v.balance, v.stock, what + ' same as stock', 1e-5));
  }
});

test('combinations of stock, cut and imports: just enough, each of the three', () => {
  for (const scenario of SCENARIOS) for (const [year, month] of [[2026, 1], [2027, 1], [2028, 7], [2032, 12]]) for (const spec of [true, false]) {
    const given = input('Y', scenario, { year, month, spec }), t = tradeoff(given), what = `${scenario} ${year}/${month} ${spec}`;
    const ok = (stock, cut, imports) => enough(given, { cut, rate: imports / t.level * 100 }, stock);
    for (const imports of [0, 100, 283, 600]) for (const stock of [0, 300, 1200]) {
      const cut = t.cutFor(stock, imports);
      assert.ok(ok(stock, cut + 1e-6, imports), `${what} cut ${stock} ${imports}`);
      assert.ok(!cut || !ok(stock, cut - .01, imports), `${what} a smaller cut ${stock} ${imports}`);
      if (cut) { near(t.importsFor(stock, cut), imports, `${what} back to imports`, 1e-5); }
    }
  }
});

test('a start part of the way through a month lies between the two months', () => {
  const at = (month) => tradeoff(input('Y', '基本', { year: 2028, month }));
  for (const stock of [0, 500, 1400]) for (let m = 1; m < 12; m++) {
    const [a, b, c] = [at(m), at(m + .5), at(m + 1)].map((t) => t.importsFor(stock, 10));
    assert.ok(b >= Math.min(a, c) - 1e-6 && b <= Math.max(a, c) + 1e-6, `${stock} ${m}: ${a} ${b} ${c}`);
  }
});

test('imports that differ by year: the boundary is for one amount every year, the cut for the imports as set', () => {
  const rows = (rates) => rowsOf('Y', '基本').map((a) => isCN(a.source) ? { ...a, ...rates } : a), stock = DEMAND.Y * 8 / 12;
  const plain = tradeoff(input('Y', '基本')), half = tradeoff(input('Y', '基本', {}, rows({ r2027: 50 })));
  assert.ok(plain.flat && !half.flat);
  near(half.importsFor(stock, 0), 717.92, 'least imports every year', .01);
  near(half.importsFor(stock, 0), plain.importsFor(stock, 0), 'whatever is set');
  near(plain.cutNow(stock, 1), plain.cutFor(stock, 283), 'the cut for the imports as set, alike every year');
  for (const r2027 of [0, 50]) { // the cut for the imports as set agrees with the card
    const given = [{}, rows({ r2027 })];
    assert.equal(Math.ceil(tradeoff(input('Y', '基本', ...given)).cutNow(stock, 1)), model('Y', '基本', ...given).needed.cut);
  }
  // 0 in every year from the start is the same as leaving them out, whatever the years before the start have
  const none = Object.fromEntries(YEARS.slice(1).map((y) => ['r' + y, 0])), zero = tradeoff(input('Y', '基本', {}, rows(none)));
  assert.ok(zero.flat && zero.level === 0);
  near(zero.cutNow(stock, 1), plain.cutFor(stock, 0), 'the same as left out');
  assert.equal(model('Y', '基本', {}, rows(none)).needed.cut, model('Y', '基本', { cn: false }).needed.cut);
});

test('the running balance is the stock less the unmet demand so far', () => {
  for (const scenario of SCENARIOS) {
    const r = model('Y', scenario); let unmet = 0;
    for (const m of r.monthly) { unmet += m.loss; near(m.balance, m.stock - unmet, scenario); }
  }
});

test('the cut for imports as written is that of a plain simulation with the written amounts', () => {
  const edited = (o) => rowsOf('Y', '基本').map((a) => isCN(a.source) ? { ...a, ...o } : a);
  for (const o of [{}, { capacity: 245.6, share: 70 }, { share: 75 }, { r2027: 50 }]) for (const [year, month] of [[2027, 1], [2028, 7]])
    for (const rate of [37, 81, 100, 222]) for (const digits of [0, 2, 3]) {
      const rows = edited(o), stock = DEMAND.Y * 8 / 12, factor = rate / 100;
      const written = Object.fromEntries(YEARS.map((y) => ['r' + y, Number((volume(rows.find((a) => isCN(a.source)), y) * factor).toFixed(digits))]));
      const given = input('Y', '基本', { year, month }, edited({ ...written, capacity: 100, share: 100 }));
      const cut = Math.ceil(tradeoff(input('Y', '基本', { year, month }, rows)).cutWritten(stock, factor, digits) - 1e-7), what = JSON.stringify([o, year, rate, digits]);
      assert.ok(enough(given, { cut }), what + ' is enough');
      if (cut) assert.ok(!enough(given, { cut: cut - 1 }), what + ' is the least');
    }
});

test('an amount is written the same whatever order it was worked out in', () => {
  // the exact product in whole numbers, halves up: capacity in hundredths of a tonne × share % × rate %
  for (const capacity of [283, 137.5, 245.6, 310.37]) for (const share of [5, 10, 35, 45, 70, 75]) for (let rate = 1; rate <= 500; rate++) {
    const whole = BigInt(Math.round(capacity * 100)) * BigInt(share) * BigInt(rate), level = capacity * share / 100; // in 1/1,000,000 t
    for (const digits of [2, 3]) {
      const unit = 10n ** BigInt(6 - digits), want = Number((whole + unit / 2n) / unit) / 10 ** digits;
      for (const v of [level * rate / 100, level * (rate / 100), rate * capacity * share / 1e4]) assert.equal(written(v, digits), want, `${capacity} t × ${share}% × ${rate}%`);
    }
  }
});
