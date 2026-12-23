// build.mjs — bundle the Codespace into one file, web/index.html, that runs offline:
// CodeMirror, the page's code, the worker's code and build/uno.wasm all inside it.
//   cd web && npm install && node build.mjs        (needs build/uno.wasm: make wasm; or simply: make web)
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';

const here = new URL('.', import.meta.url);
const wasm = readFileSync(new URL('../build/uno.wasm', here));

const worker = await esbuild.build({ entryPoints: [new URL('src/worker.js', here).pathname], bundle: true, write: false,
  format: 'iife', minify: true, target: 'es2020' });
const workerSrc = worker.outputFiles[0].text;

const embedded = {
  name: 'embedded',
  setup(b) {
    b.onResolve({ filter: /^virtual:embedded$/ }, () => ({ path: 'embedded', namespace: 'embedded' }));
    b.onLoad({ filter: /.*/, namespace: 'embedded' }, () => ({
      contents: `export const WORKER_SRC = ${JSON.stringify(workerSrc)};\nexport const WASM_B64 = "${wasm.toString('base64')}";`,
      loader: 'js' }));
  },
};
const app = await esbuild.build({ entryPoints: [new URL('src/app.js', here).pathname], bundle: true, write: false,
  format: 'iife', minify: true, target: 'es2020', plugins: [embedded], legalComments: 'none' });
const js = app.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync(new URL('src/style.css', here), 'utf8');
let html = readFileSync(new URL('src/index.html', here), 'utf8');
html = html.replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => js);
// The libraries bundled in: their MIT notices travel with the page, as their licence asks
const mods = ['codemirror', 'style-mod', 'crelt', 'w3c-keyname', 'three'];
for (const scope of ['@codemirror', '@lezer', '@marijn']) {
  const dir = new URL(`node_modules/${scope}/`, here);
  if (existsSync(dir)) for (const m of readdirSync(dir)) mods.push(`${scope}/${m}`);
}
const notices = mods.map((m) => new URL(`node_modules/${m}/LICENSE`, here)).filter((u) => existsSync(u))
  .map((u) => readFileSync(u, 'utf8').trim());
const uniq = [...new Set(notices)];
html = html.replace('</html>', () => `<!--\nThis page bundles CodeMirror 6 and its parts, and three.js (${mods.join(', ')}), under the MIT licence:\n\n${uniq.join('\n\n').replace(/--/g, '- -')}\n\nThe board is drawn from Arduino's UNO-TH_Rev3e CAD files (CC BY-SA 4.0). The example programs are linked with\nArduinoCore-avr (LGPL 2.1 or later; source: github.com/arduino/ArduinoCore-avr, commit 11b9130).\n-->\n</html>`);
writeFileSync(new URL('index.html', here), html);
console.log(`web/index.html: ${(html.length / 1024).toFixed(0)} KiB (the board ${(wasm.length / 1024).toFixed(0)} KiB of WebAssembly)`);
