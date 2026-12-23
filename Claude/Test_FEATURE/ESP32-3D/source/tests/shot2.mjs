import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('file://' + process.cwd() + '/out/index.html');
await page.waitForTimeout(1500);
await page.click('#auto');
for (const [i, v] of [[0, 0], [1, 1 / 3], [2, 2 / 3], [3, 1]]) {
  await page.evaluate(v => window.__explode(v), v);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `out/stage${i}.png` });
}
await page.click('#chipview');
await page.waitForTimeout(1500);
await page.screenshot({ path: 'out/chip.png' });
await page.setViewportSize({ width: 390, height: 800 });
await page.click('#reset');
await page.waitForTimeout(800);
await page.screenshot({ path: 'out/phone.png' });
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
