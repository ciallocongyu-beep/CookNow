// No package install needed. Execute from the repository root with Node 22+.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const read = (f) => fs.readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
export function catalog() {
  const dict = json('content/ingredients.json');
  const dishes = fs
    .readdirSync('content/dishes')
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const r = json('content/dishes/' + f);
      assert.equal(f, r.id + '.json', f + ': 文件名与编号不符');
      return r;
    });
  dishes.sort((a, b) => a.art - b.art);
  return { dict, dishes, videos: json('content/videos.json') };
}

export function check({ dict, dishes, videos }) {
  const known = new Set(Object.values(dict.groups).join(' ').split(' '));
  const art = (dict.art + ' ' + dict.extra + ' ' + dict.moreArt).split(' ');
  const refs = json('content/references.json');
  const srcURLs = new Set();
  for (const s of known) assert(art.includes(s), '无食材图 ' + s);
  for (const [key, val] of Object.entries(dict.aliases))
    assert(known.has(val), '别名未收录 ' + key);
  // Strings appearing in generated templates are content, never executable markup.
  const plain = (v) => {
    if (typeof v === 'string') assert(!/[<>]/.test(v), '文本不能包含 HTML 标签');
    else if (v && typeof v === 'object') for (const x of Object.values(v)) plain(x);
  };
  plain({ dict, dishes, videos });
  const ids = new Set();
  for (const r of dishes) {
    const error = (msg) => r.id + ' ' + r.name + ' / ' + msg;
    assert(/^r[0-9]{2,}$/.test(r.id) && !ids.has(r.id), error('编号重复或无效'));
    ids.add(r.id);
    assert(
      r.name &&
        r.intro &&
        r.portion &&
        (r.minutes == null ? !!r.timeLabel : Number.isInteger(r.minutes) && r.minutes > 0) &&
        [1, 2, 3].includes(r.level) &&
        r.tools.length,
      error('基本信息'),
    );
    const source = r.source;
    const ref = refs[r.id];
    assert(source?.title && source.author && source.url && ref, error('缺少文字参考'));
    assert(
      ref.name === r.name && ref.url === source.url && ref.author === source.author,
      error('来源与核对表不同'),
    );
    assert(
      ref.title === source.title && ref.portion === r.portion,
      error('来源标题或份量变更，请复核'),
    );
    assert.deepEqual(
      Object.fromEntries(r.ingredients.map((i) => [i.name, i.quantity])),
      ref.quantities,
      error('用量与参考记录不符'),
    );
    assert(!srcURLs.has(source.url), error('请核对是否重复收录同一来源'));
    srcURLs.add(source.url);
    if (source.site === 'HowToCook') {
      assert(
        /^[a-f0-9]{40}$/.test(source.revision) && /^[a-f0-9]{40}$/.test(source.blob),
        error('原版提交或文件编号'),
      );
      assert(
        source.path.startsWith('dishes/') &&
          source.path.endsWith('/' + source.title + '.md') &&
          !source.path.includes('..'),
        error('原菜谱路径'),
      );
      assert.equal(
        decodeURIComponent(source.url),
        'https://github.com/Anduin2017/HowToCook/blob/' + source.revision + '/' + source.path,
        error('原文链接不符'),
      );
    } else {
      assert(
        source.site === '美食天下' &&
          /^https:\/\/home\.meishichina\.com\/recipe-\d+\.html$/.test(source.url),
        error('须指向具体文章'),
      );
    }
    assert.deepEqual(
      r.steps.filter((s) => s.seconds).map((s) => s.seconds),
      ref.timers,
      error('计时与来源记录不符'),
    );
    assert(r.art >= 1 && r.art <= 129 && Number.isInteger(r.art), error('菜品图'));
    const used = new Set(),
      required = r.ingredients.map((i) => i.name);
    assert(
      r.steps.length >= 2 && required.length > 0 && new Set(required).size === required.length,
      error('重复原料或缺步骤'),
    );
    for (const item of r.ingredients) {
      assert(known.has(item.name), error('未知原料 ' + item.name));
      assert(
        typeof item.quantity === 'string' && item.quantity.trim().length > 0,
        error('用量 ' + item.name),
      );
    }
    for (const [k, s] of r.steps.entries()) {
      assert(s.title && s.text && s.uses.length, error('步骤 ' + (k + 1)));
      if ('seconds' in s)
        assert(
          Number.isInteger(s.seconds) &&
            s.seconds > 0 &&
            (!r.minutes || s.seconds <= r.minutes * 60) &&
            [...s.text.matchAll(/(\d+)\s*(秒|分钟|小时)/g)].some(
              ([, n, unit]) => Number(n) * { 秒: 1, 分钟: 60, 小时: 3600 }[unit] === s.seconds,
            ),
          error('计时越界'),
        );
      for (const ingredient of s.uses) {
        assert(required.includes(ingredient), error('步骤引用未列食材 ' + ingredient));
        used.add(ingredient);
      }
    }
    required.forEach((x) => assert(used.has(x), error('步骤未用 ' + x)));
  }
  assert.deepEqual(new Set(Object.keys(refs)), ids, '菜谱和来源必须一一对应');
  const usedVideos = new Set();
  for (const [id, entries] of Object.entries(videos)) {
    assert(Array.isArray(entries), id + ' 视频应为数组');
    assert(ids.has(id), id + ' 视频未关联菜谱');
    const contributors = new Set();
    for (const v of entries) {
      assert(/^BV[A-Za-z0-9]{10}$/.test(v.bv) && !usedVideos.has(v.bv), id + ' 视频编号或重复项');
      assert(v.title && v.note && ['topic', 'description'].includes(v.scope), id + ' 视频字段');
      if (v.scope === 'description') assert(Array.isArray(v.extras), id + ' 视频用料差异');
      if ('start' in v)
        assert(
          Number.isInteger(v.start) && v.start >= 0 && v.start < v.duration,
          id + ' 视频时间越界',
        );
      assert(
        typeof v.author === 'string' && v.author.trim() && !contributors.has(v.author),
        id + ' 视频请核对 UP 主或重复作者',
      );
      contributors.add(v.author);
      assert(Number.isInteger(v.duration) && v.duration > 0, id + ' 视频时长');
      assert(/^\d{4}-\d{2}-\d{2}$/.test(v.checked), id + ' 缺少核对日期');
      assert(
        Array.isArray(v.samples) &&
          v.samples.length >= 3 &&
          v.samples.every(
            (t, k) =>
              Number.isInteger(t) && t >= 0 && t < v.duration && (k === 0 || t > v.samples[k - 1]),
          ),
        id + ' 抽查时间点有误',
      );
      if ('variant' in v) assert(typeof v.variant === 'boolean', id + ' 视频差异标志');
      usedVideos.add(v.bv);
    }
  }
  console.log(
    dishes.length +
      ' dishes, ' +
      known.size +
      ' ingredients, ' +
      Object.values(videos).flat().length +
      ' video references',
  );
}
export function build() {
  const data = catalog();
  check(data);
  const input = read('web/index.html');
  const inline = (v) => JSON.stringify(v).replaceAll('<', '\\u003c');
  const script = [
    '"use strict";',
    'const DATA=' + inline(data) + ';',
    'const ICONS=' + inline(json('web/icons.json')) + ';',
    'const NOTICES=' + inline({ code: read('LICENSE'), icons: read('docs/LUCIDE-LICENSE') }) + ';',
    read('web/rules.js'),
    read('web/app.js'),
  ].join('\n');
  new Function(script);
  const dir = 'dist/site';
  fs.mkdirSync(dir + '/art', { recursive: true });
  const art = fs.readdirSync('web/art').filter((x) => x.endsWith('.png'));
  for (const a of art) fs.copyFileSync('web/art/' + a, dir + '/art/' + a);
  for (const one of [false, true]) {
    const url = (a) =>
      one
        ? 'data:image/png;base64,' + fs.readFileSync('web/art/' + a).toString('base64')
        : 'art/' + a;
    const css =
      art
        .map((a) => '.atlas-' + a.slice(0, -4) + '{background-image:url("' + url(a) + '")}')
        .join('\n') +
      '\n' +
      read('web/style.css');
    fs.writeFileSync(
      one ? 'dist/CookNow.html' : dir + '/index.html',
      input.replace('/* STYLE */', () => css).replace('/* SCRIPT */', () => script),
    );
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.includes('--check')) check(catalog());
  else build();
}
