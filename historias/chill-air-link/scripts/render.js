// Uso (desde scripts/): node render.js video  |  node render.js stills 0.5,3,9
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [,, mode, arg] = process.argv;
const DUR = 10;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, '../story.html'));
  await p.evaluate(() => window.ready);
  const out = path.resolve(__dirname, mode === 'stills' ? '../out/stills' : '../frames');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const list = mode === 'stills' ? (arg || '0.4,1.5,5,9.9').split(',').map(Number) : [...Array(DUR * 30).keys()].map(i => i / 30);
  for (let i = 0; i < list.length; i++) {
    await p.evaluate(t => window.render(t), list[i]);
    const name = mode === 'stills' ? `t${list[i].toFixed(2)}.jpg` : `${String(i).padStart(4, '0')}.jpg`;
    await p.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 94 });
  }
  await b.close();
})();
