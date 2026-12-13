// Screenshots the gallery chapter at chosen scroll progress values (0..1 of the chapter).
// Usage: node chapter.mjs <outPrefix> <w>x<h> p1,p2,... [lang]
import { launch, open } from './lib.mjs';
const [prefix, size = '1440x900', plist = '0.05,0.15,0.3,0.355', lang = 'en'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const b = await launch();
const { p, ctx, logs } = await open(b, 'http://127.0.0.1:5300/', { w, h });
await p.evaluate((l) => localStorage.setItem('ke-lang', l), lang);
await p.reload({ waitUntil: 'load' });
await p.waitForTimeout(3500);
const info = await p.evaluate(() => { const el = document.getElementById('gallery'); if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top + scrollY, h: el.offsetHeight }; });
console.log('chapter', JSON.stringify(info));
for (const v of plist.split(',')) {
  const prog = parseFloat(v);
  const y = info.top + prog * (info.h - h);
  // approach from slightly above so scroll listeners fire like a real scroll
  await p.evaluate((yy) => window.scrollTo({ top: yy, behavior: 'instant' }), y);
  await p.waitForTimeout(1600);
  await p.screenshot({ path: `${prefix}_${v}.png` });
}
console.log(logs.slice(0, 6).join('\n') || 'no console issues');
await b.close();
