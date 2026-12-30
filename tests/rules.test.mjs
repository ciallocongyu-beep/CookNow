import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, check } from '../tools/build.mjs';
import rules from '../web/rules.js';
const data = catalog(),
  { dishes, dict, videos } = data;
const byId = (id) => dishes.find((d) => d.id === id);
const state = (selected = [], must = [], p = {}) => ({
  selected,
  must,
  prefs: { ...rules.defaults(), ...p },
  hidden: [],
});
const match = (...args) => rules.match(dishes, state(...args));
const has = (m, id) => m.ready.some((x) => x.recipe.id === id);
test('完整性与错误样本', () => {
  check(data);
  for (const edit of [
    (d) => d.dishes.push(d.dishes[0]),
    (d) => (d.dishes[0].ingredients[0].name = '未知原料'),
    (d) => d.dishes[0].steps[0].uses.push('牛奶'),
    (d) => (d.dishes[0].steps[1].seconds = 9999),
    (d) => delete d.dishes[0].source,
    (d) => delete d.dishes[0].levelReason,
    (d) => (d.dishes[0].level = 4),
    (d) => (d.dishes[1].art = d.dishes[0].art),
    (d) => (d.dishes[0].ingredients[0].quantity = '20个'),
    (d) => (d.dishes[0].portion = '1人份'),
    (d) => (d.dishes[0].source.url = d.dishes[1].source.url),
    (d) => (d.dishes[0].source.author = '未知'),
    (d) => (d.dishes[0].steps[2].seconds = 25),
    (d) => d.videos.r01.push(d.videos.r01[0]),
    (d) => (d.videos.r01[0].start = 500),
    (d) => (d.videos.r01[0].samples = [2, 1, 3]),
    (d) => (d.videos.r01[0].samples = [1, 2, d.videos.r01[0].duration]),
    (d) => (d.videos.r01[1].author = d.videos.r01[0].author),
    (d) => (d.videos.r01[0].bv = d.videos.r02[0].bv),
    (d) => delete d.videos.r01[0].checked,
  ]) {
    const bad = structuredClone(data);
    edit(bad);
    assert.throws(() => check(bad));
  }
});
test('三档按操作难度精确筛选，准备好、缺料和随缘均遵守同一选择', () => {
  const ids = new Set();
  for (const [number, level] of rules.levels.entries()) {
    if (!number) continue;
    const inventory = state(Object.values(dict.groups).join(' ').split(' '), [], { level });
    const all = rules.match(dishes, state([], [], { level }), true).rows;
    assert(all.length > 0);
    assert.equal(rules.match(dishes, inventory).ready.length, all.length);
    for (const { recipe: r } of all) {
      assert(!ids.has(r.id));
      ids.add(r.id);
      assert.equal(r.level, number);
      assert(r.levelReason.length);
    }
    const m = match(['鸡蛋'], ['鸡蛋'], { level, avoid: ['花生'] });
    assert.equal(m.ready.length + m.near.length + m.more.length, m.rows.length);
    for (const { recipe, used } of m.rows) {
      assert.equal(recipe.level, number);
      assert(used.includes('鸡蛋'));
      assert(!recipe.ingredients.some((x) => x.name === '熟花生米'));
    }
  }
  assert.equal(ids.size, dishes.length);
  assert.equal(byId('r132').level, 1);
  assert.equal(byId('r138').level, 2);
  assert.equal(byId('r150').level, 3);
  assert.equal(
    rules.match(dishes, state([], [], { level: '困难', minutes: 1 }), true).rows.length,
    0,
  );
});
test('旧版难度迁移，收藏和跟做保留忌口拦截', () => {
  assert.deepEqual(['新手', '家常', '进阶', '旧名', null].map(rules.normalizeLevel), [
    '简单',
    '中等',
    '困难',
    '不限',
    '不限',
  ]);
  const p = { ...rules.defaults(), level: '困难' };
  assert.equal(rules.rejection(byId('r01'), p), '难度不符');
  assert.equal(rules.access(byId('r01'), p), '');
  assert(rules.access(byId('r01'), p, ['r01']));
  assert(rules.access(byId('r01'), { ...p, avoid: ['鸡蛋'] }));
  assert(rules.access(byId('r01'), { ...p, allergy: ['鸡蛋'] }));
  assert(has(match(['番茄', '鸡蛋'], [], { level: '新手' }), 'r01'));
});
test('新增食材的别名、复合食材和缺料边界', () => {
  assert.deepEqual(rules.parse('冻饺子 冷冻花卷 红茶包 干黑木耳', dict).choices, [
    '速冻水饺',
    '速冻花卷',
    '袋泡红茶',
    '干木耳',
  ]);
  assert(has(match(['速冻水饺'], [], { level: '简单' }), 'r131'));
  assert(!has(match(['速冻水饺'], [], { avoid: ['猪肉'] }), 'r131'));
  assert(!has(match(['速冻花卷'], [], { allergy: ['小麦'] }), 'r132'));
  assert(rules.rejection(byId('r137'), { ...rules.defaults(), allergy: ['芝麻'] }));
  assert(rules.rejection(byId('r141'), { ...rules.defaults(), avoid: ['花椒'] }));
  assert(rules.rejection(byId('r146'), { ...rules.defaults(), allergy: ['花生'] }));
  const { ready, near, more } = match(['猪里脊'], ['猪里脊'], { level: '困难' });
  assert(!ready.length && !near.length);
  assert(more.some((x) => x.recipe.name === '糖醋里脊'));
  assert(more.every((x) => x.missing.length > 2 && x.used.includes('猪里脊')));
});
test('200 道菜的食材、分档与教程完整性', () => {
  const fresh = dishes.filter((r) => r.art >= 155 && r.art <= 200);
  assert.deepEqual(
    [1, 2, 3].map((l) => fresh.filter((r) => r.level === l).length),
    [20, 6, 20],
  );
  assert.equal(new Set(fresh.map((r) => r.source.url)).size, 46);
  const extras = dict.pantryArt.split(' ');
  assert.equal(new Set(extras).size, 50);
  const used = new Set(fresh.flatMap((r) => r.ingredients.map((i) => i.name)));
  assert(extras.every((x) => used.has(x)));
  for (const r of fresh) {
    for (const level of rules.levels.slice(1)) {
      const p = state(
        r.ingredients.map((i) => i.name),
        [],
        { level },
      );
      assert.equal(has(rules.match([r], p), r.id), rules.levels.indexOf(level) === r.level);
    }
  }
  assert.equal(byId('r200').name, '猪肉水饺');
  assert.deepEqual(rules.parse('地瓜 甜酒酿 高筋粉 猪手', dict).choices, [
    '红薯',
    '醪糟',
    '高筋面粉',
    '猪蹄',
  ]);
  assert.deepEqual(rules.parse('花生', dict).ambiguous[0].options, ['生花生', '熟花生米']);
  assert(!has(match(['速冻水饺']), 'r200'));
  assert(!has(match(['土豆']), 'r170'));
  assert(has(match(['红薯'], [], { level: '简单' }), 'r157'));
});
test('新增配料同样遵守忌口、过敏、时间与厨具', () => {
  for (const [n, allergy] of [
    [160, '奶类'],
    [163, '大豆'],
    [169, '鱼类'],
    [174, '甲壳类'],
    [177, '鱼类'],
    [185, '花生'],
    [198, '小麦'],
    [199, '花生'],
    [200, '鸡蛋'],
  ]) {
    assert(
      rules.access(byId('r' + n), { ...rules.defaults(), allergy: [allergy] }),
      n + ' ' + allergy,
    );
  }
  for (const [n, avoid] of [
    [167, '猪肉'],
    [164, '酒类'],
    [172, '花生'],
    [192, '辣椒'],
    [190, '海鲜'],
    [194, '面条'],
    [187, '肉类'],
  ]) {
    assert(rules.access(byId('r' + n), { ...rules.defaults(), avoid: [avoid] }), n + ' ' + avoid);
  }
  assert.equal(
    rules.rejection(byId('r184'), { ...rules.defaults(), tool: '炒锅' }),
    '还需电压力锅',
  );
  assert.equal(rules.rejection(byId('r158'), { ...rules.defaults(), minutes: 15 }), '超出时间');
});
test('T01 别名、去重、歧义与否定', () => {
  const p = rules.parse('西红柿 番茄、洋芋，鸡肉 2个鸡蛋', dict);
  assert.deepEqual(p.choices, ['番茄', '土豆', '鸡蛋']);
  assert.deepEqual(p.ambiguous[0].options, ['鸡胸肉', '鸡腿', '鸡翅', '整鸡']);
  assert.deepEqual(rules.parse('五花肉 八角 2个鸡蛋', dict).choices, ['五花肉', '八角', '鸡蛋']);
  assert(!rules.parse('不吃葱', dict).choices.includes('葱'));
  assert(!has(match(['鸡胸肉', '可乐', '生抽', '姜']), 'r16'));
});
test('T02 / T03 忌口先于库存和必用，不拿洋葱当葱', () => {
  assert(!has(match(['蒜', '西兰花'], [], { avoid: ['蒜'] }), 'r07'));
  const x = match(['蒜', '西兰花'], ['蒜'], { avoid: ['蒜'] });
  assert.equal(x.conflict, '蒜');
  assert.equal(x.ready.length, 0);
  assert(!rules.blocked({ ...rules.defaults(), avoid: ['葱'] }).has('洋葱'));
  const have = byId('r09').ingredients.map((i) => i.name);
  assert(has(match(have), 'r09'));
  assert(!has(match(have, [], { avoid: ['葱'] }), 'r09'));
  assert(!has(match(['面条', '葱', '白糖', '生抽'], [], { avoid: ['葱'] }), 'r36'));
});
test('T04 过敏排除相关复合原料和外部视频', () => {
  const pref = { ...rules.defaults(), allergy: ['小麦'] };
  assert(rules.rejection(byId('r16'), pref));
  assert.equal(rules.visibleVideos(videos.r01, pref).length, 0);
  assert.equal(rules.visibleVideos(videos.r01, { ...pref, allergy: [], avoid: ['葱'] }).length, 1);
});
test('扩展词典的忌口、复合原料与时间边界', () => {
  for (const [field, ban, names] of [
    ['avoid', '蒜', ['蒜蓉酱', '蒜苔']],
    ['avoid', '肉类', ['五花肉', '肥牛卷', '鸡腿']],
    ['allergy', '奶类', ['牛奶', '黄油', '奶粉']],
    ['allergy', '芝麻', ['香油', '白芝麻']],
    ['allergy', '鸡蛋', ['蛋黄酱', '蛋挞皮']],
    ['allergy', '贝类', ['蚝油']],
  ]) {
    const no = rules.blocked({ ...rules.defaults(), [field]: [ban] });
    for (const name of names) assert(no.has(name), ban + ' / ' + name);
  }
  for (const r of dishes)
    if (!r.minutes) assert(rules.rejection(r, { ...rules.defaults(), minutes: 90 }));
});
test('T05 六道样例需要满足原配方的全部调料', () => {
  const six = dishes.slice(0, 6);
  const s = state(['番茄', '鸡蛋', '土豆', '蒜'], [], { avoid: ['蒜'], tool: '炒锅' });
  const find = () => rules.match(six, s);
  assert.deepEqual(
    find().ready.map((x) => x.recipe.id),
    ['r01'],
  );
  const rest = ['鸡精', '葱', '料酒', '生抽'];
  s.prefs.pantry.push(...rest);
  assert.deepEqual(
    find().ready.map((x) => x.recipe.id),
    ['r01', 'r02'],
  );
  assert.deepEqual(find().unlock, [['青椒', 2]]);
  s.prefs.pantry = ['盐'];
  assert.equal(find().ready.length, 0);
  s.prefs.pantry.push('食用油', ...rest);
  s.selected.push('青椒');
  assert.equal(find().ready.length, 4);
});
test('T06 首选权重、去重、看完一轮', () => {
  const pool = ['r01', 'r02'].map((id) => ({ recipe: byId(id) }));
  const pick = (v, seen = []) =>
    rules.draw(pool, seen, [{ id: 'r01', at: Date.now() }], [], () => v)?.recipe.id;
  assert.equal(pick(0.2), 'r01');
  assert.equal(pick(0.24), 'r02');
  assert.equal(pick(0.2, ['r01']), 'r02');
  assert.equal(pick(0.3, ['r01', 'r02']), undefined);
});
test('全库逐菜验证清单和抽取边界', () => {
  for (const r of dishes) {
    const needed = r.ingredients.map((i) => i.name);
    assert(has(match(needed), r.id));
    assert(!has(match(needed, [], { minutes: 1 }), r.id));
    for (const name of needed) {
      assert(!has(match(needed, [], { avoid: [name] }), r.id), r.name + ' / ' + name);
      const no = match(
        needed.filter((i) => i !== name),
        [],
        { pantry: [] },
      );
      assert(!has(no, r.id), r.name + ' / ' + name);
    }
  }
});
test('视频覆盖、独立来源与抽查记录', () => {
  for (const r of dishes) {
    const items = videos[r.id] || [];
    assert(items.length >= 2 && items.length <= 3, r.name);
    assert.equal(new Set(items.map((v) => v.author)).size, items.length);
    assert(items.every((v) => v.samples.length >= 3 && v.duration > v.samples.at(-1)));
    assert.equal(rules.visibleVideos(items, { ...rules.defaults(), allergy: ['鸡蛋'] }).length, 0);
    const rest = rules.visibleVideos(items, rules.defaults(), [items[0].bv]);
    assert.equal(rest.length, items.length - 1);
    assert(rest.every((v) => v.bv !== items[0].bv));
  }
});
test('T09 视频隐藏不影响菜谱，视频编号不重复', () => {
  for (const r of dishes) {
    assert(r.steps.length >= 2);
    const items = videos[r.id] || [];
    assert.equal(
      rules.visibleVideos(
        items,
        rules.defaults(),
        items.map((v) => v.bv),
      ).length,
      0,
    );
  }
});
test('空库存需要主动开启随缘，并且仍然遵循忌口、隐藏、厨具和时间', () => {
  const s = state([], [], { avoid: ['猪肉', '鸡蛋'], tool: '炒锅', minutes: 30 });
  s.hidden = ['r04'];
  assert.equal(rules.match(dishes, s).rows.length, 0);
  const all = rules.match(dishes, s, true).rows;
  assert(all.length);
  assert(!all.some(({ recipe: r }) => ['r01', 'r04', 'r20', 'r06', 'r25'].includes(r.id)));
});
