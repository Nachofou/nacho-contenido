const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [,, mode, arg] = process.argv;
const DUR = [5.5, 7, 6, 6.5, 6, 7, 7];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, '../story.html'));
  await p.evaluate(() => window.ready);
  if (mode === 'stills') {
    fs.mkdirSync('../out/stills', { recursive: true });
    for (let f = 1; f <= 7; f++) { const t = arg ? +arg : DUR[f - 1] - 0.05; await p.evaluate(([f, t]) => window.render(f, t), [f, t]); await p.screenshot({ path: `../out/stills/f${f}_${t.toFixed(1)}.png` }); }
  } else {
    const fsel = arg ? arg.split(',').map(Number) : [1, 2, 3, 4, 5, 6, 7];
    for (const f of fsel) {
      const dir = `../frames/f${f}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      const n = Math.round(DUR[f - 1] * 30);
      for (let i = 0; i < n; i++) { await p.evaluate(([f, t]) => window.render(f, t), [f, i / 30]); await p.screenshot({ path: `${dir}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 }); }
      console.log('frame', f, n);
    }
  }
  await b.close();
})();
