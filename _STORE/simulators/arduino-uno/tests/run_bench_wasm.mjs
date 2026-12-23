import { readFileSync } from 'node:fs';
const { instance } = await WebAssembly.instantiate(readFileSync(new URL('../build/bench.wasm', import.meta.url)));
const t0 = performance.now();
const c = Number(instance.exports.bench(60));
const s = (performance.now() - t0) / 1000;
console.log(`wasm (Node ${process.version}): ${c} cycles in ${s.toFixed(2)} s = ${(c / s / 1e6).toFixed(1)} simulated MHz (${(c / s / 16e6).toFixed(2)} x real time)`);
