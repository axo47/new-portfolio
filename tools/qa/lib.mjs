import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
export const exe = () => process.env.CHROME || execSync("find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f | sort | tail -1").toString().trim();
/** real GPU (Metal via ANGLE) unless GPU=soft */
export const launch = () => chromium.launch({ executablePath: exe(), args: process.env.GPU === 'soft'
  ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  : ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
export const open = async (b, url, { w = 1440, h = 900, dpr = 1, mobile = false, reduced = false, video } = {}) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, reducedMotion: reduced ? 'reduce' : 'no-preference', ...(video ? { recordVideo: { dir: video, size: { width: w, height: h } } } : {}) });
  const p = await ctx.newPage();
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver') && !m.text().includes('GPU stall')) logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
  p.on('pageerror', e => logs.push('pageerror: ' + e.message.slice(0, 300)));
  await p.goto(url, { waitUntil: 'load' });
  return { p, ctx, logs };
};
/** wait until the stage has drawn and its pose has stopped changing */
export const settle = async (p, ms = 150) => {
  await p.waitForTimeout(ms);
  await p.waitForFunction(() => {
    const s = window.__stage; if (!s) return false;
    const k = JSON.stringify(s.pose); const prev = window.__lastPose; window.__lastPose = k; return prev === k;
  }, null, { polling: 120, timeout: 8000 }).catch(() => {});
};
