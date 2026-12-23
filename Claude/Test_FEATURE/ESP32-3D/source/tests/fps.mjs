import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
await page.goto('file://' + process.cwd() + '/out/workbench-dark.html');
await page.waitForTimeout(1500);
console.log('fps', await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); })(); })));
// acid on lid after removing shield+chip programmatically
await page.evaluate(() => { const B = window.__bench; B.detach('shield'); const s = B.byId().shield; s.g.position.x += 60; B.settleAll(true); });
await page.keyboard.press('3');
const at = id => page.evaluate(id => { const B = window.__bench, it = B.byId()[id]; const m = it.g.children.find(c => c.isMesh); const v = m.getWorldPosition(m.position.clone()); v.y += 0.5; v.project(B.camera); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]; }, id);
let [x,y] = await at('lid'); await page.mouse.move(x,y); await page.mouse.down(); await page.waitForTimeout(4000); await page.mouse.up(); await page.waitForTimeout(300);
console.log('chip', await page.evaluate(() => window.__bench.byId().chip.state));
await page.keyboard.press('4');
[x,y] = await at('lid'); await page.mouse.move(x,y); await page.mouse.down(); await page.waitForTimeout(5000); await page.mouse.up(); await page.waitForTimeout(300);
console.log('lid', await page.evaluate(() => window.__bench.byId().lid.state), 'ring hidden', await page.evaluate(() => document.getElementById('ring').hidden), 'msg', await page.textContent('#msg'));
await browser.close();
