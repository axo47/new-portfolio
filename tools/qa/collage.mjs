import { launch, open } from './lib.mjs';
import fs from 'node:fs';
const out = process.env.OUT || '/private/tmp/claude-501/s/768796079383/scratchpad/col';
fs.mkdirSync(out, { recursive: true });
const W = +(process.env.W || 1440), H = +(process.env.H || 900);
const b = await launch();
const { p, logs } = await open(b, process.env.URL || 'http://127.0.0.1:5300/', { w: W, h: H, mobile: W < 700, reduced: process.env.REDUCED === '1' });
await p.waitForTimeout(2500);
for (const id of ['education', 'research', 'experience', 'skills']) {
  const [top, h] = await p.evaluate((id) => { const e = document.getElementById(id); return [e.getBoundingClientRect().top + scrollY, e.offsetHeight]; }, id);
  let n = 0;
  for (let y = top - 60; y < top + h - H * 0.4; y += H * 0.8) {
    // scroll in steps so the scrubbed growth follows
    await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
    await p.waitForTimeout(4500);
    await p.screenshot({ path: `${out}/${id}-${n++}.png` });
  }
  console.log(id, 'h=', h, 'shots', n);
}
console.log(logs.join('\n') || 'no errors');
await b.close();
