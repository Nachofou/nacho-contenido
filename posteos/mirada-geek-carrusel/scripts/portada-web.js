// Portada con la web real a sangre, 4:5.
//   node scripts/portada-web.js <vitrina|inicio> <ancho_viewport> <figura 0-4> <salida.png>
const { chromium } = require('playwright');
(async () => {
  const [modo, w, fig, out] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
  const b = await chromium.launch(); const h = Math.round(w * 1.25);
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2160 / w });
  await p.goto('https://miradageekstore.com/', { waitUntil: 'load' }); await p.waitForTimeout(2000);
  await p.getByText('Entendido', { exact: true }).click({ timeout: 2500 }).catch(() => {});
  // más margen a los costados: la grilla de Instagram (3:4) recorta 34 px de cada lado. Y sin el botón flotante.
  await p.addStyleTag({ content: '.mg-in{width:calc(100% - 96px)!important} .btn-whatsapp,[class*=whatsapp-float],a[href*="wa.me"][class*=btn-whats],.js-btn-fixed-bottom{display:none!important}' });
  if (modo === 'vitrina') {
    const y = await p.evaluate(() => { const c = document.querySelector('.mg-case').getBoundingClientRect(); return c.y + scrollY; });
    const off = +(process.argv[6] || 250);
    await p.evaluate(y => scrollTo(0, y), y - off - 300); await p.waitForTimeout(500); await p.evaluate(y => scrollTo(0, y), y - off); await p.waitForTimeout(1500);
    await p.evaluate(i => document.querySelectorAll('.mg-th button')[i].click(), fig);
  } else await p.evaluate(i => document.querySelectorAll('.mg-hn button')[i].click(), fig);
  await p.waitForTimeout(3300); await p.screenshot({ path: out }); await b.close();
})();
