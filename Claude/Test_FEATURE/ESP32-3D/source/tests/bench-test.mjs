import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const W = +(process.argv[2] || 1280), H = +(process.argv[3] || 760);
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('file://' + process.cwd() + '/out/workbench-dark.html');
await page.waitForTimeout(1500);
await page.screenshot({ path: 'out/b0.png' });
if (W < 700) { console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors'); await browser.close(); process.exit(0); }

// Screen position of the top centre of a part
const at = id => page.evaluate(id => {
  const B = window.__bench, it = B.byId()[id];
  it.g.updateMatrixWorld(true);
  const THREEbox = it.g.children.find(c => c.isMesh && c.userData.sub === 'antenna') || it.g.children.find(c => c.isMesh);
  const p = THREEbox.getWorldPosition(THREEbox.position.clone());
  const v = p.clone(); v.y += 0.6;
  v.project(B.camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
}, id);
async function hold(id, tool, ms) {
  await page.keyboard.press({ hand: '1', iron: '2', air: '3', acid: '4' }[tool]);
  const [x, y] = await at(id);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(200);
}
async function dragTo(id, dx, dy) {
  await page.keyboard.press('1');
  const [x, y] = await at(id);
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(x + dx * i / 12, y + dy * i / 12); await page.waitForTimeout(20); }
  await page.mouse.up(); await page.waitForTimeout(400);
}
// Wrong tool first, mid-heat screenshot, then real removals
await page.keyboard.press('2');
let [x, y] = await at('module');
await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up();
await page.waitForTimeout(150);
await page.screenshot({ path: 'out/b1-wrongtool.png' });
await page.keyboard.press('3');
[x, y] = await at('usb');
await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(900);
await page.screenshot({ path: 'out/b2-heating.png' });
await page.waitForTimeout(1200); await page.mouse.up();
await hold('shield', 'air', 2200);
await dragTo('shield', 120, -90);
await hold('module', 'air', 2200);
await dragTo('module', 260, 40);
await hold('hdrA', 'iron', 1500);
await dragTo('hdrA', -150, 200);
await hold('lid', 'air', 2200);
await dragTo('chip', -60, -60);
await hold('lid', 'acid', 2800);
await dragTo('usb', -220, 120);
await page.screenshot({ path: 'out/b3-after.png' });
const state = await page.evaluate(() => Object.values(window.__bench.byId()).map(i => i.id + ':' + i.state + ':' + i.g.position.y.toFixed(1)).join(' '));
console.log(state);
console.log(await page.textContent('#count'));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
