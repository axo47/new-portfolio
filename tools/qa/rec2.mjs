// Records the gallery chapter only, scrolling at a human pace; prints the video path. node rec2.mjs <outDir> [from] [to] [seconds]
import fs from 'node:fs';
import { launch, open } from './lib.mjs';
const [dir, from = '0.08', to = '0.97', secs = '40'] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const w = 1440, h = 900;
const b = await launch();
const { p, ctx } = await open(b, 'http://127.0.0.1:5300/', { w, h, dpr: 1, video: dir });
await p.waitForTimeout(3500);
const info = await p.evaluate(() => { const el = document.getElementById('gallery'); const r = el.getBoundingClientRect(); return { top: r.top + scrollY, h: el.offsetHeight }; });
const y0 = info.top + parseFloat(from) * (info.h - h), y1 = info.top + parseFloat(to) * (info.h - h);
await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y0);
await p.waitForTimeout(1500);
const steps = Math.round(+secs * 30);
for (let i = 0; i <= steps; i++) {
  const t = i / steps, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y0 + (y1 - y0) * (0.25 * t + 0.75 * e));
  await p.mouse.move(w * (0.5 + 0.3 * Math.sin(i / 50)), h * (0.5 + 0.25 * Math.cos(i / 70)));
  await p.waitForTimeout(33);
}
await p.waitForTimeout(600);
const v = p.video();
await ctx.close(); await b.close();
console.log(await v.path());
