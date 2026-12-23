#!/usr/bin/env bash
# Rebuild every page of the ESP32 3D project into out/.
# Needs Node.js 18+ (npm install once, then run this script).
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm install

inline() { # inline <bundle.js> <template.html> <output.html>
  node -e "
    const fs = require('fs');
    const b = fs.readFileSync(process.argv[1], 'utf8');
    if (/<\/script/i.test(b)) throw new Error('bundle contains a closing script tag');
    const t = fs.readFileSync(process.argv[2], 'utf8');
    fs.writeFileSync(process.argv[3], t.replace('/*BUNDLE*/', () => b));
  " "$1" "$2" "$3"
}

mkdir -p dist out
npx esbuild src/app.js   --bundle --minify --format=iife --outfile=dist/bundle.js
npx esbuild src/bench.js --bundle --minify --format=iife --outfile=dist/bench.js
inline dist/bundle.js template.html             out/index.html
inline dist/bench.js  bench-template.html       out/workbench.html
inline dist/bench.js  bench-dark-template.html  out/workbench-dark.html
ls -l out/*.html
