// Playwright regression for dark mode and an Android WebView with subresources
// blocked. An optional first argument is the index.html extracted from an APK.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'),
  fs = require('node:fs');
const entry = process.argv[2] || 'dist/CookNow.html';
const html = fs.readFileSync(entry);
const URL0 = 'https://appassets.androidplatform.net/index.html';
const shots = 'dist/screens';
fs.mkdirSync(shots, { recursive: true });
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.BROWSER_CHANNEL || 'msedge',
  });
  try {
    const context = await browser.newContext({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 393, height: 825 },
      deviceScaleFactor: 1.5,
      userAgent:
        'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36 CookNowAndroid/2',
    });
    const p = await context.newPage(),
      errors = [],
      network = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.setDefaultTimeout(6000);
    await p.route('**/*', (r) => {
      if (r.request().url() === URL0)
        return r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
      if (r.request().resourceType() === 'image') network.push(r.request().url().slice(0, 100));
      return r.abort();
    });
    await p.addInitScript(() => {
      const key = 'yousha.kitchen.v1';
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify({
            dark: true,
            selected: ['豆腐', '番茄'],
            must: ['番茄'],
            favorites: ['r02'],
          }),
        );
      window.trace = [];
      window.level = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        trace.push([this.buffer.length, this.buffer.sampleRate, this.context.state]);
        return start.apply(this, args);
      };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...args) {
        if (dest === this.context.destination && this instanceof GainNode) {
          const monitor = this.context.createAnalyser();
          connect.call(this, monitor);
          const chunk = new Float32Array(monitor.fftSize);
          let tries = 0;
          function sample() {
            monitor.getFloatTimeDomainData(chunk);
            for (const x of chunk) window.level = Math.max(window.level, Math.abs(x));
            if (++tries < 36) requestAnimationFrame(sample);
          }
          sample();
        }
        return connect.call(this, dest, ...args);
      };
    });
    const hit = (s) => p.getByText(s, { exact: true }).last().click();
    const click = (s) => p.locator(s).first().click();
    const byLabel = (s) => p.getByLabel(s, { exact: true }).first().click();
    const snap = (name) => p.screenshot({ path: shots + '/fix-' + name + '.png' });
    const calls = () => p.evaluate(() => trace.length);
    await p.goto(URL0);
    await p.waitForTimeout(430);
    await snap('home');
    const textures = await p.evaluate(async () => {
      const rules = [...document.styleSheets[0].cssRules].filter((r) =>
        r.selectorText?.startsWith('.atlas-'),
      );
      const loaded = [];
      for (const r of rules) {
        const img = new Image();
        img.src = r.style.backgroundImage.slice(5, -2);
        await img.decode();
        loaded.push([
          r.selectorText,
          img.naturalWidth,
          img.src.startsWith('data:image/webp;base64,'),
        ]);
      }
      return loaded;
    });
    assert.equal(textures.length, 17);
    assert(textures.every(([, width, inline]) => width > 1000 && inline));
    // Use a real screenshot, including the composition of translucent masks,
    // not a DOM count or the existence of corresponding files in the zip.
    const rects = await p.evaluate(() =>
      [...document.querySelectorAll('.welcome .art,.ingtag .art,.grid .art')].map((el) => {
        const r = el.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      }),
    );
    const data = await p.screenshot();
    const painted = await p.evaluate(
      async ({ rects, url }) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const d = img.width / innerWidth;
        return rects.map(([x, y, w, h]) => {
          const W = Math.floor(w * d),
            H = Math.floor(h * d);
          const pixels = ctx.getImageData(Math.round(x * d), Math.round(y * d), W, H).data;
          let bright = 0,
            frame = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            const a = (i / 4) % W,
              b = Math.floor(i / 4 / W);
            if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 120) bright++;
            if (
              (a < 3 || b < 3 || a >= W - 3 || b >= H - 3) &&
              Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 200
            )
              frame++;
          }
          return [Math.round((100 * bright) / (W * H)), Math.round((100 * frame) / (6 * (W + H)))];
        });
      },
      { rects, url: 'data:image/png;base64,' + data.toString('base64') },
    );
    console.log('dark screenshot, visible % / white edge %', JSON.stringify(painted));
    assert.equal(painted.length, 11);
    assert(painted.every(([visible, border]) => visible > 4 && visible < 85 && border < 18));
    assert.equal(await calls(), 0);
    assert(
      await p.evaluate(() => document.getAnimations().some((a) => a.animationName === 'simmer')),
    );
    await hit('鸡蛋');
    await p.waitForFunction(() => level > 0.001);
    assert.equal(await calls(), 1);
    await p.waitForTimeout(460);
    assert.equal(await p.locator('.flying-food').count(), 0);
    await click('.maincta');
    await p.waitForFunction(() =>
      document.getAnimations().some((a) => a.animationName === 'pot-swap'),
    );
    await p.waitForTimeout(140);
    await snap('toss');
    await p.waitForTimeout(690);
    await snap('plate');
    assert.equal(await p.locator('.dishname').innerText(), '番茄炒蛋');
    await byLabel('收藏');
    assert.equal(await p.locator('.loved').count(), 1);
    await hit('就吃它');
    await hit('开始跟做');
    await hit('下一步');
    await hit('下一步');
    assert.equal(await p.locator('#digits').innerText(), '00:20');
    await hit('开始计时');
    const running = await calls();
    await p.evaluate(() => {
      db.active.timer.end = Date.now() - 5;
      tick();
    });
    assert.equal(await calls(), running + 2);
    const audio = await p.evaluate(() => ({
      count: trace.length,
      clips: new Set(trace.map((r) => r[0])).size,
      peak: level,
    }));
    console.log('Web Audio', audio);
    assert.equal(audio.clips, 4);
    assert(audio.peak > 0.001 && audio.peak < 1);
    await p.evaluate(() => {
      db.active = null;
      save();
      go('home');
    });
    await byLabel('设置');
    await p.waitForTimeout(280);
    await snap('settings');
    await hit('操作音效');
    await hit('界面动效');
    const silent = await calls();
    await hit('完成');
    await hit('胡萝卜');
    await p.waitForTimeout(200);
    assert.equal(await calls(), silent);
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    await p.evaluate(() => KitchenFX.alarm());
    assert.equal(await calls(), silent + 2);
    await byLabel('设置');
    await hit('计时提醒音');
    await hit('完成');
    await p.reload();
    assert.deepEqual(await p.evaluate(() => [db.motion, db.sounds, db.timerSound, db.dark]), [
      false,
      false,
      false,
      true,
    ]);
    await p.evaluate(() => KitchenFX.alarm());
    await click('.maincta');
    assert.equal(await p.locator('.hero.pop').count(), 0);
    assert.equal(await calls(), 0);
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.evaluate(() => {
      db.motion = true;
      go('home');
    });
    await click('.maincta');
    assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    console.log(
      'OK: 17 inline textures, no image requests, sound / motion / timer preferences, reduced motion',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
