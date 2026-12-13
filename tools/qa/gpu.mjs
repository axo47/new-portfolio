import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
const shell = execSync("find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f | sort | tail -1").toString().trim();
const full = execSync("find ~/Library/Caches/ms-playwright/chromium-1255 -type f -path '*MacOS/Chromium' | head -1").toString().trim();
const variants = { 'shell+swiftshader': [shell, ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']], 'shell+metal': [shell, ['--use-angle=metal','--ignore-gpu-blocklist','--enable-gpu']], 'full+metal': [full, ['--use-angle=metal','--ignore-gpu-blocklist','--enable-gpu']] };
for (const [k,[exe,args]] of Object.entries(variants)) {
  try {
    const b = await chromium.launch({ executablePath: exe, args, headless: true });
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto('http://127.0.0.1:5180/?t=measure&ui=0&l=0.7&px=0.6&py=0.45');
    await p.waitForFunction(() => window.__ready, null, { timeout: 20000 });
    const r = await p.evaluate(async () => { const c = document.createElement('canvas').getContext('webgl2'); const e = c.getExtension('WEBGL_debug_renderer_info'); const f0 = window.__frames; const t0 = performance.now(); await new Promise(r => setTimeout(r, 2500)); return { gpu: e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', fps: ((window.__frames - f0) / ((performance.now() - t0) / 1000)).toFixed(1) }; });
    console.log(k, JSON.stringify(r)); await b.close();
  } catch (e) { console.log(k, 'FAIL', e.message.split('\n')[0].slice(0, 100)); }
}
