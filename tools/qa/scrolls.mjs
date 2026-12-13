// usage: node scrolls.mjs <outDir> <w> <h> <url> <y|#id> [<y|#id> ...]
import fs from 'node:fs';
import { launch, open, settle } from './lib.mjs';
const [out, w, h, url, ...targets] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await launch();
const { p, logs } = await open(b, url, { w: +w, h: +h });
await p.waitForTimeout(2500);
for (const t of targets) {
  const y = t.startsWith('#') ? await p.evaluate((id) => document.querySelector(id)?.getBoundingClientRect().top + scrollY - 60, t) : +t;
  await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
  await p.waitForTimeout(700); await settle(p);
  const name = t.replace(/\W+/g, '_');
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(await p.evaluate(() => window.__stage?.pose && Object.fromEntries(Object.entries(window.__stage.pose).map(([k, v]) => [k, +v.toFixed(2)])))));
}
console.log(logs.length ? logs : 'no console errors');
await b.close();
