// Portada 1080x1350: el posteo entero es la vitrina de la web, con su neón, su estante y las figuras del inicio.
//   node scripts/portada.js <salida.png>
// Se arma sobre la propia web para usar su tipografía, su logo, sus colores y su recorte de figuras.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
  await p.goto('https://miradageekstore.com/', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const logo = [...document.querySelectorAll('.logo-img-container, img[src*="/logo-"]')].map(e => e.currentSrc).find(Boolean).replace(/-640-0|-480-0|-240-0/, '-640-0');
    const o = document.createElement('div'); o.id = 'pt';
    o.innerHTML = `<style>
      #pt{position:fixed;inset:0;z-index:2147483647;background:linear-gradient(#1d0835,#100319);overflow:hidden;--n:225 60 255;font-family:"Changa One",sans-serif;color:#fff}
      #pt .lz{position:absolute;inset:0;background:radial-gradient(ellipse 85% 75% at 50% 0,rgb(var(--n)/.6),transparent 72%)}
      #pt .cono{position:absolute;inset:0;background:linear-gradient(rgb(var(--n)/.5),rgb(var(--n)/.07) 88%);clip-path:polygon(9% 0,91% 0,103% 100%,-3% 100%)}
      #pt .tubo{position:absolute;top:22px;left:9%;right:9%;height:11px;border-radius:8px;background:#fdf0ff;box-shadow:0 0 12px 2px #fff,0 0 48px 16px rgb(var(--n))}
      #pt .brillo{position:absolute;top:-10%;bottom:-10%;left:4%;width:30%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.13) 30%,rgba(255,255,255,.03) 55%,rgba(255,255,255,.17) 72%,transparent);transform:skewX(-16deg);mix-blend-mode:screen;z-index:4}
      #pt .logo{position:absolute;left:50%;top:78px;width:256px;transform:translateX(-50%);z-index:3}
      #pt h1{all:unset;position:absolute;top:266px;left:0;right:0;text-align:center;font:italic 400 80px/.98 "Changa One",sans-serif;letter-spacing:-.005em;color:#fff;text-shadow:3px 3px 0 #0d0318,7px 7px 0 #0d0318;z-index:3}
      #pt h1 em{font-style:inherit;color:#ff8c1a}
      #pt .fig{position:absolute;left:50%;bottom:58px;width:930px;transform:translateX(-50%);z-index:2;filter:drop-shadow(0 10px 26px rgba(13,3,24,.75))}
      #pt .fig svg{all:unset;display:block;width:100%;height:auto;aspect-ratio:1020/910;overflow:visible}
      #pt .estante{position:absolute;left:0;right:0;bottom:0;height:64px;background:linear-gradient(#a565cf,#4a1a72);z-index:3;box-shadow:0 -10px 40px rgb(var(--n)/.35)}
    </style><i class="lz"></i><i class="cono"></i><i class="tubo"></i><img class="logo" src="${logo}">
    <h1>El <em>ecommerce</em> de una de<br>las tiendas de figuras de<br>acción más famosas<br>de Argentina</h1><div class="fig"></div><i class="estante"></i><i class="brillo"></i>`;
    o.querySelector('.fig').append(document.querySelector('.mg-f-tort').cloneNode(true));
    document.body.append(o);
  });
  await p.waitForTimeout(2500); await p.screenshot({ path: process.argv[2] }); await b.close();
})();
