// usage: node base.mjs <outDir> <name> <url> <w> <h> <mobile:0|1>   -> one screenshot per viewport-height scroll step + full list of section tops
import fs from 'node:fs';
import { launch, open } from './lib.mjs';
const [out, name, url, w, h, mobile] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await launch();
const { p, logs } = await open(b, url, { w: +w, h: +h, mobile: mobile === '1', dpr: mobile === '1' ? 2 : 1 });
await p.waitForTimeout(3500);
const total = await p.evaluate(() => document.documentElement.scrollHeight);
let i = 0;
for (let y = 0; y < total; y += +h * 0.95, i++) {
  await p.evaluate((t) => window.scrollTo({ top: t, behavior: 'instant' }), y);
  await p.waitForTimeout(1300);
  await p.screenshot({ path: `${out}/${name}_${String(i).padStart(2, '0')}.png` });
}
console.log(name, 'height', total, 'shots', i, logs.length ? logs.slice(0, 5) : 'no console errors');
await b.close();
