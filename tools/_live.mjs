import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const bad = [];
p.on('pageerror', e => bad.push(e.message)); p.on('response', r => r.status() >= 400 && bad.push(r.url()));
await p.goto('https://shubhparmar112.github.io/Happy_New_Year/'); await p.click('#begin');
await p.waitForSelector('#replay:not([hidden])', { timeout: 120000 }); await p.waitForTimeout(300);
await p.screenshot({ path: process.argv[2] + '/live5.png' }); console.log('problems', bad); await b.close();
