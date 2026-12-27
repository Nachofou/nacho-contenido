// Portada del carrusel: el inicio del sitio a sangre, 1080x1350.
//   node scripts/portada.js <ancho_viewport> <salida.png>   (el alto sale de la proporción 4:5)
const { chromium } = require('playwright');
const HIDE = '#__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important}';
(async () => {
  const w = +process.argv[2], h = Math.round(w * 1.25);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await p.goto('https://seasgolf.com/', { waitUntil: 'load' });
  await p.addStyleTag({ content: HIDE });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: process.argv[3] });
  await b.close();
})();
