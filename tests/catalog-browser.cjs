// Smoke-test every single-file recipe in an offline browser, including all steps.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
  });
  try {
    const errors = [];
    for (const [width, height, large] of [
      [390, 844, false],
      [320, 640, true],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
      });
      await context.setOffline(true);
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(pathToFileURL(path.resolve('dist/CookNow.html')).href);
      const result = await page.evaluate((large) => {
        const tally = { recipes: 0, steps: 0, timers: 0, sources: 0, links: 0 };
        const problems = [];
        prefs = Rules.defaults();
        db.large = large;
        db.dark = large;
        db.motion = false;
        db.selected = ['番茄'];
        const fits = (key) => {
          if (document.documentElement.scrollWidth > innerWidth + 1) problems.push(key + ' width');
        };
        for (const r of dishes) {
          db.active = null;
          direct(r);
          if (
            !document.querySelector('.hero .art') ||
            document.querySelectorAll('.itemRow').length !== r.ingredients.length
          )
            problems.push(r.id + ' ingredients');
          if (document.querySelector('.dishname')?.textContent !== r.name)
            problems.push(r.id + ' title');
          if (!document.querySelector('.level-reason')?.textContent.includes(r.levelReason))
            problems.push(r.id + ' difficulty');
          if (
            !getComputedStyle(document.querySelector('.hero .art')).backgroundImage.startsWith(
              'url("data:image/webp',
            )
          )
            problems.push(r.id + ' illustration');
          fits(r.id);
          tally.recipes++;
          lockRecipe();
          const links = [...document.querySelectorAll('.vid a')];
          if (
            links.length !== (videos[r.id] || []).length ||
            links.some((v, i) => !v.href.includes(videos[r.id][i].bv))
          )
            problems.push(r.id + ' video');
          tally.links += links.length;
          for (let j = 0; j < links.length; j++) {
            const record = videos[r.id][j];
            const tile = document.querySelectorAll('.vid')[j];
            if (
              tile.querySelector('.thumb small').textContent !== formatTime(record.duration) ||
              !tile.textContent.includes(record.author) ||
              tile.querySelector('.vinfo b').textContent !== record.title
            )
              problems.push(r.id + ' metadata');
            tile.querySelector('.vidMore').click();
            const jumps = [...document.querySelectorAll('.jumpLinks a')];
            if (
              jumps.length !== record.samples.length ||
              jumps.some(
                (a, k) =>
                  a.href !==
                  'https://www.bilibili.com/video/' + record.bv + '/?t=' + record.samples[k],
              )
            )
              problems.push(r.id + ' timestamp');
            if (!document.querySelector('.videoInspect')?.textContent.includes(record.checked))
              problems.push(r.id + ' date');
            fits(r.id + ' video info');
            closeSheet();
          }
          if (document.querySelectorAll('.stepRow').length !== r.steps.length)
            problems.push(r.id + ' step list');
          fits(r.id + ' guide');
          document.querySelector('button.citation').click();
          const article = document.querySelector('article.reference');
          if (
            !article ||
            !article.textContent.includes(r.source.author) ||
            !article.textContent.includes(r.source.title) ||
            document.querySelector('.read-original')?.getAttribute('href') !== r.source.url
          )
            problems.push(r.id + ' source');
          if (article?.scrollWidth > article?.clientWidth + 1)
            problems.push(r.id + ' reference width');
          tally.sources++;
          closeSheet();
          for (const [i, step] of r.steps.entries()) {
            beginCook(i);
            const el = document.querySelector('.large-instruction');
            if (!el || el.textContent !== step.text) problems.push(r.id + ' text ' + i);
            fits(r.id + ' step ' + i);
            if (step.seconds) {
              if (document.querySelector('#digits')?.textContent !== formatTime(step.seconds))
                problems.push(r.id + ' timer ' + i);
              tally.timers++;
            } else if (document.querySelector('#digits')) problems.push(r.id + ' unexpected timer');
            tally.steps++;
          }
        }
        return { tally, problems };
      }, large);
      console.log(
        width,
        large ? 'dark-large' : 'light',
        JSON.stringify(result.tally),
        'errors',
        result.problems.length,
        result.problems.slice(0, 12),
      );
      assert.equal(result.problems.length, 0);
      await context.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
