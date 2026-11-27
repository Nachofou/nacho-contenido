const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://refreshed-universe-377016.framer.app';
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
  async m_home(p) {
    await p.goto(SITE + '/', { waitUntil: 'domcontentloaded' });
    await waitLoader(p, 11500);
    await smoothScroll(p, 8500, 36000, 'linear');
    await p.waitForTimeout(800);
  },
  async m_menu_fleet(p) {
    await p.goto(SITE + '/contact', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2500);
    const ham = p.locator('[data-framer-name="Hamburguesa"]').first();
    await ham.tap();
    await p.waitForTimeout(2600);
    await p.locator('text=Our fleet').first().tap();
    await p.waitForTimeout(500);
    await waitLoader(p, 1500);
    await smoothScroll(p, 4600, 14000, 'linear');
    await p.waitForTimeout(600);
    await smoothScroll(p, 6200, 3000);
    await p.waitForTimeout(800);
  },
  async m_about(p) {
    await p.goto(SITE + '/about-us', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    const y = await p.evaluate(() => { const e = [...document.querySelectorAll('[data-framer-name="Números"]')].find(x => x.getBoundingClientRect().height > 0); return e.getBoundingClientRect().top + scrollY; });
    await smoothScroll(p, y, 2500);
    await p.waitForTimeout(1200);
    await smoothScroll(p, y + 260, 1200);
    await p.waitForTimeout(600);
    await smoothScrollEl(p, '.chill-timeline', 1100, 5000);
    await p.waitForTimeout(600);
    const v = await p.evaluate(() => { const e = [...document.querySelectorAll('[data-framer-name="Valor 1"]')].find(x => x.getBoundingClientRect().height > 0); return e.getBoundingClientRect().top + scrollY; });
    await smoothScroll(p, v - 120, 4000);
    await p.waitForTimeout(1800);
    await smoothScroll(p, v + 1400, 5000, 'linear');
    await p.waitForTimeout(800);
  },
  async d_home(p) {
    await p.goto(SITE + '/', { waitUntil: 'domcontentloaded' });
    await p.mouse.move(720, 450);
    await waitLoader(p, 0);
    await mouseGlide(p, [[720,450],[380,300],[1100,620],[900,250],[520,600],[720,450]], 11000);
    await smoothScroll(p, 6400, 26000, 'linear');
    await p.waitForTimeout(800);
  },
  async d_fleet(p) {
    await p.goto(SITE + '/fleet', { waitUntil: 'domcontentloaded' });
    await waitLoader(p, 1500);
    await smoothScroll(p, 4932, 14000, 'linear');
    await p.waitForTimeout(1000);
  },
  async d_menu(p) {
    await p.goto(SITE + '/advantages', { waitUntil: 'domcontentloaded' });
    await p.mouse.move(700, 450);
    await p.waitForTimeout(3000);
    const ham = p.locator('[data-framer-name="Hamburguesa"]').first();
    const bb = await ham.boundingBox();
    await mouseGlide(p, [[700,450],[bb.x + bb.width/2, bb.y + bb.height/2]], 1200);
    global.MLOG.push([Date.now()/1000, -1, -1]); await p.mouse.down(); await p.mouse.up();
    await p.waitForTimeout(1800);
    const links = ['Services','About us','Configurator'];
    let last = [bb.x + bb.width/2, bb.y + bb.height/2];
    for (const l of links) {
      const r = await p.locator('[data-framer-name="Menú"] >> text=' + l).first().boundingBox();
      const pt = [r.x + r.width/2, r.y + r.height/2];
      await mouseGlide(p, [last, pt], 700); last = pt;
      await p.waitForTimeout(500);
    }
    await p.waitForTimeout(800);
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
  console.log(name, 'frames', n, 'dur', (ts[ts.length-1] - ts[0]).toFixed(1), 'fps', (n / (ts[ts.length-1] - ts[0])).toFixed(1));
  await b.close();
})();
