import { launch, open } from './lib.mjs';
const b = await launch();
const { p, logs } = await open(b, 'http://127.0.0.1:5300/', { w: 1440, h: 900 });
await p.waitForTimeout(2500);
await p.evaluate(() => { const g = document.getElementById('gallery'); window.scrollTo({ top: g.getBoundingClientRect().top + scrollY + g.offsetHeight + 200, behavior: 'instant' }); });
await p.waitForTimeout(1500);
await p.screenshot({ path: '/private/tmp/claude-501/s/768796079383/scratchpad/c3/after.png' });
console.log(logs.filter((l) => !l.startsWith('warning')).join('\n') || 'no errors');
await b.close();
