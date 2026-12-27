// Captura de videos (CDP screencast en cámara lenta) y fotos de seasgolf.com.
// Uso: node scripts/capture.js <escena>  → cap/<escena>/
//   videos: v_home, v_viaje (desktop) · v_mobile, v_menu (mobile)
//   fotos:  shots → cap/shots/*.png
const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://seasgolf.com';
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
// marca el instante desde el que sirve la toma (compose.py arranca ahí)
const mark = () => { global.START = Date.now() / 1000; };
async function glide(p, a, b, ms) {
  const n = Math.round(ms / 16);
  for (let i = 1; i <= n; i++) { const t = i / n, s = t * t * (3 - 2 * t), x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s; await p.mouse.move(x, y); global.MLOG.push([Date.now() / 1000, x, y]); await W8(p, 14); }
}
async function tap(p, xy) { global.TAPS.push([Date.now() / 1000, xy[0], xy[1]]); await p.touchscreen.tap(xy[0], xy[1]); }
const must = (v, what) => { if (v == null) throw new Error('no encontré ' + what); return v; };
const settle = async p => { const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(140); } await p.evaluate(() => scrollTo(0, 0)); };

const videos = {
  // Hero → próximas salidas → filtro por país → tarjeta
  async v_home(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.waitForSelector('video, h1, h2', { state: 'attached' }); mark();
    await W8(p, 4200);
    const pr = must(await textY(p, /^Próximas salidas/), 'salidas');
    await smoothScroll(p, pr - 120, 2200);
    await W8(p, 700);
    const sel = await p.evaluate(() => { const r = document.querySelector('select').getBoundingClientRect(); return [r.x + r.width * .6, r.y + r.height / 2]; });
    await glide(p, [820, 806], sel, 900);
    await W8(p, 250); global.TAPS.push([Date.now() / 1000, ...sel]);
    await p.locator('select').first().selectOption({ label: 'Argentina' });
    await W8(p, 900);
    await smoothScroll(p, pr + 150, 1300);
    await glide(p, sel, [250, 470], 700); await W8(p, 350);
    await glide(p, [250, 470], [690, 470], 700); await W8(p, 350);
    await glide(p, [690, 470], [1130, 470], 700); await W8(p, 900);
  },
  // Destinos → quiénes somos → ¿listo para tu próxima salida? → tres pasos
  async v_viaje(p) {
    await p.goto(SITE + '/', { waitUntil: 'load' });
    await p.mouse.move(-10, -10);
    await settle(p);
    const de = must(await textY(p, /^Elegí dónde jugar/), 'destinos');
    await p.evaluate(y => scrollTo(0, y), de - 170); await W8(p, 900); mark();
    await W8(p, 1900);
    await smoothScroll(p, must(await textY(p, /^El golf nos une/), 'quienes') - 170, 1900); await W8(p, 1100);
    await smoothScroll(p, must(await textY(p, /^¿Listo para tu/), 'listo') - 290, 2300); await W8(p, 1500);
    const ds = must(await textY(p, /^Del sillón/), 'pasos');
    await smoothScroll(p, ds - 200, 1800); await W8(p, 300);
    await smoothScroll(p, ds + 60, 1800, 'linear'); await W8(p, 1300);
  },
  // Mobile: hero → salidas → destinos
  async v_mobile(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.waitForSelector('video, h1, h2', { state: 'attached' }); mark();
    await W8(p, 3800);
    await smoothScroll(p, must(await textY(p, /^Próximas salidas/), 'salidas') - 90, 1800); await W8(p, 500);
    const de = must(await textY(p, /^Elegí dónde jugar/), 'destinos');
    await smoothScroll(p, de - 130, 6200); await W8(p, 2000);
  },
  // Mobile: abre el menú, queda a la vista y lo cierra
  async v_menu(p) {
    await p.goto(SITE + '/', { waitUntil: 'load' });
    await W8(p, 4200); mark(); await W8(p, 1100);
    const mb = [319, 42];
    await tap(p, mb); await W8(p, 3200);
    await tap(p, mb); await W8(p, 1500);
  },
};

async function shots(b) {
  const dir = 'cap/shots'; fs.mkdirSync(dir, { recursive: true });
  const serie = async (opts, lista) => {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    await p.goto(SITE + '/', { waitUntil: 'load', timeout: 90000 }); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(3000); await settle(p);
    for (const [re, off, file] of lista) {
      const y = must(await textY(p, re), file) - off;
      await p.evaluate(y => scrollTo(0, y), Math.max(0, Math.round(y))); await p.waitForTimeout(1800);
      await p.screenshot({ path: `${dir}/${file}.png` }); console.log('shot', file, Math.round(y));
    }
    await ctx.close();
  };
  await Promise.all([
    serie({ ...DESK, deviceScaleFactor: 2 }, [[/^El golf nos une/, 170, 'd_quienes'], [/^Todo resuelto/, 120, 'd_incluido'], [/^Lo que tenés que saber/, 130, 'd_faq']]),
    serie(MOB, [[/^Del sillón/, 98, 'm_pasos'], [/^Todo resuelto/, 120, 'm_incluido'], [/^¿Cuál es tu próximo/, -330, 'm_footer']]),
  ]);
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
  fs.writeFileSync(`${dir}/meta.json`, JSON.stringify({ R, ts, mouse: global.MLOG, taps: global.TAPS, start: global.START || ts[0] }));
  console.log(name, 'frames', n, 'page dur', ((ts[ts.length - 1] - ts[0]) * R).toFixed(1), 'fps', (n / ((ts[ts.length - 1] - ts[0]) * R)).toFixed(1));
  await b.close();
})();
