import { launch, open } from './lib.mjs';
const S = process.argv[2];
const b = await launch();
let { p, logs } = await open(b, 'http://127.0.0.1:5190/#research', { w: 1440, h: 900 });
await p.waitForTimeout(4000);
console.log('hash research top =', await p.evaluate(() => Math.round(document.getElementById('research').getBoundingClientRect().top)), 'scrollY', await p.evaluate(() => Math.round(scrollY)));
await p.screenshot({ path: S + '/h_research.png' });
// bottom of page: farewell
await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(1200);
await p.screenshot({ path: S + '/h_bottom.png' });
// French, mid-turn of chapter III
await p.evaluate(() => { localStorage.setItem('ke-lang', 'fr'); }); await p.reload(); await p.waitForTimeout(3500);
const top = await p.evaluate(() => document.getElementById('experience').getBoundingClientRect().top + scrollY);
await p.evaluate(v => window.scrollTo(0, v - 900 * 0.75), top); await p.waitForTimeout(1000);
await p.screenshot({ path: S + '/h_fr.png' });
console.log(logs.filter(l => !l.includes('Router')).join('\n') || 'no console errors');
await b.close();
