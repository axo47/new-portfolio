import { launch } from './lib.mjs';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-CA' });
await ctx.addInitScript(() => localStorage.setItem('ke-lang', 'fr'));
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://127.0.0.1:5300/'); await p.waitForTimeout(2000);
for (const id of ['education', 'research', 'skills']) {
  await p.evaluate((id) => { const e = document.getElementById(id); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 40, behavior: 'instant' }); }, id);
  await p.waitForTimeout(4500);
  await p.screenshot({ path: `/private/tmp/claude-501/s/768796079383/scratchpad/col/fr-${id}.png` });
}
console.log(errs.join('\n') || 'no page errors'); await b.close();
