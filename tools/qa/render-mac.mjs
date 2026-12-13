// Renders the MacBook scroll sequence. usage: node tools/qa/render-mac.mjs [frames=120] [onlyT]
import { build } from '../../node_modules/esbuild/lib/main.js';
import { launch } from './lib.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const out = process.env.OUT || '/private/tmp/claude-501/s/439401051270/scratchpad/macframes';
fs.mkdirSync(out, { recursive: true });
const bundle = path.join(out, 'bundle.js');
await build({ entryPoints: [path.join(root, 'tools/render/mac-scene.ts')], bundle: true, outfile: bundle, format: 'iife', logLevel: 'error', nodePaths: [path.join(root, 'node_modules')] });
const fonts = `
@font-face{font-family:'Libre Caslon Condensed';src:url(/node_modules/@fontsource/libre-caslon-condensed/files/libre-caslon-condensed-latin-400-normal.woff2)}
@font-face{font-family:'EB Garamond';src:url(/node_modules/@fontsource-variable/eb-garamond/files/eb-garamond-latin-wght-normal.woff2);font-weight:400 800}
@font-face{font-family:'JetBrains Mono';src:url(/node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2);font-weight:100 800}`;
const srv = http.createServer((q, s) => {
  if (q.url === '/') { s.setHeader('content-type', 'text/html'); return s.end(`<!doctype html><style>${fonts} body{margin:0;background:#fff}canvas{display:block;width:1920px;height:1080px}</style><body><script src="/bundle.js"></script>`); }
  if (q.url === '/bundle.js') { s.setHeader('content-type', 'text/javascript'); return s.end(fs.readFileSync(bundle)); }
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile()) { s.setHeader('content-type', f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.jpeg') ? 'image/jpeg' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream'); return s.end(fs.readFileSync(f)); }
  s.statusCode = 404; s.end();
}).listen(0);
const port = srv.address().port;
const b = await launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('console', m => { if (m.type() === 'error') console.log('console.error', m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(`http://127.0.0.1:${port}/`);
await p.evaluate(() => window.MAC.init(Array.from({ length: 7 }, (_, i) => `/tools/render/slides/s${i}.png`)));
if (process.argv[2] === 'inspect') { console.log((await p.evaluate(() => window.MAC.inspect())).join('\n')); await b.close(); srv.close(); process.exit(0); }
const N = +process.argv[2] || 120; const only = process.argv[3] !== undefined ? +process.argv[3] : null;
const meta = [];
for (let i = 0; i < N; i++) {
  const t = only ?? i / (N - 1);
  const r = await p.evaluate(t => { const m = window.MAC.frame(t); const png = document.querySelector('canvas').toDataURL('image/png'); return { m, png, mask: window.MAC.mask() }; }, t);
  fs.writeFileSync(path.join(out, `m${String(i).padStart(4, '0')}.png`), Buffer.from(r.mask.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(out, `f${String(i).padStart(4, '0')}.png`), Buffer.from(r.png.split(',')[1], 'base64'));
  meta.push(r.m); if (only !== null) break;
}
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify(meta));
await b.close(); srv.close(); console.log('done', meta.length);
