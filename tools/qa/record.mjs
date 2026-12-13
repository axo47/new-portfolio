// usage: node record.mjs <url> <out.webm-dir> <seconds> [mobile]
import fs from 'node:fs';
import { launch, open } from './lib.mjs';
const [url, dir, secs = '18', mobile] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const m = mobile === '1', w = m ? 390 : 1440, h = m ? 844 : 900;
const b = await launch();
const { p, ctx } = await open(b, url, { w, h, mobile: m, dpr: 1, video: dir });
await p.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(2600);
const total = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const steps = Math.round(+secs * 30);
for (let i = 0; i <= steps; i++) {
  const t = i / steps, e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;      // ease in-out over the whole page
  await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), e * total);
  if (!m) await p.mouse.move(w * (0.5 + 0.25 * Math.sin(i / 40)), h * (0.5 + 0.2 * Math.cos(i / 55)));
  await p.waitForTimeout(33);
}
await p.waitForTimeout(800);
await ctx.close(); await b.close();
