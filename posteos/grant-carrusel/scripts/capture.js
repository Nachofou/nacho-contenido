// Captura de videos (CDP screencast en cámara lenta) y fotos de grantlegal.framer.website.
// Uso: node scripts/capture.js <escena>  → cap/<escena>/
//   videos: v_intro (desktop), v_soluciones (desktop), v_mobile (mobile)
//   fotos:  shots → cap/shots/*.png
const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://grantlegal.framer.website';
const name = process.argv[2];
const R = 0.25;
// reloj de la página ×R (rAF, timers, Date) + videos HTML a velocidad ×R
const SLOW = `(() => { const R = ${R}; const pn = performance.now.bind(performance); const t0 = pn(); const dn = Date.now; const d0 = dn(); performance.now = () => t0 + (pn() - t0) * R; Date.now = () => d0 + (dn() - d0) * R; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(ts => cb(t0 + (ts - t0) * R)); const st = window.setTimeout.bind(window); window.setTimeout = (f, d, ...a) => st(f, (d || 0) / R, ...a); const si = window.setInterval.bind(window); window.setInterval = (f, d, ...a) => si(f, (d || 0) / R, ...a); si(() => document.querySelectorAll('video').forEach(v => { if (v.playbackRate !== R) { v.defaultPlaybackRate = R; v.playbackRate = R; } }), 30); })()`;
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const HIDE = '#__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important} *{-webkit-tap-highlight-color:transparent!important}';
const DESK = { viewport: { width: 1440, height: 810 } };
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
// botón de menú: el svg chico de la barra flotante de abajo
const menuBtn = p => p.evaluate(() => { const c = [...document.querySelectorAll('svg')].map(s => s.getBoundingClientRect()).filter(r => r.width > 10 && r.width < 22 && r.y > innerHeight - 120 && r.x < innerWidth / 2).sort((a, b) => b.y - a.y); const r = c[0]; return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
async function tap(p, xy) { global.TAPS.push([Date.now() / 1000, xy[0], xy[1]]); await p.touchscreen.tap(xy[0], xy[1]); }
const must = (v, what) => { if (v == null) throw new Error('no encontré ' + what); return v; };
const settle = async p => { const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(140); } await p.evaluate(() => scrollTo(0, 0)); };

const videos = {
  // Loader de entrada → hero con video → logos → "¿La asesoría legal te pareció…?" → Nosotros → nuevo tipo de servicio
  async v_intro(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(-10, -10);
    await W8(p, 5200);
    const q = must(await textY(p, /^¿La asesoría legal/), 'pregunta');
    await smoothScroll(p, q - 330, 2400);
    await W8(p, 2600);
    const nos = must(await textY(p, /^El mundo legal nunca/), 'nosotros');
    await smoothScroll(p, nos - 260, 2600);
    await W8(p, 1400);
    const nt = must(await textY(p, /^Un nuevo tipo/), 'nuevo tipo');
    await smoothScroll(p, nt - 140, 2400);
    await W8(p, 1600);
  },
  // Áreas de práctica → tarjetas de soluciones que se apilan
  async v_soluciones(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(-10, -10);
    await W8(p, 5000);
    await settle(p);
    const ar = must(await textY(p, /^El trabajo legal que mantiene/), 'areas');
    await p.evaluate(y => scrollTo(0, y), ar - 150);
    await W8(p, 1600);
    const sol = must(await textY(p, /^No estamos seguros/), 'soluciones');
    const fin = must(await textY(p, /^Cómo nos volvemos/), 'como trabajamos');
    await smoothScroll(p, sol - 330, 2600);
    await W8(p, 500);
    await smoothScroll(p, fin - 700, 7600, 'inout');
    await W8(p, 1200);
  },
  // Mobile: solo el menú — hero quieto, abre el menú, lo deja a la vista y lo cierra
  async v_menu(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await W8(p, 7000);
    const mb = must(await menuBtn(p), 'menú');
    await tap(p, mb); await W8(p, 4200);
    await tap(p, mb); await W8(p, 1800);
  },
  // Mobile: loader → hero → scroll corto → abre menú → cierra → pasa a EN
  async v_mobile(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await W8(p, 5200);
    const q = must(await textY(p, /^¿La asesoría legal/), 'pregunta');
    await smoothScroll(p, q - 260, 2600);
    await W8(p, 1800);
    await smoothScroll(p, 0, 1800);
    await W8(p, 700);
    const mb = must(await menuBtn(p), 'menú');
    await tap(p, mb); await W8(p, 2600);
    await tap(p, mb); await W8(p, 1000);
    const en = must(await textBox(p, /^EN$/), 'EN');
    await tap(p, en); await W8(p, 9000);
  },
};

async function shots(b) {
  const dir = 'cap/shots'; fs.mkdirSync(dir, { recursive: true });
  const go = async (ctx, path = '/') => { const p = await ctx.newPage(); await p.goto(SITE + path, { waitUntil: 'networkidle', timeout: 90000 }); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(5000); await settle(p); await p.waitForTimeout(1500); return p; };
  const shot = async (p, y, file) => { await p.evaluate(y => scrollTo(0, y), Math.max(0, Math.round(y))); await p.waitForTimeout(2200); await p.screenshot({ path: `${dir}/${file}.png` }); console.log('shot', file, Math.round(y)); };
  let ctx = await b.newContext({ ...DESK, deviceScaleFactor: 2 });
  let p = await go(ctx);
  await shot(p, must(await textY(p, /^Lo que dicen nuestros/), 'testimonio') - 70, 'd_testimonio');
  await shot(p, must(await textY(p, /^Cómo nos volvemos/), 'como') - 90, 'd_como');
  await ctx.close();
  ctx = await b.newContext(MOB);
  p = await go(ctx);
  await shot(p, must(await textY(p, /^El trabajo legal que mantiene/), 'areas m') - 70, 'm_areas');
  await shot(p, must(await textY(p, /^Buenas preguntas/), 'faq') - 60, 'm_faq');
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  await shot(p, H - 844, 'm_footer');
  await ctx.close();
}

(async () => {
  const mobile = name === 'v_mobile' || name === 'v_menu';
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
  fs.writeFileSync(`${dir}/meta.json`, JSON.stringify({ R, ts, mouse: global.MLOG, taps: global.TAPS }));
  console.log(name, 'frames', n, 'page dur', ((ts[ts.length - 1] - ts[0]) * R).toFixed(1), 'fps', (n / ((ts[ts.length - 1] - ts[0]) * R)).toFixed(1));
  await b.close();
})();
