// usage: node shoot.mjs <outDir> <w> <h> <url> [<url>...]   (urls may be name=url)
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const [out, w, h, ...urls] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = process.env.CHROME || execSync("find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f | sort | tail -1").toString().trim();
const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const u of urls) {
  const [name, url] = u.includes('=http') ? [u.split('=http')[0], 'http' + u.split('=http')[1]] : [u.replace(/\W+/g, '_').slice(-40), u];
  const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })).newPage();
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver')) logs.push(m.type() + ': ' + m.text().slice(0, 400)); });
  p.on('pageerror', e => logs.push('pageerror: ' + e.message.slice(0, 300)));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 30000 }).catch(() => logs.push('NOT READY'));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, logs.length ? logs.slice(0, 4) : 'ok');
}
await b.close();
