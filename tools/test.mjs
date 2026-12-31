// Checks the real site in a real browser: npm test   (takes about a minute; it watches the whole film once)
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const site = await serve();
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
const step = async (name, fn) => { await fn(); console.log('ok  ', name); };
const open = async (path = '/', size = { width: 390, height: 844 }, before) => {
  const page = await browser.newPage({ viewport: size });
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()));
  if (before) await before(page);
  await page.goto(site.url + path);
  return page;
};
const seek = (page, t) => page.evaluate((x) => window.film.seek(x), t);

try {
  await step('characters match the original artwork', async () => {
    const page = await open('/tools/character-sheet.html', { width: 1600, height: 1000 });
    const diff = await page.evaluate(() => window.sheet);
    console.log('      pixels that differ:', Object.entries(diff).map(([k, v]) => `${k} ${(v * 100).toFixed(2)}%`).join(', '));
    assert(Math.max(...Object.values(diff)) < 0.005);
    await page.screenshot({ path: 'assets/characters/character-sheet.png', fullPage: true });
    await page.close();
  });

  await step('any frame looks the same however you reach it', async () => {
    const page = await open('/?export');
    await page.evaluate(() => window.filmReady);
    const shot = async (...ts) => { for (const t of ts) await seek(page, t); return (await page.screenshot()).toString('base64'); };
    for (const t of [6, 13, 20.5, 31.9, 40]) assert.equal(await shot(t), await shot(44, 2, t), `frame at ${t}s`);
    await page.close();
  });

  await step('words fit on every screen and stay clear of the pair', async () => {
    for (const [width, height] of [[320, 568], [375, 667], [390, 844], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [844, 390], [2560, 1080]]) {
      const page = await open('/?export', { width, height });
      await page.evaluate(() => window.filmReady);
      for (const [t, sel] of [[5.5, '.line'], [34.5, '.card__title'], [34.5, '.card__name'], [44, '.letter__to'], [44, '.letter__sign']]) {
        await seek(page, t);
        const r = await page.locator(sel).evaluate((el) => {
          const g = document.createRange(); g.selectNodeContents(el);
          const b = g.getBoundingClientRect(), s = getComputedStyle(el);
          return { l: b.left, r: b.right, t: b.top, b: b.bottom, visible: s.visibility, opacity: +s.opacity };
        });
        assert(r.visible === 'visible' && r.opacity > 0.99, `${sel} visible at ${t}s`);
        assert(r.l >= 8 && r.r <= width - 8 && r.t >= 0, `${sel} inside ${width}x${height}: ${JSON.stringify(r)}`);
        if (sel === '.letter__sign') {
          const unit = Math.min(width / 476, height / (476 * 1.2));
          const hats = height * 0.925 - 140 * unit;
          assert(r.b <= hats + 6, `signature clear of their hats at ${width}x${height}: ${r.b.toFixed()} vs ${hats.toFixed()}`);
        }
      }
      await page.close();
    }
  });

  await step('the message is word for word', async () => {
    const page = await open('/?export');
    const text = await page.locator('.letter').evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
    assert.equal(text, "Mannat, Another year, another 365 days to fall in love with you all over again, to laugh with you, dream with you, and call you mine. I don't know what this year has waiting for us, but my heart knows one thing, I want you beside me through it all. I love you, baby. More than I ever manage to say. Here's to us. Always. Forever yours, Shubh");
    await page.close();
  });

  await step('the film still plays if the music is missing', async () => {
    const page = await open('/', undefined, (p) => p.route('**/*.m4a', (r) => r.abort()));
    await page.click('#begin');
    await page.waitForFunction(() => window.film.time > 1, null, { timeout: 15000 });
    assert(await page.locator('#mute').isHidden());
    await page.close();
  });

  await step('she can watch it from start to finish, mute it and replay it', async () => {
    const page = await open('/', { width: 320, height: 568 });
    assert(await page.getByText('A little surprise for you, Mannat...').isVisible());
    assert(await page.locator('#replay').isHidden());
    assert(await page.locator('#score').evaluate((a) => a.paused), 'silent before her tap');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // the keyboard works too
    const read = () => page.evaluate(() => { const a = document.getElementById('score'); return { t: window.film.time, a: a.currentTime, paused: a.paused, muted: a.muted }; });
    let worst = 0;
    for (let i = 0; i < 9; i++) {
      await page.waitForTimeout(4500);
      const s = await read();
      assert(!s.paused || s.t >= 45, 'music is playing');
      worst = Math.max(worst, Math.abs(s.t - s.a));
      if (i === 1) { await page.click('#mute'); assert((await read()).muted); }
      if (i === 2) { await page.click('#mute'); assert(!(await read()).muted); }
    }
    console.log(`      largest gap between picture and music: ${(worst * 1000).toFixed()} ms`);
    assert(worst < 0.35);
    await page.waitForSelector('#replay:not([hidden])', { timeout: 30000 });
    assert.equal((await read()).t, 45);
    const gap = await page.evaluate(() => document.querySelector('.letter__heart').getBoundingClientRect().left - document.getElementById('replay').getBoundingClientRect().right);
    assert(gap >= 8, `replay button clear of the heart (${gap.toFixed()}px)`);
    await page.click('#replay');
    await page.waitForFunction(() => window.film.time > 0.5 && window.film.time < 10, null, { timeout: 10000 });
    assert(await page.locator('#replay').isHidden());
    assert.deepEqual(page.problems, []);
    await page.close();
  });
} finally {
  await browser.close();
  site.close();
}
