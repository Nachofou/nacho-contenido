const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('https://iartistblog.com/posteos', { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
  for (let y = 0; y < 6000; y += 500) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(250); }
  await p.waitForTimeout(1200);
  const posts = await p.evaluate(() => [...document.querySelectorAll('a[href*="posteos/"]')].map(a => ({ href: a.href, text: a.innerText.replace(/\n+/g, ' | ').slice(0, 220), img: (a.querySelector('img') || {}).currentSrc || null })));
  console.log(JSON.stringify(posts, null, 1));
  await p.screenshot({ path: '../probe/posteos.jpg', fullPage: true, type: 'jpeg', quality: 50 });
  const cats = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="categorias/"]')].map(a => a.href))]);
  console.log(JSON.stringify(cats));
  // one post page structure
  await p.goto('https://iartistblog.com/posteos/el-arte-de-mirar-mejor', { waitUntil: 'networkidle' }).catch(() => {});
  await p.waitForTimeout(2000);
  console.log((await p.evaluate(() => document.body.innerText)).slice(0, 1500));
  await p.screenshot({ path: '../probe/post.jpg', fullPage: true, type: 'jpeg', quality: 50 });
  await b.close();
})();
