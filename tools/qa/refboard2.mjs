import { launch } from './lib.mjs';
const OUT = new URL('../../docs/direction/refs/', import.meta.url).pathname;
const b = await launch();
for (const [id, url, n] of [['inconvergent-diffline', 'https://inconvergent.net/generative/differential-line', 5], ['nervous-projects', 'https://n-e-r-v-o-u-s.com/projects/', 4]]) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  try {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    for (let i = 0; i < n; i++) { await p.screenshot({ path: `${OUT}${id}-${i}.png` }); await p.mouse.wheel(0, 850); await p.waitForTimeout(1500); }
    console.log(id, 'ok');
  } catch (e) { console.log(id, 'FAIL', e.message.slice(0, 160)); }
  await ctx.close();
}
await b.close();
