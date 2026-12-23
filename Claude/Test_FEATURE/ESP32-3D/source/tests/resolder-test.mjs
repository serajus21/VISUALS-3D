import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('file://' + process.cwd() + '/out/workbench-dark.html');
await page.waitForTimeout(1500);
const proj = (expr) => page.evaluate(expr);
const centreOf = id => proj(`(() => { const B = window.__bench, it = B.byId()['${id}']; it.g.updateMatrixWorld(true);
  const m = it.g.children.find(c => c.isMesh && c.userData.sub === 'antenna') || it.g.children.find(c => c.isMesh);
  const v = m.getWorldPosition(m.position.clone()); v.y += 0.5; v.project(B.camera); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]; })()`);
const state = id => proj(`window.__bench.byId()['${id}'].state`);
async function hold(id, key, ms) { await page.keyboard.press(key); const [x,y] = await centreOf(id); await page.mouse.move(x,y); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); await page.waitForTimeout(300); }
async function drag(x, y, x2, y2) { await page.keyboard.press('1'); await page.mouse.move(x,y); await page.mouse.down(); for (let i=1;i<=14;i++){ await page.mouse.move(x+(x2-x)*i/14, y+(y2-y)*i/14); await page.waitForTimeout(30);} await page.waitForTimeout(400); }
// 1. remove the USB port with hot air
await hold('usb', '3', 2400);
console.log('usb after heat:', await state('usb'));
// 2. carry it 200 px away and drop
let [x, y] = await centreOf('usb');
await drag(x, y, x - 120, y + 160); await page.mouse.up(); await page.waitForTimeout(400);
console.log('usb after moving away:', await state('usb'));
// 3. carry it back to where it came from (home position projected to screen), screenshot the outline before dropping
[x, y] = await centreOf('usb');
const [hx, hy] = await proj(`(() => { const B = window.__bench, it = B.byId().usb, p = B.byId().board; p.g.updateMatrixWorld(true);
  const v = p.g.localToWorld(it.home.pos.clone()); it.g.updateMatrixWorld(true); v.y = new (it.g.position.constructor)().setFromMatrixPosition(it.g.matrixWorld).y + 1.3; v.project(B.camera); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]; })()`);
await drag(x, y, hx, hy);
await page.screenshot({ path: 'out/r1-outline.png' });
console.log('debug', await proj(`(() => { const B = window.__bench, it = B.byId().usb, p = B.byId().board; p.g.updateMatrixWorld(true); it.g.updateMatrixWorld(true);
  const home = p.g.localToWorld(it.home.pos.clone()); const pos = it.g.getWorldPosition(it.g.position.clone());
  return JSON.stringify({home: home.toArray().map(v=>v.toFixed(1)), now: pos.toArray().map(v=>v.toFixed(1)), parentOf: it.g.parent === p.g}); })()`));
await page.mouse.up(); await page.waitForTimeout(400);
console.log('usb after dropping on its outline:', await state('usb'), '|', await page.textContent('#count'));
// 4. wrong tool, then the right one
await hold('usb', '2', 600);
console.log('message with iron:', await page.textContent('#msg'));
await hold('usb', '3', 2600);
console.log('usb after hot air:', await state('usb'), '|', await page.textContent('#msg'), '|', await page.textContent('#count'));
await page.screenshot({ path: 'out/r2-done.png' });
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
