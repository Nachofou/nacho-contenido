const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://tallerlosmagnificos.com';
const name = process.argv[2];
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const HIDE = '#__framer-badge-container,#__framer-editorbar-container,#__framer-editorbar{display:none!important}';

async function smoothScroll(p, to, ms, ease = 'inout') {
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
    await p.waitForTimeout(16);
  }
}
const waitLoader = async (p, extra = 0) => { await p.waitForFunction(() => !document.body.innerText.match(/^\d+%$/m), null, { timeout: 90000 }).catch(() => {}); if (extra) await p.waitForTimeout(extra); };

const scenarios = {
  async d_turno(p) {
    await p.goto(SITE + '/reserva-tu-turno', { waitUntil: 'commit' });
    await p.mouse.move(700, 450);
    await p.waitForTimeout(4000);
    await smoothScroll(p, 360, 2200);
    await p.waitForTimeout(2500);
    const fr = p.frames().find(f => /cal\.com/.test(f.url()));
    const ifr = await p.locator('iframe[src*="cal.com"]').boundingBox();
    let days = [];
    if (fr) days = await fr.evaluate(() => [...document.querySelectorAll('button[data-testid="day"]')].filter(b => !b.disabled).map(b => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }));
    console.log('days', days.length, ifr && JSON.stringify(ifr));
    let last = [700, 450];
    const pick = days.slice(0, 3);
    for (const d of pick) {
      const pt = [ifr.x + d[0], ifr.y + d[1]];
      await mouseGlide(p, [last, pt], 900); last = pt;
      global.MLOG.push([Date.now() / 1000, -1, -1]);
      await p.mouse.down(); await p.mouse.up();
      await p.waitForTimeout(1500);
    }
    let slots = [];
    if (fr) slots = await fr.evaluate(() => [...document.querySelectorAll('[data-testid="time"]')].slice(0, 4).map(b => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }));
    for (const s2 of slots) { const pt = [ifr.x + s2[0], ifr.y + s2[1]]; await mouseGlide(p, [last, pt], 600); last = pt; await p.waitForTimeout(350); }
    await p.waitForTimeout(800);
  },
  async m_faq(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.waitForTimeout(6500);
    const y = await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && /Preguntas Frecuentes/.test(e.textContent)); return e ? e.getBoundingClientRect().top + scrollY : 0 });
    await smoothScroll(p, y - 140, 3000);
    await p.waitForTimeout(800);
    global.TAPS = [];
    for (const q of ['¿Puedo cancelar', '¿Qué es un tratamiento', '¿Qué es el PPF']) {
      const loc = p.locator('text=' + q).first();
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      const bb = await loc.boundingBox();
      if (bb) { global.TAPS.push([Date.now() / 1000, bb.x + bb.width / 2, bb.y + bb.height / 2]); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
      await p.waitForTimeout(1700);
    }
    await p.waitForTimeout(600);
  },
  async d_serv(p) {
    await p.goto(SITE + '/servicios', { waitUntil: 'commit' });
    await p.mouse.move(700, 450);
    await p.waitForTimeout(4000);
    const y = await p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && /^Nuestros\s+Servicios/.test(e.textContent.trim())); return e ? e.getBoundingClientRect().top + scrollY : 0 });
    await smoothScroll(p, y - 60, 2500);
    await p.waitForTimeout(700);
    await mouseGlide(p, [[700, 450], [250, 420], [700, 420], [1150, 420], [1150, 700], [700, 700], [250, 700]], 6500);
    await p.waitForTimeout(500);
  },
  async d_scan(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(720, 450);
    await p.waitForTimeout(6000);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 900, 30000, 'linear');
    await p.waitForTimeout(800);
  },
  async m_scan(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.waitForTimeout(6000);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 844, 30000, 'linear');
    await p.waitForTimeout(800);
  },
  async d_pages(p) {
    for (const path of ['/servicios', '/sobre-nosotros', '/reserva-tu-turno']) {
      await p.goto(SITE + path, { waitUntil: 'commit' });
      await p.waitForTimeout(3500);
      const H = await p.evaluate(() => document.documentElement.scrollHeight);
      await smoothScroll(p, H - 900, 9000, 'linear');
      await p.waitForTimeout(600);
    }
  },
};
(async () => {
  const mobile = name.startsWith('m_');
  const b = await chromium.launch({ args: mobile ? ['--force-device-scale-factor=2'] : [] });
  const ctx = await b.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: MOBILE_UA }
    : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, HIDE);
  const p = await ctx.newPage();
  const dir = `../cap/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(p);
  let n = 0; const ts = [];
  cdp.on('Page.screencastFrame', async f => {
    fs.writeFileSync(`${dir}/${String(n).padStart(5,'0')}.jpg`, Buffer.from(f.data, 'base64'));
    ts.push(f.metadata.timestamp); n++;
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 2000, maxHeight: 2000, everyNthFrame: 1 });
  try { await scenarios[name](p); } catch (e) { console.log('ERR', e.message); }
  await cdp.send('Page.stopScreencast').catch(() => {});
  fs.writeFileSync(`${dir}/ts.json`, JSON.stringify(ts));
  fs.writeFileSync(`${dir}/mouse.json`, JSON.stringify(global.MLOG || []));
  fs.writeFileSync(`${dir}/taps.json`, JSON.stringify(global.TAPS || []));
  console.log(name, 'frames', n, 'dur', (ts[ts.length-1] - ts[0]).toFixed(1), 'fps', (n / (ts[ts.length-1] - ts[0])).toFixed(1));
  await b.close();
})();
