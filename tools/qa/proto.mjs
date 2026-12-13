// usage: node proto.mjs <outDir> <name> <url> <w> <h> <mobile:0|1> <y1,y2,...>   (y = scroll px or "s0.5" = fraction of scrollable height)
import fs from 'node:fs';
import { launch, open } from './lib.mjs';
const [out, name, url, w, h, mobile, ys] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await launch();
const { p, logs } = await open(b, url, { w: +w, h: +h, mobile: mobile === '1', dpr: 2 });
await p.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => logs.push('NOT READY'));
await p.waitForTimeout(1500);
for (const y of (ys || '0').split(',')) {
  const top = y.startsWith('s') ? await p.evaluate((f) => f * (document.documentElement.scrollHeight - innerHeight), +y.slice(1)) : +y;
  await p.evaluate((t) => window.scrollTo({ top: t, behavior: 'instant' }), top);
  await p.waitForTimeout(2200);
  await p.screenshot({ path: `${out}/${name}_${y}.png` });
}
const fps = await p.evaluate(async () => { const a = window.__frames; await new Promise(r => setTimeout(r, 2000)); return (window.__frames - a) / 2; });
console.log(name, 'fps≈', fps, logs.length ? logs : 'no console errors');
await b.close();
