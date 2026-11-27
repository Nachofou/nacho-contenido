const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [,, lang, outDir, times] = process.argv;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, '../reel3b.html') + '?lang=' + lang);
  await p.evaluate(() => window.ready);
  fs.mkdirSync(outDir, { recursive: true });
  let list;
  let names = null;
  if (times && times.startsWith('range:')) { const [a, b2] = times.slice(6).split('-').map(Number); list = []; names = []; for (let i = a; i <= b2; i++) { list.push(i / 30); names.push(String(i).padStart(5, '0') + '.jpg') } }
  else if (times) list = times.split(',').map(Number);
  else { list = []; for (let i = 0; i < Math.round(29.4 * 30); i++) list.push(i / 30); }
  const t0 = Date.now();
  for (let i = 0; i < list.length; i++) {
    await p.evaluate(t => window.render(t), list[i]);
    const name = names ? names[i] : times ? `t${list[i].toFixed(2)}.jpg` : `${String(i).padStart(5, '0')}.jpg`;
    await p.screenshot({ path: path.join(outDir, name), type: 'jpeg', quality: 94 });
    if (!times && i % 100 === 0) console.log(i, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  await b.close();
})();
