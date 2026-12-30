// Optional visual test. Needs the playwright package and an installed Edge.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const dir = 'dist/screens';
fs.mkdirSync(dir, { recursive: true });
const errors = [];
async function exercise(browser, width, height, site) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: true,
    deviceScaleFactor: 1.5,
    hasTouch: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 140));
  });
  const url = site
    ? 'https://appassets.androidplatform.net/index.html'
    : pathToFileURL(path.resolve('dist/CookNow.html')).href;
  if (site) {
    await page.route('**/*', (route) => {
      const u = new URL(route.request().url());
      if (u.hostname !== 'appassets.androidplatform.net') return route.abort();
      if (u.pathname === '/favicon.ico') return route.fulfill({ status: 204 });
      return route.fulfill({ path: path.join('dist/site', u.pathname) });
    });
  } else await context.setOffline(true);
  const txt = (s) => page.getByText(s, { exact: true }).last();
  const hit = (s) => txt(s).click();
  const el = (s) => page.locator(s).first();
  const click = (s) => el(s).click();
  const id = (s) => page.getByLabel(s, { exact: true }).first().click();
  const count = (s) => page.locator(s).count();
  async function capture(name, fullPage = false) {
    await page.waitForTimeout(name === 'dish' ? 880 : 420);
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      name + ' exceeds viewport',
    );
    if (width === 390 || name === 'home' || name === 'selected' || name === 'cook')
      await page.screenshot({ path: dir + '/' + width + '-' + name + '.png', fullPage });
  }
  const values = () => page.evaluate(() => JSON.parse(localStorage.getItem('yousha.kitchen.v1')));
  page.on('dialog', (d) => d.accept());
  await page.goto(url);
  await capture('home');
  await hit('全部 200 道菜');
  await hit('本次上新');
  assert.equal(await count('.recipeRow'), 46);
  assert.match(await el('.countResults').innerText(), /共 46 道/);
  await capture('new');
  await hit('有视频');
  assert.equal(await count('.recipeRow'), 200);
  await click('.kinds .choice:first-child');
  await el('#libSearch').fill('美食天下');
  assert.equal(await count('.recipeRow'), 56);
  await click('.recipeRow');
  await id('查看文字参考资料');
  assert.match(
    await el('.read-original').getAttribute('href'),
    /^https:\/\/home\.meishichina\.com\/recipe-\d+\.html$/,
  );
  await capture('website');
  await id('关闭');
  await id('返回');
  await el('#libSearch').fill('howtocook');
  assert.equal(await count('.recipeRow'), 144);
  await el('#libSearch').fill('鸡蛋炒土豆');
  assert.equal(await count('.recipeRow'), 1);
  await id('返回');
  const input = el('#input');
  await input.fill('西红柿 鸡蛋 洋芋');
  await input.press('Enter');
  assert.equal(await count('.ingtag'), 3);
  await hit('忌口与偏好');
  await hit('葱');
  await hit('以后都避开');
  await capture('prefs');
  await hit('确定');
  assert.deepEqual((await values()).prefs.avoid, ['葱']);
  await capture('selected');
  await id('切换必用番茄');
  await click('.maincta');
  assert.equal(await el('.dishname').innerText(), '番茄炒蛋');
  await capture('dish');
  await id('查看文字参考资料');
  assert.match(
    await el('a.read-original').getAttribute('href'),
    /^https:\/\/github\.com\/Anduin2017\/HowToCook\/blob\/[0-9a-f]{40}\//,
  );
  assert.equal(await el('.sourceTimer b').innerText(), '00:20');
  await capture('source');
  await id('关闭');
  await id('收藏');
  await hit('换一道');
  await hit('再来一轮');
  await hit('就吃它');
  assert.equal(await count('.steps .stepRow'), 4);
  await id('查看文字参考资料');
  assert.match(await el('.reference').innerText(), /西红柿炒鸡蛋/);
  await id('关闭');
  assert.equal(await count('.vid'), 1);
  assert.match(await el('.vid a').getAttribute('href'), /BV1pKCgB3E8m/);
  await id('视频反馈与复制链接');
  assert.equal(await count('.jumpLinks a'), 3);
  assert.match(await el('.jumpLinks a').getAttribute('href'), /BV1pKCgB3E8m\/\?t=\d+$/);
  await capture('segments');
  await hit('标记并隐藏');
  assert.equal(await count('.vid'), 0);
  await hit('看食材');
  assert.equal(await count('.itemRow'), 4);
  await hit('完成');
  await hit('开始跟做');
  await hit('下一步');
  await hit('下一步');
  await capture('cook');
  const bottom = await page.locator('.bar').boundingBox();
  const timer = await page.locator('.timer .primary').boundingBox();
  assert(timer.y + timer.height <= bottom.y + 3, 'Timer overlaps bottom action bar ' + width);
  assert.equal(await el('#digits').innerText(), '00:20');
  await hit('开始计时');
  await page.waitForTimeout(1490);
  assert.notEqual(await el('#digits').innerText(), '00:20');
  await hit('暂停');
  const paused = await el('#digits').innerText();
  await page.reload();
  assert.equal(await count('.resume'), 1);
  await click('.resume button');
  assert.equal(await el('#digits').innerText(), paused);
  await id('重置计时');
  await hit('下一步');
  await hit('做完了');
  await hit('确认做完');
  assert.equal((await values()).history.length, 1);
  await hit('撤销');
  assert.equal((await values()).history.length, 0);
  await hit('收藏');
  assert.equal(await count('.recipeRow'), 1);
  await id('取消收藏');
  await hit('首页');
  await id('设置');
  await hit('关于用料与来源');
  await click('details summary');
  assert.match(await el('.legalText').innerText(), /MIT License/);
  assert.equal(await count('details'), 2);
  await hit('完成');
  await hit('视频反馈');
  await hit('恢复');
  await hit('完成');
  await hit('完成');
  await hit('清空');
  await click('.maincta');
  await hit('随缘抽');
  await hit('换一道');
  await id('返回');
  await hit('全部');
  await el('#picker').fill('西红柿');
  await click('.catalog .grid .tile');
  await click('.sheetFoot .primary');
  assert.equal(await count('.ingtag'), 1);
  await click('.count');
  await capture('near');
  await click('.listFilter .choice:last-child');
  await el('#libSearch').fill('番茄炒蛋');
  await click('.recipeRow');
  await hit('查看做法');
  assert.equal(await count('.vid'), 1);
  await id('返回');
  await id('返回');
  await id('返回');
  await hit('忌口与偏好');
  await hit('葱');
  await hit('确定');
  await input.fill('鸡蛋 土豆');
  await input.press('Enter');
  await click('.count');
  await click('.recipeRow');
  await hit('就吃它');
  await capture('steps');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await capture('guide');
  assert.equal(await count('.vid'), 2);
  await id('视频反馈与复制链接');
  await hit('标记并隐藏');
  assert.equal(await count('.vid'), 1);
  assert.match(await el('.vid a').getAttribute('href'), /BV/);
  await id('返回');
  await id('返回');
  await id('返回');
  await id('设置');
  await hit('深色模式');
  await hit('大号文字');
  await hit('完成');
  await capture('dark');
  await hit('忌口与偏好');
  await hit('过敏原');
  await hit('鸡蛋');
  await hit('完成');
  await hit('确定');
  await id('切换必用鸡蛋');
  await click('.maincta');
  assert.equal(await count('.dishname'), 0);
  const migration = await page.evaluate(() => {
    localStorage.setItem(
      'yousha.kitchen.v1',
      JSON.stringify({
        keep: true,
        prefs: { avoid: ['葱'], allergy: [] },
        favorites: ['r01'],
        hidden: ['r09'],
        active: { id: 'r01', index: 2, timer: { index: 2, left: 120, end: null } },
      }),
    );
    return true;
  });
  assert(migration);
  await page.reload();
  assert.match(await el('.resume').innerText(), /做法已更新/);
  await click('.resume button');
  const v2 = await values();
  assert.equal(v2.active.index, 0);
  assert.equal(v2.active.timer, null);
  assert.equal(v2.active.revision, 2);
  assert.deepEqual(v2.favorites, ['r01']);
  assert.deepEqual(v2.prefs.avoid, ['葱']);
  assert.deepEqual(v2.hidden, ['r09']);
  console.log('OK', width, height, site ? 'android-assets' : 'offline-file');
  await context.close();
}
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.BROWSER_CHANNEL || 'msedge',
  });
  try {
    for (const [w, h, site] of [
      [320, 640, true],
      [390, 844, false],
      [360, 740, true],
      [430, 932, true],
    ]) {
      try {
        await exercise(browser, w, h, site);
      } catch (err) {
        const p = browser.contexts().at(-1)?.pages()[0];
        if (p) await p.screenshot({ path: 'dist/screens/failure.png' });
        throw err;
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err, errors.slice(0, 4));
  process.exitCode = 1;
});
