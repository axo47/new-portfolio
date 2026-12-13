import { launch, open } from './lib.mjs';
const b = await launch();
const { p, logs } = await open(b, 'http://127.0.0.1:5190/', { w: 1440, h: 900 });
await p.waitForTimeout(3500);
const total = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const res = await p.evaluate(async (total) => {
  const out = []; const seg = 14;
  for (let s = 0; s < seg; s++) {
    const y0 = (total * s) / seg, y1 = (total * (s + 1)) / seg; let frames = 0, worst = 0, last = performance.now(); const t0 = last;
    await new Promise((res) => { const step = (now) => { frames++; worst = Math.max(worst, now - last); last = now; const u = Math.min(1, (now - t0) / 2500); window.scrollTo(0, y0 + (y1 - y0) * u); if (u < 1) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); });
    out.push({ seg: s, fps: +(frames / 2.5).toFixed(1), worstMs: +worst.toFixed(0) });
  }
  return out;
}, total);
console.log('doc height', total); console.log(res.map(r => `${r.seg}: ${r.fps}fps worst ${r.worstMs}ms`).join('\n'));
console.log(logs.filter(l => !l.includes('Router') && !l.includes('non-static')).join('\n') || 'no console errors');
await b.close();
