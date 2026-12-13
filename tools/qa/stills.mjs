// usage: node stills.mjs <outDir> ; hero, intersection, research, experience, contact for each variant, desktop and phone
import fs from 'node:fs';
import { launch, open } from './lib.mjs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const b = await launch();
for (const [dev, w, h, m] of [['desktop', 1440, 900, false], ['phone', 390, 844, true]]) {
  for (const v of ['a', 'b', 'c']) {
    const { p, ctx } = await open(b, `http://127.0.0.1:5300/?v=${v}`, { w, h, mobile: m, dpr: m ? 2 : 1 });
    await p.waitForTimeout(3200);
    for (const id of ['top', 'intersection', 'research', 'experience', 'skills', 'contact']) {
      await p.evaluate((i) => { const e = document.getElementById(i); window.scrollTo({ top: i === 'top' ? 0 : e.getBoundingClientRect().top + scrollY - 8, behavior: 'instant' }); }, id);
      await p.waitForTimeout(1500);
      await p.screenshot({ path: `${out}/${dev}-${v}-${id}.png` });
    }
    await ctx.close();
  }
}
await b.close(); console.log('ok');
