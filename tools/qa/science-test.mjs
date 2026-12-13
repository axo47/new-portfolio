// Numerical checks for the computed figures. Bundles the TypeScript with esbuild (a dependency of Vite) and runs it in Node.
import { build } from "../../node_modules/esbuild/lib/main.js";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
const out = new URL("../../.qa-science.mjs", import.meta.url).pathname;
await build({ entryPoints: [new URL(`./${process.argv[2] ?? "science-entry.ts"}`, import.meta.url).pathname], bundle: true, format: "esm", outfile: out, platform: "node", logLevel: "error" });
await import(pathToFileURL(out).href);
fs.rmSync(out);
