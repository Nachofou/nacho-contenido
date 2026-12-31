// Pantalla de celular (402x818 px CSS) con "Elegí tu universo" y las últimas cuatro tarjetas (Star Wars, Transformers, Cine y TV, Nintendo).
//   node scripts/pantalla-universos.js <salida.png>
// En la web esas tarjetas van al final de la grilla: acá se ocultan las primeras ocho para que entren junto al título.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 402, height: 818 }, deviceScaleFactor: 4, isMobile: true, hasTouch: true }); const p = await c.newPage();
  await p.goto('https://miradageekstore.com/', { waitUntil: 'load' }); await p.waitForTimeout(2500); await p.getByText('Entendido', { exact: true }).click({ timeout: 2500 }).catch(() => {});
  await p.addStyleTag({ content: '[class*=whatsapp],a[href*="wa.me"][class*=btn-whats]{display:none!important}' });
  await p.evaluate(() => scrollTo(0, 1400)); await p.waitForTimeout(2500);
  const n = await p.evaluate(() => { const L = [...document.querySelector('.mg-rack').children]; L.slice(0, -4).forEach(e => e.style.display = 'none'); return L.map(e => e.textContent.trim().slice(-14)); }); console.log(n.join(' | '));
  const y = await p.evaluate(() => [...document.querySelectorAll('h2')].find(e => /^Elegí tu universo/.test(e.textContent.trim())).getBoundingClientRect().y + scrollY);
  await p.evaluate(y => scrollTo(0, y), y - 138); await p.waitForTimeout(2500);
  await p.screenshot({ path: process.argv[2] }); await b.close();
})();
