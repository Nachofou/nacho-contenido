// Captura de videos (CDP screencast en cámara lenta) y fotos del sitio publicado.
// Uso: node scripts/capture.js <escena>   → cap/<escena>/
//   videos: v_home (desktop), v_cabin (desktop), v_mobile (mobile)
//   fotos:  shots (todas las fotos fijas → cap/shots/*.png)
const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://chapawoods.com';
const name = process.argv[2];
const R = 0.25; // reloj de la página ×0.25 → ~4x más cuadros reales
const SLOW = `(() => { const R = ${R}; const pn = performance.now.bind(performance); const t0 = pn(); const dn = Date.now; const d0 = dn(); performance.now = () => t0 + (pn() - t0) * R; Date.now = () => d0 + (dn() - d0) * R; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(ts => cb(t0 + (ts - t0) * R)); const st = window.setTimeout.bind(window); window.setTimeout = (f, d, ...a) => st(f, (d || 0) / R, ...a); const si = window.setInterval.bind(window); window.setInterval = (f, d, ...a) => si(f, (d || 0) / R, ...a); })()`;
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const HIDE = '#__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important}';
const DESK = { viewport: { width: 1440, height: 810 } };
const MOB = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: MOBILE_UA };

const W8 = (p, ms, r = R) => p.waitForTimeout(ms / r);
async function smoothScroll(p, to, ms, ease = 'inout') {
  await p.evaluate(async ({ to, ms, ease }) => {
    const from = window.scrollY, start = performance.now();
    const e = t => ease === 'linear' ? t : (t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2);
    await new Promise(r => { const f = () => { const t = Math.min(1, (performance.now() - start) / ms); window.scrollTo(0, from + (to - from) * e(t)); if (t < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  }, { to, ms, ease });
}
async function mouseGlide(p, a, b, ms) {
  const steps = Math.round(ms / 20);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, s = t * t * (3 - 2 * t);
    const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s;
    await p.mouse.move(x, y); global.MLOG.push([Date.now() / 1000, x, y]);
    await W8(p, 20);
  }
}
const cardsY = p => p.evaluate(() => [...document.querySelectorAll('a[href*="casitas/"]')].map(a => { const r = a.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height]; }).filter(c => c[3] > 0));
const byTextY = (p, re) => p.evaluate(src => { const re = new RegExp(src, 'i'); const e = [...document.querySelectorAll('body *')].find(e => e.children.length === 0 && re.test(e.textContent.trim()) && e.getBoundingClientRect().height > 0); if (!e) return null; const r = e.getBoundingClientRect(); return r.y + scrollY; }, re.source);
const settle = async p => { const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(120); } await p.evaluate(() => scrollTo(0, 0)); };

const videos = {
  // Home desktop: entra la portada, baja a las casitas pasando el mouse por cada una y sigue hasta comodidades / fotos.
  async v_home(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(1100, 700); global.MLOG.push([Date.now() / 1000, 1100, 700]);
    await W8(p, 3800);
    const cards = await cardsY(p);
    let last = [1100, 700];
    await smoothScroll(p, cards[0][1] - 130, 1400);
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const sy = Math.max(0, c[1] - 130 - 0) ;
      if (i > 0) await smoothScroll(p, sy, 750);
      const target = [c[0] + c[2] * 0.72, c[1] + c[3] * 0.5 - sy];
      await mouseGlide(p, last, target, 520); last = target;
      await W8(p, 380);
    }
    await mouseGlide(p, last, [1250, 400], 400); last = [1250, 400];
    const com = await byTextY(p, /^COMODIDADES/);
    await smoothScroll(p, com - 60, 1500);
    await W8(p, 900);
    await smoothScroll(p, com + 900, 2800);
    await W8(p, 900);
  },
  // Página de una casita (Surf Cabin): scroll por las fotos hasta el precio.
  async v_cabin(p) {
    await p.goto(SITE + '/casitas/surf-cabin', { waitUntil: 'commit' });
    await p.mouse.move(-10, -10);
    await W8(p, 3000);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 810, 9500, 'inout');
    await W8(p, 1200);
  },
  // Home mobile: portada y scroll por las casitas hasta comodidades.
  async v_mobile(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await W8(p, 3800);
    const com = await byTextY(p, /^COMODIDADES/);
    await smoothScroll(p, com - 90, 11000, 'inout');
    await W8(p, 900);
    await smoothScroll(p, com + 820, 2600);
    await W8(p, 900);
  },
};

async function shots(b) {
  const dir = 'cap/shots'; fs.mkdirSync(dir, { recursive: true });
  const go = async (ctx, path) => { const p = await ctx.newPage(); await p.goto(SITE + path, { waitUntil: 'networkidle', timeout: 90000 }); await p.addStyleTag({ content: HIDE }); await p.waitForTimeout(4500); await settle(p); await p.waitForTimeout(1500); return p; };
  const shot = async (p, y, file) => { await p.evaluate(y => scrollTo(0, y), Math.round(y)); await p.waitForTimeout(1600); await p.screenshot({ path: `${dir}/${file}.png` }); console.log('shot', file); };
  // Desktop (2x para que quede nítido al reducir a 1080)
  let ctx = await b.newContext({ ...DESK, deviceScaleFactor: 2 });
  let p = await go(ctx, '/');
  const cards = await cardsY(p);
  await shot(p, cards[1][1] - 40, 'd_casitas');
  const op = await byTextY(p, /^OPINIONES/);
  await shot(p, op - 420, 'd_opiniones');
  p = await go(ctx, '/casitas/chapa-2');
  await shot(p, 0, 'd_chapa2');
  await ctx.close();
  // Mobile
  ctx = await b.newContext(MOB);
  p = await go(ctx, '/');
  const mc = await cardsY(p);
  await shot(p, mc[3][1] - 80, 'm_casitas');
  p = await go(ctx, '/casitas/surf-cabin');
  await shot(p, 0, 'm_cabin');
  p = await go(ctx, '/');
  const esc = await byTextY(p, /^ESCRIBINOS$/);
  await shot(p, esc - 140, 'm_contacto');
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ args: ['--force-device-scale-factor=2'].filter(() => name === 'v_mobile') });
  if (name === 'shots') { await shots(b); await b.close(); return; }
  const ctx = await b.newContext(name === 'v_mobile' ? MOB : DESK);
  await ctx.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, HIDE);
  await ctx.addInitScript(SLOW);
  const p = await ctx.newPage();
  const dir = `cap/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Animation.enable');
  const setRate = () => cdp.send('Animation.setPlaybackRate', { playbackRate: R }).catch(() => {});
  await setRate(); p.on('framenavigated', setRate); p.on('domcontentloaded', setRate);
  let n = 0; const ts = []; global.MLOG = [];
  cdp.on('Page.screencastFrame', f => {
    fs.writeFileSync(`${dir}/${String(n).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    ts.push(f.metadata.timestamp); n++;
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: 2160, maxHeight: 3840, everyNthFrame: 1 });
  try { await videos[name](p); } catch (e) { console.log('ERR', e.message); }
  await cdp.send('Page.stopScreencast').catch(() => {});
  fs.writeFileSync(`${dir}/meta.json`, JSON.stringify({ R, ts, mouse: global.MLOG }));
  console.log(name, 'frames', n, 'real dur', (ts[ts.length - 1] - ts[0]).toFixed(1), 'page dur', ((ts[ts.length - 1] - ts[0]) * R).toFixed(1), 'fps', (n / ((ts[ts.length - 1] - ts[0]) * R)).toFixed(1));
  await b.close();
})();
