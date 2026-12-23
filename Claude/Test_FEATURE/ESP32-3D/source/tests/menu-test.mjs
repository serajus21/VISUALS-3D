import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const errors = [];
// Desktop: right-click
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + process.cwd() + '/out/workbench-dark.html'); await page.waitForTimeout(1500);
  const [x, y] = await page.evaluate(() => { const B = window.__bench, it = B.byId().board; const m = it.g.children.find(c => c.isMesh); const v = m.getWorldPosition(m.position.clone()); v.project(B.camera); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]; });
  await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(400);
  console.log('right-click menu open:', !(await page.evaluate(() => document.getElementById('menu').hidden)), '|', await page.textContent('#menu .mhead'));
  await page.screenshot({ path: 'out/m1-rightclick.png' });
  await page.click('#menu [data-mtool="air"]'); await page.waitForTimeout(200);
  console.log('after choosing Hot air: menu hidden', await page.evaluate(() => document.getElementById('menu').hidden), '| pressed:', await page.getAttribute('[data-tool="air"]', 'aria-pressed'));
  await page.mouse.click(200, 600, { button: 'right' }); await page.waitForTimeout(300);
  await page.mouse.click(1000, 300); await page.waitForTimeout(200);
  console.log('outside click closes it:', await page.evaluate(() => document.getElementById('menu').hidden));
  // right-drag still pans (menu must not open)
  await page.mouse.move(600, 400); await page.mouse.down({ button: 'right' }); await page.mouse.move(700, 450, { steps: 6 }); await page.mouse.up({ button: 'right' }); await page.waitForTimeout(300);
  console.log('right-drag opened menu?', !(await page.evaluate(() => document.getElementById('menu').hidden)));
  await page.close();
}
// Tablet: long-press via real touch events
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + process.cwd() + '/out/workbench-dark.html'); await page.waitForTimeout(1500);
  console.log('tablet start quality:', JSON.stringify(await page.evaluate(() => window.__bench.quality())));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 300, 600); await page.waitForTimeout(800); await touch('touchEnd');
  await page.waitForTimeout(300);
  console.log('long-press on empty mat opens menu:', !(await page.evaluate(() => document.getElementById('menu').hidden)));
  await page.screenshot({ path: 'out/m2-longpress.png' });
  await touch('touchStart', 1200, 100); await touch('touchEnd'); await page.waitForTimeout(200);
  // short tap must not open it
  await touch('touchStart', 300, 600); await page.waitForTimeout(120); await touch('touchEnd'); await page.waitForTimeout(700);
  console.log('short tap opens menu?', !(await page.evaluate(() => document.getElementById('menu').hidden)));
  await ctx.close();
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
