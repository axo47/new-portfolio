// usage: node tools/qa/book-shots.mjs <outprefix> <vw>x<vh> <anchor-id> <offsets in vh relative to anchor top,...> [W=1400]
import { launch, open } from './lib.mjs';
const [prefix, vp, anchor, offs] = process.argv.slice(2);
const [w, h] = vp.split('x').map(Number);
const b = await launch();
const { p, logs } = await open(b, process.env.URL || 'http://127.0.0.1:5190/', { w, h, mobile: w < 600, reduced: process.env.REDUCED === '1' });
await p.waitForTimeout(2500);
const top = await p.evaluate(id => document.getElementById(id).getBoundingClientRect().top + scrollY, anchor);
for (const o of offs.split(',')) {
  const y = top + parseFloat(o) * h;
  // approach from above so scrubbed state is what a scrolling user sees
  await p.evaluate(v => window.scrollTo(0, v - 40), y); await p.waitForTimeout(200);
  await p.evaluate(v => window.scrollTo(0, v), y);
  await p.waitForTimeout(+process.env.WAIT || 900);
  await p.screenshot({ path: `${prefix}_${o}.png` });
}
console.log(logs.filter(l => !l.includes('Router')).join('\n') || 'no console errors');
await b.close();
