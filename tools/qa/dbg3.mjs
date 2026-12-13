import { launch, open } from './lib.mjs';
const b = await launch();
const { p, logs } = await open(b, 'http://127.0.0.1:5300/', { w: 1440, h: 900 });
await p.waitForTimeout(1500);
await p.evaluate(() => { const e = document.getElementById('education'); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 60, behavior: 'instant' }); });
await p.waitForTimeout(5000);
console.log(await p.evaluate(() => [...document.querySelectorAll('#education canvas')].map(c => { const r = c.getBoundingClientRect(); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for (let i=3;i<d.length;i+=4) if (d[i]) n++; return { w: c.width, h: c.height, r: [r.x|0, r.y|0, r.width|0, r.height|0], px: n }; })));
await b.close();
