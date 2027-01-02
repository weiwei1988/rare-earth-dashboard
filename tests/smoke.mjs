// Smoke test: start the local server, open every tab in headless Chromium, click through the main controls,
// and fail on any page error. Needs Playwright:  npm i -D playwright && npx playwright install chromium
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = 5199;
const dir = fileURLToPath(new URL('..', import.meta.url));
const server = spawn(process.execPath, ['server.mjs'], { cwd: dir, env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
await new Promise((ok) => server.stdout.once('data', ok));

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('Playwright is not installed: npm i -D playwright && npx playwright install chromium');
  server.kill();
  process.exit(2);
}

const errors = [];
const browser = await chromium.launch();
try {
  for (const scheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, colorScheme: scheme });
    page.on('pageerror', (e) => errors.push(`${scheme}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${scheme}: ${m.text()}`); });
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForSelector('#sources h2', { state: 'attached' }); // not shown on the report tab
    const notes = await page.$$eval('#sources li', (els) => els.map((e) => e.textContent));
    if (notes.length !== 8 || notes.some((n) => /更新|\d{4}-\d{2}-\d{2}|undefined/.test(n))) errors.push('data sources: ' + notes.join(' | '));
    for (const tab of ['report', 'timeline', 'map', 'elements', 'progress', 'forecast', 'decouple', 'inventory', 'routes']) {
      await page.click(`[data-tab-btn="${tab}"]`);
      await page.waitForTimeout(300);
      const empty = await page.$$eval(`section[data-tab="${tab}"] [data-draw]`, (els) => els.filter((e) => !e.closest('[hidden]') && e.classList.contains('dash-skeleton')).map((e) => e.id || e.dataset.draw));
      if (empty.length) errors.push(`${scheme} ${tab}: not drawn: ${empty.join(', ')}`);
    }
    await page.click('[data-tab-btn="forecast"]');
    for (const el of ['Y', 'Dy', 'Tb', 'Sm', 'NdPr', 'all']) {
      await page.click(`[data-fel="${el}"]`);
      await page.waitForTimeout(100);
    }
    // the two tables on 供給予測 and 脱中国化の達成見込み
    const row = (id, n) => page.$eval(`[data-draw="${id}"] tbody tr:nth-child(${n})`, (tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent).join(' '));
    await page.click('[data-tab-btn="forecast"]');
    await page.waitForTimeout(300);
    const cover = await row('fc-cover', 3);
    if (cover !== '11% 23% 48% 74% 99.7% 121% 132%') errors.push(`${scheme} fc-cover Tb: ${cover}`);
    await page.click('[data-tab-btn="decouple"]');
    await page.waitForTimeout(300);
    const firstYears = await row('mx-years', 2);
    if (firstYears !== '2027 2028 2029') errors.push(`${scheme} mx-years Dy: ${firstYears}`);
    // a tab at rest must not redraw itself: a chart replaced under a finger loses the tap (＋ and − on this tab)
    for (const tab of ['report', 'timeline', 'map', 'elements', 'progress', 'forecast', 'inventory', 'routes', 'decouple']) {
      await page.click(`[data-tab-btn="${tab}"]`);
      await page.waitForTimeout(500);
      const redraws = await page.evaluate(() => new Promise((done) => {
        let n = 0;
        const seen = new MutationObserver(() => { n++; });
        seen.observe(document.querySelector('.yf'), { subtree: true, childList: true });
        setTimeout(() => { seen.disconnect(); done(n); }, 500);
      }));
      if (redraws) errors.push(`${scheme} ${tab}: redrew itself ${redraws} times at rest`);
    }
    await page.click('#mx-time .yf-mx-fold[data-e="Dy"]', { delay: 120 }); // held as long as a finger's tap
    if (await page.getAttribute('#mx-time .yf-mx-fold[data-e="Dy"]', 'aria-expanded') !== 'true') errors.push(`${scheme} decouple: ＋ did not open Dy`);
    await page.click('#mx-time .yf-mx-fold[data-e="Dy"]', { delay: 120 });
    // fixed cases of the added tabs, with the forecast's settings untouched
    const figures = (id) => page.$$eval(`#${id} .an-cards:not(.an-cuts) strong`, (els) => els.map((e) => e.textContent).join(' / '));
    const expect = (what, got, want) => { if (got !== want) errors.push(`${scheme} ${what}: ${got} (expected ${want})`); };
    await page.click('[data-tab-btn="inventory"]');
    await page.waitForTimeout(300);
    expect('inventory', await figures('inventory'), '933 t / 2027/12 / 1,366 t');
    const cuts = () => page.$$eval('#inventory .an-cuts strong', (els) => els.map((e) => e.textContent).join(' / '));
    expect('what is needed for Y', await cuts(), '32% / 2,299 t / 20か月分 / 254% / 719 t/年');
    expect('charts of the tab', await page.$$eval('#inventory [data-draw] h2', (els) => els.map((e) => e.textContent).join(' / ')), '在庫推移予測（初期在庫込みの累積収支） / 需要と供給量の推移（収支） / 供給不足が起きる範囲（追加輸入量と削減率） / 期間別の内訳');
    // the lowest point of the chosen scenario, the other two dashed
    const text = (sel) => page.$$eval(sel, (els) => els.map((e) => e.textContent).join(' | '));
    const scenarios = () => page.$eval('#inventory .yf-panel:has(.stock-line) .yf-legend', (e) => e.textContent.replace(/\s+/g, ' '));
    expect('stock by scenario', await scenarios(), '累積収支がプラス累積収支がマイナス新たな供給不足が出る期間楽観 累積収支の最低 −726 t（2029/12末）基本 累積収支の最低 −1,366 t（2030/12末）悲観 累積収支の最低 −2,880 t（2032/12末）');
    for (const [name, end] of [['楽観', '1,055 t'], ['悲観', '−2,880 t'], ['基本', '−696 t']]) {
      await page.$eval(`#inventory-controls [data-value="${name}"]`, (b) => b.click());
      expect('stock, ' + name, await page.$eval('#inventory .an-scroll', (e) => [e.querySelectorAll('.stock-other').length, e.querySelector('.stock-line').dataset.scenario, [...e.querySelectorAll('.stock-value:not(.other)')].at(-2).textContent].join(' ')), `2 ${name} ${end}`);
    }
    // the running balance stays below zero after the shortage; the stock itself and the months short are told apart from it
    expect('months with a new shortage', await text('.stock-loss title'), '新たな供給不足が出る期間 · 2027/12 – 2030/12');
    // one figure of the stock for each period, as in the chart below it, and one for the start
    for (const [step, count] of [['3', 24], ['1', 72], ['12', 6]]) {
      await page.$eval(`#inventory-controls [data-value="${step}"]`, (b) => b.click());
      const [stock, balance] = await page.$$eval('#inventory .an-scroll', (els) => [els[0].querySelectorAll('.stock-value:not(.other)').length, els[1].querySelectorAll('.flow-balance').length]);
      expect('figures by period, step ' + step, `${stock} ${balance}`, `${count + 1} ${count}`);
    }
    // by month the two charts scroll together, and the one that follows does not move the one being scrolled
    await page.$eval('#inventory-controls [data-value="1"]', (b) => b.click());
    for (const lead of [0, 1]) expect('linked scrolling, chart ' + lead, await page.$$eval('#inventory .an-scroll', async (els, lead) => {
      const pair = els.slice(0, 2), a = pair[lead], b = pair[1 - lead], own = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollLeft');
      let back = 0;
      Object.defineProperty(a, 'scrollLeft', { configurable: true, get() { return own.get.call(this); }, set(v) { back++; own.set.call(this, v); } });
      for (let i = 1; i <= 10; i++) { own.set.call(a, 100 * lead + i * 20); await new Promise(requestAnimationFrame); }
      await new Promise((r) => setTimeout(r, 100));
      delete a.scrollLeft;
      return [a.scrollLeft, b.scrollLeft, back].join(' / ');
    }, lead), `${200 + 100 * lead} / ${200 + 100 * lead} / 0`);
    await page.$eval('#inventory-controls [data-value="12"]', (b) => b.click());
    await page.click('[data-tab-btn="decouple"]');
    // the demand set on 供給予測 counts on 脱中国化の達成見込み too
    const yRow = () => page.$eval('[data-draw="mx-years"] tbody tr', (tr) => [...tr.querySelectorAll('td')].map((e) => e.textContent).join(' '));
    const yNote = () => page.$eval('#mx-years-note', (e) => e.textContent);
    expect('years of Y', `${await yRow()} ${await yNote()}`, '2030 2031 未達 * Yは中国産迂回輸入分を含む（非中国産だけなら 楽観 2030／基本 2032／悲観 未達） ／ 未達＝2032年までに国内需要の100%に届かない');
    await page.evaluate(() => window.yfSetDemand('Y', '1700')); await page.waitForTimeout(100);
    expect('years of Y, demand 1,700 t', `${await yRow()} ${await yNote()}`, '2030 2032 未達 * Yは中国産迂回輸入分を含む（非中国産だけなら 楽観 2031／基本 未達／悲観 未達） ／ 未達＝2032年までに国内需要の100%に届かない ／ 供給予測タブで変えた需要で計算：Y 1,700 t');
    await page.evaluate(() => window.yfSetDemand('Y', '')); await page.waitForTimeout(100);
    await page.click('[data-tab-btn="inventory"]');
    await page.waitForTimeout(200);
    // imports that differ by year: no line of today's, the amounts below; 0 in every year from the start draws the same chart as leaving them out
    const cn2027 = (v, years = [2027]) => page.evaluate(([v, years]) => { if (v == null) window.yfFCAdjClear(); else window.yfFCAdj['Y|中国産迂回輸入分'] = { 基本: Object.fromEntries(years.map((y) => ['r' + y, v])) }; dash.recalc(); dash.draw('inventory'); }, [v, years]);
    const points = () => page.$$eval('.short-point', (els) => els.map((e) => e.dataset.point + ' ' + e.querySelector('strong').textContent).join(', '));
    const shortChart = async () => await points() + ' | ' + await page.evaluate(() => [ document.querySelector('.short-years').textContent, /NaN|Infinity/.test(document.querySelector('#inventory').innerHTML), document.querySelectorAll('.shortage .imports-now, .shortage .now').length].join(' | '));
    const below = (v) => `設定した迂回輸入は年によって量が違うため、1本の線では示していません（2027: ${v} t/年 / 2028–2032: 283 t/年）。縦軸は、毎年同じ量を輸入した場合の量です。 | false | 0`;
    const edges = () => page.$$eval('.shortage :is(.short-edge, .stock-edge, .imports-now, .now)', (els) => els.map((e) => e.outerHTML.replace(/<title>.*?<\/title>/, '')).join());
    await cn2027(0);
    expect('no imports in 2027', await shortChart(), 'A 718 t/年 以上, B 41% 以上, C 52% 以上 | ' + below(0));
    await cn2027(50);
    expect('half the imports in 2027', await shortChart(), 'A 718 t/年 以上, B 35% 以上, C 52% 以上 | ' + below(141.5));
    await cn2027(0, [2027, 2028, 2029, 2030, 2031, 2032]);
    const zero = [await points(), await edges()].join();
    await cn2027(null);
    const leave = () => page.$$eval('#inventory-controls .yf-chip', (els) => els.find((e) => e.textContent.includes('迂回')).click());
    await leave();
    expect('0 from the start on and left out', String(zero === [await points(), await edges()].join()), 'true');
    await leave();
    await cn2027(null);
    // dragging the start to where the imports set differ by year, and back: the slider stays the same one and follows to the end
    await cn2027(50); await page.waitForTimeout(200); // drawn anew first
    for (const [from, to] of [[30, 2], [2, 40]]) {
      await page.$eval('[data-short="start"]', (e, v) => { e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); e.scrollIntoView({ block: 'center' }); }, from);
      await page.waitForTimeout(200);
      const box = await page.locator('[data-short="start"]').boundingBox(), at = (v) => box.x + 8 + (box.width - 16) * v / 83, y = box.y + box.height / 2;
      await page.mouse.move(at(from), y); await page.mouse.down();
      for (let i = 1; i <= 15; i++) { await page.mouse.move(at(from + (to - from) * i / 15), y); await page.waitForTimeout(20); }
      await page.mouse.up(); await page.waitForTimeout(100);
      expect(`start dragged from ${from}`, await page.inputValue('[data-short="start"]'), String(to));
    }
    await cn2027(null); await page.waitForTimeout(200);
    await page.click('.shortage .yf-reset');
    // wide landscape screens: the two stock charts side by side and a square shortage chart; upright ones keep them one below the other
    const size = page.viewportSize();
    for (const [width, height, want] of [[1920, 1080, 'side by side, square'], [1024, 768, 'side by side, square'], [820, 1180, 'stacked, not square']]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(500);
      expect(`layout at ${width}x${height}`, await page.evaluate(() => {
        const [a, b, c] = [...document.querySelectorAll('#inventory .an-scroll')].map((e) => e.getBoundingClientRect());
        const s = document.querySelector('.shortage svg').getBoundingClientRect();
        return (Math.abs(a.top - b.top) < 1 && b.left > a.right ? 'side by side' : 'stacked') + (Math.abs(s.width - s.height) < 4 ? ', square' : ', not square');
      }), want);
    }
    // the square follows the height of the window alone, also when another tab is open meanwhile
    const side = () => page.$eval('.shortage svg', (e) => e.getBoundingClientRect().width), sides = [];
    for (const height of [1050, 720, 1050]) { await page.setViewportSize({ width: 1536, height }); await page.waitForTimeout(500); sides.push(await side()); }
    await page.click('[data-tab-btn="map"]'); await page.setViewportSize({ width: 1536, height: 720 }); await page.waitForTimeout(500);
    await page.click('[data-tab-btn="inventory"]'); await page.waitForTimeout(300); sides.push(await side());
    expect('square at 1050, 720, 1050 and 720', String(sides[0] > 800 && sides[1] === 560 && sides[2] === sides[0] && sides[3] === 560), 'true');
    await page.setViewportSize(size); await page.waitForTimeout(500);
    // the imports set are written as calculated, what is needed in whole tonnes rounded up, also right at a boundary
    const inputs = page.locator('#inventory-sliders input');
    for (const [months, rate, set, says] of [
      ['3', '351', '993.33', 'A 994 t/年 以上, B 不要, C 71% 以上'],
      ['3', '350', '990.5', 'A 994 t/年 以上, B 1% 以上, C 71% 以上'],
      ['8', '105', '297.15', 'A 718 t/年 以上, B 31% 以上, C 52% 以上'],
      ['17', '130', '367.9', 'A 368 t/年 以上, B 1% 以上, C 27% 以上']]) {
      await inputs.first().fill(months); await inputs.nth(2).fill(rate);
      expect(`imports at ${rate}%`, [await points(), (await text('.shortage svg .stock-value')).includes(`迂回輸入 ${set} t/年`), await page.$eval('#inventory-sliders label:nth-child(3) b', (e) => e.textContent)].join(' / '), `${says} / true / ${rate}%（${set} t/年）`);
    }
    // the slider, the line of the chart and card B write one and the same amount, also where the third decimal is a 5
    for (const [capacity, share, rate, want] of [[283, 10, '245', '69.34'], [137.5, 45, '28', '17.33'], [137.5, 45, '196', '121.28']]) {
      await page.evaluate(([capacity, share]) => { window.yfFCAdj['Y|中国産迂回輸入分'] = { capacity, 基本: { share } }; dash.recalc(); dash.draw('inventory'); }, [capacity, share]);
      await page.waitForTimeout(100);
      await inputs.first().fill('1'); await inputs.nth(2).fill(rate);
      expect(`one amount at ${capacity} t, ${share}%, ${rate}%`, (await page.evaluate(() => [document.querySelector('#inventory-sliders label:nth-child(3) b').textContent, [...document.querySelectorAll('.shortage .stock-value')].map((e) => e.textContent).find((v) => v.startsWith('迂回輸入 ')), document.querySelector('.short-point[data-point="B"] span').textContent].map((v) => /([\d.,]+) t/.exec(v)[1]))).join(), [want, want, want].join());
    }
    // two amounts that are the same in two decimals but need different cuts are told apart
    for (const [capacity, share, rate, want] of [[283, 75, '81', '171.923 t/年 39% 以上 81%（171.923 t/年）'], [245.6, 70, '100', '171.92 t/年 40% 以上 100%（171.92 t/年）']]) {
      await page.evaluate(([capacity, share]) => { window.yfFCAdj['Y|中国産迂回輸入分'] = { capacity, 基本: { share } }; dash.recalc(); dash.draw('inventory'); }, [capacity, share]);
      await inputs.first().fill('8'); await inputs.nth(2).fill(rate);
      expect(`imports of ${capacity} t at ${share}%`, [/（(.*?)）/.exec(await text('.short-point[data-point="B"] span'))[1], await text('.short-point[data-point="B"] strong'), await page.$eval('#inventory-sliders label:nth-child(3) b', (e) => e.textContent)].join(' '), want);
    }
    await cn2027(null);
    await cn2027(50); await inputs.first().fill('13'); await inputs.nth(2).fill('222');
    expect('imports by year', [await points(), /（(.*?)）/.exec(await text('.short-years'))[1]].join(' / '), 'A 524 t/年 以上, B 不要, C 38% 以上 / 2027: 314.13 t/年 / 2028–2032: 628.26 t/年');
    await cn2027(null);
    await inputs.nth(2).fill('100'); await inputs.first().fill('8');
    // the starting stock needed is the same on the card and in the table
    for (const [e, want] of [['Tb', '134 t'], ['NdPr', '175 t'], ['Y', '2,299 t']]) {
      await page.$eval(`#inventory-controls [data-value="${e}"]`, (b) => b.click());
      expect('starting stock needed, ' + e, [(await cuts()).split(' / ')[1], await page.$eval('#inventory [data-draw] > .an-table tbody tr:last-child', (tr) => tr.cells[3].textContent)].join(), `${want},${want}`);
    }
    // the sliders above the shortage chart are its own: the rest of the tab stays
    const short = points;
    expect('shortage chart', await short(), 'A 718 t/年 以上, B 32% 以上, C 52% 以上');
    expect('lettered points', [await page.$$eval('.point-name', (els) => els.map((e) => e.textContent).sort().join('')), await page.$$eval('.short-point span', (els) => els[1].textContent)].join(' / '), 'ABC / 中国産の迂回輸入が2026年実績（283 t/年、1〜10月分を通年換算）のままだった場合に必要な需要削減率');
    const slide = (key, value, type) => page.$eval(`[data-short="${key}"]`, (e, [v, t]) => { e.value = v; e.dispatchEvent(new Event(t)); }, [value, type]);
    expect('reference lines', await page.$$eval('.shortage .edge-note', (els) => els.map((e) => e.textContent).reverse().join(' / ')), '0か月 0 t / 2か月 233 t / 4か月 467 t / 6か月 700 t / 8か月 933 t / 10か月 1,167 t / 12か月 1,400 t / 14か月 1,633 t / 16か月 1,867 t / 18か月 2,100 t / 20か月 2,333 t / 22か月 2,567 t / 24か月 2,800 t');
    await slide('stock', '2', 'input');
    expect('shortage chart with 2 months', await short(), 'A 1,059 t/年 以上, B 56% 以上, C 76% 以上');
    await slide('start', '30', 'input');
    expect('shortage chart from 2028/07', await short(), 'A 694 t/年 以上, B 30% 以上, C 50% 以上');
    expect('the rest of the tab stays', [await cuts(), await page.inputValue('#inventory-sliders input'), ...await page.$$eval('[data-start]', (els) => els.map((e) => e.value))].join(' / '), '32% / 2,299 t / 20か月分 / 254% / 719 t/年 / 8 / 2027 / 01');
    // a change of the tab's setting moves the same slider of the chart; the button takes over both as they are
    const own = () => page.$$eval('[data-short]', (els) => els.map((e) => e.value).join(' / ') + ' ' + document.querySelector('.shortage .yf-reset').disabled);
    const stockOfTab = page.locator('#inventory-sliders input').first();
    await stockOfTab.fill('60');
    expect('chart follows the stock of the tab, not the start', await own(), '60 / 30 false');
    await page.click('.shortage .yf-reset');
    expect('chart set to the tab', await own(), '60 / 12 true');
    await slide('stock', '5', 'input');
    expect('chart on its own again', [await own(), await stockOfTab.inputValue()].join(' / '), '5 / 12 false / 60');
    await page.fill('[data-start="month"]', '4');
    expect('chart follows the start of the tab, not the stock', await own(), '5 / 15 false');
    await page.fill('[data-start="month"]', '1'); await stockOfTab.fill('8');
    expect('chart back with the tab', await own(), '8 / 12 true');
    await slide('stock', '0', 'input');
    // re-routed imports can go above today's level, and at the level the card names there is no shortage
    const rerouted = page.locator('#inventory-sliders input').nth(2);
    await rerouted.fill('254');
    expect('re-routed imports in tonnes', await page.$eval('#inventory-sliders label:nth-child(3) b', (e) => e.textContent), '254%（718.82 t/年）');
    expect('inventory with the imports needed', await figures('inventory'), '933 t / 期間内なし / 0 t');
    await rerouted.fill('100');
    await page.click('#inventory-controls [data-value="Dy"]');
    expect('what is needed for Dy', await cuts(), '削減不要 / 8 t / 1か月分 / —');
    expect('shortage chart for Dy, without a line of today\'s imports', [await short(), await page.locator('.shortage .imports-now, .shortage .now').count()].join(' / '), 'A 8 t/年 以上, C 8% 以上 / 0');
    await slide('stock', '8', 'input');
    await page.click('#inventory-controls [data-value="Y"]');
    await page.click('[data-tab-btn="routes"]');
    await page.waitForTimeout(300);
    const routesSet = () => page.$$eval('#routes-controls [data-value][aria-pressed="true"]', (els) => els.map((e) => e.dataset.value).join(' / '));
    expect('routes: first settings', await routesSet(), 'Y / 基本 / 2026');
    expect('routes: first figures, re-routed imports included', await figures('routes'), '391 t / 28% / 1,009 t / 0 t');
    for (const v of ['NdPr', '2032']) await page.$eval(`#routes-controls [data-value="${v}"]`, (b) => b.click());
    expect('routes', await figures('routes'), '8,588 t / 132% / 0 t / 31 t');
    for (const r of ['TREI', 'Longonjo']) await page.click(`[data-route="${r}"]`);
    expect('routes without TREI and Longonjo', await figures('routes'), '6,628 t / 102% / 0 t / 31 t');
    await page.click('[data-tab-btn="progress"]');
    await page.waitForTimeout(300);
    expect('progress: start dates', String(await page.locator('.pr-box .pr-detail').count()), '35');
    const pick = async (n, value) => { await page.click(`.pr-head > .yf-hf:nth-child(${n}) .yf-hf-btn`); await page.click(`.yf-hf.open input[value="${value}"]`); await page.keyboard.press('Escape'); };
    const shown = () => page.locator('.pr-box .pr-detail').count();
    const gaps = [];
    for (const v of ['0', '12', '24', '36', 'more']) { await pick(4, v); gaps.push(await page.$$eval('.pr-box .pr-diff', (els) => els.map((e) => e.textContent).join(' '))); await pick(4, v); }
    expect('progress: gaps', gaps.join(' | '), '予定内 予定内 −1 予定内 幅あり | +8–10 +3–8 +1–3 +1–3 | +7–19 +1–17 | +25–36 +30 | +25–47');
    await page.click('#progress-controls [data-value="1"]');
    expect('progress: capacity', String(await page.locator('.pr-box .pr-detail').count()), '53');
    // the orders and the filter in the last two column titles
    const column = (n) => page.$$eval('.pr-box .pr-detail > summary', (els, i) => els.slice(0, 3).map((e) => e.children[i].querySelector('b')?.textContent || '—').join(' / '), n);
    const byRatio = '81.7% · 目標比 / ≈69.2% · 参考比 / 68% · 銘板比';
    expect('progress: first order', await column(6), byRatio);
    await pick(7, 'capacity');
    expect('progress: by capacity', await column(3), '≈60,000 / 38,000 / 12,000');
    await pick(7, 'ratio');
    expect('progress: by ratio', await column(6), byRatio);
    expect('progress: steps', await column(2), '採掘・選鉱 / 採掘・選鉱 / 分離・精製');
    await pick(7, 'capacity');
    await page.click('.pr-head > .yf-hf:nth-child(7) .yf-hf-btn');
    await page.click('.yf-hf.open .yf-hf-clear');
    await page.keyboard.press('Escape');
    expect('progress: back to the first order', [await column(6), await page.isChecked('.pr-head input[value="ratio"]')].join(' / '), byRatio + ' / true');
    await pick(6, 'has');
    expect('progress: with output only', String(await page.locator('.pr-box .pr-detail').count()), '12');
    await page.click('#progress-controls .yf-reset');
    const counts = async (n, values) => { const out = []; for (const v of values) { await pick(n, v); out.push(await shown()); await pick(n, v); } return out.join(' / '); };
    expect('progress: capacity bands', await counts(4, ['10000', '1000', '100', '10', '1', 'none']), '4 / 9 / 21 / 13 / 2 / 4');
    expect('progress: years', await counts(5, ['2026', '2025', '2024', '2015', 'none']), '9 / 8 / 3 / 1 / 38');
    await pick(4, '100'); await pick(7, 'capacity');
    await page.click('#progress-controls .yf-reset');
    expect('progress: filters cleared', [await page.locator('.pr-box .pr-detail').count(), await page.locator('.pr-head .yf-hf-btn.on').count(), await page.isDisabled('#progress-controls .yf-reset'), await page.isChecked('.pr-head input[value="ratio"]')].join(' / '), '53 / 0 / true / true');
    // 必要在庫分析 from the middle of a year: the first period covers its remaining months only
    await page.click('[data-tab-btn="inventory"]');
    await page.fill('[data-start="year"]', '2028');
    await page.fill('[data-start="month"]', '7');
    await page.press('[data-start="month"]', 'Tab');
    expect('inventory from 2028/07', await figures('inventory'), '933 t / 期間内なし / 0 t');
    expect('start boxes', await page.$$eval('[data-start]', (els) => els.map((e) => e.value).join('/')), '2028/07');
    expect('first period', await page.$eval('#inventory [data-draw] > .an-table tbody tr', (tr) => tr.textContent), '2028/07–12700 t319 t381 t553 t0 t');
    expect('bars and balance', await page.$$eval('#inventory .flow-in, #inventory .flow-out, #inventory .flow-balance', (els) => String(els.length)), '15');
    // the charts run evenly by month: the half year is half as wide as the next one, so the line has no false bend
    const shares = await page.locator('#inventory .an-scroll').first().locator('svg:last-child circle[data-scenario="基本"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('cx'))));
    expect('stock points', String(shares.length), '5');
    if (!shares.every(Number.isFinite)) errors.push(`${scheme} inventory: stock points without a position`);
    if (!(Math.abs((shares[0] - 64) * 2 - (shares[1] - shares[0])) <= 0.5)) errors.push(`${scheme} inventory: the first half year is not half as wide as a year`);
    await page.fill('[data-start="year"]', '2027');
    await page.fill('[data-start="month"]', '1');
    await page.press('[data-start="month"]', 'Tab');
    // a demand figure changed for one element reaches the added tabs, and the shortage card shows the reduced demand
    const card = () => page.$eval('#inventory .an-cards > div:nth-child(2) small', (e) => e.textContent);
    await page.click('[data-tab-btn="forecast"]');
    await page.click('[data-fel="Y"]');
    await page.fill('#fc-demand', '2800');
    await page.click('[data-tab-btn="inventory"]');
    await page.waitForTimeout(300);
    expect('inventory with a changed demand', await figures('inventory'), '1,867 t / 2027/10 / 8,163 t');
    await page.locator('#inventory-sliders input').nth(1).fill('50');
    expect('demand after a 50% reduction', await card(), '削減後の年間需要 1,400 t');
    await page.locator('#inventory-sliders input').nth(1).fill('0');
    await page.click('[data-tab-btn="forecast"]');
    await page.fill('#fc-demand', '');
    await page.click('[data-fel="all"]');
    expect('demand box of the all-elements view', await page.inputValue('[data-dem="Y"]'), '1400');
    await page.click('[data-tab-btn="timeline"]');
    for (const r of ['all', '2019', '2025']) await page.click(`[data-range="${r}"]`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}

if (errors.length) {
  console.error('FAILED\n' + errors.join('\n'));
  process.exit(1);
}
console.log('OK: all tabs drew without errors (light and dark)');
