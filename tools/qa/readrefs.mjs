// Reads public reference articles in a normal browser session and saves their text + demo/source links to scratch.
import { launch } from './lib.mjs';
import fs from 'node:fs';
const OUT = '/private/tmp/claude-501/s/768796079383/scratchpad/refs2/';
const urls = process.argv.slice(2);
const b = await launch();
for (const [i, u] of urls.entries()) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, userAgent: undefined });
  const p = await ctx.newPage();
  try {
    await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(7000);
    const title = await p.title();
    if (/just a moment|attention required|blocked/i.test(title)) { console.log(i, 'BLOCKED', u, title); await ctx.close(); continue; }
    const data = await p.evaluate(() => {
      const art = document.querySelector('article, .entry-content, main') || document.body;
      const text = [...art.querySelectorAll('h1,h2,h3,p,pre,li')].map(e => (e.tagName.startsWith('H') ? '\n## ' : e.tagName === 'PRE' ? '\n```\n' : '') + e.innerText.trim()).filter(Boolean).join('\n');
      const links = [...document.querySelectorAll('a')].map(a => a.href).filter(h => /github\.com\/codrops|tympanus\.net\/Development|demo|codepen/i.test(h));
      return { text, links: [...new Set(links)].slice(0, 8) };
    });
    fs.writeFileSync(`${OUT}art${i}.txt`, `${u}\n${title}\n${data.links.join('\n')}\n\n${data.text}`);
    await p.screenshot({ path: `${OUT}art${i}.png` });
    console.log(i, 'ok', title.slice(0, 70), '| chars', data.text.length, '| links', data.links.length);
  } catch (e) { console.log(i, 'FAIL', u, e.message.slice(0, 100)); }
  await ctx.close();
}
await b.close();
