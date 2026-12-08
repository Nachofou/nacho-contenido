// node scripts/render.js → out/historia.jpg (1080x1920)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  fs.mkdirSync('out', { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + path.resolve('story.html'));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'out/historia.jpg', type: 'jpeg', quality: 95 });
  await b.close();
})();
