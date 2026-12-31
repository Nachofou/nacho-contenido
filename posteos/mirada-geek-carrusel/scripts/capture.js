// Captura de videos (CDP screencast en cámara lenta) y fotos de miradageekstore.com.
// Uso: node scripts/capture.js <escena>  → cap/<escena>/
//   videos: v_vitrina, v_home, v_ficha (desktop) · v_mobile (mobile)
//   fotos:  shots → cap/shots/*.png
const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://miradageekstore.com';
const name = process.argv[2];
const R = 0.25;
// reloj de la página ×R (rAF, timers, Date) + videos HTML a velocidad ×R
const SLOW = `(() => { const R = ${R}; const pn = performance.now.bind(performance); const t0 = pn(); const dn = Date.now; const d0 = dn(); performance.now = () => t0 + (pn() - t0) * R; Date.now = () => d0 + (dn() - d0) * R; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(ts => cb(t0 + (ts - t0) * R)); const st = window.setTimeout.bind(window); window.setTimeout = (f, d, ...a) => st(f, (d || 0) / R, ...a); const si = window.setInterval.bind(window); window.setInterval = (f, d, ...a) => si(f, (d || 0) / R, ...a); si(() => document.querySelectorAll('video').forEach(v => { if (v.playbackRate !== R) { v.defaultPlaybackRate = R; v.playbackRate = R; } }), 30); })()`;
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const HIDE = 'html{scroll-behavior:auto!important} #__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important} *{-webkit-tap-highlight-color:transparent!important}';
const DESK = { viewport: { width: 1280, height: 960 } };
const MOB = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: MOBILE_UA };

