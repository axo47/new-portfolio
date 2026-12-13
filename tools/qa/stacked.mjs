// Stacked layout checks: node stacked.mjs <outPrefix> <mobile|reduced|fr>
import { launch, open } from './lib.mjs';
const [prefix, mode] = process.argv.slice(2);
const m = mode === 'mobile';
const b = await launch();
const { p, logs } = await open(b, 'http://127.0.0.1:5300/', { w: m ? 390 : 1440, h: m ? 844 : 900, mobile: m, reduced: mode === 'reduced' });
await p.evaluate((l) => localStorage.setItem('ke-lang', l), mode === 'fr' ? 'fr' : 'en');
await p.reload({ waitUntil: 'load' });
await p.waitForTimeout(3000);
const top = await p.evaluate(() => { const el = document.getElementById('gallery'); return el.getBoundingClientRect().top + scrollY; });
const H = await p.evaluate(() => document.getElementById('gallery').offsetHeight);
console.log('gallery height', H);
const n = mode === 'fr' ? 0 : 6;
const stepH = m ? 700 : 800;
for (let i = 0; i < Math.min(n, Math.ceil(H / stepH)); i++) {
  await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top + i * stepH);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `${prefix}_${i}.png` });
}
console.log(logs.filter((l) => !l.startsWith('warning')).slice(0, 6).join('\n') || 'no console errors');
await b.close();
