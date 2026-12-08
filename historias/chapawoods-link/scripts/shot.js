// Captura la portada mobile de chapawoods.com → cap/m_hero.png
const { chromium } = require('playwright');
const fs = require('fs');
const HIDE = '#__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important}';
(async () => {
  fs.mkdirSync('cap', { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const p = await ctx.newPage();
  await p.goto('https://chapawoods.com/', { waitUntil: 'networkidle', timeout: 90000 });
  await p.addStyleTag({ content: HIDE });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: 'cap/m_hero.png' });
  await b.close();
})();
