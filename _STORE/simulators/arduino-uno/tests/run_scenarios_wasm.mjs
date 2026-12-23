// Run a test module built as WebAssembly and write its report next to the native one.
//   node tests/run_scenarios_wasm.mjs                  -> build/scenarios.wasm, build/scenarios-wasm.txt
//   node tests/run_scenarios_wasm.mjs board_scenarios  -> build/board_scenarios.wasm, build/board_scenarios-wasm.txt
import { readFileSync, writeFileSync } from 'node:fs';
const name = process.argv[2] ?? 'scenarios';
const { instance } = await WebAssembly.instantiate(readFileSync(new URL(`../build/${name}.wasm`, import.meta.url)));
const t0 = performance.now();
const n = instance.exports.run_all();
const ms = performance.now() - t0;
const text = new TextDecoder().decode(new Uint8Array(instance.exports.memory.buffer, instance.exports.out_ptr(), n));
writeFileSync(new URL(`../build/${name}-wasm.txt`, import.meta.url), text);
console.log(text.split('\n').filter(l => l.startsWith('SUMMARY')).join('\n'), `(${(ms / 1000).toFixed(2)} s in WebAssembly)`);
