// usage: node tools/qa/shots2.mjs <out-prefix> <vw>x<vh> <y1,y2,...> [vh-units|px|id:name] ; scroll positions in viewport heights unless suffixed px
import { launch, open } from './lib.mjs';
const [prefix, vp, ys, extra] = process.argv.slice(2);
const [w, h] = vp.split('x').map(Number);
const b = await launch();
const { p, logs } = await open(b, process.env.URL || 'http://127.0.0.1:5190/', { w, h, mobile: w < 600, reduced: process.env.REDUCED === '1' });
await p.waitForTimeout(1500);
for (const y of ys.split(',')) {
  const v = y.endsWith('px') ? parseFloat(y) : y.startsWith('#') ? await p.evaluate(id => document.querySelector(id).getBoundingClientRect().top + scrollY, y) : parseFloat(y) * h;
  await p.evaluate(v => window.scrollTo(0, v), v);
  await p.waitForTimeout(+process.env.WAIT || 900);
  await p.screenshot({ path: `${prefix}_${y.replace('#', '')}.png` });
}
console.log(logs.join('\n') || 'no console errors');
await b.close();
