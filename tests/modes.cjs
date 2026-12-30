// Offline UI regression for difficulty, persistence and ongoing cooking.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    channel: process.env.BROWSER_CHANNEL || 'msedge',
  });
  const out = 'dist/screens';
  fs.mkdirSync(out, { recursive: true });
  try {
    const context = await browser.newContext({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1.5,
    });
    await context.setOffline(true);
    const p = await context.newPage(),
      errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.setDefaultTimeout(6000);
    const el = (s) => p.locator(s).first();
    const tap = (s) => el(s).tap();
    const hit = (s) => p.getByText(s, { exact: true }).last().tap();
    const back = () => p.getByLabel('返回', { exact: true }).first().tap();
    const level = (l) =>
      p.locator('.difficulty').getByRole('button', { name: l, exact: true }).tap();
    const active = () => el('.difficulty [aria-pressed=true]').innerText();
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('yousha.kitchen.v1')));
    const capture = async (name) => {
      await p.waitForTimeout(520);
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name);
      await p.screenshot({ path: out + '/' + name + '.png' });
    };
    const seed = async (data) => {
      await p.evaluate(
        (val) => localStorage.setItem('yousha.kitchen.v1', JSON.stringify(val)),
        data,
      );
      await p.reload();
    };
    const input = async (text) => {
      await el('#input').fill(text);
      await el('#input').press('Enter');
    };
    await p.goto(pathToFileURL(path.resolve(process.argv[2] || 'dist/CookNow.html')).href);
    await level('简单');
    await capture('390-simple');
    await p.reload();
    assert.equal(await active(), '简单');
    await tap('.browse button');
    const counts = await p.evaluate(() =>
      levels.slice(1).map((l, i) => dishes.filter((r) => r.level === i + 1).length),
    );
    for (const [i, l] of ['简单', '中等', '困难'].entries()) {
      await level(l);
      const items = await p.locator('.recipeRow small').allInnerTexts();
      assert.equal(items.length, counts[i]);
      assert(items.every((x) => x.includes(l)));
      if (l === '中等') await capture('390-medium');
      await tap('.bar .primary');
      assert.equal(await p.evaluate(() => chosen.level), i + 1);
      await hit('换一道');
      assert.equal(await p.evaluate(() => chosen.level), i + 1);
      await back();
      assert.equal(await active(), l);
    }
    await hit('本次上新');
    assert.equal(await p.locator('.recipeRow').count(), 20);
    await capture('390-hard');
    await el('#libSearch').fill('水煮牛肉');
    await tap('.recipeRow');
    assert.match(await el('.level-reason').innerText(), /困难.*上浆/);
    await capture('390-beef');
    await hit('查看做法');
    assert.equal(await p.locator('.vid').count(), 3);
    await back();
    await back();
    await level('中等');
    assert.equal(await p.locator('.recipeRow').count(), 0);
    await hit('查看其他难度');
    assert.equal(await active(), '不限');
    assert.equal(await el('#libSearch').inputValue(), '水煮牛肉');
    assert.equal(await p.locator('.recipeRow').count(), 1);
    await back();
    await input('猪里脊');
    await p.getByLabel('切换必用猪里脊').tap();
    await level('困难');
    await tap('.maincta');
    assert(await el('.more-needs').isVisible());
    assert.deepEqual(
      (await p.locator('.recipeRow b').allInnerTexts()).sort(),
      ['香干肉丝', '鱼香肉丝', '糖醋里脊', '老式锅包肉'].sort(),
    );
    await tap('.bar .primary');
    assert(
      await p.evaluate(
        () => chosen.level === 3 && chosen.ingredients.some((i) => i.name === '猪里脊'),
      ),
    );
    assert.deepEqual((await saved()).must, ['猪里脊']);
    await back();
    await back();
    await hit('清空');
    await input('吐司 果酱');
    await p.getByLabel('切换必用果酱').tap();
    await tap('.maincta');
    await hit('查看现在能做的菜');
    assert.equal(await el('.recipeRow b').innerText(), '果酱吐司');
    await back();
    await level('简单');
    await tap('.maincta');
    assert.equal(await el('.dishname').innerText(), '果酱吐司');
    await p.getByLabel('收藏', { exact: true }).first().tap();
    await hit('就吃它');
    await hit('开始跟做');
    await hit('下一步');
    await p.reload();
    await level('困难');
    await tap('.resume button');
    assert.equal(await p.evaluate(() => step), 1);
    await p.reload();
    await hit('收藏');
    await tap('.recipeRow');
    assert.equal(await el('.dishname').innerText(), '果酱吐司');
    for (const [before, after] of [
      ['新手', '简单'],
      ['家常', '中等'],
      ['进阶', '困难'],
    ]) {
      await seed({
        keep: true,
        prefs: { level: before, avoid: ['葱'] },
        favorites: ['r01'],
        hidden: ['r16'],
      });
      assert.equal(await active(), after);
      await hit('忌口与偏好');
      assert.equal(await p.locator('.prefs .choice.chosen').filter({ hasText: after }).count(), 1);
      await hit('确定');
      assert.deepEqual((await saved()).prefs.avoid, ['葱']);
      assert.equal((await saved()).prefs.level, after);
      assert.deepEqual((await saved()).favorites, ['r01']);
      assert.deepEqual((await saved()).hidden, ['r16']);
    }
    await seed({ dark: true, prefs: { level: '困难' } });
    await capture('390-challenge');
    await tap('.maincta');
    await hit('随缘抽');
    assert.equal(await p.evaluate(() => chosen.level), 3);
    await back();
    await p.setViewportSize({ width: 320, height: 640 });
    await seed({ dark: true, large: true, prefs: { level: '简单' } });
    await capture('320-big');
    await level('困难');
    await tap('.browse button');
    await capture('320-hard');
    assert.deepEqual(errors, []);
    console.log(
      'OK difficulty, reroll, shopping, search, legacy preferences, bookmarks and resumed cooking',
      counts,
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
