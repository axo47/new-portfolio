import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const exe = execSync("find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f | sort | tail -1").toString().trim();
const b = await chromium.launch({ executablePath: exe });
const base = 'http://127.0.0.1:5173/';
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const c = await b.newContext({ viewport: vp, isMobile: name === 'mobile', hasTouch: name === 'mobile' });
  const p = await c.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  const reqs = []; p.on('requestfinished', r => { if (/woff2|fonts\.g/.test(r.url())) reqs.push(r.url().split('/').pop().split('?')[0]); });
  await p.goto(base, { waitUntil: 'load' }); await p.waitForTimeout(2500);
  const info = await p.evaluate(async () => { await document.fonts.ready; return { loaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.style), google: [...document.styleSheets].some(s => (s.href || '').includes('googleapis')), overflow: document.documentElement.scrollWidth > innerWidth, h: document.documentElement.scrollHeight, skip: !!document.querySelector('a[href="#main"]'), header: !!document.querySelector('header'), prose: getComputedStyle(document.querySelector('.prose-body')).fontFamily.slice(0, 40) }; });
  console.log(name, JSON.stringify(info), 'fontReqs', reqs.join(','), 'errs', errs.length);
  for (const id of ['top', 'intersection', 'research', 'experience']) {
    await p.evaluate(i => { const e = document.getElementById(i); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 8); }, id);
    await p.waitForTimeout(1700); await p.screenshot({ path: `${out}/${name}-${id}.png` });
  }
  await c.close();
}
// reduced motion
const r = await (await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })).newPage();
await r.goto(base); await r.waitForTimeout(2200);
console.log('reduced-motion running WAAPI/CSS anims:', await r.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length));
// keyboard: first Tab reveals skip link
const k = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await k.goto(base); await k.waitForTimeout(1200); await k.keyboard.press('Tab');
console.log('first tab focus:', await k.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30)));
await b.close();
