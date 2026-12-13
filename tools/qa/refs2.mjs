import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
const shell = execSync("find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f | sort | tail -1").toString().trim();
const OUT='/private/tmp/claude-501/s/768796079383/scratchpad/shots';
const sites = { lusion:'https://lusion.co/', activetheory:'https://activetheory.net/', bruno:'https://bruno-simon.com/' };
const b = await chromium.launch({ executablePath: shell, args:['--use-angle=metal','--ignore-gpu-blocklist','--enable-gpu'] });
await Promise.all(Object.entries(sites).map(async ([k,u]) => {
  const p = await (await b.newContext({ viewport:{width:1440,height:900} })).newPage();
  try { await p.goto(u,{waitUntil:'domcontentloaded',timeout:40000}); await p.waitForTimeout(14000); await p.screenshot({path:`${OUT}/ref2-${k}.png`, timeout:40000}); console.log(k,'ok'); } catch(e){ console.log(k,'FAIL',e.message.slice(0,70)); }
}));
await b.close();
