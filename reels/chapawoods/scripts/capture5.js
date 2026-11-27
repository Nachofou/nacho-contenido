const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://chapawoods.com';
const name = process.argv[2];
const R = name.startsWith('p_') ? 0.2 : 1;
const SLOW = `(() => { const R = ${R}; if (R === 1) return; const pn = performance.now.bind(performance); const t0 = pn(); const dn = Date.now; const d0 = dn(); window.__realNow = () => performance.timeOrigin + pn(); performance.now = () => t0 + (pn() - t0) * R; Date.now = () => d0 + (dn() - d0) * R; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(ts => cb(t0 + (ts - t0) * R)); const st = window.setTimeout.bind(window); window.setTimeout = (f, d, ...a) => st(f, (d || 0) / R, ...a); const si = window.setInterval.bind(window); window.setInterval = (f, d, ...a) => si(f, (d || 0) / R, ...a); })()`;
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const HIDE = '#__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important}';

async function smoothScroll(p, to, ms, ease = 'inout') {
  ms = ms; // page clock is slowed, so ms is page-time
  await p.evaluate(async ({ to, ms, ease }) => {
    const from = window.scrollY, start = performance.now();
    const e = t => ease === 'linear' ? t : (t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2);
    await new Promise(r => { const f = () => { const t = Math.min(1, (performance.now() - start) / ms); window.scrollTo(0, from + (to - from) * e(t)); if (t < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  }, { to, ms, ease });
}
async function smoothScrollEl(p, sel, to, ms) {
  await p.evaluate(async ({ sel, to, ms }) => {
    const el = document.querySelector(sel); if (!el) return;
    const from = el.scrollLeft, start = performance.now();
    const e = t => t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
    await new Promise(r => { const f = () => { const t = Math.min(1, (performance.now() - start) / ms); el.scrollLeft = from + (to - from) * e(t); if (t < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  }, { sel, to, ms });
}
async function mouseGlide(p, pts, ms) {
  const steps = Math.round(ms / 16); global.MLOG = global.MLOG || [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, seg = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(seg)), u = seg - k;
    const s = u * u * (3 - 2 * u);
    const mx = pts[k][0] + (pts[k+1][0] - pts[k][0]) * s, my = pts[k][1] + (pts[k+1][1] - pts[k][1]) * s;
    await p.mouse.move(mx, my); global.MLOG.push([Date.now() / 1000, mx, my]);
    await W8(p, 16);
  }
}
const waitLoader = async (p, extra = 0) => { await p.waitForFunction(() => !document.body.innerText.match(/^\d+%$/m), null, { timeout: 90000 }).catch(() => {}); if (extra) await W8(p, extra); };

const RECT_JS = () => {
  const q = (sel, i = 0) => { const e = [...document.querySelectorAll(sel)][i]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height] };
  const byText = (re, i = 0) => { const e = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && re.test(e.textContent.trim()))[i]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height] };
  const imgs = [...document.querySelectorAll('img')].map(e => { const r = e.getBoundingClientRect(); return [e.currentSrc.split('/').pop().slice(0, 40), r.x, r.y + scrollY, r.width, r.height] }).filter(a => a[3] > 60);
  return {
    title: byText(/^CHAPAWOODS$/), mapa: byText(/^VER MAPA$/), coords: byText(/38°11/), insta: byText(/@CHAPADMALALWOODS/i),
    p1: byText(/US\$ ?95/), p5: byText(/US\$ ?80/), chapa1: byText(/^CHAPA 1$/), surf: byText(/^SURF CABIN$/), comod: byText(/^COMODIDADES/), parrilla: byText(/PARRILLA/),
    opin: byText(/LO QUE DICEN/), enviar: byText(/^ENVIAR$/), escrib: byText(/^ESCRIBINOS$/), cards: [...document.querySelectorAll('a[href*="casitas/"]')].map(a => { const r = a.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height] }),
    imgs, H: document.documentElement.scrollHeight, W: innerWidth,
  };
};
async function W8(p, ms) { return p.waitForTimeout(ms / R); }
const scenarios = {
  async p_main(p) {
    await p.addInitScript(() => { window.__SY = []; const f = () => { window.__SY.push([window.__realNow ? window.__realNow() : performance.timeOrigin + performance.now(), scrollY]); requestAnimationFrame(f) }; requestAnimationFrame(f) });
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(-10, -10);
    await W8(p, 6500);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 1920, 30000, 'linear');
    await W8(p, 800);
    global.EXTRA = { sy: await p.evaluate(() => window.__SY.filter((_, i) => i % 2 === 0)), rects: await p.evaluate(RECT_JS) };
  },
  async p_hover(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(820, 300);
    await W8(p, 4500);
    await smoothScroll(p, 330, 1500);
    await W8(p, 500);
    const cards = await p.evaluate(() => [...document.querySelectorAll('a[href*="casitas/"]')].map(a => { const r = a.getBoundingClientRect(); return [r.x + r.width * 0.62, r.y + r.height / 2] }).filter(c => c[1] > 0 && c[1] < 1900));
    let last = [820, 300];
    for (const c of cards.slice(0, 4)) { await mouseGlide(p, [last, c], 800); last = c; await W8(p, 700); }
    await W8(p, 400);
    global.EXTRA = { rects: await p.evaluate(RECT_JS), sy: await p.evaluate(() => scrollY) };
  },
  async p_cabin(p) {
    await p.goto(SITE + '/casitas/surf-cabin', { waitUntil: 'commit' });
    await p.mouse.move(-10, -10);
    await W8(p, 4000);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 1920, 9000, 'linear');
    await W8(p, 600);
  },
};
(async () => {
  const mobile = name.startsWith('m_'); const portrait = name.startsWith('p_');
  const b = await chromium.launch({ args: (mobile || portrait) ? ['--force-device-scale-factor=2'] : [] });
  const ctx = await b.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: MOBILE_UA }
    : portrait ? { viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, HIDE);
  await ctx.addInitScript(SLOW);
  const p = await ctx.newPage();
  const dir = `../cap/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(p);
  if (R !== 1) { await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: R }); p.on('framenavigated', () => cdp.send('Animation.setPlaybackRate', { playbackRate: R }).catch(() => {})); p.on('domcontentloaded', () => cdp.send('Animation.setPlaybackRate', { playbackRate: R }).catch(() => {})); }
  let n = 0; const ts = [];
  cdp.on('Page.screencastFrame', async f => {
    fs.writeFileSync(`${dir}/${String(n).padStart(5,'0')}.jpg`, Buffer.from(f.data, 'base64'));
    ts.push(f.metadata.timestamp); n++;
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 2160, maxHeight: 3840, everyNthFrame: 1 });
  try { await scenarios[name](p); } catch (e) { console.log('ERR', e.message); }
  await cdp.send('Page.stopScreencast').catch(() => {});
  fs.writeFileSync(`${dir}/ts.json`, JSON.stringify(ts));
  fs.writeFileSync(`${dir}/rate.json`, JSON.stringify({ R }));
  fs.writeFileSync(`${dir}/mouse.json`, JSON.stringify(global.MLOG || []));
  fs.writeFileSync(`${dir}/taps.json`, JSON.stringify(global.TAPS || []));
  fs.writeFileSync(`${dir}/extra.json`, JSON.stringify(global.EXTRA || {}));
  console.log(name, 'frames', n, 'dur', (ts[ts.length-1] - ts[0]).toFixed(1), 'fps', (n / (ts[ts.length-1] - ts[0])).toFixed(1));
  await b.close();
})();