const W8 = (p, ms) => p.waitForTimeout(ms / R);
async function smoothScroll(p, to, ms, ease = 'inout') {
  await p.evaluate(async ({ to, ms, ease }) => {
    const from = window.scrollY, start = performance.now();
    const e = t => ease === 'linear' ? t : (t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2);
    await new Promise(r => { const f = () => { const t = Math.min(1, (performance.now() - start) / ms); window.scrollTo(0, from + (to - from) * e(t)); if (t < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  }, { to, ms, ease });
}
// posición (y absoluta) del primer elemento hoja visible cuyo texto empieza con re
const textY = (p, re) => p.evaluate(src => { const re = new RegExp(src, 'i'); let best = null, bl = 1e9; for (const e of document.querySelectorAll('body *')) { const t = e.textContent.replace(/\s+/g, ' ').trim(); if (!re.test(t) || t.length >= bl) continue; const r = e.getBoundingClientRect(); if (r.height <= 0 || getComputedStyle(e).visibility === 'hidden') continue; best = r.y + scrollY; bl = t.length; } return best; }, re.source);
const textBox = (p, re) => p.evaluate(src => { const re = new RegExp(src); const es = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && re.test(e.textContent.trim())).map(e => e.getBoundingClientRect()).filter(r => r.height > 0 && r.y >= 0 && r.y < innerHeight); const r = es[es.length - 1]; return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, re.source);
// marca el instante desde el que sirve la toma (compose.py arranca ahí)
const mark = () => { global.START = Date.now() / 1000; };
async function glide(p, a, b, ms) {
  const n = Math.round(ms / 16);
  for (let i = 1; i <= n; i++) { const t = i / n, s = t * t * (3 - 2 * t), x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s; await p.mouse.move(x, y); global.MLOG.push([Date.now() / 1000, x, y]); await W8(p, 14); }
}
async function tap(p, xy) { global.TAPS.push([Date.now() / 1000, xy[0], xy[1]]); await p.touchscreen.tap(xy[0], xy[1]); }
const must = (v, what) => { if (v == null) throw new Error('no encontré ' + what); return v; };
const settle = async p => { const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(140); } await p.evaluate(() => scrollTo(0, 0)); };

// cierra el aviso de cookies
const cookies = async p => { await p.getByText('Entendido', { exact: true }).click({ timeout: 8000 }).catch(() => {}); };
const open = async (p, path = '/') => { await p.goto(SITE + path, { waitUntil: 'load' }); await cookies(p); };
// anota color y encendido del neón de la vitrina en cada cuadro, para que el fondo del slide lo acompañe
async function neonLog(p) {
  global.NEON0 = [Date.now() / 1000, await p.evaluate(() => { window.__neon = []; const c = document.querySelector('.mg-case'); let last = '';
    const f = () => { const o = +getComputedStyle(c, '::before').opacity, n = getComputedStyle(c).getPropertyValue('--n').trim(), k = o.toFixed(2) + n; if (k !== last) { __neon.push([performance.now(), o, n]); last = k; } requestAnimationFrame(f); }; f(); return performance.now(); })];
}
const neonSave = async p => { global.NEON = await p.evaluate(() => __neon); };
const thumb = (p, i) => p.evaluate(i => { const r = document.querySelectorAll('.mg-th button')[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, i);
const caseY = p => p.evaluate(() => document.querySelector('.mg-case').getBoundingClientRect().y + scrollY);
const click = async (p, xy) => { global.TAPS.push([Date.now() / 1000, ...xy]); await p.mouse.click(...xy); };

const videos = {
  // La vitrina: llega apagada, se enciende y va cambiando de figura y de luz
  async v_vitrina(p) {
    await open(p);
    const y = await caseY(p);
    await p.evaluate(y => scrollTo(0, y), y - 1300); await p.waitForTimeout(3500);
    await neonLog(p); await W8(p, 300); mark();
    await W8(p, 250);
    await smoothScroll(p, y - 262, 1500); await W8(p, 2300);
    let at = [1240, 900];
    for (const i of [1, 2, 3, 4]) { const t = await thumb(p, i); await glide(p, at, t, i === 1 ? 800 : 380); await click(p, t); at = t; await W8(p, i === 4 ? 2600 : 2000); }
    await neonSave(p);
  },
  // Inicio: figuras del hero → universos → recién llegados
  async v_home(p) {
    await open(p);
    await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(3500); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1500);
    const tab = t => p.evaluate(t => { const r = [...document.querySelectorAll('.mg-hn button')].find(e => e.textContent.trim() === t).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, t);
    let at = await tab('Tortugas Ninja'); await click(p, at); await W8(p, 1200); global.TAPS = []; mark(); await W8(p, 1300);
    for (const t of ['Art the Clown', 'Shredder', 'Dragon Ball Z']) { const b = await tab(t); await glide(p, at, b, 420); await click(p, b); at = b; await W8(p, 1350); }
    await smoothScroll(p, must(await textY(p, /^Elegí tu universo/), 'universo') - 190, 1900); await W8(p, 300);
    const card = t => p.evaluate(t => { const l = [...document.querySelectorAll('.mg-lb')].find(e => e.textContent.trim() === t).getBoundingClientRect(); return [l.x + l.width / 2, l.y - 90]; }, t);
    for (const t of ['Terror', 'TMNT', 'Marvel']) { const c = await card(t); await glide(p, at, c, 420); at = c; await W8(p, 380); }
    await smoothScroll(p, must(await textY(p, /^Recién llegados/), 'llegados') - 660, 2600); await W8(p, 1300);
  },
  // Ficha del producto: cambia de foto, pasa por el botón de compra y baja a los similares
  async v_ficha(p) {
    await open(p, '/productos/tmnt-7-scale-figures-tmnt-x-fortnite-shredder-1gn2n/');
    await p.waitForTimeout(3000); await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(2500); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1200); mark(); await W8(p, 1200);
    let at = [820, 930];
    for (const xy of [[66, 380], [66, 480], [66, 580]]) { await glide(p, at, xy, at[0] > 100 ? 800 : 300); await click(p, xy); at = xy; await W8(p, 1250); }
    const bt = await p.locator('.js-addtocart').first().boundingBox(); const c = [bt.x + bt.width / 2, bt.y + bt.height / 2];
    await glide(p, at, c, 850); await W8(p, 900);
    await smoothScroll(p, must(await textY(p, /^Productos similares/), 'similares') - 230, 1700); await W8(p, 1500);
  },
  // Mobile: hero → universos → vitrina que se enciende
  async v_mobile(p) {
    await open(p);
    await p.evaluate(() => scrollTo(0, 1400)); await p.waitForTimeout(3500); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1500);
    const tab = i => p.evaluate(i => { const r = document.querySelectorAll('.mg-hn button')[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, i);
    await tap(p, await tab(0)); await W8(p, 1200); global.TAPS = []; mark(); await W8(p, 1300);
    for (const i of [1, 2]) { await tap(p, await tab(i)); await W8(p, 1600); }
    const u = must(await textY(p, /^Elegí tu universo/), 'universo');
    await smoothScroll(p, u - 150, 1700); await W8(p, 500);
await smoothScroll(p, await caseY(p) - 205, 5200); await W8(p, 3200);
  },
};

async function shots(b) {
  const dir = 'cap/shots'; fs.mkdirSync(dir, { recursive: true });
  const serie = async (opts, path, lista) => {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    await open(p, path); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(1500); await settle(p); await p.waitForTimeout(1500);
    for (const [re, off, file, fig] of lista) {
      const y = re ? must(await textY(p, re), file) - off : 0;
      await p.evaluate(y => scrollTo(0, y), Math.max(0, Math.round(y))); await p.waitForTimeout(1800);
      if (fig) { await p.evaluate(i => document.querySelectorAll('.mg-th button')[i].click(), fig); await p.waitForTimeout(3200); }
      await p.screenshot({ path: `${dir}/${file}.png` }); console.log('shot', file, Math.round(y));
    }
    await ctx.close();
  };
  await Promise.all([
    serie({ ...DESK, deviceScaleFactor: 2 }, '/', [[/^Vení a verlas/, 420, 'd_showroom']]),
    serie({ ...DESK, deviceScaleFactor: 2 }, '/preventas-zi9eb/', [[null, 0, 'd_preventas']]),
    serie(MOB, '/', [[/^Figuras destacadas/, 184, 'm_vitrina', 4], [/^¿No está la figura/, 440, 'm_sebusca']]),
  ]);
}

(async () => {
  const mobile = name === 'v_mobile';
  const b = await chromium.launch({ args: mobile ? ['--force-device-scale-factor=2'] : [] });
  if (name === 'shots') { await shots(b); await b.close(); return; }
  const ctx = await b.newContext(mobile ? MOB : DESK);
  await ctx.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, HIDE);
  await ctx.addInitScript(SLOW);
  const p = await ctx.newPage();
  const dir = `cap/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Animation.enable');
  const setRate = () => cdp.send('Animation.setPlaybackRate', { playbackRate: R }).catch(() => {});
  await setRate(); p.on('framenavigated', setRate); p.on('domcontentloaded', setRate);
  let n = 0; const ts = []; global.MLOG = []; global.TAPS = [];
  cdp.on('Page.screencastFrame', f => {
    fs.writeFileSync(`${dir}/${String(n).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    ts.push(f.metadata.timestamp); n++;
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: 2160, maxHeight: 3840, everyNthFrame: 1 });
  try { await videos[name](p); } catch (e) { console.log('ERR', e.message); }
  await cdp.send('Page.stopScreencast').catch(() => {});
  fs.writeFileSync(`${dir}/meta.json`, JSON.stringify({ R, ts, mouse: global.MLOG, taps: global.TAPS, start: global.START || ts[0], neon: global.NEON, neon0: global.NEON0 }));
  console.log(name, 'frames', n, 'page dur', ((ts[ts.length - 1] - ts[0]) * R).toFixed(1), 'fps', (n / ((ts[ts.length - 1] - ts[0]) * R)).toFixed(1));
  await b.close();
})();
