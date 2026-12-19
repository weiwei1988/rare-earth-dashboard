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
    for (const tab of ['report', 'timeline', 'elements', 'map', 'forecast', 'decouple']) {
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
