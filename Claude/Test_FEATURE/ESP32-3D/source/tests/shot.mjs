// Usage: node shot.mjs <mode>   mode = view | record
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const mode = process.argv[2] || 'view';
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const url = 'file://' + process.cwd() + '/out/index.html';
if (mode === 'view') {
  await page.goto(url);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'out/view.png' });
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'out/phone.png' });
} else {
  await page.goto(url + '?record');
  await page.waitForFunction(() => window.ready);
  const n = +(process.argv[3] || 240), only = process.argv[4];
  const fs = await import('fs'); fs.mkdirSync('frames', { recursive: true });
  for (let f = 0; f < n; f++) {
    if (only && f % +only) continue;
    await page.evaluate(([f, n]) => window.setFrame(f, n), [f, n]);
    await page.screenshot({ path: `frames/f${String(f).padStart(4, '0')}.png` });
  }
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close();
