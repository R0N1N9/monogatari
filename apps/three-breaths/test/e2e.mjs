// Plays the game in Chromium: Help now, then a whole haiku from sitting down to the Scroll.
// Run: npm run test:e2e   (needs Playwright; starts the app's own server)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const port = 18000 + Math.floor(Math.random() * 1000);
const server = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT: String(port), ANTHROPIC_API_KEY: '' } });
await new Promise((ok, fail) => {
  server.stdout.on('data', (d) => String(d).includes('Three Breaths on') && ok());
  server.on('exit', (c) => fail(new Error('server exited ' + c)));
});
const base = `http://localhost:${port}/`;

const browser = await chromium.launch();
const shots = process.env.SHOTS;
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

try {
  await page.goto(base);
  await page.locator('#btn-sit').waitFor();

  // Help now: crisis lines, a way to find one anywhere, and a short grounding
  await page.getByRole('button', { name: 'Help now' }).click();
  const help = page.getByRole('dialog', { name: 'Help now' });
  await help.waitFor();
  assert.equal(await help.locator('a[href="tel:988"]').count(), 1);
  assert.equal(await help.locator('a[href="https://findahelpline.com"]').count(), 1);
  await help.getByText('Ground yourself, one sense at a time').click();
  await help.getByText('Three things you can hear.').waitFor();
  await shot('help');
  await page.keyboard.press('Escape');
  await help.waitFor({ state: 'detached' });

  // A whole haiku: sit, skip the breath, look at two things, pick a feeling
  await page.locator('#btn-sit').click();
  await page.locator('#skip').click();
  for (let line = 0; line < 2; line++) {
    await page.locator('#panel .choices .choice:not(.verse)').first().click();
    await page.locator('#panel .choice.verse').first().click();
  }
  await page.locator('#panel .choices .choice:not(.verse)').first().click();
  await page.locator('#panel .choice.verse').first().click();
  await page.getByRole('button', { name: 'Open your scroll' }).waitFor({ timeout: 20000 });
  await shot('poem');

  // It is saved to the Scroll, and stays there after a reload
  await page.reload();
  await page.locator('#btn-scroll').click();
  await page.getByRole('dialog', { name: 'Your scroll (1)' }).waitFor();
  assert.equal(await page.locator('.entries .entry').count(), 1);
  const verse = await page.locator('.entries .entry .verse').innerText();
  assert.equal(verse.split('\n').length, 3, 'three lines');

  assert.deepEqual(errors, []);
  console.log('e2e ok');
} finally {
  await browser.close();
  server.kill();
}
