// Stills from the film for a quick look: node tools/shots.mjs WIDTHxHEIGHT outDir t1 t2 ...
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';
const [size, dir, ...times] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
mkdirSync(dir, { recursive: true });
const site = await serve();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await page.goto(`${site.url}/?export`);
await page.evaluate(() => window.filmReady);
for (const t of times) {
  await page.evaluate((x) => window.film.seek(x), +t);
  await page.screenshot({ path: `${dir}/${Number(t).toFixed(2).padStart(6, '0')}.png` });
}
await browser.close();
site.close();
