// Suma la firma sobre la mesa de la portada 3D: nombre a la izquierda, "Web Design" a la derecha.
//   node scripts/portada-firma.js <render.png> <salida.png>
// Margen de 70 px: la grilla de Instagram recorta 34 px de cada lado.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const img = 'data:image/png;base64,' + fs.readFileSync(process.argv[2]).toString('base64');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500&display=block" rel="stylesheet"><style>
    body{margin:0;width:1080px;height:1350px;background:url(${img}) 0 0/1080px 1350px;position:relative}
    p{position:absolute;margin:0;bottom:42px;font:500 30px/1 "Inter";letter-spacing:-.01em;color:#fff;white-space:nowrap}</style>
    <p style="left:70px">Ignacio Foussats</p><p style="right:70px">Web Design</p>`, { waitUntil: 'networkidle' });
  console.log('fuente', await p.evaluate(async () => { await document.fonts.load('500 30px "Inter"'); return document.fonts.check('500 30px "Inter"') && [...document.fonts].some(f => f.status === 'loaded'); }));
  await p.screenshot({ path: process.argv[3] }); await b.close();
})();
