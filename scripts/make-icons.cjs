// Renders the PWA icons with the game's own sprite engine.
// Usage: start `npm run dev`, then `node scripts/make-icons.cjs [url]`
// (requires the `playwright` package and a Chromium install).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const url = process.argv[2] || 'http://localhost:5173/icon.html';
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.icons);
  const icons = await page.evaluate(() => window.icons);
  const out = path.join(__dirname, '..', 'public', 'icons');
  fs.mkdirSync(out, { recursive: true });
  for (const [name, data] of Object.entries(icons)) {
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    console.log('wrote', name);
  }
  await browser.close();
})();
