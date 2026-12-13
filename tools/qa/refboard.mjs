// Captures real screenshots + technical facts of public reference sites into docs/direction/refs.
// Usage: node refboard.mjs
import { launch } from './lib.mjs';
import fs from 'node:fs';
const OUT = new URL('../../docs/direction/refs/', import.meta.url).pathname;
const sites = [
  { id: 'stripe-press', url: 'https://press.stripe.com/' },
  { id: 'inconvergent', url: 'https://inconvergent.net/' },
  { id: 'dalibo-explain', url: 'https://explain.dalibo.com/' },
  { id: 'nervous-system', url: 'https://n-e-r-v-o-u-s.com/' },
];
const b = await launch();
const facts = {};
for (const s of sites) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  try {
    await p.goto(s.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(4500);
    await p.screenshot({ path: `${OUT}${s.id}-0.png` });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let i = 1; i <= 4; i++) {
      await p.mouse.wheel(0, 800); await p.waitForTimeout(1400);
      await p.screenshot({ path: `${OUT}${s.id}-${i}.png` });
    }
    facts[s.id] = await p.evaluate(() => {
      const cs = (e) => e ? getComputedStyle(e) : null;
      const h = document.querySelector('h1,h2');
      return {
        title: document.title, height: document.documentElement.scrollHeight,
        bodyFont: cs(document.body)?.fontFamily, bodyBg: cs(document.body)?.backgroundColor, bodyColor: cs(document.body)?.color,
        headFont: h ? cs(h).fontFamily + ' / ' + cs(h).fontSize + ' / ' + cs(h).fontWeight : null,
        canvases: document.querySelectorAll('canvas').length, svgs: document.querySelectorAll('svg').length,
        scripts: [...document.scripts].map(x => x.src).filter(Boolean).slice(0, 12),
        webgl: !!document.querySelector('canvas'),
      };
    });
    console.log(s.id, 'ok', JSON.stringify(facts[s.id]).slice(0, 400));
  } catch (e) { console.log(s.id, 'FAIL', e.message.slice(0, 200)); }
  await ctx.close();
}
fs.writeFileSync(`${OUT}facts.json`, JSON.stringify(facts, null, 2));
await b.close();
