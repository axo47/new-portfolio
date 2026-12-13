import { launch } from './lib.mjs';
const OUT = new URL('../../docs/direction/refs/', import.meta.url).pathname;
const b = await launch();
for (const [id, u] of [['ressia', 'https://www.alessandroressia.com/'], ['ressia2', 'https://alessandroressia.com/']]) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  try { const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 30000 }); await p.waitForTimeout(5000); const t = await p.title(); console.log(id, r?.status(), t.slice(0, 60)); if (!/blocked|moment|attention|not found|error/i.test(t)) { for (let i = 0; i < 4; i++) { await p.screenshot({ path: `${OUT}${id}-${i}.png` }); await p.mouse.wheel(0, 900); await p.waitForTimeout(1500); } } } catch (e) { console.log(id, 'FAIL', e.message.slice(0, 90)); }
  await ctx.close();
}
await b.close();
