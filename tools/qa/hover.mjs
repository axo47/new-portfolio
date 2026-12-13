// Hover states of the four scenes: node hover.mjs <outPrefix> [lang]
import { launch, open } from './lib.mjs';
const [prefix, lang = 'en'] = process.argv.slice(2);
const w = 1440, h = 900;
const b = await launch();
const { p, logs } = await open(b, 'http://127.0.0.1:5300/', { w, h });
await p.evaluate((l) => localStorage.setItem('ke-lang', l), lang);
await p.reload({ waitUntil: 'load' });
await p.waitForTimeout(3000);
const info = await p.evaluate(() => { const r = document.getElementById('gallery').getBoundingClientRect(); return { top: r.top + scrollY, h: document.getElementById('gallery').offsetHeight }; });
const stops = [0.355, 0.49, 0.63, 0.77], at = [[900, 520], [1000, 420], [700, 520], [700, 520]];
for (let i = 0; i < 4; i++) {
  await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), info.top + stops[i] * (info.h - h));
  await p.waitForTimeout(2500);
  await p.mouse.move(at[i][0] - 30, at[i][1] - 30); await p.mouse.move(at[i][0], at[i][1], { steps: 6 });
  if (i === 3) { await p.mouse.click(1000, 470); }
  await p.waitForTimeout(i === 3 ? 4000 : 1500);
  await p.screenshot({ path: `${prefix}_${i}.png` });
}
console.log(logs.filter((l) => !l.startsWith('warning')).slice(0, 6).join('\n') || 'no console errors');
await b.close();
