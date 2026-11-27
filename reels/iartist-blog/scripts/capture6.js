const { chromium } = require('playwright');
const fs = require('fs');
const SITE = 'https://iartistblog.com';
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

const POSTS = ['el-arte-de-mirar-mejor', 'productividad-creativa-en-tiempos-de-inteligencia-artificial', 'la-transformación-silenciosa-de-las-herramientas-de-diseño', 'el-arte-de-mirar-mejor-copy', 'cuándo-una-imagen-está-terminada', 'el-lenguaje-silencioso-de-las-ilustraciónes', 'cómo-los-podcasts-cambiaron-la-forma-en-que-aprendemos'];
const scenarios = {
  async d_home(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.mouse.move(-10, -10);
    await p.waitForTimeout(4500);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 900, 24000, 'linear');
    await p.waitForTimeout(800);
  },
  async d_posts(p) {
    global.MARKS = [];
    for (const slug of POSTS) {
      await p.goto(SITE + '/posteos/' + encodeURI(slug), { waitUntil: 'networkidle' }).catch(() => {});
      global.MARKS.push([Date.now() / 1000, slug]);
      await p.waitForTimeout(1600);
      await smoothScroll(p, 260, 900);
      await p.waitForTimeout(300);
    }
  },
  async d_cats(p) {
    global.MARKS = [];
    for (const c of ['i.a-arte', 'proceso', 'opinión', 'cultura', 'artistas-digitales']) {
      await p.goto(SITE + '/categorias/' + encodeURI(c), { waitUntil: 'networkidle' }).catch(() => {});
      global.MARKS.push([Date.now() / 1000, c]);
      await p.waitForTimeout(1800);
      await smoothScroll(p, 400, 1000);
      await p.waitForTimeout(300);
    }
  },
  async m_home(p) {
    await p.goto(SITE + '/', { waitUntil: 'commit' });
    await p.waitForTimeout(4500);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    await smoothScroll(p, H - 844, 20000, 'linear');
    await p.waitForTimeout(800);
  },
  async m_post(p) {
    await p.goto(SITE + '/posteos/el-arte-de-mirar-mejor', { waitUntil: 'commit' });
    await p.waitForTimeout(4000);
    await smoothScroll(p, 2600, 9000, 'linear');
    await p.waitForTimeout(600);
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
  fs.writeFileSync(`${dir}/marks.json`, JSON.stringify(global.MARKS || []));
  console.log(name, 'frames', n, 'dur', (ts[ts.length-1] - ts[0]).toFixed(1), 'fps', (n / (ts[ts.length-1] - ts[0])).toFixed(1));
  await b.close();
})();
